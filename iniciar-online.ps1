# Coloca o LotaFácil no ar pela internet a partir deste computador.
#  - faz backup do banco
#  - compila o site
#  - sobe a API (só para este computador) e o túnel da Cloudflare (https público)
#  - impede o computador de dormir enquanto estiver rodando
#  - reinicia a API ou o túnel se algum cair
# Para parar: feche esta janela ou aperte Ctrl+C.

$ErrorActionPreference = 'Stop'
$raiz = $PSScriptRoot
Set-Location $raiz
$porta = 3000
$pastaLogs = Join-Path $raiz 'server\data\logs'
New-Item -ItemType Directory -Force $pastaLogs | Out-Null

function Escrever($texto, $cor = 'Gray') { Write-Host $texto -ForegroundColor $cor }

# ---------- cloudflared ----------
$cloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cloudflared) {
  $cloudflared = Get-ChildItem 'C:\Program Files*\cloudflared\cloudflared.exe' -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $cloudflared) {
  Escrever 'cloudflared não encontrado. Instale com: winget install Cloudflare.cloudflared' Red
  Read-Host 'Enter para sair'; exit 1
}

# ---------- backup do banco ----------
$db = if ($env:LOTAFACIL_DB) { $env:LOTAFACIL_DB } else { Join-Path $raiz 'server\data\lotafacil.db' }
if (Test-Path $db) {
  $pastaBackup = Join-Path $raiz 'server\data\backups'
  New-Item -ItemType Directory -Force $pastaBackup | Out-Null
  $carimbo = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
  foreach ($sufixo in '', '-wal', '-shm') {
    if (Test-Path "$db$sufixo") { Copy-Item "$db$sufixo" (Join-Path $pastaBackup "lotafacil_$carimbo.db$sufixo") }
  }
  # mantém só os 30 backups mais recentes
  Get-ChildItem $pastaBackup -Filter 'lotafacil_*.db' | Sort-Object Name -Descending | Select-Object -Skip 30 |
    ForEach-Object { Remove-Item "$($_.FullName)*" -Force }
  Escrever "Backup do banco salvo em server\data\backups ($carimbo)." DarkGray
}

# ---------- compila o site ----------
Escrever 'Compilando o site...'
& npm run build --silent | Out-Null
if ($LASTEXITCODE -ne 0) { Escrever 'Falha ao compilar. Rode "npm run build" para ver o erro.' Red; Read-Host 'Enter para sair'; exit 1 }

# ---------- não deixar o computador dormir ----------
Add-Type -Namespace Lotafacil -Name Energia -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);
'@
# ES_CONTINUOUS | ES_SYSTEM_REQUIRED
[Lotafacil.Energia]::SetThreadExecutionState([uint32]'0x80000001') | Out-Null

# ---------- processos ----------
$env:HOST = '127.0.0.1'   # a API só aceita conexões deste computador; o público entra pelo túnel
$env:PORT = "$porta"

function Iniciar-Api {
  $log = Join-Path $pastaLogs 'api.log'
  Start-Process node -ArgumentList 'server/index.mjs' -WorkingDirectory $raiz -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $log -RedirectStandardError (Join-Path $pastaLogs 'api-erros.log')
}

function Iniciar-Tunel {
  $log = Join-Path $pastaLogs 'tunel.log'
  if (Test-Path $log) { Remove-Item $log -Force }
  Start-Process $cloudflared -ArgumentList 'tunnel', '--no-autoupdate', '--url', "http://127.0.0.1:$porta" `
    -WindowStyle Hidden -PassThru -RedirectStandardError $log -RedirectStandardOutput (Join-Path $pastaLogs 'tunel-saida.log')
}

function Mostrar-Link {
  $log = Join-Path $pastaLogs 'tunel.log'
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $log) {
      $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1
      if ($m) {
        $link = $m.Matches[0].Value
        Set-Content -Path (Join-Path $raiz 'link-atual.txt') -Value $link -Encoding utf8
        Escrever ''
        Escrever '=============================================================' Green
        Escrever "  LotaFácil no ar:  $link" Green
        Escrever "  Administração:    $link/admin" Green
        Escrever '=============================================================' Green
        Escrever '  Mande esse link para a turma (também salvo em link-atual.txt).'
        Escrever '  O link muda toda vez que este script é reiniciado.' Yellow
        Escrever '  Deixe esta janela aberta. Ctrl+C para parar.'
        Escrever ''
        return
      }
    }
  }
  Escrever 'Não consegui obter o link do túnel. Veja server\data\logs\tunel.log' Red
}

$api = $null; $tunel = $null
try {
  $api = Iniciar-Api
  Start-Sleep -Seconds 2
  # mostra a senha do admin se ela tiver acabado de ser gerada
  $logApi = Join-Path $pastaLogs 'api.log'
  if (Test-Path $logApi) { Get-Content $logApi | Where-Object { $_ -match '\[admin\]' } | ForEach-Object { Escrever $_ Yellow } }
  if ($api.HasExited) { Escrever 'A API não subiu. Veja server\data\logs\api-erros.log' Red; Read-Host 'Enter para sair'; exit 1 }

  $tunel = Iniciar-Tunel
  Mostrar-Link

  while ($true) {
    Start-Sleep -Seconds 5
    if ($api.HasExited) {
      Escrever "$(Get-Date -Format HH:mm:ss) A API parou; reiniciando..." Yellow
      $api = Iniciar-Api
    }
    if ($tunel.HasExited) {
      Escrever "$(Get-Date -Format HH:mm:ss) O túnel caiu; reiniciando (o link vai mudar)..." Yellow
      $tunel = Iniciar-Tunel
      Mostrar-Link
    }
  }
}
finally {
  Escrever 'Encerrando...'
  foreach ($p in $api, $tunel) { if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
  [Lotafacil.Energia]::SetThreadExecutionState([uint32]'0x80000000') | Out-Null
}

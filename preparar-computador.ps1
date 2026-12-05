# Prepara um computador (ex.: o notebook) para hospedar o LotaFácil.
# Rode uma vez, depois de copiar a pasta do projeto. Depois use iniciar-online.bat.

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Escrever($texto, $cor = 'Gray') { Write-Host $texto -ForegroundColor $cor }
function Recarregar-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

# ---------- Node.js (24 ou mais recente) ----------
$versao = 0
if (Get-Command node -ErrorAction SilentlyContinue) { $versao = [int]((node -v) -replace '^v(\d+).*', '$1') }
if ($versao -lt 24) {
  Escrever 'Instalando o Node.js...' Cyan
  winget install --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent
  Recarregar-Path
  $versao = [int]((node -v) -replace '^v(\d+).*', '$1')
  if ($versao -lt 24) {
    Escrever "O Node instalado é a versão $versao; é preciso a 24 ou mais recente." Red
    Read-Host 'Enter para sair'; exit 1
  }
}
Escrever "Node.js $(node -v) OK." Green

# ---------- cloudflared (túnel) ----------
$temCloudflared = (Get-Command cloudflared -ErrorAction SilentlyContinue) -or
  (Get-ChildItem 'C:\Program Files*\cloudflared\cloudflared.exe' -ErrorAction SilentlyContinue)
if (-not $temCloudflared) {
  Escrever 'Instalando o cloudflared...' Cyan
  winget install --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements --silent
}
Escrever 'cloudflared OK.' Green

# ---------- dependências do projeto ----------
Escrever 'Instalando as dependências do projeto (pode levar alguns minutos)...' Cyan
& npm ci
if ($LASTEXITCODE -ne 0) { Escrever 'Falha no "npm ci".' Red; Read-Host 'Enter para sair'; exit 1 }
& npm run build --silent | Out-Null
if ($LASTEXITCODE -ne 0) { Escrever 'Falha ao compilar o site.' Red; Read-Host 'Enter para sair'; exit 1 }
Escrever 'Projeto compilado.' Green

# ---------- energia: fechar a tampa na tomada não suspende ----------
Escrever ''
$r = Read-Host 'Fazer o notebook continuar ligado com a TAMPA FECHADA quando estiver na tomada? (s/n)'
if ($r -match '^[sS]') {
  powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0
  powercfg /setactive SCHEME_CURRENT
  Escrever 'Feito: na tomada, fechar a tampa não suspende mais (na bateria continua igual).' Green
}

Escrever ''
Escrever 'Tudo pronto! Para colocar o site no ar, dê dois cliques em iniciar-online.bat.' Green

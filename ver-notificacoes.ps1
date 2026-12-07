# Mostra ao vivo os avisos da API (login, cadastro, escolhas e cascatas).
# Lê server\data\logs\api.log, gravado pela API que o iniciar-online sobe.
# Para sair: feche esta janela ou aperte Ctrl+C.

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$log = Join-Path $PSScriptRoot 'server\data\logs\api.log'
$utf8 = New-Object System.Text.UTF8Encoding $false

function Mostrar-Evento($linha) {
  if ($linha -notmatch '^\[evento\] (\S+) (.*)$') { return }
  $hora = ([DateTime]::Parse($Matches[1])).ToLocalTime().ToString('dd/MM HH:mm:ss')
  $texto = $Matches[2]
  $cor = if ($texto -match 'perdeu a vaga') { 'Red' }
         elseif ($texto -match 'assumiu a vaga') { 'Green' }
         elseif ($texto -match 'escolheu|trocou|desistiu|entrou na fila|saiu de|reordenou') { 'Cyan' }
         elseif ($texto -match 'cadastrou') { 'Yellow' }
         else { 'Gray' }
  Write-Host "$hora  " -NoNewline -ForegroundColor DarkGray
  Write-Host $texto -ForegroundColor $cor
}

function Ler-Linhas($inicio) {
  $fs = [System.IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')
  try {
    $fs.Seek($inicio, 'Begin') | Out-Null
    $leitor = New-Object System.IO.StreamReader($fs, $utf8)
    $texto = $leitor.ReadToEnd()
    return @{ linhas = ($texto -split "`r?`n"); fim = $fs.Length }
  } finally { $fs.Close() }
}

Write-Host 'Avisos do LotaFácil (Ctrl+C para sair)' -ForegroundColor White
Write-Host ''
while (-not (Test-Path $log)) { Start-Sleep -Seconds 2 }

# Últimos 30 avisos já registrados
$r = Ler-Linhas 0
$r.linhas | Where-Object { $_.StartsWith('[evento]') } | Select-Object -Last 30 | ForEach-Object { Mostrar-Evento $_ }
$pos = $r.fim
Write-Host '--- ao vivo ---' -ForegroundColor DarkGray

while ($true) {
  Start-Sleep -Seconds 1
  if (-not (Test-Path $log)) { continue }
  $tamanho = (Get-Item $log).Length
  if ($tamanho -lt $pos) { $pos = 0 }   # a API reiniciou e o log recomeçou
  if ($tamanho -eq $pos) { continue }
  $r = Ler-Linhas $pos
  # a última parte pode ser uma linha ainda incompleta: guarda para a próxima volta
  $linhas = $r.linhas
  $resto = $linhas[-1]
  if ($linhas.Length -gt 1) { $linhas[0..($linhas.Length - 2)] | ForEach-Object { Mostrar-Evento $_ } }
  $pos = $r.fim - $utf8.GetByteCount($resto)
}

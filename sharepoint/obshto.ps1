# Общи функции на двата скрипта. Не се пуска само.
$ErrorActionPreference = 'Stop'
$Koren = Split-Path $PSScriptRoot -Parent
$FaylKlyuchove = Join-Path $Koren '.dev.vars'

function Convert-KamJson($x) {
  # Само ASCII, за да не зависи кирилицата от кодирането на PowerShell 5.1.
  $j = ConvertTo-Json -InputObject $x -Depth 20 -Compress
  [regex]::Replace($j, '[^\x00-\x7F]', { param($m) '\u{0:x4}' -f [int][char]$m.Value })
}
function Invoke-Graf([string]$Metod, [string]$Pat, $Telo) {
  $p = @{ Method = $Metod; Uri = "https://graph.microsoft.com/$Pat"; OutputType = 'PSObject' }
  if ($null -ne $Telo) { $p.Body = Convert-KamJson $Telo; $p.ContentType = 'application/json' }
  Invoke-MgGraphRequest @p
}
function Read-Klyuchove {
  $k = [ordered]@{}
  if (Test-Path $FaylKlyuchove) {
    foreach ($red in [IO.File]::ReadAllLines($FaylKlyuchove)) { if ($red -match '^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$') { $k[$Matches[1]] = $Matches[2] } }
  }
  $k
}
function Connect-Organizatsiya([string[]]$Prava) {
  if (-not (Get-Command Connect-MgGraph -ErrorAction SilentlyContinue)) { throw 'Липсва модул. Пуснете: Install-Module Microsoft.Graph.Authentication -Scope CurrentUser' }
  # Вече влязла сесия се ползва само ако организацията е посочена предварително с номера си.
  $gotova = $env:BULVHOD_ORG -and (Get-MgContext)
  if (-not $gotova) { Connect-MgGraph -Scopes $Prava -NoWelcome -ContextScope Process }
  $org = (Invoke-Graf GET 'v1.0/organization?$select=id,displayName').value[0]
  $akaunt = (Get-MgContext).Account
  if (-not $akaunt) { $akaunt = (Invoke-Graf GET 'v1.0/me?$select=userPrincipalName').userPrincipalName }
  Write-Host "Организация: $($org.displayName)"
  Write-Host "Влезли сте като: $akaunt"
  if ($gotova) { if ($org.id -ne $env:BULVHOD_ORG) { throw 'Това не е посочената организация. Нищо не е променено.' } }
  elseif ((Read-Host 'Това ли е организацията на БУЛАДМИН? Напишете да') -ne 'да') { throw 'Спряно. Нищо не е променено.' }
  [pscustomobject]@{ Id = $org.id; Akaunt = $akaunt }
}

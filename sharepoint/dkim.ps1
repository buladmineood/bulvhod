<#
Пуска се от администратор на Exchange, след като домейнът е добавен в Microsoft 365.
Включва DKIM подписа с домейна на платформата. Дотогава Microsoft подписва писмата с резервния *.onmicrosoft.com.
Ако записите в DNS липсват или са други, показва верните и не променя нищо. После се пуска пак.
#>
param([string]$Domeyn = 'bulvhod.eu')
. (Join-Path $PSScriptRoot 'obshto.ps1')
$k = Read-Klyuchove
if (-not (Get-Command Connect-ExchangeOnline -ErrorAction SilentlyContinue)) { throw 'Липсва модул. Пуснете: Install-Module ExchangeOnlineManagement -Scope CurrentUser' }
if (-not (Get-ConnectionInformation)) { Connect-ExchangeOnline -ShowBanner:$false -DisableWAM }
if ("$((Get-ConnectionInformation | Select-Object -First 1).TenantID)" -ne $k.SP_TENANT) { throw 'Влезли сте в друга организация. Нищо не е променено.' }

# При липсващ домейн -Identity връща празен обект, затова се търси в списъка.
function Get-Podpis { Get-DkimSigningConfig | Where-Object { $_.Domain -eq $Domeyn } | Select-Object -First 1 }
$d = Get-Podpis
if (-not $d) {
  $null = New-DkimSigningConfig -DomainName $Domeyn -KeySize 2048 -Enabled $false -ErrorAction Stop
  # Новите ключове се виждат след малко.
  for ($i = 1; -not $d.Selector1CNAME; $i++) {
    if ($i -gt 18) { throw 'Ключовете още не се виждат в Exchange. Пуснете скрипта пак след 15 минути.' }
    Start-Sleep 5
    $d = Get-Podpis
  }
  Write-Host "Създадени са ключове за $Domeyn."
}
Write-Host "Подпис с ${Domeyn}: включен $($d.Enabled), състояние $($d.Status)"

$gotovo = $true
foreach ($n in 1, 2) {
  $ime = "selector$n._domainkey.$Domeyn"; $vyarno = "$($d."Selector${n}CNAME")".TrimEnd('.')
  $ima = "$((Resolve-DnsName -Name $ime -Type CNAME -Server 1.1.1.1 -ErrorAction SilentlyContinue | Where-Object { $_.Type -eq 'CNAME' } | Select-Object -First 1).NameHost)".TrimEnd('.')
  if ($vyarno -and $ima -eq $vyarno) { Write-Host "DNS е верен: $ime" } else { $gotovo = $false; Write-Host "DNS за поправка: CNAME $ime`n  сега: $ima`n  трябва: $vyarno" }
}
if (-not $gotovo) { Write-Host 'Подписът не е включен. Поправете DNS и пуснете скрипта пак.'; exit 2 }
if (-not $d.Enabled) { Set-DkimSigningConfig -Identity $Domeyn -Enabled $true -ErrorAction Stop }
$d = Get-Podpis
if (-not $d.Enabled) { throw "Microsoft още не приема записите: $($d.Status). Пуснете скрипта пак след час." }
Write-Host "Готово. Писмата от $Domeyn се подписват с $Domeyn. Състояние: $($d.Status)"

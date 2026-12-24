<#
Пуска се веднъж, след nastroy.ps1, от администратор на Exchange.
Прави споделената кутия, от която излизат кодовете за вход, и дава на приложението право да праща само от нея.
Споделената кутия не иска лиценз. Правото влиза в сила до 2 часа.
#>
param([string]$Kutiya = 'vhod@bulvhod.eu')
. (Join-Path $PSScriptRoot 'obshto.ps1')
$k = Read-Klyuchove
if (-not $k.SP_KLIENT) { throw 'Първо пуснете sharepoint\nastroy.ps1.' }
if (-not (Get-Command Connect-ExchangeOnline -ErrorAction SilentlyContinue)) { throw 'Липсва модул. Пуснете: Install-Module ExchangeOnlineManagement -Scope CurrentUser' }

# Номерът на приложението в организацията идва от собствения му ключ.
$t = (Invoke-RestMethod -Method Post -Uri "https://login.microsoftonline.com/$($k.SP_TENANT)/oauth2/v2.0/token" -Body @{ client_id = $k.SP_KLIENT; client_secret = $k.SP_TAYNA; scope = 'https://graph.microsoft.com/.default'; grant_type = 'client_credentials' }).access_token
$sredata = $t.Split('.')[1].Replace('-', '+').Replace('_', '/'); $sredata += '=' * ((4 - $sredata.Length % 4) % 4)
$obekt = ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($sredata)) | ConvertFrom-Json).oid

if (-not (Get-ConnectionInformation)) { Connect-ExchangeOnline -ShowBanner:$false }
if ("$((Get-ConnectionInformation | Select-Object -First 1).TenantID)" -ne $k.SP_TENANT) { throw 'Влезли сте в друга организация. Нищо не е променено.' }

$IME = 'БулВход'; $OBHVAT = 'БулВход, кутия за кодове'; $ROLYA = 'Application Mail.Send'
$ima = Get-Recipient -Identity $Kutiya -ErrorAction SilentlyContinue
if ($ima -and ($ima.RecipientTypeDetails -ne 'SharedMailbox' -or $ima.DisplayName -ne $IME)) { throw "Адресът $Kutiya вече се ползва от $($ima.DisplayName). Изберете друг с -Kutiya и го сменете в src/pisma.js." }
if (-not $ima) {
  $null = New-Mailbox -Shared -Name 'bulvhod-kodove' -DisplayName $IME -Alias 'bulvhod-kodove' -PrimarySmtpAddress $Kutiya
  Write-Host "Създадена е споделената кутия $Kutiya."
}
$kutiyata = $null
for ($i = 1; -not $kutiyata; $i++) { $kutiyata = Get-Mailbox -Identity $Kutiya -ErrorAction SilentlyContinue; if (-not $kutiyata) { if ($i -ge 12) { throw 'Кутията още се създава. Пуснете скрипта пак след малко.' }; Start-Sleep 5 } }

if (-not (Get-ServicePrincipal -Identity $obekt -ErrorAction SilentlyContinue)) { $null = New-ServicePrincipal -AppId $k.SP_KLIENT -ObjectId $obekt -DisplayName 'БулВход, данни' }
if (-not (Get-ManagementScope -Identity $OBHVAT -ErrorAction SilentlyContinue)) { $null = New-ManagementScope -Name $OBHVAT -RecipientRestrictionFilter "ExchangeGuid -eq '$($kutiyata.ExchangeGuid)'" }
$dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA })) { $null = New-ManagementRoleAssignment -App $obekt -Role $ROLYA -CustomResourceScope $OBHVAT }

# Проверка: правото е за тази кутия и за никоя друга.
$dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA -and "$($_.InScope)" -eq 'True' })) { throw 'Правото не важи за кутията.' }
$druga = Get-Mailbox -ResultSize 5 -WarningAction SilentlyContinue | Where-Object { $_.ExchangeGuid -ne $kutiyata.ExchangeGuid } | Select-Object -First 1
if ($druga -and (Test-ServicePrincipalAuthorization -Identity $obekt -Resource $druga.PrimarySmtpAddress | Where-Object { "$($_.InScope)" -eq 'True' })) { throw 'Правото важи и за чужда кутия. Проверете обхвата в Exchange.' }
Write-Host "Готово. Приложението може да праща само от $Kutiya."

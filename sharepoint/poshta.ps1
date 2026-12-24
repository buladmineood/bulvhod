<#
Пуска се веднъж, след nastroy.ps1, от администратор на Exchange.
Дава на приложението право да праща само от кутията на платформата. Ако я няма, прави споделена, която не иска
лиценз. При друга кутия правото се мести към нея. Промяната влиза в сила до 2 часа.
#>
param([string]$Kutiya = 'no-reply@bulvhod.eu')
. (Join-Path $PSScriptRoot 'obshto.ps1')
$k = Read-Klyuchove
if (-not $k.SP_KLIENT -or -not $k.SP_OBEKT) { throw 'Първо пуснете sharepoint\nastroy.ps1.' }
if (-not (Get-Command Connect-ExchangeOnline -ErrorAction SilentlyContinue)) { throw 'Липсва модул. Пуснете: Install-Module ExchangeOnlineManagement -Scope CurrentUser' }

$obekt = $k.SP_OBEKT

if (-not (Get-ConnectionInformation)) { Connect-ExchangeOnline -ShowBanner:$false }
if ("$((Get-ConnectionInformation | Select-Object -First 1).TenantID)" -ne $k.SP_TENANT) { throw 'Влезли сте в друга организация. Нищо не е променено.' }

$IME = 'БулВход'; $OBHVAT = 'БулВход, кутия за кодове'; $ROLYA = 'Application Mail.Send'
$ima = Get-Recipient -Identity $Kutiya -ErrorAction SilentlyContinue
if ($ima -and ($ima.RecipientTypeDetails -notin 'SharedMailbox', 'UserMailbox' -or "$($ima.PrimarySmtpAddress)" -ne $Kutiya)) { throw "Адресът $Kutiya не е отделна кутия, а е на „$($ima.DisplayName)“ ($($ima.RecipientTypeDetails)). Изберете друг с -Kutiya и го сменете в cloudflare.config.ts." }
if ($ima) { Write-Host "Ползва се кутията $Kutiya, „$($ima.DisplayName)“ ($($ima.RecipientTypeDetails))." }
if (-not $ima) {
  $null = New-Mailbox -Shared -Name 'bulvhod-no-reply' -DisplayName $IME -Alias 'bulvhod-no-reply' -PrimarySmtpAddress $Kutiya
  Write-Host "Създадена е споделената кутия $Kutiya."
}
$kutiyata = $null
for ($i = 1; -not $kutiyata; $i++) { $kutiyata = Get-Mailbox -Identity $Kutiya -ErrorAction SilentlyContinue; if (-not $kutiyata) { if ($i -ge 12) { throw 'Кутията още се създава. Пуснете скрипта пак след малко.' }; Start-Sleep 5 } }

if (-not (Get-ServicePrincipal -Identity $obekt -ErrorAction SilentlyContinue)) { $null = New-ServicePrincipal -AppId $k.SP_KLIENT -ObjectId $obekt -DisplayName 'БулВход, данни' }
$filtar = "ExchangeGuid -eq '$($kutiyata.ExchangeGuid)'"
if (Get-ManagementScope -Identity $OBHVAT -ErrorAction SilentlyContinue) { Set-ManagementScope -Identity $OBHVAT -RecipientRestrictionFilter $filtar } else { $null = New-ManagementScope -Name $OBHVAT -RecipientRestrictionFilter $filtar }
$dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA })) { $null = New-ManagementRoleAssignment -App $obekt -Role $ROLYA -CustomResourceScope $OBHVAT }

# Проверка: правото е за тази кутия и за никоя друга.
$dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA -and "$($_.InScope)" -eq 'True' })) { throw 'Правото не важи за кутията.' }
$druga = Get-Mailbox -ResultSize 5 -WarningAction SilentlyContinue | Where-Object { $_.ExchangeGuid -ne $kutiyata.ExchangeGuid } | Select-Object -First 1
if ($druga -and (Test-ServicePrincipalAuthorization -Identity $obekt -Resource $druga.PrimarySmtpAddress | Where-Object { "$($_.InScope)" -eq 'True' })) { throw 'Правото важи и за чужда кутия. Проверете обхвата в Exchange.' }
Write-Host "Готово. Приложението може да праща само от $Kutiya."

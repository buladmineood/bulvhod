<#
Пуска се веднъж, след nastroy.ps1, от администратор на Microsoft 365.
Създава приложението „БулВход“, през което хората влизат с профила си в Microsoft, служебен или личен.
То няма право да чете нищо: получава само името и имейла на човека, който влиза.
#>
param([int]$Mesetsi = 12, [string]$Adres = 'https://www.bulvhod.eu', [switch]$Nov,
  # Отпечатъците (SHA-1, base64) на ключовете, с които е подписано приложението за Android. След качване в Google Play се добавя и техният.
  [string[]]$Android = @('PR/dDeoDLNc2Mg4oKwjBG8JuhOQ='))
. (Join-Path $PSScriptRoot 'obshto.ps1')
$org = Connect-Organizatsiya @('Application.ReadWrite.All', 'Organization.Read.All')
$k = Read-Klyuchove
if ($k.SP_TENANT -ne $org.Id) { throw 'Първо пуснете sharepoint\nastroy.ps1 в същата организация.' }

$IME = 'БулВход'
$danni = @{
  displayName = $IME; signInAudience = 'AzureADandPersonalMicrosoftAccount'
  api = @{ requestedAccessTokenVersion = 2 }
  web = @{ homePageUrl = $Adres; redirectUris = @("$Adres/api/oauth/microsoft/obratno", 'http://localhost:5173/api/oauth/microsoft/obratno') }
  publicClient = @{ redirectUris = @($Android | ForEach-Object { "msauth://eu.bulvhod.app/$([Uri]::EscapeDataString($_))" }) }
}
$app = $null
if ($k.MS_KLIENT) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=appId eq '$($k.MS_KLIENT)'").value | Select-Object -First 1 }
if (-not $app) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=displayName eq '$([Uri]::EscapeDataString($IME))'").value | Where-Object { @($_.web.redirectUris) -contains $danni.web.redirectUris[0] } | Select-Object -First 1 } # от прекъснато пускане
if ($app) { $null = Invoke-Graf PATCH "v1.0/applications/$($app.id)" $danni } else { $app = Invoke-Graf POST 'v1.0/applications' $danni; Write-Host "Създадено е приложението $IME." }

# Знакът, че имейлът е на проверен домейн. Без него платформата иска еднократен код при първото влизане.
try { $null = Invoke-Graf PATCH "v1.0/applications/$($app.id)" @{ optionalClaims = @{ idToken = @(@{ name = 'email' }, @{ name = 'xms_edov' }) } } } catch { Write-Host 'Знакът за проверен домейн не е приет. Служебните профили ще потвърждават имейла си с код веднъж.' }

if ($Nov -or -not $k.MS_KLYUCH -or $k.MS_KLIENT -ne $app.appId -or -not (Test-Sertifikat $app.id)) {
  $kray = (Get-Date).ToUniversalTime().AddMonths($Mesetsi)
  $sert = New-Sertifikat $kray
  for ($i = 1; ; $i++) { try { Add-Sertifikat $app.id $sert; break } catch { if ($i -ge 6) { throw }; Start-Sleep 5 } }
  $k['MS_KLIENT'] = $app.appId; $k['MS_KLYUCH'] = $sert.Lichen; $k['MS_SERTIFIKAT'] = $sert.Otpechatak
  Save-Klyuchove $k
  Write-Host "Нов сертификат до $($kray.ToString('dd.MM.yyyy'))."
}
Write-Host 'Готово. Входът с Microsoft се включва при следващото публикуване.'

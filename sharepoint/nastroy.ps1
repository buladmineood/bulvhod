<#
Пуска се от администратор на Microsoft 365. Може да се повтори: готовото се прескача.
Създава приложението „БулВход, данни“ с две права. Sites.Selected само по себе си не дава достъп до нито
един сайт. Sites.Create.All му позволява да създава сайтове и му дава достъп само до създадените от него.
Нов сертификат се прави, ако сегашният изтича до 60 дни или с -Nov.
Ключовете се записват в .dev.vars, който не влиза в репото. Не се показват на екрана.
#>
param([int]$Mesetsi = 12, [switch]$Nov)
. (Join-Path $PSScriptRoot 'obshto.ps1')
$org = Connect-Organizatsiya @('Application.ReadWrite.All', 'AppRoleAssignment.ReadWrite.All', 'Organization.Read.All', 'Sites.Read.All')

$IME = 'БулВход, данни'
$GRAPH_ID = '00000003-0000-0000-c000-000000000000'
$graph = (Invoke-Graf GET "v1.0/servicePrincipals?`$filter=appId eq '$GRAPH_ID'&`$select=id,appRoles").value[0]
$prava = @($graph.appRoles | Where-Object { $_.value -in 'Sites.Selected', 'Sites.Create.All' })
if ($prava.Count -ne 2) { throw 'Microsoft Graph не предлага очакваните права.' }
$nuzhni = @(@{ resourceAppId = $GRAPH_ID; resourceAccess = @($prava | ForEach-Object { @{ id = $_.id; type = 'Role' } }) })

$k = Read-Klyuchove
$app = $null
if ($k.SP_KLIENT -and $k.SP_TENANT -eq $org.Id) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=appId eq '$($k.SP_KLIENT)'").value | Select-Object -First 1 }
if (-not $app) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=displayName eq '$([Uri]::EscapeDataString($IME))'").value | Select-Object -First 1 } # от прекъснато пускане
if (-not $app) {
  $app = Invoke-Graf POST 'v1.0/applications' @{
    displayName = $IME; signInAudience = 'AzureADMyOrg'
    requiredResourceAccess = $nuzhni
  }
  Write-Host "Създадено е приложението $IME."
} else { $null = Invoke-Graf PATCH "v1.0/applications/$($app.id)" @{ requiredResourceAccess = $nuzhni } }
$sp = (Invoke-Graf GET "v1.0/servicePrincipals?`$filter=appId eq '$($app.appId)'").value | Select-Object -First 1
if (-not $sp) {
  for ($i = 1; -not $sp; $i++) { try { $sp = Invoke-Graf POST 'v1.0/servicePrincipals' @{ appId = $app.appId } } catch { if ($i -ge 6) { throw }; Start-Sleep 5 } }
}
$dadeni = @((Invoke-Graf GET "v1.0/servicePrincipals/$($sp.id)/appRoleAssignments").value)
foreach ($pravo in $prava) {
  if ($dadeni | Where-Object { $_.appRoleId -eq $pravo.id }) { continue }
  for ($i = 1; ; $i++) {
    try { $null = Invoke-Graf POST "v1.0/servicePrincipals/$($sp.id)/appRoleAssignments" @{ principalId = $sp.id; resourceId = $graph.id; appRoleId = $pravo.id }; break }
    catch { if ($i -ge 6) { throw }; Start-Sleep 5 }
  }
  Write-Host "Одобрено е правото $($pravo.value)."
}
if ($Nov -or -not $k.SP_KLYUCH -or $k.SP_KLIENT -ne $app.appId -or -not (Test-Sertifikat $app.id)) {
  $kray = (Get-Date).ToUniversalTime().AddMonths($Mesetsi)
  $sert = New-Sertifikat $kray
  Add-Sertifikat $app.id $sert
  $k['SP_KLYUCH'] = $sert.Lichen; $k['SP_SERTIFIKAT'] = $sert.Otpechatak
  Write-Host "Нов сертификат до $($kray.ToString('dd.MM.yyyy'))."
}
$k['SP_TENANT'] = $org.Id; $k['SP_KLIENT'] = $app.appId
$k['SP_DOMEYN'] = (Invoke-Graf GET 'v1.0/sites/root?$select=siteCollection').siteCollection.hostname
$k['SP_SOBSTVENIK'] = $org.Akaunt # собственик на новите сайтове
$k['SP_OBEKT'] = $sp.id # ползва го само poshta.ps1
if (-not $k['ADMIN_KLYUCH']) {
  $b = New-Object byte[] 32
  $gen = [Security.Cryptography.RandomNumberGenerator]::Create(); $gen.GetBytes($b); $gen.Dispose()
  $k['ADMIN_KLYUCH'] = -join ($b | ForEach-Object { $_.ToString('x2') })
}
Save-Klyuchove $k
Write-Host 'Готово. Ключовете са в .dev.vars. Рестартирайте npm run dev.'
Write-Host 'Следва: .\sharepoint\nov-vhod.ps1 -Id primer -Proba'

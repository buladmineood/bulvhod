<#
Пуска се веднъж, от администратор на Microsoft 365.
Създава приложението „БулВход, данни“ с едно право: Sites.Selected. То само по себе си не дава достъп
до нито един сайт; достъпът се дава сайт по сайт от nov-vhod.ps1.
Ключовете се записват в .dev.vars, който не влиза в репото. Не се показват на екрана.
#>
param([int]$Mesetsi = 12)
. (Join-Path $PSScriptRoot 'obshto.ps1')
$org = Connect-Organizatsiya @('Application.ReadWrite.All', 'AppRoleAssignment.ReadWrite.All', 'Organization.Read.All')

$IME = 'БулВход, данни'
$GRAPH_ID = '00000003-0000-0000-c000-000000000000'
$graph = (Invoke-Graf GET "v1.0/servicePrincipals?`$filter=appId eq '$GRAPH_ID'&`$select=id,appRoles").value[0]
$pravo = $graph.appRoles | Where-Object { $_.value -eq 'Sites.Selected' }

$k = Read-Klyuchove
$app = $null
if ($k.SP_KLIENT -and $k.SP_TENANT -eq $org.Id) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=appId eq '$($k.SP_KLIENT)'").value | Select-Object -First 1 }
if (-not $app) {
  $app = Invoke-Graf POST 'v1.0/applications' @{
    displayName = $IME; signInAudience = 'AzureADMyOrg'
    requiredResourceAccess = @(@{ resourceAppId = $GRAPH_ID; resourceAccess = @(@{ id = $pravo.id; type = 'Role' }) })
  }
  Write-Host "Създадено е приложението $IME."
}
$sp = (Invoke-Graf GET "v1.0/servicePrincipals?`$filter=appId eq '$($app.appId)'").value | Select-Object -First 1
if (-not $sp) {
  for ($i = 1; -not $sp; $i++) { try { $sp = Invoke-Graf POST 'v1.0/servicePrincipals' @{ appId = $app.appId } } catch { if ($i -ge 6) { throw }; Start-Sleep 5 } }
}
$dadeni = @((Invoke-Graf GET "v1.0/servicePrincipals/$($sp.id)/appRoleAssignments").value)
if (-not ($dadeni | Where-Object { $_.appRoleId -eq $pravo.id })) {
  for ($i = 1; ; $i++) {
    try { $null = Invoke-Graf POST "v1.0/servicePrincipals/$($sp.id)/appRoleAssignments" @{ principalId = $sp.id; resourceId = $graph.id; appRoleId = $pravo.id }; break }
    catch { if ($i -ge 6) { throw }; Start-Sleep 5 }
  }
  Write-Host 'Одобрено е правото Sites.Selected.'
}
$kray = (Get-Date).ToUniversalTime().AddMonths($Mesetsi)
$tayna = Invoke-Graf POST "v1.0/applications/$($app.id)/addPassword" @{ passwordCredential = @{ displayName = 'Cloudflare'; endDateTime = $kray.ToString('yyyy-MM-ddTHH:mm:ssZ') } }

$k['SP_TENANT'] = $org.Id; $k['SP_KLIENT'] = $app.appId; $k['SP_TAYNA'] = $tayna.secretText
if (-not $k['ADMIN_KLYUCH']) {
  $b = New-Object byte[] 32
  $gen = [Security.Cryptography.RandomNumberGenerator]::Create(); $gen.GetBytes($b); $gen.Dispose()
  $k['ADMIN_KLYUCH'] = -join ($b | ForEach-Object { $_.ToString('x2') })
}
[IO.File]::WriteAllLines($FaylKlyuchove, [string[]]($k.Keys | ForEach-Object { "$_=""$($k[$_])""" }))
Write-Host "Готово. Ключовете са в .dev.vars и важат до $($kray.ToString('dd.MM.yyyy')). Рестартирайте npm run dev."
Write-Host 'Следва: .\sharepoint\nov-vhod.ps1 -Id primer -Proba'

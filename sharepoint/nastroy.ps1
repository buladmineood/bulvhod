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
if (-not $app) { $app = (Invoke-Graf GET "v1.0/applications?`$filter=displayName eq '$([Uri]::EscapeDataString($IME))'").value | Select-Object -First 1 } # от прекъснато пускане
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
# Сертификат вместо парола. Личният ключ остава в .dev.vars, в Microsoft отива само явната част.
$cng = 'System.Security.Cryptography'
$p = New-Object "$cng.CngKeyCreationParameters"; $p.ExportPolicy = 'AllowPlaintextExport'
$p.Parameters.Add((New-Object "$cng.CngProperty" 'Length', ([BitConverter]::GetBytes(2048)), 'None'))
$rsa = New-Object "$cng.RSACng" ([Security.Cryptography.CngKey]::Create([Security.Cryptography.CngAlgorithm]::Rsa, [NullString]::Value, $p))
$iskane = New-Object "$cng.X509Certificates.CertificateRequest" 'CN=bulvhod', $rsa, ([Security.Cryptography.HashAlgorithmName]::SHA256), ([Security.Cryptography.RSASignaturePadding]::Pkcs1)
$sert = $iskane.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5), [DateTimeOffset]$kray)
$lichen = [Convert]::ToBase64String($rsa.Key.Export([Security.Cryptography.CngKeyBlobFormat]::Pkcs8PrivateBlob))
$sha = [Security.Cryptography.SHA256]::Create()
$otpechatak = [Convert]::ToBase64String($sha.ComputeHash($sert.RawData)).TrimEnd('=').Replace('+', '-').Replace('/', '_')
# Старият сертификат остава, докато изтече, за да не спре публикуваната версия при подновяване.
$stari = @((Invoke-Graf GET "v1.0/applications/$($app.id)?`$select=keyCredentials").keyCredentials | Where-Object { $_ -and [datetime]$_.endDateTime -gt (Get-Date) })
$null = Invoke-Graf PATCH "v1.0/applications/$($app.id)" @{ keyCredentials = @($stari) + @(@{ type = 'AsymmetricX509Cert'; usage = 'Verify'; displayName = 'Cloudflare'; key = [Convert]::ToBase64String($sert.RawData) }) }

$k['SP_TENANT'] = $org.Id; $k['SP_KLIENT'] = $app.appId; $k['SP_KLYUCH'] = $lichen; $k['SP_SERTIFIKAT'] = $otpechatak
$k['SP_OBEKT'] = $sp.id # ползва го само poshta.ps1
if (-not $k['ADMIN_KLYUCH']) {
  $b = New-Object byte[] 32
  $gen = [Security.Cryptography.RandomNumberGenerator]::Create(); $gen.GetBytes($b); $gen.Dispose()
  $k['ADMIN_KLYUCH'] = -join ($b | ForEach-Object { $_.ToString('x2') })
}
[IO.File]::WriteAllLines($FaylKlyuchove, [string[]]($k.Keys | ForEach-Object { "$_=""$($k[$_])""" }))
Write-Host "Готово. Ключовете са в .dev.vars и важат до $($kray.ToString('dd.MM.yyyy')). Рестартирайте npm run dev."
Write-Host 'Следва: .\sharepoint\nov-vhod.ps1 -Id primer -Proba'

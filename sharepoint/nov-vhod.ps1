<#
Нова етажна собственост от администратор, по файл. Регистрираните от сайта получават сайта си сами.
Прави отделен сайт в SharePoint със списъците на БулВход, дава на приложението
право само за него и започва входа в платформата. Може да се пусне повторно: готовите стъпки се прескачат.

  .\sharepoint\nov-vhod.ps1 -Id primer -Proba                                  измислените данни, за проба
  .\sharepoint\nov-vhod.ps1 -Id primerna-5b -Danni vhodove\primerna-5b.json    истински вход
  ... -SaytUrl https://....sharepoint.com/sites/...                            сайт, който вече сте направили
#>
param(
  [Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]{2,40}$')][string]$Id,
  [string]$Danni, [switch]$Proba, [string]$SaytUrl, [string]$Platforma = 'http://localhost:5173'
)
. (Join-Path $PSScriptRoot 'obshto.ps1')
if ([bool]$Danni -eq [bool]$Proba) { throw 'Посочете или -Danni с файл, или -Proba.' }
if ($Proba -and $Id -ne 'primer') { throw 'Пробата е само за вход с име primer.' }
$k = Read-Klyuchove
if (-not $k.SP_KLIENT -or -not $k.ADMIN_KLYUCH) { throw 'Първо пуснете sharepoint\nastroy.ps1.' }
$opis = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'spisatsi.json')) | ConvertFrom-Json
if ($Proba) { $ime = 'БулВход, примерен вход'; $telo = @{ id = $Id; primer = $true } }
else {
  $d = [IO.File]::ReadAllText((Resolve-Path $Danni)) | ConvertFrom-Json
  $ime = "БулВход, $($d.es.ime)"; $telo = @{ id = $Id; danni = $d }
}
$org = Connect-Organizatsiya @('Sites.FullControl.All', 'Organization.Read.All')
if ($org.Id -ne $k.SP_TENANT) { throw 'Приложението е настроено за друга организация.' }

# ---- сайтът
$domeyn = (Invoke-Graf GET 'v1.0/sites/root?$select=siteCollection').siteCollection.hostname
if (-not $SaytUrl) { $SaytUrl = "https://$domeyn/sites/bulvhod-$Id" }
$u = [Uri]$SaytUrl
if ($u.Host -ne $domeyn) { throw "Сайтът трябва да е в $domeyn." }
function Find-Sayt {
  try { Invoke-Graf GET "v1.0/sites/$($u.Host):$($u.AbsolutePath.TrimEnd('/'))?`$select=id,webUrl" }
  catch { if ("$_ $($_.ErrorDetails)" -match '404|NotFound|itemNotFound') { $null } else { throw } }
}
$sayt = Find-Sayt
if (-not $sayt) {
  Write-Host "Създава се $SaytUrl"
  try {
    $null = Invoke-Graf POST 'beta/sites' @{ name = $ime; webUrl = $SaytUrl; locale = 'bg-BG'; template = 'sts'; shareByEmailEnabled = $false; description = 'Данни на етажната собственост. Води се от БулВход.'; ownerIdentityToResolve = @{ email = $org.Akaunt } }
  } catch { throw "Сайтът не беше създаден: $_. Направете го ръчно от центъра за администриране на SharePoint (екипен сайт без група) и пуснете скрипта пак с -SaytUrl." }
  for ($i = 0; -not $sayt; $i++) { if ($i -ge 36) { throw 'Сайтът още се създава. Пуснете скрипта пак след няколко минути.' }; Start-Sleep 5; $sayt = Find-Sayt }
}

# ---- списъците
$ima = @((Invoke-Graf GET "v1.0/sites/$($sayt.id)/lists?`$select=id,displayName&`$top=200").value | ForEach-Object { $_.displayName })
foreach ($s in $opis.spisatsi) {
  if ($ima -contains $s.ime) { continue }
  $koloni = @(foreach ($c in $opis.obshti) {
    $x = @{ name = $c.name; displayName = $c.ime }
    if ($c.vid -eq 'note') { $x.text = @{ allowMultipleLines = $true; textType = 'plain'; linesForEditing = 6 } } else { $x[$c.vid] = @{} }
    if ($c.unikalna) { $x.indexed = $true; $x.enforceUniqueValues = $true; $x.required = $true }
    $x
  }) + @(foreach ($c in $s.koloni) {
    $x = @{ name = $c[0]; displayName = $c[1]; $c[2] = @{} }
    if ($c.Count -gt 3) { $x.indexed = $true }
    $x
  })
  $null = Invoke-Graf POST "v1.0/sites/$($sayt.id)/lists" @{ displayName = $s.ime; list = @{ template = 'genericList' }; columns = $koloni }
  Write-Host "  списък: $($s.ime)"
}

# ---- правото на приложението, само за този сайт
$prava = @((Invoke-Graf GET "v1.0/sites/$($sayt.id)/permissions").value)
if (-not ($prava | Where-Object { (ConvertTo-Json $_ -Depth 10) -match [regex]::Escape($k.SP_KLIENT) })) {
  $null = Invoke-Graf POST "v1.0/sites/$($sayt.id)/permissions" @{ roles = @('write'); grantedToIdentities = @(@{ application = @{ id = $k.SP_KLIENT; displayName = 'БулВход, данни' } }) }
  Write-Host 'Приложението има право да пише само в този сайт.'
}

# ---- входът в платформата
$telo.sayt = $sayt.id
for ($i = 1; ; $i++) {
  try {
    $r = Invoke-RestMethod -Method Post -Uri "$Platforma/api/admin/vhod" -Headers @{ Authorization = "Bearer $($k.ADMIN_KLYUCH)" } -ContentType 'application/json' -Body (Convert-KamJson $telo)
    break
  } catch {
    $otg = $_.Exception.Response
    if (-not $otg) { throw "Платформата на $Platforma не отговаря. Пуснете npm run dev и опитайте пак." }
    $kod = [int]$otg.StatusCode
    $chetets = New-Object IO.StreamReader($otg.GetResponseStream(), [Text.Encoding]::UTF8)
    try { $greshka = ($chetets.ReadToEnd() | ConvertFrom-Json).greshka } catch { $greshka = '' }
    if ($kod -ne 503 -or $i -ge 6) { throw "Входът не започна ($kod): $greshka" }
    Write-Host '  правото още не е влязло в сила, нов опит след 10 секунди'
    Start-Sleep 10
  }
}
if ($r.nov) { Write-Host "Входът е започнат: $($sayt.webUrl)" } else { Write-Host "В сайта вече има вход. Свързан е, без да се променя: $($sayt.webUrl)" }
if ($r.chakat) { Write-Host "$($r.chakat) реда още се прехвърлят. Ще стане само." }

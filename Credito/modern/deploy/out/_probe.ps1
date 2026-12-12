$ErrorActionPreference = 'Stop'
$base = 'https://credito-personal.sulcaparedescristian.workers.dev'
$html = curl.exe -sL $base
$assets = [regex]::Matches($html, '/assets/[^"\s]+\.js') | ForEach-Object { $_.Value } | Select-Object -Unique
Write-Output "index assets:"
$assets
$dir = 'D:\Ebers\GitHub\Credito\modern\deploy\out\probe-assets'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
foreach ($a in $assets) {
  $name = Split-Path $a -Leaf
  curl.exe -sL "$base$a" -o (Join-Path $dir $name)
}
# Also follow import from index stub
$idx = Get-Content (Join-Path $dir (Split-Path $assets[0] -Leaf)) -Raw
$imports = [regex]::Matches($idx, './([^"\s]+\.js)') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique
Write-Output "imports:"
$imports
foreach ($imp in $imports) {
  curl.exe -sL "$base/assets/$imp" -o (Join-Path $dir $imp)
}
Get-ChildItem $dir | Format-Table Name, Length
Write-Output '--- matches ---'
Get-ChildItem $dir -Filter *.js | ForEach-Object {
  $hits = Select-String -Path $_.FullName -Pattern 'roles-disponibles|roles-asignacion|api-credito-ocr' -SimpleMatch
  if ($hits) {
    Write-Output $_.Name
    $hits | Select-Object -First 5 | ForEach-Object { $_.Line.Substring([Math]::Max(0, $_.Matches[0].Index - 20), [Math]::Min(80, $_.Line.Length)) }
  }
}

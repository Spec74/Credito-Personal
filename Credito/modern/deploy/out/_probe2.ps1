$ErrorActionPreference = 'Stop'
$dir = 'D:\Ebers\GitHub\Credito\modern\deploy\out\probe-assets'
$base = 'https://credito-personal.sulcaparedescristian.workers.dev'
# Collect chunk names referenced in already-downloaded JS
$refs = @()
Get-ChildItem $dir -Filter *.js | ForEach-Object {
  $c = Get-Content $_.FullName -Raw
  $refs += [regex]::Matches($c, '[A-Za-z0-9_-]+\-[A-Za-z0-9_-]+\.js') | ForEach-Object { $_.Value }
}
$refs = $refs | Select-Object -Unique
Write-Output "referenced chunks: $($refs.Count)"
foreach ($r in $refs) {
  $path = Join-Path $dir $r
  if (-not (Test-Path $path)) {
    curl.exe -sL "$base/assets/$r" -o $path
  }
}
Write-Output "total files: $((Get-ChildItem $dir -Filter *.js).Count)"
Write-Output '--- pattern hits ---'
Get-ChildItem $dir -Filter *.js | ForEach-Object {
  $text = Get-Content $_.FullName -Raw
  foreach ($p in @('roles-disponibles', 'roles-asignacion', 'Sin roles disponibles', 'Nuevo usuario', 'api-credito-ocr', 'usuarios/roles')) {
    if ($text.Contains($p)) {
      Write-Output "$($_.Name) :: $p"
    }
  }
}

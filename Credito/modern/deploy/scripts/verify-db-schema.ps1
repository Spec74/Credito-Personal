<#
.SYNOPSIS
    Verifica que una base (p. ej. la copia de pruebas en Azure) tenga el mismo esquema que db/schema.

.DESCRIPTION
    Exporta el esquema de la base indicada a una carpeta temporal con export-db-schema.ps1 y lo
    compara archivo por archivo con el snapshot versionado. Informa objetos que FALTAN en la base
    (un script de deploy no se aplicó), objetos que DIFIEREN (cuerpo/columnas/índices distintos)
    y objetos EXTRA. Solo lee la base; no modifica nada. No imprime la cadena de conexión.
    Código de salida: 0 = igual, 1 = hay diferencias.

.PARAMETER ConnectionString
    Cadena de conexión de la base a verificar (o -EnvFile con CREDITO_DB_CONNECTION_STRING).

.EXAMPLE
    ./verify-db-schema.ps1 -ConnectionString "Server=...;Database=CREDITO_PREPROD;User Id=...;Password=...;Encrypt=True;"
    # Si faltan objetos: ./apply-production-deltas.ps1 -ConnectionString "..." y volver a verificar.
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [string]$EnvFile,
    [string]$ReferencePath
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$modernRoot = Resolve-Path (Join-Path $scriptDir '..\..')
if (-not $ReferencePath) { $ReferencePath = Join-Path $modernRoot 'db\schema' }

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("credito-schema-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
    $exportArgs = @{ OutputPath = $tmp }
    if ($ConnectionString) { $exportArgs.ConnectionString = $ConnectionString }
    if ($EnvFile) { $exportArgs.EnvFile = $EnvFile }
    & (Join-Path $scriptDir 'export-db-schema.ps1') @exportArgs | Out-Null

    function Get-Normalized([string]$path) {
        ((Get-Content -LiteralPath $path -Raw -Encoding UTF8) -replace "`r`n", "`n").Trim()
    }

    $ref = Get-ChildItem -Path $ReferencePath -Recurse -File -Filter *.sql
    $act = Get-ChildItem -Path $tmp -Recurse -File -Filter *.sql
    $refMap = @{}; foreach ($f in $ref) { $refMap[$f.FullName.Substring($ReferencePath.ToString().Length).TrimStart('\','/')] = $f.FullName }
    $actMap = @{}; foreach ($f in $act) { $actMap[$f.FullName.Substring($tmp.Length).TrimStart('\','/')] = $f.FullName }

    $missing = @($refMap.Keys | Where-Object { -not $actMap.ContainsKey($_) } | Sort-Object)
    $extra = @($actMap.Keys | Where-Object { -not $refMap.ContainsKey($_) } | Sort-Object)
    $diff = @($refMap.Keys | Where-Object { $actMap.ContainsKey($_) -and (Get-Normalized $refMap[$_]) -ne (Get-Normalized $actMap[$_]) } | Sort-Object)

    Write-Host "Objetos en referencia: $($refMap.Count) | en la base: $($actMap.Count)"
    Write-Host "FALTAN en la base : $($missing.Count)"; $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    Write-Host "DIFIEREN          : $($diff.Count)";  $diff    | ForEach-Object { Write-Host "  ~ $_" -ForegroundColor Yellow }
    Write-Host "EXTRA en la base  : $($extra.Count)"; $extra   | ForEach-Object { Write-Host "  + $_" -ForegroundColor DarkYellow }

    if ($missing.Count -eq 0 -and $diff.Count -eq 0) {
        Write-Host "OK: el esquema coincide con db/schema." -ForegroundColor Green
        exit 0
    }
    Write-Host "Hay diferencias: aplique los scripts faltantes (apply-production-deltas.ps1) y vuelva a verificar." -ForegroundColor Red
    exit 1
}
finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

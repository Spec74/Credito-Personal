<#
.SYNOPSIS
    Aplica en orden exacto todos los scripts SQL idempotentes de pase a producción
    (Bloques A, B y C de deploy/sql/PRODUCTION-CUTOVER-ORDER.md) y ejecuta verificación final.

.EXAMPLE
    # Verificar lista sin tocar la BD:
    .\apply-production-deltas.ps1 -DryRun

    # Aplicar desde deploy/.env (local):
    .\apply-production-deltas.ps1

    # Aplicar en Azure SQL / Producción:
    .\apply-production-deltas.ps1 -ConnectionString "Server=tcp:...,1433;Database=CREDITO;User Id=...;Password=...;Encrypt=True;"
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [string]$EnvFile,
    [switch]$DryRun,
    [switch]$OnlyRecentDec2026
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$modernRoot = Resolve-Path (Join-Path $scriptDir '..\..')
$sqlDir = Join-Path $modernRoot 'deploy\sql'

$bloqueAB = @(
    '2026-11-02-prod-deltas.sql',
    '2026-11-03-ufnFecha-peru-timezone.sql',
    '2026-11-05-auditoria-usuario-persona.sql',
    '2026-11-05-drop-usp-calcular-mora-pendiente.sql',
    '2026-11-05-reparar-fk-usuario-persona.sql',
    '2026-11-06-oficina-responsable-opcional.sql',
    '2026-11-06-caja-saldo-final-centimos.sql',
    '2026-11-06-pago-libre-glosa-medio.sql',
    '2026-11-06-yape-variantes-gerente-rene.sql',
    '2026-11-06-central-billeteras-yape-interbank.sql',
    '2026-11-06-asegurar-nombres-billeteras-central.sql',
    '2026-11-06-boveda-medio-plin.sql',
    '2026-11-06-completar-impagos-validacion-primer-pago.sql',
    '2026-11-07-AZURE-multisucursal-batch.sql',
    '2026-11-07-multisucursal-pago-oficina-guards.sql',
    '2026-11-07-reprogramar-return-ids.sql',
    '2026-11-07-rpt-creditos-activos-pagado-real.sql',
    '2026-11-08-AZURE-tesoreria-batch.sql',
    '2026-11-08-resumen-boveda-filtro-cero.sql',
    '2026-11-11-usp-cerrar-cajas-diarios-centimos.sql',
    '2026-11-12-usp-central-riesgo-generar-por-sede.sql',
    '2026-11-13-usp-cerrar-boveda-temporal-centimos.sql',
    '2026-11-25-completar-impagos-validacion-cuota-pendiente.sql',
    '2026-11-25-oficina-medio-pago.sql',
    '2026-11-25-menu-medios-pago.sql',
    '2026-11-26-backfill-usuario-oficina.sql',
    '2026-11-26-boveda-temporal-encargado-gerente.sql',
    '2026-11-26-medios-oficina-filtro-reportes.sql',
    '2026-11-26-roles-aprobador-gerente-sede.sql',
    '2026-11-27-oficina-medio-pago-nest-billeteras-central.sql',
    '2026-11-28-consolidar-caja-central-a-caja.sql',
    '2026-11-28-drop-tarjeta-punto-det.sql',
    '2026-11-28-purgar-roles-legacy.sql',
    '2026-11-28-rolmenu-encargado-gerente-sede.sql',
    '2026-11-29-prendario-menu-nombres.sql',
    '2026-11-30-usp-rpt-movimiento-boveda-usuario-reg.sql'
)

$bloqueC = @(
    '2026-12-02-usuario-huella.sql',
    '2026-12-02-usp-morosidad-empresa-credito-id.sql',
    '2026-12-02-menu-morosos-cierre-gerencial.sql',
    '2026-12-05-cobranza-alerta-fase2.sql',
    '2026-12-05-menu-control-cobranza-diaria.sql',
    '2026-12-08-menu-control-cobranza-ruta.sql',
    '2026-12-08-menu-cobranza-vs-control.sql',
    '2026-12-08-medios-pago-oficina-aislada.sql',
    '2026-12-08-prendario-remate-indivisible.sql',
    '2026-12-09-proyecciones-diarias.sql',
    '2026-12-09-portal-clientes.sql',
    '2026-12-10-modulo-contable-fase1.sql',
    '2026-12-10-menu-contabilidad.sql',
    '2026-12-11-menu-contabilidad-referencia-fix.sql',
    '2026-12-11-usp-transferir-boveda-libre-medio.sql',
    '2026-12-11-oficina-coordenadas-mapa.sql',
    '2026-12-19-portal-clientes-activacion.sql',
    '2026-12-25-indices-credito-informes.sql',
    '2026-12-25-usp-central-riesgo-sin-nulos.sql',
    '2026-12-25-cuadre-concurrencia-boveda-cajas.sql',
    '2026-12-25-cobro-libre-no-excede-saldo.sql'
)

$scripts = if ($OnlyRecentDec2026) { $bloqueC } else { $bloqueAB + $bloqueC }

Write-Host "Verificando existencia de $($scripts.Count) scripts en $sqlDir..."
foreach ($name in $scripts) {
    $full = Join-Path $sqlDir $name
    if (-not (Test-Path $full)) {
        throw "Falta el script requerido: $full"
    }
}
Write-Host "Todos los scripts existen." -ForegroundColor Green

if ($DryRun) {
    $i = 1
    foreach ($name in $scripts) {
        Write-Host ("{0,2}. {1}" -f $i++, $name)
    }
    Write-Host "DryRun completado. No se ejecutó nada en la base de datos." -ForegroundColor Yellow
    return
}

if (-not $ConnectionString) {
    if (-not $EnvFile) { $EnvFile = Join-Path $modernRoot 'deploy\.env' }
    if (-not (Test-Path $EnvFile)) {
        throw "Indique -ConnectionString o -EnvFile."
    }
    $line = Get-Content $EnvFile | Where-Object { $_ -match '^\s*CREDITO_DB_CONNECTION_STRING\s*=' } | Select-Object -First 1
    if (-not $line) { throw "CREDITO_DB_CONNECTION_STRING no encontrado en $EnvFile." }
    $ConnectionString = ($line -split '=', 2)[1].Trim().Trim('"')
}

Add-Type -AssemblyName System.Data
$cn = New-Object System.Data.SqlClient.SqlConnection $ConnectionString
$cn.Open()
try {
    $idx = 0
    foreach ($name in $scripts) {
        $idx++
        $full = Join-Path $sqlDir $name
        Write-Host ("[{0}/{1}] Aplicando {2}..." -f $idx, $scripts.Count, $name) -ForegroundColor Cyan
        $content = Get-Content $full -Raw -Encoding UTF8
        $batches = $content -split '(?m)^\s*GO\s*$'
        foreach ($b in $batches) {
            if ([string]::IsNullOrWhiteSpace($b)) { continue }
            $cmd = $cn.CreateCommand()
            $cmd.CommandTimeout = 300
            $cmd.CommandText = $b
            [void]$cmd.ExecuteNonQuery()
        }
    }

    Write-Host "`nVerificación post-migración:" -ForegroundColor Green
    $checkSql = @'
SELECT
    (SELECT COUNT(*) FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE s.name = 'CONTA') AS TablasConta,
    (SELECT COUNT(*) FROM CONTA.PlanCuenta) AS CuentasPcge,
    (SELECT COUNT(*) FROM MAESTRO.Menu WHERE Denominacion = N'CONTABILIDAD' AND Referencia = 30.0) AS MenuContabilidadOk,
    (SELECT COUNT(*) FROM MAESTRO.Menu WHERE Denominacion = N'PROYECCIONES' AND Referencia = 30.0) AS MenuProyeccionesOk,
    (SELECT COUNT(*) FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE s.name = 'CREDITO' AND t.name = 'ClientePortalAcceso') AS TablaPortalClientes,
    (SELECT COUNT(*) FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE s.name = 'CREDITO' AND t.name = 'ProyeccionDiaria') AS TablaProyeccionDiaria;
'@
    $cmdCheck = $cn.CreateCommand()
    $cmdCheck.CommandText = $checkSql
    $da = New-Object System.Data.SqlClient.SqlDataAdapter $cmdCheck
    $dt = New-Object System.Data.DataTable
    [void]$da.Fill($dt)
    $dt | Format-Table -AutoSize
}
finally {
    $cn.Close()
}

<#
.SYNOPSIS
  Gate de release: comprueba que la BD Azure/local tiene lo mínimo del moderno.

.PARAMETER ConnectionString
  Cadena ADO.NET (o use $env:CreditoDatabase__ConnectionString).

.EXAMPLE
  .\smoke-db-gate.ps1 -ConnectionString "Server=tcp:...;Database=CREDITO;User ID=...;Password=...;Encrypt=True;"
#>
param(
    [string] $ConnectionString = $env:CreditoDatabase__ConnectionString
)

$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    Write-Host @'
Indique -ConnectionString o la variable CreditoDatabase__ConnectionString.

Sin secretos, verificar en Azure Portal → SQL → Query editor:

SELECT
  COL_LENGTH(N'CREDITO.Credito', N'EsPrendario') AS EsPrendario,
  OBJECT_ID(N'CREDITO.Prenda', N'U') AS Prenda,
  OBJECT_ID(N'CREDITO.usp_CreditoMora_Registrar', N'P') AS MoraRegistrar,
  OBJECT_ID(N'CREDITO.usp_MorosidadEmpresa', N'P') AS MorosidadEmpresa,
  OBJECT_ID(N'CREDITO.usp_SolicitudCredito_Del', N'P') AS SolicitudDel,
  (SELECT uses_quoted_identifier FROM sys.sql_modules
   WHERE object_id = OBJECT_ID(N'CREDITO.usp_Credito_Ins')) AS CreditoInsQuotedOn,
  (SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
   WHERE TABLE_SCHEMA=N'MAESTRO' AND TABLE_NAME=N'Usuario' AND COLUMN_NAME=N'ClaveUsuario') AS ClaveUsuarioLen,
  OBJECT_ID(N'CREDITO.PlaInusual', N'U') AS PlaInusual,
  (SELECT COUNT(*) FROM sys.indexes WHERE name IN (
      N'IX_Cargo_CreditoId', N'IX_Tarea_CreditoId', N'IX_CreditoImagen_CreditoId',
      N'IX_CentralRiesgo_CreditoId', N'IX_CreditoMora_CreditoId', N'IX_CuentaxCobrar_CreditoId',
      N'IX_PlaInusual_CreditoId', N'IX_CajaDiario_Caja_IndCierre', N'IX_Caja_OficinaId',
      N'IX_BovedaMov_BovedaId', N'IX_BovedaMov_CajaDiarioId'
  )) AS IxCalientes;
'@
    exit 2
}

Add-Type -AssemblyName System.Data

function Invoke-Scalar([string] $Sql) {
    $conn = New-Object System.Data.SqlClient.SqlConnection $ConnectionString
    $conn.Open()
    try {
        $cmd = $conn.CreateCommand()
        $cmd.CommandText = $Sql
        $cmd.CommandTimeout = 60
        return $cmd.ExecuteScalar()
    }
    finally {
        $conn.Close()
    }
}

$checks = @(
    @{ Name = 'EsPrendario'; Sql = "SELECT COL_LENGTH(N'CREDITO.Credito', N'EsPrendario')" },
    @{ Name = 'Prenda'; Sql = "SELECT OBJECT_ID(N'CREDITO.Prenda', N'U')" },
    @{ Name = 'usp_CreditoMora_Registrar'; Sql = "SELECT OBJECT_ID(N'CREDITO.usp_CreditoMora_Registrar', N'P')" },
    @{ Name = 'usp_MorosidadEmpresa'; Sql = "SELECT OBJECT_ID(N'CREDITO.usp_MorosidadEmpresa', N'P')" },
    @{ Name = 'CreditoInsQuotedOn'; Sql = "SELECT CAST(uses_quoted_identifier AS int) FROM sys.sql_modules WHERE object_id = OBJECT_ID(N'CREDITO.usp_Credito_Ins')" },
    @{ Name = 'ClaveUsuarioLen'; Sql = "SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=N'MAESTRO' AND TABLE_NAME=N'Usuario' AND COLUMN_NAME=N'ClaveUsuario'" },
    @{ Name = 'usp_SolicitudCredito_Del'; Sql = "SELECT OBJECT_ID(N'CREDITO.usp_SolicitudCredito_Del', N'P')" },
    @{ Name = 'PlaInusual'; Sql = "SELECT OBJECT_ID(N'CREDITO.PlaInusual', N'U')" },
    @{ Name = 'IxCalientes'; Sql = @"
SELECT COUNT(*) FROM sys.indexes WHERE name IN (
    N'IX_Cargo_CreditoId', N'IX_Tarea_CreditoId', N'IX_CreditoImagen_CreditoId',
    N'IX_CentralRiesgo_CreditoId', N'IX_CreditoMora_CreditoId', N'IX_CuentaxCobrar_CreditoId',
    N'IX_PlaInusual_CreditoId', N'IX_CajaDiario_Caja_IndCierre', N'IX_Caja_OficinaId',
    N'IX_BovedaMov_BovedaId', N'IX_BovedaMov_CajaDiarioId')
"@ },
    @{ Name = 'CerrarCajasCentimos'; Sql = @"
SELECT CASE WHEN OBJECT_DEFINITION(OBJECT_ID(N'CREDITO.usp_CerrarCajasDiarios'))
  LIKE N'%ROUND(CU.Importe, 2)%' THEN 1 ELSE 0 END
"@ },
    @{ Name = 'RecalcularCajaCentimos'; Sql = @"
SELECT CASE
  WHEN OBJECT_ID(N'CREDITO.usp_RecalcularCajaDiario', N'P') IS NULL THEN 0
  WHEN OBJECT_DEFINITION(OBJECT_ID(N'CREDITO.usp_RecalcularCajaDiario'))
    LIKE N'%ROUND(%2)%' THEN 1
  -- Script 2026-11-06 usa CAST(... AS DECIMAL(16, 2)) en lugar de ROUND(..., 2).
  WHEN OBJECT_DEFINITION(OBJECT_ID(N'CREDITO.usp_RecalcularCajaDiario'))
    LIKE N'%DECIMAL(16, 2)%'
    OR OBJECT_DEFINITION(OBJECT_ID(N'CREDITO.usp_RecalcularCajaDiario'))
    LIKE N'%DECIMAL(16,2)%' THEN 1
  ELSE 0 END
"@ },
    @{ Name = 'CentralRiesgoPorSede'; Sql = @"
SELECT CASE WHEN OBJECT_DEFINITION(OBJECT_ID(N'CREDITO.usp_CentralRiesgoGenerar'))
  LIKE N'%C.OficinaId = @OficinaId%' THEN 1 ELSE 0 END
"@ },
    @{ Name = 'ProyeccionDiaria'; Sql = "SELECT OBJECT_ID(N'CREDITO.ProyeccionDiaria', N'U')" },
    @{ Name = 'ClientePortalAcceso'; Sql = "SELECT OBJECT_ID(N'CREDITO.ClientePortalAcceso', N'U')" }
)

$failed = 0
foreach ($c in $checks) {
    $v = Invoke-Scalar $c.Sql
    $ok = $null -ne $v -and [string]$v -ne '' -and [string]$v -ne '0'
    if ($c.Name -eq 'CreditoInsQuotedOn') { $ok = [int]$v -eq 1 }
    if ($c.Name -eq 'ClaveUsuarioLen') { $ok = [int]$v -ge 256 }
    if ($c.Name -eq 'IxCalientes') { $ok = [int]$v -ge 11 }
    if ($c.Name -eq 'CerrarCajasCentimos') { $ok = [int]$v -eq 1 }
    if ($c.Name -eq 'RecalcularCajaCentimos') { $ok = [int]$v -eq 1 }
    if ($c.Name -eq 'CentralRiesgoPorSede') { $ok = [int]$v -eq 1 }
    $status = if ($ok) { 'OK' } else { 'FAIL'; $script:failed++ }
    Write-Host ("{0,-28} {1}  ({2})" -f $c.Name, $status, $v)
}

if ($failed -gt 0) {
    Write-Error "smoke-db-gate: $failed chequeo(s) fallaron."
    exit 1
}

Write-Host 'smoke-db-gate: todos los chequeos OK.'
exit 0

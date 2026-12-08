/*
  Limpia medios de pago “huérfanos” sembrados en oficinas ajenas.

  Causa: OficinaMedioPagoSeedSql insertaba TODOS los ItemId de ValorTabla (13),
  incluidos tipos OFI:{otraSede} (p. ej. «Yape Eber»). Al listar Pichari se
  volvían a ver. Tras este script + API nueva, solo quedan:
    - catálogo base 1–13 (según SoloCentral / IndPrincipal)
    - tipos con DesCorta = OFI:{estaOficina} o CENTRAL

  Seguro: no borra si hay saldo en bóveda; esos quedan desactivados.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

;WITH Ajenos AS (
    SELECT
        m.OficinaMedioPagoId,
        m.OficinaId,
        m.TipoPagoId,
        m.Nombre,
        vt.DesCorta
    FROM CREDITO.OficinaMedioPago AS m
    INNER JOIN MAESTRO.ValorTabla AS vt
        ON vt.TablaId = 13
       AND vt.ItemId = m.TipoPagoId
    WHERE m.TipoPagoId > 13
      AND UPPER(LTRIM(RTRIM(ISNULL(vt.DesCorta, N'')))) <> N'CENTRAL'
      AND UPPER(LTRIM(RTRIM(ISNULL(vt.DesCorta, N'')))) <> N'OBSOLETO'
      AND UPPER(LTRIM(RTRIM(ISNULL(vt.DesCorta, N'')))) <> CONCAT(N'OFI:', CAST(m.OficinaId AS nvarchar(20)))
),
Saldo AS (
    SELECT
        a.OficinaMedioPagoId,
        a.OficinaId,
        a.TipoPagoId,
        a.Nombre,
        CAST(ISNULL((
            SELECT SUM(bc.SaldoInicial)
            FROM CREDITO.Boveda AS b
            INNER JOIN CREDITO.BovedaCuenta AS bc
                ON bc.BovedaId = b.BovedaId
               AND bc.TipoPagoId = a.TipoPagoId
            WHERE b.OficinaId = a.OficinaId
        ), 0) AS decimal(18, 2)) AS Saldo
    FROM Ajenos AS a
)
SELECT *
INTO #Candidatos
FROM Saldo;

-- Con saldo: solo desactivar (no borrar ledger).
UPDATE m
SET m.Activo = 0,
    m.UpdatedAtUtc = SYSUTCDATETIME()
FROM CREDITO.OficinaMedioPago AS m
INNER JOIN #Candidatos AS c
    ON c.OficinaMedioPagoId = m.OficinaMedioPagoId
WHERE ABS(c.Saldo) > 0.005;

-- Sin saldo ni hijos: borrar configuración de la oficina ajena.
DELETE m
FROM CREDITO.OficinaMedioPago AS m
INNER JOIN #Candidatos AS c
    ON c.OficinaMedioPagoId = m.OficinaMedioPagoId
WHERE ABS(c.Saldo) <= 0.005
  AND NOT EXISTS (
        SELECT 1
        FROM CREDITO.OficinaMedioPago AS h
        WHERE h.ParentOficinaMedioPagoId = m.OficinaMedioPagoId
      );

SELECT
    (SELECT COUNT(*) FROM #Candidatos) AS CandidatosDetectados,
    (SELECT COUNT(*) FROM #Candidatos WHERE ABS(Saldo) > 0.005) AS DesactivadosConSaldo,
    (SELECT COUNT(*) FROM #Candidatos WHERE ABS(Saldo) <= 0.005) AS EliminablesSinSaldo;

DROP TABLE #Candidatos;

COMMIT TRAN;
GO

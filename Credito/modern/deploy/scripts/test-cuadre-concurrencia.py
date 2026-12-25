#!/usr/bin/env python3
"""Pruebas de cuadre bajo concurrencia contra una BD de DESARROLLO/COPIA (nunca producción).

Dos o más sesiones esperan al mismo instante (WAITFOR TIME) y ejecutan la operación como lo hace la API
(dentro de una transacción). Cada escenario deja la BD como la encontró.

  python deploy/scripts/test-cuadre-concurrencia.py cierre   # un cierre de cajas no entra dos veces a la bóveda
  python deploy/scripts/test-cuadre-concurrencia.py fondeo   # dos fondeos no sobregiran la bóveda de origen
  python deploy/scripts/test-cuadre-concurrencia.py caja     # dos salidas no sobregiran la caja; el saldo guardado cuadra

Requisitos: sqlcmd en PATH. Conexión por variables CREDITO_SQL_SERVER / CREDITO_SQL_USER / CREDITO_SQL_PASSWORD.
Los ids de prueba (caja cerrada y oficina para "cierre"; bóvedas para "fondeo"; caja abierta para "caja")
se pasan como variables CUADRE_* (ver valores por defecto abajo, correspondientes a la BD local de desarrollo).
Salida: código 0 si todos los escenarios cuadran, 1 si alguno falla.
"""
import datetime, os, subprocess, sys

SERVER = os.environ.get("CREDITO_SQL_SERVER", "localhost,14330")
USER = os.environ.get("CREDITO_SQL_USER", "sa")
PWD = os.environ.get("CREDITO_SQL_PASSWORD")
if not PWD:
    raise SystemExit("Defina CREDITO_SQL_PASSWORD (no se guarda contraseña en el repositorio).")
CONN = ["sqlcmd", "-S", SERVER, "-U", USER, "-P", PWD, "-C", "-I", "-d", "CREDITO", "-h", "-1", "-W"]
ENV = lambda k, d: int(os.environ.get(k, d))


def q(sql):
    r = subprocess.run(CONN + ["-Q", "SET NOCOUNT ON; " + sql], capture_output=True, text=True, encoding="latin-1")
    if "Msg " in r.stdout:
        raise SystemExit("SQL ERROR: " + r.stdout[:300])
    return r.stdout.strip()


def run(sql):
    return subprocess.Popen(CONN + ["-Q", sql], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="latin-1")


def en_dos_segundos():
    return (datetime.datetime.now() + datetime.timedelta(seconds=2)).strftime("%H:%M:%S.%f")[:-3]



def escenario_cierre(rondas=25):
    caja, of, bov = ENV("CUADRE_CIERRE_CAJA", 30499), ENV("CUADRE_CIERRE_OFICINA", 4), ENV("CUADRE_CIERRE_BOVEDA", 9740)
    base = int(q("SELECT ISNULL(MAX(MovimientoBovedaId),0) FROM CREDITO.BovedaMov"))
    malas, ref = 0, None
    try:
        for i in range(rondas):
            q(f"DELETE FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base}; UPDATE CREDITO.CajaDiario SET TransBoveda=0 WHERE CajaDiarioId={caja}")
            t = en_dos_segundos()
            sql = (f"SET XACT_ABORT ON; WAITFOR TIME '{t}'; BEGIN TRAN; EXEC CREDITO.usp_CerrarCajasDiarios "
                   f"@UsuarioCierreId=1,@OficinaId={of},@Sobrante=0; COMMIT;")
            a, b = run(sql), run(sql)
            a.communicate(); b.communicate()
            tot = q(f"SELECT CAST(ISNULL(SUM(Importe),0) AS decimal(16,2)) FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base} AND CajaDiarioId={caja}")
            ref = ref or tot
            if tot != ref:
                malas += 1
    finally:
        q(f"DELETE FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base}; UPDATE CREDITO.CajaDiario SET TransBoveda=1 WHERE CajaDiarioId={caja}; EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId={bov}")
    print(f"cierre: rondas con ingreso duplicado = {malas} de {rondas}")
    return malas == 0


def escenario_fondeo(rondas=20):
    ori, des = ENV("CUADRE_FONDEO_ORIGEN", 9741), ENV("CUADRE_FONDEO_DESTINO", 9740)
    base = int(q("SELECT ISNULL(MAX(MovimientoBovedaId),0) FROM CREDITO.BovedaMov"))
    malas = 0
    try:
        for i in range(rondas):
            q(f"DELETE FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base}; INSERT INTO CREDITO.BovedaMov (BovedaId,CodOperacion,Glosa,Importe,IndEntrada,Estado,UsuarioRegId,FechaReg,TipoPagoId) VALUES ({ori},'OTE','SEMILLA TEST',1000,1,1,1,GETDATE(),1)")
            t = en_dos_segundos()
            sql = (f"SET XACT_ABORT ON; WAITFOR TIME '{t}'; BEGIN TRAN; EXEC CREDITO.usp_TransferirBoveda "
                   f"@BovedaInicioId={ori},@BovedaDestinoId={des},@Glosa='TEST',@Monto=800,@UsuarioRegId=1,@flagAceptar=0,@TipoPagoId=1; COMMIT;")
            a, b = run(sql), run(sql)
            a.communicate(); b.communicate()
            deb = int(q(f"SELECT COUNT(*) FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base} AND BovedaId={ori} AND CodOperacion='TRS'"))
            if deb > 1:
                malas += 1
    finally:
        q(f"DELETE FROM CREDITO.BovedaMov WHERE MovimientoBovedaId>{base}; EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId={ori}; EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId={des}; "
          f"DELETE FROM CREDITO.BovedaCuenta WHERE BovedaId IN ({ori},{des}) AND SaldoInicial=0 AND NOT EXISTS (SELECT 1 FROM CREDITO.BovedaMov M WHERE M.BovedaId=BovedaCuenta.BovedaId)")
    print(f"fondeo: rondas con sobregiro = {malas} de {rondas}")
    return malas == 0


def escenario_caja(rondas=15):
    caja, usr = ENV("CUADRE_CAJA_ABIERTA", 30500), ENV("CUADRE_CAJA_USUARIO", 1020)
    pid = q(f"SELECT PersonaId FROM MAESTRO.Usuario WHERE UsuarioId={usr}")
    base = int(q("SELECT MAX(MovimientoCajaId) FROM CREDITO.MovimientoCaja"))
    ENTRADA, SALIDA = 20, 17  # MAESTRO.TipoOperacion: OTE / GAS

    def reset():
        q(f"DELETE FROM CREDITO.MovimientoCaja WHERE MovimientoCajaId>{base}; EXEC CREDITO.usp_RecalcularCajaDiario @CajaDiarioId={caja}")

    def llamada(op, imp, t):
        return (f"SET XACT_ABORT ON; WAITFOR TIME '{t}'; DECLARE @r INT; BEGIN TRAN; EXEC @r=CREDITO.usp_EntradaSalidaCajaDiario "
                f"@CajaDiarioId={caja},@PersonaId={pid},@TipoOperacionId={op},@Importe={imp},@Decripcion='TEST',@UsuarioId={usr},@TipoPagoId=1; COMMIT; SELECT 'RC='+CAST(@r AS varchar);")

    malas = 0
    try:
        for i in range(rondas):
            reset()
            q(f"EXEC CREDITO.usp_EntradaSalidaCajaDiario @CajaDiarioId={caja},@PersonaId={pid},@TipoOperacionId={ENTRADA},@Importe=1000,@Decripcion='SEMILLA',@UsuarioId={usr},@TipoPagoId=1")
            t = en_dos_segundos()
            a, b = run(llamada(SALIDA, 800, t)), run(llamada(SALIDA, 800, t))
            salida = a.communicate()[0] + b.communicate()[0]
            rcs = sorted(x.split("=")[1].strip() for x in salida.splitlines() if "RC=" in x)
            saldo = float(q(f"SELECT SaldoFinal FROM CREDITO.CajaDiario WHERE CajaDiarioId={caja}"))
            if rcs != ["-2", "0"] or saldo != 200.0:
                malas += 1
        reset()
        q(f"EXEC CREDITO.usp_EntradaSalidaCajaDiario @CajaDiarioId={caja},@PersonaId={pid},@TipoOperacionId={ENTRADA},@Importe=500,@Decripcion='SEMILLA',@UsuarioId={usr},@TipoPagoId=1")
        t = en_dos_segundos()
        ps = [run(llamada(ENTRADA if k % 2 == 0 else SALIDA, "10.01" if k % 2 == 0 else "3.33", t)) for k in range(12)]
        for p in ps:
            p.communicate()
        guardado = q(f"SELECT CAST(Entradas AS varchar)+'|'+CAST(Salidas AS varchar) FROM CREDITO.CajaDiario WHERE CajaDiarioId={caja}")
        reales = q(f"SELECT CAST(ISNULL(SUM(CASE WHEN IndEntrada=1 THEN ImportePago END),0) AS varchar)+'|'+CAST(ISNULL(SUM(CASE WHEN IndEntrada=0 THEN ImportePago END),0) AS varchar) FROM CREDITO.MovimientoCaja WHERE CajaDiarioId={caja} AND Estado=1")
        cuadra = guardado == reales
    finally:
        reset()
    print(f"caja: rondas con sobregiro/saldo erróneo = {malas} de {rondas}; saldo guardado = suma de movimientos: {cuadra}")
    return malas == 0 and cuadra


ESCENARIOS = {"cierre": escenario_cierre, "fondeo": escenario_fondeo, "caja": escenario_caja}

if __name__ == "__main__":
    pedidos = list(ESCENARIOS) if len(sys.argv) < 2 or sys.argv[1] == "todos" else [sys.argv[1]]
    resultados = [ESCENARIOS[p]() for p in pedidos]
    print("TODO CUADRA" if all(resultados) else "HAY DESCUADRES")
    sys.exit(0 if all(resultados) else 1)

/**
 * Etiquetas amigables sobre `MAESTRO.Rol.Denominacion` (código estable en JWT/políticas).
 * No renombrar códigos: policies/SQL matchean literal. Claridad = UI + alcance (`IndPrincipal`).
 *
 * Modelo: capacidad (Rol) × alcance (oficina de sesión) × menú (`RolMenu`).
 * No hay `ADMIN_RED` ni `ADMIN_SEDE`: un `ADMINISTRADOR` en Central = red; `ENCARGADO` = sede.
 */

export type RoleLabelContext = {
  /** Oficina de sesión / contexto es Central (`IndPrincipal`). */
  esCentral?: boolean
}

type RoleMeta = {
  /** Etiqueta corta por defecto (sin contexto de oficina). */
  label: string
  /** Tooltip / descripción operativa. */
  hint: string
  labelWhenCentral?: string
  labelWhenSede?: string
}

/**
 * Glosario canónico (una etiqueta por concepto; sin duplicar “gerente/encargado/admin”
 * para el mismo código).
 */
const ROLE_META: Record<string, RoleMeta> = {
  ADMINISTRADOR: {
    label: 'Administrador de red',
    labelWhenCentral: 'Administrador de red',
    labelWhenSede: 'Administrador en sede (preferir Encargado)',
    hint:
      'En Central: control de toda la red (reportes, dashboard, cierre gerencial, morosidad, soporte R/W). En sucursal no aporta alcance de red — use ENCARGADO como encargado de sede.',
  },
  ADMIN: {
    label: 'Administrador (alias legacy)',
    hint: 'Alias histórico de ADMINISTRADOR. Preferir ADMINISTRADOR en altas nuevas.',
  },
  ENCARGADO: {
    label: 'Encargado de sede',
    hint:
      'Gestiona la oficina (usuarios, cajas, medios, bóveda, cobros, informes) y aprueba/rechaza créditos personales y prendarios de su sede. Datos acotados a esa oficina. No edita Roles globales ni alta de sucursales; no asigna ADMINISTRADOR.',
  },
  APROBADOR: {
    label: 'Aprobador',
    hint: 'Bandeja y ciclo de aprobación (misma capacidad que ENCARGADO en su sede). Un solo rol; los pasos PEN→AP1→APR son del crédito.',
  },
  'APROBADOR 1': {
    label: 'Aprobador (legacy)',
    hint: 'Migrar a APROBADOR. Misma capacidad de aprobación; no use este código en altas nuevas.',
  },
  'APROBADOR 2': {
    label: 'Aprobador (legacy)',
    hint: 'Migrar a APROBADOR. Misma capacidad; ya no es un nivel distinto ni solo-consulta.',
  },
  ANALISTA: {
    label: 'Analista / gestor de crédito',
    hint: 'Originación, clientes, consulta y prendario de su sede.',
  },
  GESTOR: {
    label: 'Gestor (alias)',
    hint: 'Alias operativo de analista/cobranza. Preferir ANALISTA si existe en catálogo.',
  },
  CAJA: {
    label: 'Cajero',
    hint: 'Operación de caja diario, cobros y tickets. Código vivo del catálogo (no use CAJERO en altas).',
  },
  CAJERO: {
    label: 'Cajero (legacy — no usar)',
    hint: 'Deprecado: use el rol CAJA.',
  },
  'CAJA CENTRAL': {
    label: 'Cajero (legacy — no usar)',
    hint:
      'Deprecado: use el rol CAJA. La caja física «CAJA CENTRAL …» vive en Mantenimiento → Cajas y define esCajaCentral; no es un puesto distinto.',
  },
  LECTURA: {
    label: 'Solo lectura (crédito)',
    hint: 'Consulta de crédito sin mutar. Distinto de LECTURA_SALDO y de SALDOS CAJA.',
  },
  LECTURA_SALDO: {
    label: 'Solo lectura (saldos)',
    hint: 'Consulta saldos/cierre sin asignar ni cerrar caja. No es LECTURA de crédito.',
  },
  'SALDOS CAJA': {
    label: 'Menú saldos de caja',
    hint: 'Habilita pantallas de saldos. Suele acompañar a ENCARGADO; no implica solo-lectura.',
  },
  REPORTE: {
    label: 'Reportes',
    hint: 'Informes de la sede (filtros de red solo si la sesión es Central + admin).',
  },
  REPORTEPARCIAL: {
    label: 'Reportes parciales',
    hint: 'Subconjunto de informes (PARCIAL).',
  },
  ANULACION_MOV: {
    label: 'Capacidad anulación',
    hint: 'Flag para anular movimiento de caja (junto con administrador). No es un puesto operativo.',
  },
}

function metaFor(denominacion: string): RoleMeta | null {
  const key = denominacion.trim().toUpperCase()
  return ROLE_META[key] ?? null
}

/** Etiqueta para combos y grillas. */
export function roleDisplayLabel(
  denominacion: string,
  ctx: RoleLabelContext = {},
): string {
  const meta = metaFor(denominacion)
  if (!meta) return denominacion
  if (ctx.esCentral === true && meta.labelWhenCentral) return meta.labelWhenCentral
  if (ctx.esCentral === false && meta.labelWhenSede) return meta.labelWhenSede
  return meta.label
}

/** Texto de ayuda (tooltip / secondary). */
export function roleDisplayHint(denominacion: string): string | undefined {
  return metaFor(denominacion)?.hint
}

/** Opción Ant Design: label visible + value = denominación o id aparte. */
export function roleSelectLabel(
  denominacion: string,
  ctx: RoleLabelContext = {},
): string {
  const friendly = roleDisplayLabel(denominacion, ctx)
  const code = denominacion.trim().toUpperCase()
  if (friendly.toUpperCase() === code) return denominacion
  return `${friendly} · ${denominacion}`
}

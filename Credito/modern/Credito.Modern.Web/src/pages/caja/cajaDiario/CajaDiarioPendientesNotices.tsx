import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  fetchCuentasPorCobrarPendientes,
  fetchDesembolsosPendientes,
} from '../../../api/cajaDiario'
import {
  CredixOpsNotice,
  CredixOpsNoticeStack,
} from '../../../components/credix/CredixOpsNotice'
import type { CajaSession } from './types'

type DismissMap = Record<string, boolean>

function storageKey(cajaDiarioId: number) {
  return `credix-caja-ops-notice:${cajaDiarioId}`
}

function readDismissed(cajaDiarioId: number): DismissMap {
  try {
    const raw = sessionStorage.getItem(storageKey(cajaDiarioId))
    if (!raw) return {}
    return JSON.parse(raw) as DismissMap
  } catch {
    return {}
  }
}

function writeDismissed(cajaDiarioId: number, map: DismissMap) {
  try {
    sessionStorage.setItem(storageKey(cajaDiarioId), JSON.stringify(map))
  } catch {
    /* private mode */
  }
}

/**
 * Avisos automáticos de GAD / desembolsos pendientes (misma familia visual que onboarding).
 */
export function CajaDiarioPendientesNotices({
  ctx,
  onOpenGad,
  onOpenDesembolsos,
}: {
  ctx: CajaSession
  onOpenGad: () => void
  onOpenDesembolsos: () => void
}) {
  const [dismissed, setDismissed] = useState<DismissMap>(() =>
    readDismissed(ctx.cajaDiarioId),
  )

  useEffect(() => {
    setDismissed(readDismissed(ctx.cajaDiarioId))
  }, [ctx.cajaDiarioId])

  const gadQuery = useQuery({
    queryKey: ['caja-ops-gad', ctx.oficinaId, ctx.cajaDiarioId],
    queryFn: () =>
      fetchCuentasPorCobrarPendientes(ctx.oficinaId, ctx.cajaDiarioId, 0),
    enabled: !ctx.indCierre && ctx.oficinaId > 0 && ctx.cajaDiarioId > 0,
    staleTime: 45_000,
    refetchInterval: 90_000,
  })

  const desQuery = useQuery({
    queryKey: ['caja-ops-desembolsos', ctx.oficinaId],
    queryFn: () => fetchDesembolsosPendientes(ctx.oficinaId, 0),
    enabled: !ctx.indCierre && ctx.oficinaId > 0,
    staleTime: 45_000,
    refetchInterval: 90_000,
  })

  const gadCount = gadQuery.data?.length ?? 0
  const desCount = desQuery.data?.length ?? 0

  const showGad = gadCount > 0 && !dismissed.gad
  const showDes = desCount > 0 && !dismissed.desembolso

  const dismiss = (key: 'gad' | 'desembolso') => {
    setDismissed((prev) => {
      const next = { ...prev, [key]: true }
      writeDismissed(ctx.cajaDiarioId, next)
      return next
    })
  }

  if (ctx.indCierre || (!showGad && !showDes)) return null

  return (
    <CredixOpsNoticeStack>
      {showGad ? (
        <CredixOpsNotice
          tone="warning"
          kicker="GAD"
          title={`${gadCount} cuenta(s) por cobrar pendiente(s)`}
          description="Hay GAD u otras CxC sin cobrar en esta caja. Revise antes de cerrar el día."
          onDismiss={() => dismiss('gad')}
          actions={[
            {
              label: 'Ver GAD',
              primary: true,
              onClick: () => {
                dismiss('gad')
                onOpenGad()
              },
            },
          ]}
        />
      ) : null}
      {showDes ? (
        <CredixOpsNotice
          tone="brand"
          kicker="Desembolso"
          title={`${desCount} desembolso(s) pendiente(s)`}
          description="Hay créditos aprobados listos para desembolsar en esta sede."
          onDismiss={() => dismiss('desembolso')}
          actions={[
            {
              label: 'Ir a desembolsos',
              primary: true,
              onClick: () => {
                dismiss('desembolso')
                onOpenDesembolsos()
              },
            },
          ]}
        />
      ) : null}
    </CredixOpsNoticeStack>
  )
}

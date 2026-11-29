import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { AutoComplete, Button, Input, Typography } from 'antd'
import { message } from '../credix/credixMessage'
import { LoadingOutlined, SearchOutlined } from '@ant-design/icons'
import {
  buscarCreditosTarea,
  type CreditoTareaBuscar,
} from '../../api/tareas'
import { ApiError } from '../../api/errors'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { pickBestClienteMatch } from '../caja/clienteBuscarResolve'
import { CredixDataTable } from '../credix'
import { formatMoney } from '../../utils/formatMoney'

const { Text } = Typography
const TOAST_KEY = 'tareas-buscar-credito'

type Props = {
  onSelect: (credito: CreditoTareaBuscar) => void
}

function errMsg(e: unknown): string {
  if (e instanceof ApiError) return e.message
  if (e instanceof Error && e.message) return e.message
  return 'No se pudo buscar créditos'
}

export function TareasBuscarCredito({ onSelect }: Props) {
  const [term, setTerm] = useState('')
  const [options, setOptions] = useState<CreditoTareaBuscar[]>([])
  const [open, setOpen] = useState(false)
  const debounced = useDebouncedValue(term.trim(), 300)
  /** Último término ya disparado (éxito o error) — evita reintentos en bucle. */
  const lastAttemptRef = useRef('')

  const { mutate, isPending: busy } = useMutation({
    mutationFn: (t: string) => buscarCreditosTarea(t),
  })

  useEffect(() => {
    if (debounced.length < 2) {
      setOptions([])
      setOpen(false)
      lastAttemptRef.current = ''
      return
    }
    if (debounced === lastAttemptRef.current) {
      return
    }

    let cancelled = false
    lastAttemptRef.current = debounced

    mutate(debounced, {
      onSuccess: (hits) => {
        if (cancelled) return
        setOptions(hits)
        if (hits.length > 0) {
          setOpen(true)
        }
      },
      onError: (e) => {
        if (cancelled) return
        setOptions([])
        setOpen(false)
        // Misma key: un solo toast, no pila infinita.
        message.error({ content: errMsg(e), key: TOAST_KEY })
      },
    })

    return () => {
      cancelled = true
    }
  }, [debounced, mutate])

  const aplicarHits = useCallback(
    (hits: CreditoTareaBuscar[], searched: string) => {
      setOptions(hits)
      if (hits.length === 1) {
        onSelect(hits[0])
        setTerm(hits[0].label)
        setOpen(false)
        message.success({ content: 'Crédito seleccionado', key: TOAST_KEY })
        return
      }
      const best = pickBestClienteMatch(
        searched,
        hits.map((h) => ({ personaId: h.personaId, label: h.label })),
      )
      if (best) {
        const hit = hits.find((h) => h.personaId === best.personaId && h.label === best.label)
        if (hit) {
          onSelect(hit)
          setTerm(hit.label)
          setOpen(false)
          message.success({ content: 'Crédito seleccionado', key: TOAST_KEY })
          return
        }
      }
      if (hits.length > 0) {
        setOpen(true)
      }
    },
    [onSelect],
  )

  const ejecutarBusqueda = useCallback(() => {
    const t = term.trim()
    if (t.length < 2) {
      message.warning({
        content: 'Escriba al menos 2 caracteres (DNI, nombre o N° crédito)',
        key: TOAST_KEY,
      })
      return
    }
    // Botón: reintento explícito aunque el debounce ya falló con el mismo término.
    lastAttemptRef.current = t
    mutate(t, {
      onSuccess: (hits) => aplicarHits(hits, t),
      onError: (e) => {
        setOptions([])
        message.error({ content: errMsg(e), key: TOAST_KEY })
      },
    })
  }, [term, mutate, aplicarHits])

  const autoOptions = options.map((h) => ({
    value: h.label,
    label: (
      <div className="credito-tareas-buscar-option">
        <span className="credito-tareas-buscar-option__name">{h.nombre}</span>
        <span className="credito-tareas-buscar-option__meta">
          DNI {h.dni} · Crédito #{h.creditoId} · {formatMoney(h.montoCredito)}
        </span>
      </div>
    ),
    hit: h,
  }))

  return (
    <div className="credito-tareas-buscar">
      <div className="credito-tareas-buscar__row">
        <AutoComplete
          className="credito-tareas-buscar__input"
          value={term}
          options={autoOptions}
          open={open && options.length > 0 && !busy}
          onOpenChange={setOpen}
          onSearch={setTerm}
          onSelect={(_, opt) => {
            const hit = (opt as { hit?: CreditoTareaBuscar }).hit
            if (hit) {
              setTerm(hit.label)
              setOpen(false)
              onSelect(hit)
            }
          }}
          notFoundContent={
            busy
              ? 'Buscando…'
              : term.trim().length >= 2
                ? 'Sin créditos desembolsados'
                : 'Mínimo 2 caracteres'
          }
          popupClassName="credito-tareas-buscar-dropdown"
        >
          <Input
            size="large"
            allowClear
            placeholder="DNI, nombre, N° crédito o etiqueta [código]"
            prefix={<SearchOutlined className="credito-tareas-buscar__icon" />}
            suffix={busy ? <LoadingOutlined spin /> : null}
            onPressEnter={(e) => {
              e.preventDefault()
              ejecutarBusqueda()
            }}
          />
        </AutoComplete>
        <Button
          type="primary"
          size="large"
          className="credito-tareas-buscar__btn"
          icon={<SearchOutlined />}
          loading={busy}
          disabled={term.trim().length < 2}
          onClick={ejecutarBusqueda}
        >
          Buscar crédito
        </Button>
      </div>

      {options.length > 0 && term.trim().length >= 2 ? (
        <div className="credito-tareas-buscar__tabla">
          <Text type="secondary" className="credito-tareas-buscar__hint">
            {options.length} crédito(s)
          </Text>
          <CredixDataTable<CreditoTareaBuscar>
            mode="operacion"
            size="small"
            rowKey="creditoId"
            pagination={false}
            dataSource={options}
            columns={[
              { title: 'Crédito', dataIndex: 'creditoId', align: 'center' },
              { title: 'DNI', dataIndex: 'dni' },
              { title: 'Cliente', dataIndex: 'nombre', ellipsis: true, minWidth: 140 },
              {
                title: 'Monto',
                dataIndex: 'montoCredito',
                align: 'right',
                render: (v: number) => formatMoney(v),
              },
              {
                title: '',
                key: 'sel',
                render: (_, row) => (
                  <Button type="primary" size="small" onClick={() => onSelect(row)}>
                    Elegir
                  </Button>
                ),
              },
            ]}
          />
        </div>
      ) : null}
    </div>
  )
}

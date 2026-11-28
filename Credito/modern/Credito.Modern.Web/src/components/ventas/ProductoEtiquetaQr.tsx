import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Alert, Button, Spin, Typography } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { encodeProductArticuloQr } from '../../utils/productScanCode'
import { formatMoney } from '../../utils/formatMoney'
import '../../styles/product-scan.css'

const { Text } = Typography

export type ProductoEtiquetaData = {
  codArticulo: string
  denominacion?: string | null
  precioVenta?: number | null
  /** Si hay serie, el QR puede ir por serie; por defecto usamos cod artículo (remate 1:1). */
  numeroSerie?: string | null
}

type Props = {
  product: ProductoEtiquetaData
  /** Mostrar botón imprimir (ventana dedicada). */
  showPrint?: boolean
  size?: number
}

/**
 * Etiqueta QR para pegar en el producto rematado.
 * Payload: CREDIX1|{codArticulo} — la PWA lo lee con la cámara.
 */
export function ProductoEtiquetaQr({ product, showPrint = true, size = 200 }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const payload = encodeProductArticuloQr(product.codArticulo)

  useEffect(() => {
    let cancelled = false
    void QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: size,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url)
          setError(null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl(null)
          setError('No se pudo generar el QR.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [payload, size])

  const imprimir = () => {
    if (!dataUrl) return
    const nombre = (product.denominacion ?? product.codArticulo).trim()
    const precio =
      product.precioVenta != null && Number.isFinite(product.precioVenta)
        ? `S/ ${formatMoney(product.precioVenta)}`
        : ''
    const serie = product.numeroSerie?.trim()
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Etiqueta ${product.codArticulo}</title>
<style>
  body{font-family:system-ui,sans-serif;margin:16px;color:#111}
  .box{width:280px;border:1px solid #222;padding:12px;text-align:center}
  img{width:200px;height:200px}
  .cod{font-size:18px;font-weight:600;margin-top:8px;letter-spacing:.02em}
  .nom{font-size:13px;margin-top:4px}
  .pre{font-size:16px;font-weight:600;margin-top:6px}
  .meta{font-size:11px;color:#444;margin-top:6px}
  @media print{body{margin:0}.box{border:none}}
</style></head><body>
<div class="box">
  <img src="${dataUrl}" alt="QR ${product.codArticulo}"/>
  <div class="cod">${escapeHtml(product.codArticulo)}</div>
  <div class="nom">${escapeHtml(nombre)}</div>
  ${precio ? `<div class="pre">${escapeHtml(precio)}</div>` : ''}
  ${serie ? `<div class="meta">Serie ${escapeHtml(serie)}</div>` : ''}
  <div class="meta">Escanear en Venta rápida</div>
</div>
<script>window.onload=function(){window.print()}</script>
</body></html>`
    const w = window.open('', '_blank', 'noopener,noreferrer,width=360,height=520')
    if (!w) {
      return
    }
    w.document.write(html)
    w.document.close()
  }

  if (error) return <Alert type="error" showIcon message={error} />
  if (!dataUrl) return <Spin />

  return (
    <div className="product-etiqueta">
      <img className="product-etiqueta__qr" src={dataUrl} alt={`QR ${product.codArticulo}`} width={size} height={size} />
      <Text strong className="product-etiqueta__cod">
        {product.codArticulo}
      </Text>
      {product.denominacion ? (
        <Text type="secondary" className="product-etiqueta__nom">
          {product.denominacion}
        </Text>
      ) : null}
      {product.precioVenta != null ? (
        <Text className="product-etiqueta__pre">S/ {formatMoney(product.precioVenta)}</Text>
      ) : null}
      {showPrint ? (
        <Button icon={<PrinterOutlined />} onClick={imprimir} block style={{ marginTop: 12 }}>
          Imprimir etiqueta QR
        </Button>
      ) : null}
    </div>
  )
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

import { useEffect, useRef, useState } from 'react'
import { Alert, Modal, Spin, Typography } from 'antd'
import jsQR from 'jsqr'
import { parseProductScanPayload } from '../../utils/productScanCode'
import '../../styles/product-scan.css'

const { Text } = Typography

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>
}

type Props = {
  open: boolean
  onClose: () => void
  /** Código ya normalizado para lookup (serie o artículo). */
  onScan: (codigo: string) => void
}

function hasBarcodeDetector(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window
}

/**
 * Escaneo PWA con cámara del teléfono.
 * Preferencia: QR (CREDIX1|…). BarcodeDetector también lee Code128 si el
 * navegador lo soporta; fallback jsQR solo decodifica QR.
 */
export function ProductScanCameraModal({ open, onClose, onScan }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)
  const lockedRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [hint, setHint] = useState('Apunte al QR de la etiqueta')

  useEffect(() => {
    if (!open) return

    let cancelled = false
    lockedRef.current = false
    setError(null)
    setReady(false)
    setHint(
      hasBarcodeDetector()
        ? 'QR o Code128 · etiqueta del producto'
        : 'QR de la etiqueta (jsQR)',
    )

    const stop = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    const emit = (raw: string) => {
      if (lockedRef.current || cancelled) return
      const parsed = parseProductScanPayload(raw)
      if (!parsed.codigo) return
      lockedRef.current = true
      onScan(parsed.codigo)
      onClose()
    }

    const tick = async (detector: BarcodeDetectorLike | null) => {
      if (cancelled || lockedRef.current) return
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(() => void tick(detector))
        return
      }

      const w = video.videoWidth
      const h = video.videoHeight
      if (w < 16 || h < 16) {
        rafRef.current = requestAnimationFrame(() => void tick(detector))
        return
      }

      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) {
        rafRef.current = requestAnimationFrame(() => void tick(detector))
        return
      }
      ctx.drawImage(video, 0, 0, w, h)

      try {
        if (detector) {
          const codes = await detector.detect(canvas)
          const value = codes.find((c) => (c.rawValue ?? '').trim())?.rawValue
          if (value) {
            emit(value)
            return
          }
        } else {
          const image = ctx.getImageData(0, 0, w, h)
          const qr = jsQR(image.data, image.width, image.height, {
            inversionAttempts: 'dontInvert',
          })
          if (qr?.data) {
            emit(qr.data)
            return
          }
        }
      } catch {
        /* frame fallido: seguir */
      }

      rafRef.current = requestAnimationFrame(() => void tick(detector))
    }

    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Este navegador no permite cámara. Use Chrome/Edge en el teléfono o escriba el código.')
          return
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        setReady(true)

        let detector: BarcodeDetectorLike | null = null
        if (hasBarcodeDetector()) {
          try {
            const BD = (window as unknown as { BarcodeDetector: new (o?: { formats?: string[] }) => BarcodeDetectorLike })
              .BarcodeDetector
            detector = new BD({ formats: ['qr_code', 'code_128', 'ean_13', 'code_39'] })
          } catch {
            detector = null
          }
        }

        rafRef.current = requestAnimationFrame(() => void tick(detector))
      } catch (e) {
        const msg =
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Permiso de cámara denegado. Actívelo en el navegador y reintente.'
            : 'No se pudo abrir la cámara. Escriba o pegue el código de la etiqueta.'
        if (!cancelled) setError(msg)
      }
    })()

    return () => {
      cancelled = true
      stop()
    }
  }, [open, onClose, onScan])

  return (
    <Modal
      open={open}
      title="Escanear etiqueta"
      onCancel={onClose}
      footer={null}
      destroyOnHidden
      width="min(440px, 96vw)"
      className="product-scan-modal"
      wrapClassName="credix-modal-operativo"
    >
      {error ? (
        <Alert type="warning" showIcon message={error} />
      ) : (
        <div className="product-scan">
          {!ready ? (
            <div className="product-scan__loading">
              <Spin />
              <Text type="secondary">Abriendo cámara…</Text>
            </div>
          ) : null}
          <div className={`product-scan__viewport${ready ? '' : ' product-scan__viewport--hidden'}`}>
            <video ref={videoRef} className="product-scan__video" playsInline muted />
            <div className="product-scan__frame" aria-hidden />
          </div>
          <canvas ref={canvasRef} className="product-scan__canvas" />
          <Text type="secondary" className="product-scan__hint">
            {hint}. El QR se imprime al rematar (CREDIX1|código).
          </Text>
        </div>
      )}
    </Modal>
  )
}

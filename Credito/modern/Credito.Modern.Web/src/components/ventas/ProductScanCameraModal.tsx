import { useEffect, useRef, useState } from 'react'
import { Alert, Spin, Typography } from 'antd'
import { CredixModal } from '../credix/CredixModal'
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
  /**
   * Recibe el código normalizado (serie o artículo).
   * Si lanza / rechaza, el modal permanece abierto para reintentar.
   */
  onScan: (codigo: string) => void | Promise<void>
}

function hasBarcodeDetector(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window
}

/**
 * Escaneo PWA con cámara del teléfono.
 * Preferencia QR (CREDIX1|…). BarcodeDetector + fallback jsQR por frame.
 */
export function ProductScanCameraModal({ open, onClose, onScan }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number>(0)
  const lockedRef = useRef(false)
  const onScanRef = useRef(onScan)
  const onCloseRef = useRef(onClose)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('Apunte al QR de la etiqueta')

  onScanRef.current = onScan
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return

    let cancelled = false
    lockedRef.current = false
    setError(null)
    setReady(false)
    setBusy(false)
    setHint(
      hasBarcodeDetector()
        ? 'QR o Code128 · etiqueta del producto'
        : 'QR de la etiqueta (cámara)',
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
      setBusy(true)
      void (async () => {
        try {
          await onScanRef.current(parsed.codigo)
          if (!cancelled) onCloseRef.current()
        } catch {
          if (!cancelled) {
            lockedRef.current = false
            setBusy(false)
            rafRef.current = requestAnimationFrame(() => void tick(detectorRef.current))
          }
        }
      })()
    }

    const detectorRef: { current: BarcodeDetectorLike | null } = { current: null }

    const decodeFrame = async (detector: BarcodeDetectorLike | null): Promise<string | null> => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState < 2) return null

      const w = video.videoWidth
      const h = video.videoHeight
      if (w < 16 || h < 16) return null

      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return null
      ctx.drawImage(video, 0, 0, w, h)

      if (detector) {
        try {
          const codes = await detector.detect(canvas)
          const value = codes.find((c) => (c.rawValue ?? '').trim())?.rawValue?.trim()
          if (value) return value
        } catch {
          /* seguir a jsQR */
        }
      }

      try {
        const image = ctx.getImageData(0, 0, w, h)
        const qr = jsQR(image.data, image.width, image.height, {
          inversionAttempts: 'attemptBoth',
        })
        if (qr?.data?.trim()) return qr.data.trim()
      } catch {
        /* frame fallido */
      }
      return null
    }

    const tick = async (detector: BarcodeDetectorLike | null) => {
      if (cancelled || lockedRef.current) return
      try {
        const value = await decodeFrame(detector)
        if (value) {
          emit(value)
          return
        }
      } catch {
        /* continuar */
      }
      rafRef.current = requestAnimationFrame(() => void tick(detector))
    }

    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError(
            'Este navegador no permite cámara. Use Chrome/Edge en el teléfono (HTTPS) o escriba el código.',
          )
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
            const BD = (
              window as unknown as {
                BarcodeDetector: new (o?: { formats?: string[] }) => BarcodeDetectorLike
              }
            ).BarcodeDetector
            detector = new BD({ formats: ['qr_code', 'code_128', 'ean_13', 'code_39'] })
          } catch {
            detector = null
          }
        }
        detectorRef.current = detector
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
  }, [open])

  return (
    <CredixModal
      open={open}
      title="Escanear etiqueta"
      onCancel={onClose}
      footer={null}
      width="min(440px, 96vw)"
      className="product-scan-modal"
      wrapClassName="credix-modal-operativo"
      maskClosable={!busy}
      closable={!busy}
    >
      {error ? (
        <Alert type="warning" showIcon message={error} />
      ) : (
        <div className="product-scan">
          {!ready || busy ? (
            <div className="product-scan__loading">
              <Spin />
              <Text type="secondary">{busy ? 'Validando producto…' : 'Abriendo cámara…'}</Text>
            </div>
          ) : null}
          <div
            className={`product-scan__viewport${ready && !busy ? '' : ' product-scan__viewport--hidden'}`}
          >
            <video ref={videoRef} className="product-scan__video" playsInline muted />
            <div className="product-scan__frame" aria-hidden />
          </div>
          <canvas ref={canvasRef} className="product-scan__canvas" />
          <Text type="secondary" className="product-scan__hint">
            {hint}. El QR se imprime al rematar (CREDIX1|código).
          </Text>
        </div>
      )}
    </CredixModal>
  )
}

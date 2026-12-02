import { apiFetch } from '../api/client'
import { ApiError } from '../api/errors'
import type { LoginTokenResponse } from '../types/api'
import {
  base64UrlABytes,
  bytesABase64Url,
  guardarHuellaLocal,
  type HuellaLocal,
} from './huellaLocal'

export { borrarHuellaLocal, leerHuellaLocal, type HuellaLocal } from './huellaLocal'

type HuellaOpciones = {
  ceremonyId: string
  options: Record<string, unknown>
}

type HuellaRegistroResponse = {
  credentialId: string
}

export async function plataformaConHuella(): Promise<boolean> {
  if (!window.isSecureContext || typeof window.PublicKeyCredential === 'undefined') {
    return false
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export async function registrarHuella(usuario: string, oficinaId: number): Promise<void> {
  const start = await apiFetch<HuellaOpciones>('/auth/huella/registro/opciones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  const created = await navigator.credentials.create({
    publicKey: opcionesDeRegistro(start.options),
  })
  if (!created || created.type !== 'public-key') {
    throw new Error('El equipo no entregó la huella.')
  }
  const done = await apiFetch<HuellaRegistroResponse>('/auth/huella/registro/verificar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ceremonyId: start.ceremonyId,
      credential: credencialCreada(created as PublicKeyCredential),
    }),
  })
  guardarHuellaLocal({
    credentialId: done.credentialId,
    usuario,
    oficinaId,
  })
}

export async function ingresarConHuella(local: HuellaLocal): Promise<LoginTokenResponse> {
  const start = await apiFetch<HuellaOpciones>('/auth/huella/acceso/opciones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credentialId: local.credentialId }),
  })
  const asserted = await navigator.credentials.get({
    publicKey: opcionesDeAcceso(start.options),
  })
  if (!asserted || asserted.type !== 'public-key') {
    throw new Error('El equipo no confirmó la huella.')
  }
  return apiFetch<LoginTokenResponse>('/auth/huella/acceso/verificar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ceremonyId: start.ceremonyId,
      credential: credencialAfirmada(asserted as PublicKeyCredential),
    }),
  })
}

export function mensajeHuella(err: unknown): string {
  if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
    return 'No se confirmó la huella.'
  }
  if (err instanceof ApiError) {
    return err.problem?.detail?.trim() || 'No se pudo usar la huella en este equipo.'
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message
  }
  return 'No se pudo usar la huella en este equipo.'
}

function opcionesDeRegistro(options: Record<string, unknown>): PublicKeyCredentialCreationOptions {
  const user = record(options.user)
  const rp = record(options.rp)
  const params = Array.isArray(options.pubKeyCredParams) ? options.pubKeyCredParams : []
  return {
    challenge: bytes(options.challenge),
    rp: {
      name: texto(rp.name, 'CrediConfiable'),
      id: typeof rp.id === 'string' ? rp.id : undefined,
    },
    user: {
      id: bytes(user.id),
      name: texto(user.name, 'usuario'),
      displayName: texto(user.displayName, texto(user.name, 'usuario')),
    },
    pubKeyCredParams: params.map((item) => {
      const row = record(item)
      return {
        type: 'public-key',
        alg: typeof row.alg === 'number' ? row.alg : -7,
      }
    }),
    timeout: typeof options.timeout === 'number' ? options.timeout : 60_000,
    attestation: 'none',
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'discouraged',
      requireResidentKey: false,
      userVerification: 'required',
    },
    excludeCredentials: listaCredenciales(options.excludeCredentials),
  }
}

function opcionesDeAcceso(options: Record<string, unknown>): PublicKeyCredentialRequestOptions {
  return {
    challenge: bytes(options.challenge),
    timeout: typeof options.timeout === 'number' ? options.timeout : 60_000,
    rpId: typeof options.rpId === 'string' ? options.rpId : undefined,
    userVerification: 'required',
    allowCredentials: listaCredenciales(options.allowCredentials),
  }
}

function listaCredenciales(value: unknown): PublicKeyCredentialDescriptor[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => {
    const row = record(item)
    const transports = Array.isArray(row.transports)
      ? row.transports.filter((t): t is AuthenticatorTransport => typeof t === 'string')
      : undefined
    return {
      type: 'public-key',
      id: bytes(row.id),
      transports,
    }
  })
}

function credencialCreada(cred: PublicKeyCredential) {
  const response = cred.response as AuthenticatorAttestationResponse
  const transports = typeof response.getTransports === 'function' ? response.getTransports() : ['internal']
  return {
    id: cred.id,
    rawId: bytesABase64Url(cred.rawId),
    type: cred.type,
    authenticatorAttachment: cred.authenticatorAttachment ?? undefined,
    clientExtensionResults: cred.getClientExtensionResults(),
    response: {
      attestationObject: bytesABase64Url(response.attestationObject),
      clientDataJSON: bytesABase64Url(response.clientDataJSON),
      transports: transports.length > 0 ? transports : ['internal'],
    },
  }
}

function credencialAfirmada(cred: PublicKeyCredential) {
  const response = cred.response as AuthenticatorAssertionResponse
  return {
    id: cred.id,
    rawId: bytesABase64Url(cred.rawId),
    type: cred.type,
    authenticatorAttachment: cred.authenticatorAttachment ?? undefined,
    clientExtensionResults: cred.getClientExtensionResults(),
    response: {
      authenticatorData: bytesABase64Url(response.authenticatorData),
      clientDataJSON: bytesABase64Url(response.clientDataJSON),
      signature: bytesABase64Url(response.signature),
      userHandle: response.userHandle ? bytesABase64Url(response.userHandle) : undefined,
    },
  }
}

function bytes(value: unknown): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('El servidor no entregó un reto de huella válido.')
  }
  return base64UrlABytes(value)
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function texto(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback
}

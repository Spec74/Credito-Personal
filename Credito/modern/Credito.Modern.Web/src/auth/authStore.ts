import { createContext } from 'react'
import type { LoginRequest, LoginTokenResponse, SessionInfo } from '../types/api'

export interface AuthContextValue {
  session: SessionInfo | null
  isLoading: boolean
  isAuthenticated: boolean
  /** Tras login con clave temporal: bloquear app hasta cambiar clave. */
  requiereCambioClave: boolean
  clearRequiereCambioClave: () => void
  login: (request: LoginRequest) => Promise<void>
  loginWithTokens: (tokens: LoginTokenResponse, recordarSesion: boolean) => Promise<void>
  logout: () => void
  refreshSession: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

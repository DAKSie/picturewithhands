import { type ReactNode } from 'react'
import { CameraContext } from './cameraContext'
import { useCameraState } from './useCamera'

/**
 * Shared camera lifecycle for Permission → Framing.
 * Lifted via context (not a bare hook per screen) so the MediaStream survives
 * the phase transition; both screens still call useCamera() against one instance.
 */
export function CameraProvider({ children }: { children: ReactNode }) {
  const value = useCameraState()
  return (
    <CameraContext.Provider value={value}>{children}</CameraContext.Provider>
  )
}

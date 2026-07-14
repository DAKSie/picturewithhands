import { createContext } from 'react'
import type { UseCameraReturn } from './useCamera'

export const CameraContext = createContext<UseCameraReturn | null>(null)

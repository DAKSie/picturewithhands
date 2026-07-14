import { createContext } from 'react'
import type { UsePhotoStripReturn } from './usePhotoStrip'

export const PhotoStripContext = createContext<UsePhotoStripReturn | null>(null)

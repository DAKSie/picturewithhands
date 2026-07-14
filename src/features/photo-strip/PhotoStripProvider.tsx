import { type ReactNode } from 'react'
import { PhotoStripContext } from './photoStripContext'
import { usePhotoStripState } from './usePhotoStrip'

/**
 * Owns the photo-booth strip buffer (≤3 solved captures) and JPG export
 * lifecycle. Nested beside GameProvider — gameplay capture ≠ strip storage.
 */
export function PhotoStripProvider({ children }: { children: ReactNode }) {
  const value = usePhotoStripState()
  return (
    <PhotoStripContext.Provider value={value}>
      {children}
    </PhotoStripContext.Provider>
  )
}

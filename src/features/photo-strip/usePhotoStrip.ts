import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { PhotoStripContext } from './photoStripContext'
import { exportPhotoStripJpg } from './exportPhotoStrip'
import {
  MAX_STRIP_PHOTOS,
  type PhotoStripExportStatus,
  type StripPhoto,
} from './types'

export type AddStripPhotoInput = {
  /** Source image URL (usually GameProvider capture.url). Cloned into strip storage. */
  imageUrl: string
  moves: number
  elapsedMs: number
}

export type PhotoStripState = {
  photos: StripPhoto[]
  exportStatus: PhotoStripExportStatus
  exportError: string | null
  isFull: boolean
  canExport: boolean
}

export type PhotoStripActions = {
  addPhoto: (input: AddStripPhotoInput) => Promise<boolean>
  clearStrip: () => void
  exportStrip: () => Promise<boolean>
  dismissExportStatus: () => void
}

export type UsePhotoStripReturn = PhotoStripState & PhotoStripActions

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `strip-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

/** Clone a blob URL so GameProvider can revoke its capture without wiping the strip. */
async function cloneObjectUrl(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('Could not copy the solved photo into the strip')
  }
  const blob = await response.blob()
  return URL.createObjectURL(blob)
}

function releasePhoto(photo: StripPhoto): void {
  URL.revokeObjectURL(photo.imageUrl)
}

function releaseAll(photos: StripPhoto[]): void {
  for (const photo of photos) {
    releasePhoto(photo)
  }
}

/**
 * Photo-booth strip buffer — max 3 solved captures plus client-side JPG export.
 * Independent of GameProvider so clearing a capture / returning to camera
 * never destroys saved strip entries.
 */
export function usePhotoStripState(): UsePhotoStripReturn {
  const [photos, setPhotos] = useState<StripPhoto[]>([])
  const [exportStatus, setExportStatus] =
    useState<PhotoStripExportStatus>('idle')
  const [exportError, setExportError] = useState<string | null>(null)
  const photosRef = useRef(photos)

  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  const addPhoto = useCallback(async (input: AddStripPhotoInput) => {
    if (photosRef.current.length >= MAX_STRIP_PHOTOS) {
      return false
    }

    const imageUrl = await cloneObjectUrl(input.imageUrl)
    const entry: StripPhoto = {
      id: createId(),
      imageUrl,
      createdAt: Date.now(),
      moves: input.moves,
      elapsedMs: input.elapsedMs,
    }

    let added = false
    setPhotos((prev) => {
      if (prev.length >= MAX_STRIP_PHOTOS) {
        URL.revokeObjectURL(imageUrl)
        return prev
      }
      added = true
      photosRef.current = [...prev, entry]
      return photosRef.current
    })
    if (!added) return false
    setExportStatus('idle')
    setExportError(null)
    return true
  }, [])

  const clearStrip = useCallback(() => {
    releaseAll(photosRef.current)
    photosRef.current = []
    setPhotos([])
    setExportStatus('idle')
    setExportError(null)
  }, [])

  const exportStrip = useCallback(async () => {
    const current = photosRef.current
    if (current.length === 0) return false

    setExportStatus('exporting')
    setExportError(null)
    try {
      await exportPhotoStripJpg(current)
      setExportStatus('success')
      return true
    } catch (error) {
      setExportStatus('error')
      setExportError(
        error instanceof Error ? error.message : 'Export failed',
      )
      return false
    }
  }, [])

  const dismissExportStatus = useCallback(() => {
    setExportStatus('idle')
    setExportError(null)
  }, [])

  useEffect(() => {
    return () => {
      releaseAll(photosRef.current)
    }
  }, [])

  return useMemo(
    () => ({
      photos,
      exportStatus,
      exportError,
      isFull: photos.length >= MAX_STRIP_PHOTOS,
      canExport: photos.length > 0,
      addPhoto,
      clearStrip,
      exportStrip,
      dismissExportStatus,
    }),
    [
      photos,
      exportStatus,
      exportError,
      addPhoto,
      clearStrip,
      exportStrip,
      dismissExportStatus,
    ],
  )
}

export function usePhotoStrip(): UsePhotoStripReturn {
  const value = useContext(PhotoStripContext)
  if (!value) {
    throw new Error('usePhotoStrip must be used within a PhotoStripProvider')
  }
  return value
}

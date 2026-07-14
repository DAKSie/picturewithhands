export const MAX_STRIP_PHOTOS = 3

export type StripPhoto = {
  id: string
  /** Object URL owned by the strip buffer (independent of GameProvider). */
  imageUrl: string
  createdAt: number
  moves: number
  elapsedMs: number
}

export type PhotoStripExportStatus = 'idle' | 'exporting' | 'success' | 'error'

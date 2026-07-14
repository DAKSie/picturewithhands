import type { NormalizedRect } from '../hand-tracking'

/**
 * Longest edge of a stored capture. The confirmed square can be large on
 * high-res cameras; capping keeps ImageBitmap/blob memory bounded on mobile.
 */
export const MAX_CAPTURE_SIDE = 1024

const MIN_SOURCE_SIDE = 8
const CAPTURE_MIME = 'image/jpeg'
const CAPTURE_QUALITY = 0.92

export type CapturedImage = {
  /** Object URL of the encoded crop — used for CSS tile backgrounds. */
  url: string
  /**
   * Decoded pixel store when the browser supports createImageBitmap
   * (all modern targets incl. iOS 15+ Safari); null on legacy fallback.
   */
  bitmap: ImageBitmap | null
  /** Square edge length in pixels. */
  side: number
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Could not encode the captured image'))
        }
      },
      CAPTURE_MIME,
      CAPTURE_QUALITY,
    )
  })
}

/**
 * Captures the confirmed framing square from the live video.
 *
 * The square is a NormalizedRect in unmirrored source space (the same space
 * useFrameSelection works in), so the crop matches exactly what the
 * FrameOverlay showed. The crop is drawn once to a canvas (downscaled to
 * MAX_CAPTURE_SIDE), encoded once to a blob URL for CSS rendering, and kept
 * as an ImageBitmap where supported — a single decoded copy, no per-tile
 * pixel slices.
 */
export async function captureSquareFromVideo(
  video: HTMLVideoElement,
  square: NormalizedRect,
): Promise<CapturedImage> {
  const sourceWidth = video.videoWidth
  const sourceHeight = video.videoHeight
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error('The camera frame is not ready yet')
  }

  const sx = square.x * sourceWidth
  const sy = square.y * sourceHeight
  // width/height map to the same pixel side (true square); min() guards drift.
  const sourceSide = Math.min(
    square.width * sourceWidth,
    square.height * sourceHeight,
  )
  if (sourceSide < MIN_SOURCE_SIDE) {
    throw new Error('The selected frame is too small to capture')
  }

  const side = Math.min(Math.round(sourceSide), MAX_CAPTURE_SIDE)
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side

  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D is not available in this browser')
  }
  context.drawImage(video, sx, sy, sourceSide, sourceSide, 0, 0, side, side)

  const blob = await canvasToBlob(canvas)
  const url = URL.createObjectURL(blob)

  let bitmap: ImageBitmap | null = null
  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(canvas)
    } catch {
      bitmap = null
    }
  }

  return { url, bitmap, side }
}

/** Frees GPU/decoder memory and the object URL. Safe to call with null. */
export function releaseCapturedImage(image: CapturedImage | null): void {
  if (!image) return
  image.bitmap?.close()
  URL.revokeObjectURL(image.url)
}

export type TileBackgroundStyle = {
  backgroundSize: string
  backgroundPosition: string
}

/**
 * Slices the capture into an NxN grid at render time via CSS background
 * math: every tile shares the single decoded image (background scaled to
 * N×100%) and shows its own cell through background-position. This avoids
 * N² pixel copies while still giving each tile exactly one grid cell.
 *
 * background-position percentages map 0–100% across the scrollable range
 * (image size minus tile size = N-1 cells), hence the /(N-1) denominator.
 */
export function getTileBackgroundStyle(
  tileId: number,
  gridSize: number,
): TileBackgroundStyle {
  const col = tileId % gridSize
  const row = Math.floor(tileId / gridSize)
  const denominator = gridSize - 1

  return {
    backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
    backgroundPosition:
      denominator <= 0
        ? '0% 0%'
        : `${(col / denominator) * 100}% ${(row / denominator) * 100}%`,
  }
}

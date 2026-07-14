import { formatDuration } from '../../lib'
import type { StripPhoto } from './types'

const EXPORT_WIDTH = 1080
const PAPER = '#F4EFE3'
const INK = '#111111'
const ACCENT = '#FF3EA5'
const ACCENT_2 = '#4DE8D0'
const INFO = '#39C6F0'
const JPEG_QUALITY = 0.95

type StripLayout = {
  canvasWidth: number
  canvasHeight: number
  padding: number
  gap: number
  photoSize: number
  captionHeight: number
  headerHeight: number
  footerHeight: number
}

/** Layout adapts to 1 / 2 / 3 photos while staying ≥1080px wide. */
export function computeStripLayout(photoCount: number): StripLayout {
  const count = Math.max(1, Math.min(3, photoCount))
  const padding = 56
  const gap = 36
  const headerHeight = 110
  const footerHeight = 160
  const captionHeight = 72
  const photoSize = EXPORT_WIDTH - padding * 2
  const canvasHeight =
    padding +
    headerHeight +
    count * (photoSize + captionHeight) +
    (count - 1) * gap +
    footerHeight +
    padding

  return {
    canvasWidth: EXPORT_WIDTH,
    canvasHeight,
    padding,
    gap,
    photoSize,
    captionHeight,
    headerHeight,
    footerHeight,
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Failed to load a strip photo'))
    image.src = url
  })
}

function drawPaperTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, width, height)

  // Subtle grain — not a wallpaper, just a hint of booth paper.
  const density = Math.floor((width * height) / 900)
  for (let i = 0; i < density; i += 1) {
    const x = Math.random() * width
    const y = Math.random() * height
    const alpha = 0.02 + Math.random() * 0.04
    ctx.fillStyle = `rgba(17, 17, 17, ${alpha})`
    ctx.fillRect(x, y, 1.5, 1.5)
  }
}

function drawBrutalRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  shadowOffset = 10,
): void {
  ctx.fillStyle = INK
  ctx.fillRect(x + shadowOffset, y + shadowOffset, w, h)
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
  ctx.lineWidth = 8
  ctx.strokeStyle = INK
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8)
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function formatDate(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ms))
}

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode the photo strip'))
      },
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Delay revoke so Safari finishes the download handshake.
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/**
 * Paints a neo-brutalist booth strip (1–3 frames) to canvas and triggers a
 * JPG download. Layout height grows with photo count; width stays 1080px.
 */
export async function exportPhotoStripJpg(photos: StripPhoto[]): Promise<void> {
  if (photos.length === 0) {
    throw new Error('Add at least one photo before exporting')
  }
  if (photos.length > 3) {
    throw new Error('Strip export supports at most 3 photos')
  }

  const layout = computeStripLayout(photos.length)
  const canvas = document.createElement('canvas')
  canvas.width = layout.canvasWidth
  canvas.height = layout.canvasHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D is not available in this browser')
  }

  drawPaperTexture(ctx, layout.canvasWidth, layout.canvasHeight)

  // Outer booth border
  ctx.lineWidth = 16
  ctx.strokeStyle = INK
  ctx.strokeRect(12, 12, layout.canvasWidth - 24, layout.canvasHeight - 24)

  // Accent rail
  ctx.fillStyle = ACCENT
  ctx.fillRect(28, 28, 18, layout.canvasHeight - 56)
  ctx.fillStyle = ACCENT_2
  ctx.fillRect(layout.canvasWidth - 46, 28, 18, layout.canvasHeight - 56)

  const contentX = layout.padding
  let cursorY = layout.padding

  // Header chip
  drawBrutalRect(
    ctx,
    contentX,
    cursorY,
    layout.photoSize,
    layout.headerHeight - 24,
    INFO,
    8,
  )
  ctx.fillStyle = INK
  ctx.font = '700 54px "Archivo Black", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(
    'SWAP IT STRIP',
    contentX + 28,
    cursorY + (layout.headerHeight - 24) / 2,
  )

  cursorY += layout.headerHeight

  const images = await Promise.all(
    photos.map((photo) => loadImage(photo.imageUrl)),
  )

  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index]
    const image = images[index]
    const photoY = cursorY

    // Hard shadow + framed photo
    ctx.fillStyle = INK
    ctx.fillRect(contentX + 12, photoY + 12, layout.photoSize, layout.photoSize)

    ctx.save()
    roundRectPath(ctx, contentX, photoY, layout.photoSize, layout.photoSize, 4)
    ctx.clip()
    ctx.drawImage(image, contentX, photoY, layout.photoSize, layout.photoSize)
    ctx.restore()

    ctx.lineWidth = 10
    ctx.strokeStyle = INK
    ctx.strokeRect(
      contentX + 5,
      photoY + 5,
      layout.photoSize - 10,
      layout.photoSize - 10,
    )

    // Frame number badge
    const badgeSize = 56
    ctx.fillStyle = INK
    ctx.fillRect(contentX + 18, photoY + 18 + 6, badgeSize, badgeSize)
    ctx.fillStyle = ACCENT
    ctx.fillRect(contentX + 14, photoY + 14, badgeSize, badgeSize)
    ctx.fillStyle = INK
    ctx.font = '700 28px "Archivo Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      String(index + 1),
      contentX + 14 + badgeSize / 2,
      photoY + 14 + badgeSize / 2 + 1,
    )

    // Caption under photo
    const captionY = photoY + layout.photoSize + 18
    ctx.fillStyle = INK
    ctx.font = '700 28px "Space Grotesk", sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(
      `${photo.moves} moves  ·  ${formatDuration(photo.elapsedMs)}`,
      contentX + 8,
      captionY,
    )
    ctx.font = '500 22px "Space Grotesk", sans-serif'
    ctx.fillStyle = '#333333'
    ctx.fillText(formatDate(photo.createdAt), contentX + 8, captionY + 36)

    cursorY +=
      layout.photoSize +
      layout.captionHeight +
      (index < photos.length - 1 ? layout.gap : 0)
  }

  // Footer
  const footerY =
    layout.canvasHeight - layout.padding - layout.footerHeight + 24
  drawBrutalRect(
    ctx,
    contentX,
    footerY,
    layout.photoSize,
    layout.footerHeight - 40,
    ACCENT,
    8,
  )
  ctx.fillStyle = INK
  ctx.font = '700 64px "Archivo Black", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const footerMid = footerY + (layout.footerHeight - 40) / 2
  ctx.fillText('Swap It', contentX + 28, footerMid - 14)
  ctx.font = '600 26px "Space Grotesk", sans-serif'
  ctx.fillText(
    formatDate(Date.now()) + '  ·  photo booth',
    contentX + 28,
    footerMid + 28,
  )

  const blob = await canvasToJpegBlob(canvas)
  const stamp = new Date().toISOString().slice(0, 10)
  downloadBlob(blob, `swap-it-strip-${photos.length}x-${stamp}.jpg`)
}

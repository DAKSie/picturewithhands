/**
 * Hand landmark / framing geometry helpers.
 *
 * Maps MediaPipe normalized landmarks into the displayed video pixel space,
 * including CSS object-fit: cover cropping — reused by gesture/framing logic
 * in the next milestone.
 */

export type Point2D = {
  x: number
  y: number
}

/**
 * Maps a MediaPipe normalized landmark (x/y in 0–1 relative to the source
 * frame) into pixel coordinates inside an element that uses object-fit: cover.
 *
 * object-cover scales the source uniformly until it fully covers the display
 * box, then crops the overflow equally on the longer axis. Landmarks must use
 * that same scale and be shifted by the crop offset so overlay points land on
 * the visible pixels (not the cropped edges of the source frame).
 */
export function mapNormalizedLandmarkToObjectCover(
  landmark: { x: number; y: number },
  sourceWidth: number,
  sourceHeight: number,
  displayWidth: number,
  displayHeight: number,
): Point2D {
  if (
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    displayWidth <= 0 ||
    displayHeight <= 0
  ) {
    return { x: 0, y: 0 }
  }

  const sourceAspect = sourceWidth / sourceHeight
  const displayAspect = displayWidth / displayHeight

  let scale: number
  let offsetX: number
  let offsetY: number

  if (sourceAspect > displayAspect) {
    // Source is wider than the display: crop left/right.
    scale = displayHeight / sourceHeight
    const renderedWidth = sourceWidth * scale
    offsetX = (displayWidth - renderedWidth) / 2
    offsetY = 0
  } else {
    // Source is taller than the display: crop top/bottom.
    scale = displayWidth / sourceWidth
    const renderedHeight = sourceHeight * scale
    offsetX = 0
    offsetY = (displayHeight - renderedHeight) / 2
  }

  return {
    x: landmark.x * sourceWidth * scale + offsetX,
    y: landmark.y * sourceHeight * scale + offsetY,
  }
}

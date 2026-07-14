/**
 * Hand landmark / framing geometry helpers.
 *
 * All overlay coordinates must go through mapNormalizedLandmarkToObjectCover /
 * mapNormalizedSquareToObjectCoverRect so skeleton and frame stay in sync.
 */

export type Point2D = {
  x: number
  y: number
}

export type LandmarkLike = {
  x: number
  y: number
  z?: number
}

/** Normalized axis-aligned rect in MediaPipe image space (0–1 on each axis). */
export type NormalizedRect = {
  x: number
  y: number
  width: number
  height: number
}

export type DisplayRect = {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Must match any CSS horizontal flip on the <video> (e.g. scaleX(-1)).
 * Framing preview is unmirrored (false). Puzzle backdrop uses
 * MIRRORED_OVERLAY_MAPPING so landmarks stay aligned with a selfie flip.
 */
export type ObjectCoverMappingOptions = {
  mirrorX?: boolean
}

export const DEFAULT_OVERLAY_MAPPING: ObjectCoverMappingOptions = {
  mirrorX: false,
}

/** Pair with CSS scaleX(-1) on the live puzzle camera backdrop only. */
export const MIRRORED_OVERLAY_MAPPING: ObjectCoverMappingOptions = {
  mirrorX: true,
}

/**
 * Tunable pinch "feel" in normalized image space (0–1).
 * Lower = easier to count as a pinch; raise if accidental pinches fire often.
 */
export const PINCH_DISTANCE_THRESHOLD = 0.05

/**
 * How still the pinch midpoint must stay (normalized) to count toward confirm.
 */
export const STABILITY_RADIUS = 0.03

/**
 * Hold duration before a stable pinch locks the frame selection.
 */
export const HOLD_CONFIRM_DURATION_MS = 800

/**
 * Stable-pinch duration before a puzzle tile is picked up.
 * Short enough to feel responsive; long enough to reject flickers.
 */
export const PICKUP_HOLD_MS = 200

/** EMA blend for pinch midpoint smoothing (0–1). Higher = snappier, lower = calmer. */
export const PINCH_SMOOTHING_FACTOR = 0.35

/**
 * Stable hold before thumbs-down rejects the capture and returns to framing.
 */
export const THUMBS_DOWN_HOLD_MS = 500

/**
 * Thumbs-down in MediaPipe image space (y increases downward).
 * Thumb extended toward the bottom of the frame; other fingers curled.
 * Rejects while pinching so puzzle swap gestures stay independent.
 */
export function isThumbsDown(landmarks: readonly LandmarkLike[]): boolean {
  if (landmarks.length < 21) return false
  if (isPinching(landmarks)) return false

  const wrist = landmarks[0]
  const thumbTip = landmarks[4]
  const thumbIp = landmarks[3]
  const thumbMcp = landmarks[2]
  const indexTip = landmarks[8]
  const middleTip = landmarks[12]
  const ringTip = landmarks[16]
  const pinkyTip = landmarks[20]
  const indexPip = landmarks[6]
  const middlePip = landmarks[10]
  const ringPip = landmarks[14]
  const pinkyPip = landmarks[18]
  const indexMcp = landmarks[5]
  const middleMcp = landmarks[9]
  const ringMcp = landmarks[13]
  const pinkyMcp = landmarks[17]

  const thumbExtendedDown =
    thumbTip.y > thumbIp.y + 0.015 &&
    thumbIp.y > thumbMcp.y &&
    thumbTip.y > wrist.y + 0.04

  if (!thumbExtendedDown) return false
  if (distance2D(thumbTip, thumbMcp) < 0.07) return false

  const fingerCurled = (
    tip: LandmarkLike,
    pip: LandmarkLike,
    mcp: LandmarkLike,
  ) => distance2D(tip, mcp) < distance2D(pip, mcp) * 1.4

  const fingersCurled =
    fingerCurled(indexTip, indexPip, indexMcp) &&
    fingerCurled(middleTip, middlePip, middleMcp) &&
    fingerCurled(ringTip, ringPip, ringMcp) &&
    fingerCurled(pinkyTip, pinkyPip, pinkyMcp)

  if (!fingersCurled) return false

  // Thumb tip clearly below the curled fingertip cluster.
  return (
    thumbTip.y > indexTip.y + 0.035 &&
    thumbTip.y > middleTip.y + 0.035 &&
    thumbTip.y > ringTip.y + 0.02
  )
}

/**
 * Maps a MediaPipe normalized landmark (x/y in 0–1 relative to the source
 * frame) into pixel coordinates inside an element that uses object-fit: cover.
 *
 * object-cover scales the source uniformly until it fully covers the display
 * box, then crops the overflow equally on the longer axis. Landmarks must use
 * that same scale and be shifted by the crop offset so overlay points land on
 * the visible pixels (not the cropped edges of the source frame).
 *
 * If options.mirrorX is true, x is mirrored after that mapping to match a
 * CSS scaleX(-1) selfie preview on the video element.
 */
export function mapNormalizedLandmarkToObjectCover(
  landmark: { x: number; y: number },
  sourceWidth: number,
  sourceHeight: number,
  displayWidth: number,
  displayHeight: number,
  options: ObjectCoverMappingOptions = DEFAULT_OVERLAY_MAPPING,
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

  let x = landmark.x * sourceWidth * scale + offsetX
  const y = landmark.y * sourceHeight * scale + offsetY

  if (options.mirrorX) {
    x = displayWidth - x
  }

  return { x, y }
}

/**
 * Maps a normalized rect through the same object-cover (+ optional mirror)
 * path used for landmarks. Corner order is normalized after mirroring so
 * left/top always refer to the visual top-left on screen.
 */
export function mapNormalizedSquareToObjectCoverRect(
  rect: NormalizedRect,
  sourceWidth: number,
  sourceHeight: number,
  displayWidth: number,
  displayHeight: number,
  options: ObjectCoverMappingOptions = DEFAULT_OVERLAY_MAPPING,
): DisplayRect {
  const a = mapNormalizedLandmarkToObjectCover(
    { x: rect.x, y: rect.y },
    sourceWidth,
    sourceHeight,
    displayWidth,
    displayHeight,
    options,
  )
  const b = mapNormalizedLandmarkToObjectCover(
    { x: rect.x + rect.width, y: rect.y + rect.height },
    sourceWidth,
    sourceHeight,
    displayWidth,
    displayHeight,
    options,
  )

  const left = Math.min(a.x, b.x)
  const top = Math.min(a.y, b.y)
  return {
    left,
    top,
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  }
}

export function distance2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

/**
 * True when thumb tip (4) and index tip (8) are within PINCH_DISTANCE_THRESHOLD.
 */
export function isPinching(landmarks: readonly LandmarkLike[]): boolean {
  const thumbTip = landmarks[4]
  const indexTip = landmarks[8]
  if (!thumbTip || !indexTip) return false
  return distance2D(thumbTip, indexTip) <= PINCH_DISTANCE_THRESHOLD
}

export function pinchMidpoint(landmarks: readonly LandmarkLike[]): Point2D {
  const thumbTip = landmarks[4]
  const indexTip = landmarks[8]
  if (!thumbTip || !indexTip) {
    return { x: 0, y: 0 }
  }
  return {
    x: (thumbTip.x + indexTip.x) / 2,
    y: (thumbTip.y + indexTip.y) / 2,
  }
}

/**
 * Exponential moving average between points.
 * Blends toward `current` by `smoothingFactor` so frame-to-frame landmark
 * jitter is damped without adding a long laggy trail (factor ~0.3–0.4).
 */
export function smoothPoint(
  previous: Point2D | null,
  current: Point2D,
  smoothingFactor: number,
): Point2D {
  if (!previous) return current
  const t = Math.min(1, Math.max(0, smoothingFactor))
  return {
    x: previous.x * (1 - t) + current.x * t,
    y: previous.y * (1 - t) + current.y * t,
  }
}

/**
 * Build a selection rect from an anchor corner to the current pinch point.
 *
 * Math runs in source **pixel** space so max(|dx|, |dy|) yields a true square
 * on the camera frame — equal normalized size on x/y would be rectangular on
 * non-square video and make the overlay look offset from the hand.
 * Returned width/height are normalized (divide by source dimensions).
 */
export function squareFromAnchorCorner(
  anchor: Point2D,
  current: Point2D,
  sourceWidth: number,
  sourceHeight: number,
): NormalizedRect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { x: anchor.x, y: anchor.y, width: 0, height: 0 }
  }

  const ax = anchor.x * sourceWidth
  const ay = anchor.y * sourceHeight
  const cx = current.x * sourceWidth
  const cy = current.y * sourceHeight
  const dx = cx - ax
  const dy = cy - ay

  let side = Math.max(Math.abs(dx), Math.abs(dy))
  let px = dx >= 0 ? ax : ax - side
  let py = dy >= 0 ? ay : ay - side

  if (px < 0) {
    side += px
    px = 0
  }
  if (py < 0) {
    side += py
    py = 0
  }
  side = Math.min(side, sourceWidth - px, sourceHeight - py)
  side = Math.max(0, side)

  return {
    x: px / sourceWidth,
    y: py / sourceHeight,
    width: side / sourceWidth,
    height: side / sourceHeight,
  }
}

import {
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision'
import {
  DEFAULT_OVERLAY_MAPPING,
  mapNormalizedLandmarkToObjectCover,
  type ObjectCoverMappingOptions,
} from './gestureUtils'

type HandLandmarkOverlayProps = {
  result: HandLandmarkerResult | null
  displayWidth: number
  displayHeight: number
  sourceWidth: number
  sourceHeight: number
  /** Must match any CSS mirror on the video (e.g. puzzle selfie backdrop). */
  mapping?: ObjectCoverMappingOptions
  className?: string
}

/**
 * Debug overlay: 21 landmark dots + MediaPipe HAND_CONNECTIONS skeleton.
 * Uses the shared object-cover mapper (same options as FrameOverlay / puzzle hit-test).
 */
export function HandLandmarkOverlay({
  result,
  displayWidth,
  displayHeight,
  sourceWidth,
  sourceHeight,
  mapping = DEFAULT_OVERLAY_MAPPING,
  className = '',
}: HandLandmarkOverlayProps) {
  if (
    !result ||
    displayWidth <= 0 ||
    displayHeight <= 0 ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return null
  }

  const hand = result.landmarks[0]
  if (!hand) return null

  const points = hand.map((landmark) =>
    mapNormalizedLandmarkToObjectCover(
      landmark,
      sourceWidth,
      sourceHeight,
      displayWidth,
      displayHeight,
      mapping,
    ),
  )

  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full text-brand-info ${className}`}
      width={displayWidth}
      height={displayHeight}
      viewBox={`0 0 ${displayWidth} ${displayHeight}`}
      aria-hidden
    >
      {HandLandmarker.HAND_CONNECTIONS.map((connection, index) => {
        const start = points[connection.start]
        const end = points[connection.end]
        if (!start || !end) return null
        return (
          <line
            key={`c-${index}`}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
          />
        )
      })}
      {points.map((point, index) => (
        <circle
          key={`p-${index}`}
          cx={point.x}
          cy={point.y}
          r={4}
          fill="currentColor"
          stroke="#111111"
          strokeWidth={1.5}
        />
      ))}
    </svg>
  )
}

import { forwardRef, useEffect, useRef } from 'react'

type CameraFeedProps = {
  stream: MediaStream
  className?: string
  /**
   * Horizontal selfie mirror (CSS only). Does not affect capture bitmap or
   * MediaPipe landmarks — pair with MIRRORED_OVERLAY_MAPPING when true.
   */
  mirrored?: boolean
}

/**
 * Live camera preview. Attaches `stream` to a muted, inline <video> via
 * srcObject (required for iOS Safari) and fills its box with object-cover.
 *
 * Optional CSS scaleX(-1) via `mirrored` is display-only — MediaPipe still
 * sees the unmirrored video bitmap. Any mirrored feed must pass
 * MIRRORED_OVERLAY_MAPPING to overlay / hit-test mappers.
 */
export const CameraFeed = forwardRef<HTMLVideoElement, CameraFeedProps>(
  function CameraFeed({ stream, className = '', mirrored = false }, ref) {
    const localRef = useRef<HTMLVideoElement | null>(null)

    useEffect(() => {
      const video = localRef.current
      if (!video) return

      video.srcObject = stream

      return () => {
        video.srcObject = null
      }
    }, [stream])

    return (
      <video
        ref={(node) => {
          localRef.current = node
          if (typeof ref === 'function') {
            ref(node)
          } else if (ref) {
            ref.current = node
          }
        }}
        autoPlay
        playsInline
        muted
        className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''} ${className}`}
      />
    )
  },
)

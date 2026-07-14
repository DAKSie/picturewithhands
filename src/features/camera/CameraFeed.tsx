import { forwardRef, useEffect, useRef } from 'react'

type CameraFeedProps = {
  stream: MediaStream
  className?: string
}

/**
 * Live camera preview. Attaches `stream` to a muted, inline <video> via
 * srcObject (required for iOS Safari) and fills its box with object-cover.
 */
export const CameraFeed = forwardRef<HTMLVideoElement, CameraFeedProps>(
  function CameraFeed({ stream, className = '' }, ref) {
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
        className={`h-full w-full object-cover ${className}`}
      />
    )
  },
)

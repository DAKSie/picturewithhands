import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Tunable detection cadence. 0 = detect every animation frame (fine on desktop).
 * Raise to ~41–50ms (~20–24fps) if iPhone FPS testing needs it — this timestamp
 * throttle is the place to optimize before rewriting the loop.
 */
const MIN_DETECT_INTERVAL_MS = 0

export type UseHandTrackingLoopReturn = {
  result: HandLandmarkerResult | null
  /** Rolling detection FPS for milestone verification (temporary debug). */
  fps: number
}

/**
 * requestAnimationFrame loop that runs detectFrame against a live video.
 * Throttling is timestamp-based so we can cap FPS later without frame-skip math.
 */
export function useHandTrackingLoop(
  videoRef: RefObject<HTMLVideoElement | null>,
  detectFrame: (
    videoElement: HTMLVideoElement,
    timestampMs: number,
  ) => HandLandmarkerResult | null,
): UseHandTrackingLoopReturn {
  const [result, setResult] = useState<HandLandmarkerResult | null>(null)
  const [fps, setFps] = useState(0)
  const detectFrameRef = useRef(detectFrame)

  useEffect(() => {
    detectFrameRef.current = detectFrame
  }, [detectFrame])

  useEffect(() => {
    let rafId = 0
    let lastDetectAt = 0
    let lastTimestampMs = -1
    let framesInWindow = 0
    let windowStart = performance.now()

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick)

      const video = videoRef.current
      if (!video) return

      if (
        MIN_DETECT_INTERVAL_MS > 0 &&
        now - lastDetectAt < MIN_DETECT_INTERVAL_MS
      ) {
        return
      }

      // MediaPipe requires strictly increasing timestamps in VIDEO mode.
      const timestampMs = now <= lastTimestampMs ? lastTimestampMs + 1 : now
      lastTimestampMs = timestampMs
      lastDetectAt = now

      const next = detectFrameRef.current(video, timestampMs)
      setResult(next)

      framesInWindow += 1
      const elapsed = now - windowStart
      if (elapsed >= 1000) {
        setFps(Math.round((framesInWindow * 1000) / elapsed))
        framesInWindow = 0
        windowStart = now
      }
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [videoRef])

  return { result, fps }
}

import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import type { LandmarkLike, Point2D } from './gestureUtils'

export type GestureMatcher = (landmarks: readonly LandmarkLike[]) => boolean

export type HoldGestureState = {
  /** 0–1 progress while the gesture is held. */
  progress: number
  /** True while the matcher currently matches. */
  isHolding: boolean
  /** Latches true once holdDurationMs is reached; stays until disabled. */
  isConfirmed: boolean
  /** Normalized landmark (usually tip) for overlay placement while holding. */
  anchorNormalized: Point2D | null
}

type UseHoldGestureOptions = {
  result: HandLandmarkerResult | null
  /** Pure landmark predicate — keep gesture logic out of screens. */
  isMatch: GestureMatcher
  holdDurationMs: number
  enabled: boolean
  /**
   * Optional tip extractor for HUD placement. Defaults to landmark 4 (thumb tip).
   */
  getAnchor?: (landmarks: readonly LandmarkLike[]) => Point2D | null
}

const IDLE: HoldGestureState = {
  progress: 0,
  isHolding: false,
  isConfirmed: false,
  anchorNormalized: null,
}

function defaultThumbTip(landmarks: readonly LandmarkLike[]): Point2D | null {
  const tip = landmarks[4]
  if (!tip) return null
  return { x: tip.x, y: tip.y }
}

/**
 * Generic “hold a gesture for N ms” state machine over an existing
 * HandLandmarkerResult stream. Confirms once per enable cycle.
 */
export function useHoldGesture({
  result,
  isMatch,
  holdDurationMs,
  enabled,
  getAnchor = defaultThumbTip,
}: UseHoldGestureOptions): HoldGestureState {
  const [state, setState] = useState<HoldGestureState>(IDLE)

  const holdStartMsRef = useRef<number | null>(null)
  const confirmedRef = useRef(false)
  const isMatchRef = useRef(isMatch)
  const getAnchorRef = useRef(getAnchor)

  useEffect(() => {
    isMatchRef.current = isMatch
  }, [isMatch])

  useEffect(() => {
    getAnchorRef.current = getAnchor
  }, [getAnchor])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!enabled) {
        holdStartMsRef.current = null
        confirmedRef.current = false
        setState(IDLE)
        return
      }

      if (confirmedRef.current) return

      const landmarks = result?.landmarks[0]
      if (!landmarks || !isMatchRef.current(landmarks)) {
        holdStartMsRef.current = null
        setState(IDLE)
        return
      }

      const now = performance.now()
      if (holdStartMsRef.current === null) {
        holdStartMsRef.current = now
      }

      const elapsed = now - holdStartMsRef.current
      const progress = Math.min(1, elapsed / holdDurationMs)
      const anchorNormalized = getAnchorRef.current(landmarks)
      const isConfirmed = progress >= 1

      if (isConfirmed) {
        confirmedRef.current = true
      }

      setState({
        progress,
        isHolding: true,
        isConfirmed,
        anchorNormalized,
      })
    })

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [result, enabled, holdDurationMs])

  return state
}

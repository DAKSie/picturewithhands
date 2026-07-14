import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import {
  HOLD_CONFIRM_DURATION_MS,
  PINCH_SMOOTHING_FACTOR,
  STABILITY_RADIUS,
  distance2D,
  isPinching,
  pinchMidpoint,
  smoothPoint,
  squareFromAnchorCorner,
  type NormalizedRect,
  type Point2D,
} from '../hand-tracking/gestureUtils'

export type FrameSelectionPhase =
  | 'idle'
  | 'dragging'
  | 'confirming'
  | 'confirmed'

/** @deprecated Prefer width/height fields — kept as alias of NormalizedRect. */
export type FrameSquare = NormalizedRect

export type FrameSelectionState = {
  phase: FrameSelectionPhase
  anchorPoint: Point2D | null
  currentSquare: NormalizedRect | null
  holdProgress: number
}

const idleState: FrameSelectionState = {
  phase: 'idle',
  anchorPoint: null,
  currentSquare: null,
  holdProgress: 0,
}

/**
 * Pinch-drag-hold framing state machine.
 *
 * A short stable hold locks the square (`confirmed`). The screen then runs a
 * 1s grace period (live feed, locked frame) before auto-capture. Tracking
 * loss after lock does not unlock or cancel — hold-to-confirm stays deliberate.
 *
 * Square geometry is computed in source pixel space via squareFromAnchorCorner
 * so the overlay matches HandLandmarkOverlay after object-cover mapping.
 */
export function useFrameSelection(
  result: HandLandmarkerResult | null,
  sourceWidth: number,
  sourceHeight: number,
): FrameSelectionState & { reset: () => void } {
  const [state, setState] = useState<FrameSelectionState>(idleState)
  const smoothedRef = useRef<Point2D | null>(null)
  const holdOriginRef = useRef<Point2D | null>(null)
  const holdStartMsRef = useRef<number | null>(null)
  const phaseRef = useRef<FrameSelectionPhase>('idle')
  const sourceRef = useRef({ sourceWidth, sourceHeight })

  useEffect(() => {
    sourceRef.current = { sourceWidth, sourceHeight }
  }, [sourceWidth, sourceHeight])

  useEffect(() => {
    phaseRef.current = state.phase
  }, [state.phase])

  const reset = () => {
    smoothedRef.current = null
    holdOriginRef.current = null
    holdStartMsRef.current = null
    phaseRef.current = 'idle'
    setState(idleState)
  }

  useEffect(() => {
    if (phaseRef.current === 'confirmed') return

    const landmarks = result?.landmarks[0]
    if (!landmarks || !isPinching(landmarks)) {
      if (phaseRef.current === 'dragging' || phaseRef.current === 'confirming') {
        smoothedRef.current = null
        holdOriginRef.current = null
        holdStartMsRef.current = null
        phaseRef.current = 'idle'
        setState(idleState)
      }
      return
    }

    const { sourceWidth: sw, sourceHeight: sh } = sourceRef.current
    if (sw <= 0 || sh <= 0) return

    const now = performance.now()
    const rawMid = pinchMidpoint(landmarks)
    const smoothed = smoothPoint(
      smoothedRef.current,
      rawMid,
      PINCH_SMOOTHING_FACTOR,
    )
    smoothedRef.current = smoothed

    if (phaseRef.current === 'idle') {
      holdOriginRef.current = smoothed
      holdStartMsRef.current = now
      phaseRef.current = 'dragging'
      setState({
        phase: 'dragging',
        anchorPoint: smoothed,
        currentSquare: { x: smoothed.x, y: smoothed.y, width: 0, height: 0 },
        holdProgress: 0,
      })
      return
    }

    setState((prev) => {
      if (prev.phase === 'confirmed' || !prev.anchorPoint) return prev

      const square = squareFromAnchorCorner(
        prev.anchorPoint,
        smoothed,
        sw,
        sh,
      )

      let holdOrigin = holdOriginRef.current
      let holdStartMs = holdStartMsRef.current

      if (!holdOrigin || !holdStartMs) {
        holdOrigin = smoothed
        holdStartMs = now
        holdOriginRef.current = holdOrigin
        holdStartMsRef.current = holdStartMs
      }

      if (distance2D(smoothed, holdOrigin) > STABILITY_RADIUS) {
        holdOriginRef.current = smoothed
        holdStartMsRef.current = now
        phaseRef.current = 'dragging'
        return {
          phase: 'dragging',
          anchorPoint: prev.anchorPoint,
          currentSquare: square,
          holdProgress: 0,
        }
      }

      const elapsed = now - holdStartMs
      const holdProgress = Math.min(1, elapsed / HOLD_CONFIRM_DURATION_MS)

      if (holdProgress >= 1) {
        phaseRef.current = 'confirmed'
        return {
          phase: 'confirmed',
          anchorPoint: prev.anchorPoint,
          currentSquare: square,
          holdProgress: 1,
        }
      }

      phaseRef.current = 'confirming'
      return {
        phase: 'confirming',
        anchorPoint: prev.anchorPoint,
        currentSquare: square,
        holdProgress,
      }
    })
  }, [result])

  return { ...state, reset }
}

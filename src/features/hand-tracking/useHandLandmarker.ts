import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'

const WASM_PATH = '/mediapipe/wasm'
const MODEL_PATH = '/mediapipe/hand_landmarker.task'

export type HandLandmarkerStatus = 'loading' | 'ready' | 'error'

export type UseHandLandmarkerReturn = {
  status: HandLandmarkerStatus
  errorMessage: string | null
  detectFrame: (
    videoElement: HTMLVideoElement,
    timestampMs: number,
  ) => HandLandmarkerResult | null
}

/**
 * Loads a self-hosted MediaPipe HandLandmarker (WASM + .task from /public).
 *
 * runningMode VIDEO + detectForVideo is required for continuous camera input:
 * IMAGE mode / detect() treats every call as an independent still and cannot
 * reuse inter-frame hand tracking. VIDEO mode expects monotonically increasing
 * timestamps so tracking stays stable across stream frames.
 */
export function useHandLandmarker(): UseHandLandmarkerReturn {
  const [status, setStatus] = useState<HandLandmarkerStatus>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const statusRef = useRef<HandLandmarkerStatus>('loading')

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    let cancelled = false

    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_PATH)
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
          },
          // VIDEO + detectForVideo: continuous stream tracking (not stills).
          runningMode: 'VIDEO',
          numHands: 1,
        })

        if (cancelled) {
          landmarker.close()
          return
        }

        landmarkerRef.current = landmarker
        setStatus('ready')
        setErrorMessage(null)
      } catch (error) {
        if (cancelled) return
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to load hand landmarker'
        setStatus('error')
        setErrorMessage(message)
      }
    }

    void init()

    return () => {
      cancelled = true
      landmarkerRef.current?.close()
      landmarkerRef.current = null
    }
  }, [])

  const detectFrame = (
    videoElement: HTMLVideoElement,
    timestampMs: number,
  ): HandLandmarkerResult | null => {
    const landmarker = landmarkerRef.current
    if (!landmarker || statusRef.current !== 'ready') return null
    if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return null
    }

    try {
      return landmarker.detectForVideo(videoElement, timestampMs)
    } catch {
      return null
    }
  }

  return { status, errorMessage, detectFrame }
}

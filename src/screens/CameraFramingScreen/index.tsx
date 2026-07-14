import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CameraFeed, useCamera } from '../../features/camera'
import { FrameOverlay, useFrameSelection } from '../../features/framing'
import {
  HandLandmarkOverlay,
  useHandLandmarker,
  useHandTrackingLoop,
} from '../../features/hand-tracking'
import { captureSquareFromVideo } from '../../features/image-capture'
import { useGame } from '../../features/puzzle'
import { useShutterSound } from '../../hooks'

type CameraFramingScreenProps = {
  /** Called after grace-period capture succeeds. */
  onCaptured: () => void
}

const brutalHud =
  'border-4 border-brand-ink bg-brand-surface px-3 py-2 font-body text-sm font-bold text-brand-ink shadow-brutal'

/** Pose window after the frame locks, before the shutter fires. */
const GRACE_PERIOD_MS = 1000
/** Flash held briefly after the shutter while transitioning to the puzzle. */
const CAPTURE_FLASH_MS = 180

export function CameraFramingScreen({ onCaptured }: CameraFramingScreenProps) {
  const {
    stream,
    status: cameraStatus,
    availableCameras,
    currentDeviceId,
    requestCamera,
    switchCamera,
  } = useCamera()
  const { setCapture } = useGame()
  const { play: playShutter } = useShutterSound()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const cameraSurfaceRef = useRef<HTMLDivElement | null>(null)
  const graceStartedRef = useRef(false)
  const captureStartedRef = useRef(false)
  const lockedSquareRef = useRef<ReturnType<
    typeof useFrameSelection
  >['currentSquare']>(null)

  const { status, errorMessage, detectFrame } = useHandLandmarker()
  const { result, fps } = useHandTrackingLoop(videoRef, detectFrame)

  const [captureError, setCaptureError] = useState<string | null>(null)
  const [flashOpacity, setFlashOpacity] = useState(0)
  const [isCapturing, setIsCapturing] = useState(false)
  const [inGrace, setInGrace] = useState(false)
  const [graceProgress, setGraceProgress] = useState(0)

  const autoRequestDoneRef = useRef(false)
  useEffect(() => {
    if (stream) {
      autoRequestDoneRef.current = true
      return
    }
    if (!autoRequestDoneRef.current && cameraStatus === 'idle') {
      autoRequestDoneRef.current = true
      void requestCamera()
    }
  }, [stream, cameraStatus, requestCamera])

  const [videoLayout, setVideoLayout] = useState({
    displayWidth: 0,
    displayHeight: 0,
    sourceWidth: 0,
    sourceHeight: 0,
  })

  const { phase, currentSquare, holdProgress, reset } = useFrameSelection(
    result,
    videoLayout.sourceWidth,
    videoLayout.sourceHeight,
  )

  useEffect(() => {
    const surface = cameraSurfaceRef.current
    const video = videoRef.current
    if (!surface) return

    const updateLayout = () => {
      setVideoLayout({
        displayWidth: surface.clientWidth,
        displayHeight: surface.clientHeight,
        sourceWidth: video?.videoWidth ?? 0,
        sourceHeight: video?.videoHeight ?? 0,
      })
    }

    updateLayout()
    const observer = new ResizeObserver(updateLayout)
    observer.observe(surface)
    video?.addEventListener('loadedmetadata', updateLayout)
    const poll = window.setInterval(updateLayout, 500)

    return () => {
      observer.disconnect()
      video?.removeEventListener('loadedmetadata', updateLayout)
      window.clearInterval(poll)
    }
  }, [stream])

  // Lock the square as soon as hold completes — tracking loss won't move it.
  useEffect(() => {
    if (phase === 'confirmed' && currentSquare) {
      lockedSquareRef.current = currentSquare
    }
    if (phase === 'idle') {
      lockedSquareRef.current = null
    }
  }, [phase, currentSquare])

  const runShutterCapture = useCallback(async () => {
    const video = videoRef.current
    const square = lockedSquareRef.current
    if (!video || !square || captureStartedRef.current) {
      return
    }
    captureStartedRef.current = true
    setInGrace(false)
    setIsCapturing(true)
    setCaptureError(null)
    setFlashOpacity(0.92)
    playShutter()

    try {
      // Capture the *current* live frame after the grace pose window.
      const image = await captureSquareFromVideo(video, square)
      setCapture(image)

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, CAPTURE_FLASH_MS)
      })

      setFlashOpacity(0)
      onCaptured()
    } catch (error) {
      setFlashOpacity(0)
      setIsCapturing(false)
      captureStartedRef.current = false
      graceStartedRef.current = false
      setInGrace(false)
      setGraceProgress(0)
      setCaptureError(
        error instanceof Error
          ? error.message
          : 'Could not capture the frame — please try again',
      )
      reset()
    }
  }, [onCaptured, playShutter, reset, setCapture])

  const runShutterCaptureRef = useRef(runShutterCapture)
  useEffect(() => {
    runShutterCaptureRef.current = runShutterCapture
  }, [runShutterCapture])

  // Grace period: lock frame, live feed, 1s countdown, then shutter.
  // Intentionally depends only on `phase` so callback identity can't reset the timer.
  useEffect(() => {
    if (phase !== 'confirmed' || graceStartedRef.current) return
    graceStartedRef.current = true
    setInGrace(true)
    setGraceProgress(0)

    const startedAt = performance.now()
    let frameId = 0
    let finished = false

    const tick = (now: number) => {
      const elapsed = now - startedAt
      const progress = Math.min(1, elapsed / GRACE_PERIOD_MS)
      setGraceProgress(progress)

      if (progress >= 1) {
        if (!finished) {
          finished = true
          void runShutterCaptureRef.current()
        }
        return
      }
      frameId = requestAnimationFrame(tick)
    }

    frameId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [phase])

  const canSwitchCamera = availableCameras.length > 1
  const landmarkerReady = status === 'ready'
  const overlayPhase =
    inGrace || isCapturing ? 'confirmed' : phase

  const handleSwitchCamera = () => {
    if (!canSwitchCamera || inGrace || isCapturing) return
    const currentIndex = availableCameras.findIndex(
      (camera) => camera.deviceId === currentDeviceId,
    )
    const nextIndex =
      currentIndex < 0 ? 0 : (currentIndex + 1) % availableCameras.length
    void switchCamera(availableCameras[nextIndex].deviceId)
  }

  const hint = isCapturing
    ? 'Got it!'
    : inGrace
      ? 'Hold still — capturing in 1…'
      : phase === 'confirming'
        ? 'Hold steady…'
        : 'Pinch to frame, hold steady to lock.'

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-brand-ink font-body text-brand-ink">
      <div ref={cameraSurfaceRef} className="absolute inset-0">
        {stream ? (
          <CameraFeed
            ref={videoRef}
            stream={stream}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-brand-ink">
            <p className={`${brutalHud} bg-brand-surface`}>Waiting for camera…</p>
          </div>
        )}
      </div>

      <div
        className="pointer-events-none absolute inset-0 bg-black/20"
        aria-hidden
      />

      <motion.div
        className="pointer-events-none absolute inset-0 z-[35] bg-white"
        initial={false}
        animate={{ opacity: flashOpacity }}
        transition={{ duration: 0.1, ease: 'easeOut' }}
        aria-hidden
      />

      {landmarkerReady ? (
        <div className="pointer-events-none absolute inset-0 z-[25]">
          {!inGrace && !isCapturing ? (
            <div className="opacity-50">
              <HandLandmarkOverlay
                result={result}
                displayWidth={videoLayout.displayWidth}
                displayHeight={videoLayout.displayHeight}
                sourceWidth={videoLayout.sourceWidth}
                sourceHeight={videoLayout.sourceHeight}
              />
            </div>
          ) : null}
          <FrameOverlay
            phase={overlayPhase}
            currentSquare={currentSquare}
            holdProgress={holdProgress}
            graceProgress={inGrace ? graceProgress : null}
            displayWidth={videoLayout.displayWidth}
            displayHeight={videoLayout.displayHeight}
            sourceWidth={videoLayout.sourceWidth}
            sourceHeight={videoLayout.sourceHeight}
          />
        </div>
      ) : null}

      <header
        className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-3"
        style={{
          paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className={`${brutalHud} bg-brand-accent-primary`}>
          <h1 className="font-display text-lg tracking-tight">Swap It</h1>
        </div>
        <div className="pointer-events-auto flex gap-2">
          {landmarkerReady ? (
            <div className={`${brutalHud} bg-brand-info`}>{fps} FPS</div>
          ) : null}
          {canSwitchCamera ? (
            <button
              type="button"
              onClick={handleSwitchCamera}
              aria-label="Switch camera"
              disabled={inGrace || isCapturing}
              className={`${brutalHud} bg-brand-accent-secondary transition-[transform,box-shadow] duration-75 active:translate-x-1 active:translate-y-1 active:shadow-none disabled:opacity-50`}
            >
              ↺ Switch
            </button>
          ) : null}
        </div>
      </header>

      {status === 'loading' ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40">
          <div className={`${brutalHud} bg-brand-surface`}>
            Loading hand tracker…
          </div>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-6">
          <div className="max-w-sm border-4 border-brand-ink bg-brand-surface p-4 shadow-brutal">
            <p className="font-body text-sm font-bold text-brand-ink">
              Hand tracker failed to load
            </p>
            {errorMessage ? (
              <p className="mt-2 font-body text-xs font-medium text-brand-ink">
                {errorMessage}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        className="absolute inset-x-0 z-40 flex flex-col items-center gap-3"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <AnimatePresence mode="wait">
          {captureError ? (
            <motion.p
              key="capture-error"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`${brutalHud} bg-brand-surface text-center`}
            >
              {captureError}
            </motion.p>
          ) : (
            <motion.p
              key={hint}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none text-center"
            >
              <span className={`${brutalHud} inline-block bg-brand-surface`}>
                {hint}
              </span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

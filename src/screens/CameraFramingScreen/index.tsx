import { useEffect, useRef, useState } from 'react'
import { BrutalButton, BrutalCard } from '../../components'
import { CameraFeed, useCamera } from '../../features/camera'
import {
  HandLandmarkOverlay,
  useHandLandmarker,
  useHandTrackingLoop,
} from '../../features/hand-tracking'

type CameraFramingScreenProps = {
  onSkip: () => void
}

export function CameraFramingScreen({ onSkip }: CameraFramingScreenProps) {
  const {
    stream,
    availableCameras,
    currentDeviceId,
    switchCamera,
    stopCamera,
  } = useCamera()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const { status, errorMessage, detectFrame } = useHandLandmarker()
  const { result, fps } = useHandTrackingLoop(videoRef, detectFrame)

  const [videoLayout, setVideoLayout] = useState({
    displayWidth: 0,
    displayHeight: 0,
    sourceWidth: 0,
    sourceHeight: 0,
  })

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const updateLayout = () => {
      setVideoLayout({
        displayWidth: video.clientWidth,
        displayHeight: video.clientHeight,
        sourceWidth: video.videoWidth,
        sourceHeight: video.videoHeight,
      })
    }

    updateLayout()
    const observer = new ResizeObserver(updateLayout)
    observer.observe(video)
    video.addEventListener('loadedmetadata', updateLayout)

    return () => {
      observer.disconnect()
      video.removeEventListener('loadedmetadata', updateLayout)
    }
  }, [stream])

  const canSwitchCamera = availableCameras.length > 1

  const handleSwitchCamera = () => {
    if (!canSwitchCamera) return
    const currentIndex = availableCameras.findIndex(
      (camera) => camera.deviceId === currentDeviceId,
    )
    const nextIndex =
      currentIndex < 0 ? 0 : (currentIndex + 1) % availableCameras.length
    void switchCamera(availableCameras[nextIndex].deviceId)
  }

  const handleSkip = () => {
    stopCamera()
    onSkip()
  }

  return (
    <BrutalCard className="flex w-full max-w-md flex-col gap-6">
      <div className="relative aspect-square w-full overflow-hidden border-4 border-brand-ink bg-brand-surface">
        {stream ? (
          <>
            <CameraFeed ref={videoRef} stream={stream} />
            {status === 'ready' ? (
              <HandLandmarkOverlay
                result={result}
                displayWidth={videoLayout.displayWidth}
                displayHeight={videoLayout.displayHeight}
                sourceWidth={videoLayout.sourceWidth}
                sourceHeight={videoLayout.sourceHeight}
              />
            ) : null}
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <p className="font-body text-base font-medium text-brand-ink">
              Waiting for camera…
            </p>
          </div>
        )}

        {status === 'loading' ? (
          <div className="absolute inset-0 flex items-center justify-center bg-brand-bg/80">
            <div className="border-4 border-brand-ink bg-brand-surface px-4 py-3 shadow-brutal">
              <p className="font-body text-sm font-bold text-brand-ink">
                Loading hand tracker…
              </p>
            </div>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="absolute inset-0 flex items-center justify-center bg-brand-bg/85 p-4">
            <div className="border-4 border-brand-ink bg-brand-surface p-4 shadow-brutal">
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

        {canSwitchCamera ? (
          <button
            type="button"
            onClick={handleSwitchCamera}
            aria-label="Switch camera"
            className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center border-4 border-brand-ink bg-brand-accent-secondary font-body text-lg font-bold text-brand-ink shadow-brutal transition-[transform,box-shadow] duration-75 active:translate-x-1 active:translate-y-1 active:shadow-none"
          >
            ↺
          </button>
        ) : null}

        {status === 'ready' ? (
          <div className="absolute bottom-3 left-3 z-10 border-4 border-brand-ink bg-brand-surface px-2 py-1 font-body text-xs font-bold text-brand-ink shadow-brutal">
            {fps} FPS
          </div>
        ) : null}
      </div>

      <p className="font-body text-base font-medium text-brand-ink">
        Hand landmarks debug overlay — pinch framing arrives next
      </p>
      <BrutalButton onClick={handleSkip} className="bg-brand-accent-secondary">
        Skip to Puzzle (dev only)
      </BrutalButton>
    </BrutalCard>
  )
}

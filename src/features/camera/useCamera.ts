import { useContext, useEffect, useRef, useState } from 'react'
import { CameraContext } from './cameraContext'

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'no-camera'
  | 'error'

export type CameraState = {
  stream: MediaStream | null
  status: CameraStatus
  errorMessage: string | null
  availableCameras: MediaDeviceInfo[]
  currentDeviceId: string | null
}

export type CameraActions = {
  requestCamera: () => Promise<void>
  switchCamera: (deviceId: string) => Promise<void>
  stopCamera: () => void
}

export type UseCameraReturn = CameraState & CameraActions

function stopTracks(stream: MediaStream | null) {
  if (!stream) return
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

async function listVideoInputs(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices.filter((device) => device.kind === 'videoinput')
}

function mapGetUserMediaError(error: unknown): Pick<
  CameraState,
  'status' | 'errorMessage'
> {
  const name =
    error instanceof DOMException
      ? error.name
      : error instanceof Error
        ? error.name
        : 'Error'
  const message =
    error instanceof Error ? error.message : 'An unknown camera error occurred'

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return { status: 'denied', errorMessage: null }
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return { status: 'no-camera', errorMessage: null }
  }
  return { status: 'error', errorMessage: message }
}

function buildVideoConstraints(
  deviceId: string | null,
  knownCameras: MediaDeviceInfo[],
): MediaTrackConstraints {
  if (deviceId) {
    return { deviceId: { exact: deviceId } }
  }
  if (knownCameras.length > 0) {
    return { deviceId: { exact: knownCameras[0].deviceId } }
  }
  // First request: labels/deviceIds usually unknown until permission is granted.
  // facingMode is only a soft hint for that initial prompt.
  return { facingMode: 'user' }
}

/** Core getUserMedia lifecycle — prefer useCamera() via CameraProvider in the app. */
export function useCameraState(): UseCameraReturn {
  const [state, setState] = useState<CameraState>({
    stream: null,
    status: 'idle',
    errorMessage: null,
    availableCameras: [],
    currentDeviceId: null,
  })

  const streamRef = useRef<MediaStream | null>(null)
  const stateRef = useRef(state)
  const requestIdRef = useRef(0)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const replaceStream = (next: MediaStream | null) => {
    stopTracks(streamRef.current)
    streamRef.current = next
  }

  const stopCamera = () => {
    requestIdRef.current += 1
    replaceStream(null)
    setState((prev) => ({
      ...prev,
      stream: null,
      status: 'idle',
      errorMessage: null,
      currentDeviceId: null,
    }))
  }

  const openStream = async (deviceId: string | null) => {
    const requestId = ++requestIdRef.current
    const knownCameras = stateRef.current.availableCameras

    setState((prev) => ({
      ...prev,
      status: 'requesting',
      errorMessage: null,
    }))

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: buildVideoConstraints(deviceId, knownCameras),
      })

      if (requestId !== requestIdRef.current) {
        stopTracks(mediaStream)
        return
      }

      const cameras = await listVideoInputs()
      const track = mediaStream.getVideoTracks()[0]
      const settingsId = track?.getSettings().deviceId ?? deviceId

      replaceStream(mediaStream)
      setState({
        stream: mediaStream,
        status: 'active',
        errorMessage: null,
        availableCameras: cameras,
        currentDeviceId: settingsId,
      })
    } catch (error) {
      if (requestId !== requestIdRef.current) return

      replaceStream(null)
      const mapped = mapGetUserMediaError(error)
      setState((prev) => ({
        ...prev,
        stream: null,
        currentDeviceId: null,
        ...mapped,
      }))
    }
  }

  const requestCamera = async () => {
    if (stateRef.current.status === 'requesting') return
    const { currentDeviceId, availableCameras } = stateRef.current
    await openStream(currentDeviceId ?? availableCameras[0]?.deviceId ?? null)
  }

  const switchCamera = async (deviceId: string) => {
    if (stateRef.current.status === 'requesting') return
    await openStream(deviceId)
  }

  useEffect(() => {
    return () => {
      requestIdRef.current += 1
      stopTracks(streamRef.current)
      streamRef.current = null
    }
  }, [])

  return {
    ...state,
    requestCamera,
    switchCamera,
    stopCamera,
  }
}

/** Shared camera API — must be used under CameraProvider. */
export function useCamera(): UseCameraReturn {
  const value = useContext(CameraContext)
  if (!value) {
    throw new Error('useCamera must be used within a CameraProvider')
  }
  return value
}

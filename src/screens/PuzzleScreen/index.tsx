import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CameraFeed, useCamera } from '../../features/camera'
import {
  HandLandmarkOverlay,
  MIRRORED_OVERLAY_MAPPING,
  PinchCursor,
  THUMBS_DOWN_HOLD_MS,
  ThumbsDownIndicator,
  isThumbsDown,
  mapNormalizedLandmarkToObjectCover,
  useHandLandmarker,
  useHandTrackingLoop,
  useHoldGesture,
} from '../../features/hand-tracking'
import { getTileBackgroundStyle } from '../../features/image-capture'
import {
  tileCount,
  useGame,
  usePuzzleHandInteraction,
  usePuzzlePointerInteraction,
} from '../../features/puzzle'
import { formatDuration } from '../../lib'

type PuzzleScreenProps = {
  /** Called after the win state has been shown briefly. */
  onWin: () => void
  /** Discard capture and return to framing (thumbs-down confirmed). */
  onRetry: () => void
}

const WIN_TRANSITION_DELAY_MS = 1400
const RETRY_SUCCESS_MS = 450
const PUZZLE_VMIN = 68
const TILE_GAP_PX = 8
const TILE_RADIUS = 2

const tileSpring = {
  type: 'spring',
  stiffness: 520,
  damping: 36,
  mass: 0.65,
} as const

const brutalHud =
  'border-4 border-brand-ink bg-brand-surface px-3 py-2 font-body text-sm font-bold text-brand-ink shadow-brutal'

export function PuzzleScreen({ onWin, onRetry }: PuzzleScreenProps) {
  const {
    capture,
    board,
    gridSize,
    moves,
    status,
    startedAtMs,
    completedAtMs,
    swapTilePositions,
  } = useGame()
  const { stream, status: cameraStatus, requestCamera } = useCamera()

  const boardRef = useRef<HTMLDivElement | null>(null)
  const cameraSurfaceRef = useRef<HTMLDivElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const retryTriggeredRef = useRef(false)

  const { status: landmarkerStatus, detectFrame } = useHandLandmarker()
  const { result } = useHandTrackingLoop(videoRef, detectFrame)

  const [nowMs, setNowMs] = useState(() => Date.now())
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 })
  const [showRetrySuccess, setShowRetrySuccess] = useState(false)
  const [cameraLayout, setCameraLayout] = useState({
    sourceWidth: 0,
    sourceHeight: 0,
    displayWidth: 0,
    displayHeight: 0,
  })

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

  useEffect(() => {
    const el = boardRef.current
    if (!el) return
    const update = () => {
      setBoardSize({ width: el.clientWidth, height: el.clientHeight })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [capture])

  useEffect(() => {
    const surface = cameraSurfaceRef.current
    const video = videoRef.current
    if (!surface) return

    const updateLayout = () => {
      setCameraLayout({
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

  useEffect(() => {
    if (status !== 'playing') return
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [status])

  useEffect(() => {
    if (status !== 'complete') return
    const id = window.setTimeout(onWin, WIN_TRANSITION_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [status, onWin])

  const onSwap = useCallback(
    (from: number, to: number) => {
      swapTilePositions(from, to)
    },
    [swapTilePositions],
  )

  const playing = status === 'playing'
  const handAvailable =
    landmarkerStatus === 'ready' &&
    stream !== null &&
    cameraStatus === 'active'

  const handDrag = usePuzzleHandInteraction({
    result,
    boardRef,
    cameraSurfaceRef,
    cameraLayout,
    gridSize,
    tileGapPx: TILE_GAP_PX,
    enabled: playing && handAvailable && !showRetrySuccess,
    handAvailable,
    mapping: MIRRORED_OVERLAY_MAPPING,
    onSwap,
  })

  const { drag: pointerDrag, pointerHandlers } = usePuzzlePointerInteraction({
    boardRef,
    gridSize,
    tileGapPx: TILE_GAP_PX,
    enabled: playing && !handAvailable && !showRetrySuccess,
    onSwap,
  })

  const drag = handAvailable ? handDrag : pointerDrag
  const isDraggingTile = drag.draggedPosition !== null

  const thumbsEnabled =
    playing && handAvailable && !isDraggingTile && !showRetrySuccess

  const thumbsDown = useHoldGesture({
    result,
    isMatch: isThumbsDown,
    holdDurationMs: THUMBS_DOWN_HOLD_MS,
    enabled: thumbsEnabled,
  })

  const thumbsDisplayPoint = useMemo(() => {
    if (!thumbsDown.anchorNormalized) return null
    const { sourceWidth, sourceHeight, displayWidth, displayHeight } =
      cameraLayout
    if (
      sourceWidth <= 0 ||
      sourceHeight <= 0 ||
      displayWidth <= 0 ||
      displayHeight <= 0
    ) {
      return null
    }
    return mapNormalizedLandmarkToObjectCover(
      thumbsDown.anchorNormalized,
      sourceWidth,
      sourceHeight,
      displayWidth,
      displayHeight,
      MIRRORED_OVERLAY_MAPPING,
    )
  }, [thumbsDown.anchorNormalized, cameraLayout])

  useEffect(() => {
    if (!thumbsDown.isConfirmed || retryTriggeredRef.current) return
    retryTriggeredRef.current = true
    setShowRetrySuccess(true)
    const id = window.setTimeout(() => {
      onRetry()
    }, RETRY_SUCCESS_MS)
    return () => window.clearTimeout(id)
  }, [thumbsDown.isConfirmed, onRetry])

  const elapsedMs = startedAtMs
    ? (completedAtMs ?? nowMs) - startedAtMs
    : 0
  const totalTiles = tileCount(gridSize)
  const draggedTileId =
    drag.draggedPosition !== null ? board[drag.draggedPosition] : null

  const cellSize =
    boardSize.width > 0
      ? (boardSize.width - TILE_GAP_PX * (gridSize - 1)) / gridSize
      : 0

  const hint = handAvailable
    ? 'Pinch to swap tiles · thumbs-down to retry capture'
    : 'Drag a tile onto another to swap.'

  if (!capture || board.length === 0) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-brand-bg">
        <p className="border-4 border-brand-ink bg-brand-surface px-4 py-3 font-body text-lg font-bold text-brand-ink shadow-brutal">
          No capture available — go back and frame a photo first.
        </p>
      </div>
    )
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-brand-ink font-body text-brand-ink">
      <div ref={cameraSurfaceRef} className="absolute inset-0">
        {stream ? (
          <CameraFeed
            ref={videoRef}
            stream={stream}
            mirrored
            className="h-full w-full object-cover opacity-75"
          />
        ) : (
          <div className="h-full w-full bg-brand-ink" />
        )}
      </div>

      <div
        className="pointer-events-none absolute inset-0 bg-black/25"
        aria-hidden
      />

      {handAvailable ? (
        <div className="pointer-events-none absolute inset-0 z-[25]">
          <HandLandmarkOverlay
            result={result}
            displayWidth={cameraLayout.displayWidth}
            displayHeight={cameraLayout.displayHeight}
            sourceWidth={cameraLayout.sourceWidth}
            sourceHeight={cameraLayout.sourceHeight}
            mapping={MIRRORED_OVERLAY_MAPPING}
            className="opacity-90"
          />
          <PinchCursor
            point={drag.pinchDisplayPoint}
            isPinching={drag.isPinchingActive}
          />
          <ThumbsDownIndicator
            point={thumbsDisplayPoint}
            progress={thumbsDown.progress}
            isHolding={thumbsDown.isHolding}
            showSuccess={showRetrySuccess}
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
        <div className="flex gap-2">
          <div className={`${brutalHud} bg-brand-accent-secondary`}>
            {moves} {moves === 1 ? 'move' : 'moves'}
          </div>
          <div className={`${brutalHud} bg-brand-info`}>
            {formatDuration(elapsedMs)}
          </div>
        </div>
      </header>

      <div className="absolute inset-0 z-20 flex items-center justify-center">
        <motion.div
          className="relative"
          style={{
            width: `min(${PUZZLE_VMIN}vmin, calc(100vw - 2rem - env(safe-area-inset-left) - env(safe-area-inset-right)))`,
          }}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{
            opacity: showRetrySuccess ? 0.35 : 1,
            scale: showRetrySuccess ? 0.96 : 1,
          }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
        >
          <div
            className="absolute -inset-4 border-4 border-brand-ink bg-brand-bg shadow-brutal"
            aria-hidden
          />
          <div
            className="absolute -inset-2 border-4 border-brand-ink bg-brand-surface"
            aria-hidden
          />

          <div
            ref={boardRef}
            className="relative aspect-square w-full touch-manipulation border-4 border-brand-ink bg-brand-ink select-none"
            {...(handAvailable ? {} : pointerHandlers)}
          >
            {Array.from({ length: totalTiles }, (_, tileId) => {
              const position = board.indexOf(tileId)
              if (position < 0 || cellSize <= 0) return null

              const col = position % gridSize
              const row = Math.floor(position / gridSize)
              const isDragged = drag.draggedPosition === position
              const isHover = drag.hoverPosition === position
              const x = col * (cellSize + TILE_GAP_PX)
              const y = row * (cellSize + TILE_GAP_PX)

              return (
                <motion.div
                  key={tileId}
                  className={`absolute top-0 left-0 overflow-hidden border-4 ${
                    isHover
                      ? 'z-10 border-brand-accent-primary'
                      : 'border-brand-ink'
                  }`}
                  style={{
                    width: cellSize,
                    height: cellSize,
                    borderRadius: TILE_RADIUS,
                    backgroundImage: `url("${capture.url}")`,
                    ...getTileBackgroundStyle(tileId, gridSize),
                    visibility: isDragged ? 'hidden' : 'visible',
                    boxShadow: isHover
                      ? '6px 6px 0 0 #FF3EA5'
                      : '4px 4px 0 0 #111111',
                  }}
                  initial={false}
                  animate={{ x, y, scale: isHover ? 1.03 : 1 }}
                  transition={tileSpring}
                />
              )
            })}

            {draggedTileId !== null &&
            drag.dragPoint &&
            cellSize > 0 ? (
              <motion.div
                key="lifted-tile"
                className="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden border-4 border-brand-accent-primary"
                style={{
                  width: cellSize,
                  height: cellSize,
                  borderRadius: TILE_RADIUS,
                  backgroundImage: `url("${capture.url}")`,
                  ...getTileBackgroundStyle(draggedTileId, gridSize),
                  boxShadow: '10px 10px 0 0 #111111',
                }}
                initial={false}
                animate={{
                  x: drag.dragPoint.x - cellSize / 2,
                  y: drag.dragPoint.y - cellSize / 2,
                  scale: 1.12,
                }}
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              />
            ) : null}

            <AnimatePresence>
              {status === 'complete' ? (
                <motion.div
                  key="solved-banner"
                  initial={{ opacity: 0, scale: 0.7, rotate: -4 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{
                    delay: 0.12,
                    type: 'spring',
                    stiffness: 320,
                    damping: 18,
                  }}
                  className="absolute inset-0 z-30 flex items-center justify-center"
                >
                  <p className="border-4 border-brand-ink bg-brand-accent-primary px-6 py-3 font-display text-2xl text-brand-ink shadow-brutal">
                    Solved!
                  </p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      <p
        className="pointer-events-none absolute inset-x-0 z-30 text-center"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <span className="inline-block border-4 border-brand-ink bg-brand-surface px-3 py-1 font-body text-xs font-bold text-brand-ink shadow-brutal">
          {hint}
        </span>
      </p>
    </div>
  )
}

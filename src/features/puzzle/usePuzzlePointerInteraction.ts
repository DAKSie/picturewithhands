import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { hitTestTile } from './puzzleEngine'
import type { PuzzleDragState } from './usePuzzleHandInteraction'

const IDLE: PuzzleDragState = {
  draggedPosition: null,
  hoverPosition: null,
  dragPoint: null,
  pinchDisplayPoint: null,
  isPinchingActive: false,
  inputMode: 'none',
}

type UsePuzzlePointerInteractionOptions = {
  boardRef: RefObject<HTMLElement | null>
  gridSize: number
  tileGapPx: number
  enabled: boolean
  onSwap: (fromPosition: number, toPosition: number) => void
}

/**
 * Mouse/touch fallback when hand tracking is unavailable.
 * Same drag-and-swap semantics as usePuzzleHandInteraction — picks up on
 * pointer down, follows while pressed, swaps on release over another tile.
 */
export function usePuzzlePointerInteraction({
  boardRef,
  gridSize,
  tileGapPx,
  enabled,
  onSwap,
}: UsePuzzlePointerInteractionOptions): {
  drag: PuzzleDragState
  pointerHandlers: {
    onPointerDown: (event: ReactPointerEvent) => void
    onPointerMove: (event: ReactPointerEvent) => void
    onPointerUp: (event: ReactPointerEvent) => void
    onPointerCancel: (event: ReactPointerEvent) => void
  }
} {
  const [drag, setDrag] = useState<PuzzleDragState>({
    ...IDLE,
    inputMode: 'pointer',
  })
  const draggedRef = useRef<number | null>(null)
  const hoverRef = useRef<number | null>(null)
  const activePointerRef = useRef<number | null>(null)
  const onSwapRef = useRef(onSwap)

  useEffect(() => {
    onSwapRef.current = onSwap
  }, [onSwap])

  const endDrag = useCallback((event: ReactPointerEvent) => {
    if (activePointerRef.current !== event.pointerId) return
    activePointerRef.current = null

    const from = draggedRef.current
    const to = hoverRef.current
    if (from !== null && to !== null && to !== from) {
      onSwapRef.current(from, to)
    }

    draggedRef.current = null
    hoverRef.current = null
    setDrag({ ...IDLE, inputMode: 'pointer' })
  }, [])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent) => {
      if (!enabled || activePointerRef.current !== null) return
      const board = boardRef.current
      if (!board) return

      const rect = board.getBoundingClientRect()
      const localX = event.clientX - rect.left
      const localY = event.clientY - rect.top
      const tile = hitTestTile(
        localX,
        localY,
        rect.width,
        rect.height,
        gridSize,
        tileGapPx,
      )
      if (tile < 0) return

      event.currentTarget.setPointerCapture(event.pointerId)
      activePointerRef.current = event.pointerId
      draggedRef.current = tile
      hoverRef.current = null
      setDrag({
        draggedPosition: tile,
        hoverPosition: null,
        dragPoint: { x: localX, y: localY },
        pinchDisplayPoint: null,
        isPinchingActive: true,
        inputMode: 'pointer',
      })
    },
    [enabled, gridSize, tileGapPx, boardRef],
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent) => {
      if (activePointerRef.current !== event.pointerId) return
      const board = boardRef.current
      if (!board || draggedRef.current === null) return

      const rect = board.getBoundingClientRect()
      const localX = event.clientX - rect.left
      const localY = event.clientY - rect.top
      const tile = hitTestTile(
        localX,
        localY,
        rect.width,
        rect.height,
        gridSize,
        tileGapPx,
      )
      const hover =
        tile >= 0 && tile !== draggedRef.current ? tile : null
      hoverRef.current = hover
      setDrag({
        draggedPosition: draggedRef.current,
        hoverPosition: hover,
        dragPoint: { x: localX, y: localY },
        pinchDisplayPoint: null,
        isPinchingActive: true,
        inputMode: 'pointer',
      })
    },
    [gridSize, tileGapPx, boardRef],
  )

  return {
    drag: enabled ? drag : IDLE,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  }
}

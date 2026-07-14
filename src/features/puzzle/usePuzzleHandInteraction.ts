import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  DEFAULT_OVERLAY_MAPPING,
  PICKUP_HOLD_MS,
  PINCH_SMOOTHING_FACTOR,
  isPinching,
  mapNormalizedLandmarkToObjectCover,
  pinchMidpoint,
  smoothPoint,
  type ObjectCoverMappingOptions,
  type Point2D,
} from '../hand-tracking/gestureUtils'
import { hitTestTile } from './puzzleEngine'

export type PuzzleDragState = {
  /** Board position of the tile currently being dragged, or null. */
  draggedPosition: number | null
  /** Board position under the pinch cursor as a swap target (≠ dragged). */
  hoverPosition: number | null
  /**
   * Dragged tile centre in board-local pixels. Null when idle.
   * Used to render the lifted tile following the pinch.
   */
  dragPoint: Point2D | null
  /**
   * Smoothed pinch midpoint in camera-surface display pixels
   * (same space as HandLandmarkOverlay after object-cover mapping).
   */
  pinchDisplayPoint: Point2D | null
  /** Whether thumb tip + index tip currently form a pinch. */
  isPinchingActive: boolean
  /** True when hand tracking is driving interaction (vs pointer fallback). */
  inputMode: 'hand' | 'pointer' | 'none'
}

const IDLE_DRAG: PuzzleDragState = {
  draggedPosition: null,
  hoverPosition: null,
  dragPoint: null,
  pinchDisplayPoint: null,
  isPinchingActive: false,
  inputMode: 'none',
}

type MachineRefs = {
  smoothedNorm: Point2D | null
  pinchStartMs: number | null
  pinchTile: number | null
  dragged: number | null
  hover: number | null
}

function createMachine(): MachineRefs {
  return {
    smoothedNorm: null,
    pinchStartMs: null,
    pinchTile: null,
    dragged: null,
    hover: null,
  }
}

export type CameraLayout = {
  sourceWidth: number
  sourceHeight: number
  displayWidth: number
  displayHeight: number
}

type UsePuzzleHandInteractionOptions = {
  result: HandLandmarkerResult | null
  boardRef: RefObject<HTMLElement | null>
  /** Full-bleed camera surface (same element the landmark overlay covers). */
  cameraSurfaceRef: RefObject<HTMLElement | null>
  cameraLayout: CameraLayout
  gridSize: number
  tileGapPx: number
  /** When false the hook ignores results (e.g. puzzle already complete). */
  enabled: boolean
  /** Landmarker ready + camera available. When false, consumer should use pointer. */
  handAvailable: boolean
  /**
   * Must match HandLandmarkOverlay + any CSS mirror on the puzzle camera backdrop.
   * Defaults to unmirrored; PuzzleScreen passes MIRRORED_OVERLAY_MAPPING.
   */
  mapping?: ObjectCoverMappingOptions
  onSwap: (fromPosition: number, toPosition: number) => void
}

/**
 * Map a normalized MediaPipe point through the shared object-cover utility,
 * then into board-local pixels using the camera surface as the origin for
 * display coordinates (must match HandLandmarkOverlay).
 */
function mapPinchToBoardLocal(
  normalized: Point2D,
  layout: CameraLayout,
  cameraSurface: HTMLElement,
  board: HTMLElement,
  mapping: ObjectCoverMappingOptions,
): { display: Point2D; boardLocal: Point2D } | null {
  const { sourceWidth, sourceHeight, displayWidth, displayHeight } = layout
  if (
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    displayWidth <= 0 ||
    displayHeight <= 0
  ) {
    return null
  }

  const display = mapNormalizedLandmarkToObjectCover(
    normalized,
    sourceWidth,
    sourceHeight,
    displayWidth,
    displayHeight,
    mapping,
  )

  const cameraRect = cameraSurface.getBoundingClientRect()
  const boardRect = board.getBoundingClientRect()
  const boardLocal = {
    x: display.x - (boardRect.left - cameraRect.left),
    y: display.y - (boardRect.top - cameraRect.top),
  }

  return { display, boardLocal }
}

function stepHandMachine(
  machine: MachineRefs,
  result: HandLandmarkerResult | null,
  board: HTMLElement,
  cameraSurface: HTMLElement,
  layout: CameraLayout,
  gridSize: number,
  tileGapPx: number,
  mapping: ObjectCoverMappingOptions,
  now: number,
  onSwap: (from: number, to: number) => void,
): PuzzleDragState {
  const landmarks = result?.landmarks[0]
  if (!landmarks) {
    if (machine.dragged !== null) {
      machine.dragged = null
      machine.hover = null
      machine.pinchStartMs = null
      machine.pinchTile = null
      machine.smoothedNorm = null
    }
    return { ...IDLE_DRAG, inputMode: 'hand' }
  }

  const raw = pinchMidpoint(landmarks)
  const smoothedNorm = smoothPoint(
    machine.smoothedNorm,
    raw,
    PINCH_SMOOTHING_FACTOR,
  )
  machine.smoothedNorm = smoothedNorm

  const mapped = mapPinchToBoardLocal(
    smoothedNorm,
    layout,
    cameraSurface,
    board,
    mapping,
  )
  if (!mapped) {
    return { ...IDLE_DRAG, inputMode: 'hand' }
  }

  const { display, boardLocal } = mapped
  const pinching = isPinching(landmarks)
  const boardRect = board.getBoundingClientRect()
  const tileUnder = hitTestTile(
    boardLocal.x,
    boardLocal.y,
    boardRect.width,
    boardRect.height,
    gridSize,
    tileGapPx,
  )

  // Pinch released while dragging — commit swap or snap back.
  if (!pinching) {
    if (machine.dragged !== null) {
      const from = machine.dragged
      const to = machine.hover
      if (to !== null && to !== from) {
        onSwap(from, to)
      }
    }
    machine.pinchStartMs = null
    machine.pinchTile = null
    machine.dragged = null
    machine.hover = null
    return {
      draggedPosition: null,
      hoverPosition: null,
      dragPoint: null,
      pinchDisplayPoint: display,
      isPinchingActive: false,
      inputMode: 'hand',
    }
  }

  // Pinching — pickup / drag state machine.
  if (machine.dragged === null) {
    if (tileUnder < 0) {
      machine.pinchStartMs = null
      machine.pinchTile = null
      return {
        draggedPosition: null,
        hoverPosition: null,
        dragPoint: boardLocal,
        pinchDisplayPoint: display,
        isPinchingActive: true,
        inputMode: 'hand',
      }
    }

    if (machine.pinchTile !== tileUnder) {
      machine.pinchTile = tileUnder
      machine.pinchStartMs = now
      return {
        draggedPosition: null,
        hoverPosition: tileUnder,
        dragPoint: boardLocal,
        pinchDisplayPoint: display,
        isPinchingActive: true,
        inputMode: 'hand',
      }
    }

    const started = machine.pinchStartMs ?? now
    machine.pinchStartMs = started

    if (now - started >= PICKUP_HOLD_MS) {
      machine.dragged = tileUnder
      machine.hover = null
      return {
        draggedPosition: tileUnder,
        hoverPosition: null,
        dragPoint: boardLocal,
        pinchDisplayPoint: display,
        isPinchingActive: true,
        inputMode: 'hand',
      }
    }

    return {
      draggedPosition: null,
      hoverPosition: tileUnder,
      dragPoint: boardLocal,
      pinchDisplayPoint: display,
      isPinchingActive: true,
      inputMode: 'hand',
    }
  }

  const hover =
    tileUnder >= 0 && tileUnder !== machine.dragged ? tileUnder : null
  machine.hover = hover
  return {
    draggedPosition: machine.dragged,
    hoverPosition: hover,
    dragPoint: boardLocal,
    pinchDisplayPoint: display,
    isPinchingActive: true,
    inputMode: 'hand',
  }
}

/**
 * Gesture state machine over an existing HandLandmarkerResult stream.
 *
 * Single source of truth: MediaPipe landmarks. Pinch midpoint (4 + 8) is
 * smoothed in normalized space, then mapped through the shared
 * object-cover utility into camera-surface pixels (aligned with
 * HandLandmarkOverlay). Board hit-testing uses that same mapped point
 * converted into board-local coordinates — no separate cursor model.
 *
 * Does not own a detection loop — PuzzleScreen feeds useHandTrackingLoop.
 * Pickup requires a continuous pinch over the same tile for PICKUP_HOLD_MS.
 */
export function usePuzzleHandInteraction({
  result,
  boardRef,
  cameraSurfaceRef,
  cameraLayout,
  gridSize,
  tileGapPx,
  enabled,
  handAvailable,
  mapping = DEFAULT_OVERLAY_MAPPING,
  onSwap,
}: UsePuzzleHandInteractionOptions): PuzzleDragState {
  const [drag, setDrag] = useState<PuzzleDragState>({
    ...IDLE_DRAG,
    inputMode: 'hand',
  })
  const machineRef = useRef<MachineRefs>(createMachine())
  const onSwapRef = useRef(onSwap)
  const layoutRef = useRef(cameraLayout)
  const mappingRef = useRef(mapping)
  const active = enabled && handAvailable

  useEffect(() => {
    onSwapRef.current = onSwap
  }, [onSwap])

  useEffect(() => {
    layoutRef.current = cameraLayout
  }, [cameraLayout])

  useEffect(() => {
    mappingRef.current = mapping
  }, [mapping])

  useEffect(() => {
    if (!active) {
      machineRef.current = createMachine()
      return
    }

    const board = boardRef.current
    const cameraSurface = cameraSurfaceRef.current
    if (!board || !cameraSurface) return

    const frame = requestAnimationFrame(() => {
      const next = stepHandMachine(
        machineRef.current,
        result,
        board,
        cameraSurface,
        layoutRef.current,
        gridSize,
        tileGapPx,
        mappingRef.current,
        performance.now(),
        (from, to) => {
          onSwapRef.current(from, to)
        },
      )
      setDrag(next)
    })

    return () => {
      cancelAnimationFrame(frame)
    }
  }, [result, boardRef, cameraSurfaceRef, gridSize, tileGapPx, active, mapping])

  if (!active) {
    return IDLE_DRAG
  }

  return drag
}

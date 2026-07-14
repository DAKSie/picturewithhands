import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { GameContext } from './gameContext'
import {
  DEFAULT_GRID_SIZE,
  MIN_GRID_SIZE,
  isSolved,
  shuffleBoard,
  swapTiles,
} from './puzzleEngine'
import {
  releaseCapturedImage,
  type CapturedImage,
} from '../image-capture'

export type GameStatus = 'empty' | 'ready' | 'playing' | 'complete'

export type GameState = {
  capture: CapturedImage | null
  gridSize: number
  board: number[]
  moves: number
  startedAtMs: number | null
  completedAtMs: number | null
  status: GameStatus
}

export type GameActions = {
  /** Stores a new capture (releasing any previous one) and marks the game ready. */
  setCapture: (image: CapturedImage) => void
  /** Shuffles a fresh board from the current capture (start or replay). */
  startPuzzle: () => void
  /**
   * Swaps tiles at two board positions. Increments moves only when the swap
   * succeeds. Marks the game complete when every tile is home.
   */
  swapTilePositions: (fromPosition: number, toPosition: number) => boolean
  /** Releases the capture and returns to the empty state (New Capture flow). */
  clearCapture: () => void
}

export type UseGameReturn = GameState & GameActions

function createEmptyState(gridSize: number): GameState {
  return {
    capture: null,
    gridSize,
    board: [],
    moves: 0,
    startedAtMs: null,
    completedAtMs: null,
    status: 'empty',
  }
}

/**
 * Core post-capture game state — owned once at app level via GameProvider so
 * the captured image and puzzle survive phase transitions (captured →
 * puzzle-playing → puzzle-complete) and replays without re-capturing.
 */
export function useGameState(initialGridSize: number): UseGameReturn {
  const gridSize = Math.max(MIN_GRID_SIZE, Math.round(initialGridSize))
  const [state, setState] = useState<GameState>(() =>
    createEmptyState(gridSize),
  )
  // The active capture is mirrored in a ref so release happens exactly once
  // per image (on replace, clear, or provider unmount) without effect churn.
  const captureRef = useRef<CapturedImage | null>(null)

  const setCapture = useCallback((image: CapturedImage) => {
    releaseCapturedImage(captureRef.current)
    captureRef.current = image
    setState((prev) => ({
      ...createEmptyState(prev.gridSize),
      capture: image,
      status: 'ready',
    }))
  }, [])

  const startPuzzle = useCallback(() => {
    setState((prev) => {
      if (!prev.capture) return prev
      return {
        ...prev,
        board: shuffleBoard(prev.gridSize),
        moves: 0,
        startedAtMs: Date.now(),
        completedAtMs: null,
        status: 'playing',
      }
    })
  }, [])

  const swapTilePositions = useCallback(
    (fromPosition: number, toPosition: number): boolean => {
      let didSwap = false

      setState((prev) => {
        if (prev.status !== 'playing') return prev

        const nextBoard = swapTiles(prev.board, fromPosition, toPosition)
        if (!nextBoard) return prev

        didSwap = true
        const solved = isSolved(nextBoard)
        return {
          ...prev,
          board: nextBoard,
          moves: prev.moves + 1,
          status: solved ? 'complete' : 'playing',
          completedAtMs: solved ? Date.now() : null,
        }
      })

      return didSwap
    },
    [],
  )

  const clearCapture = useCallback(() => {
    releaseCapturedImage(captureRef.current)
    captureRef.current = null
    setState((prev) => createEmptyState(prev.gridSize))
  }, [])

  useEffect(() => {
    return () => {
      releaseCapturedImage(captureRef.current)
      captureRef.current = null
    }
  }, [])

  return useMemo(
    () => ({
      ...state,
      setCapture,
      startPuzzle,
      swapTilePositions,
      clearCapture,
    }),
    [state, setCapture, startPuzzle, swapTilePositions, clearCapture],
  )
}

/** Shared game API — must be used under GameProvider. */
export function useGame(): UseGameReturn {
  const value = useContext(GameContext)
  if (!value) {
    throw new Error('useGame must be used within a GameProvider')
  }
  return value
}

export { DEFAULT_GRID_SIZE }

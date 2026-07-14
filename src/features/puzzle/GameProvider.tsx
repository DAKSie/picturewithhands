import { type ReactNode } from 'react'
import { GameContext } from './gameContext'
import { DEFAULT_GRID_SIZE, useGameState } from './useGame'

type GameProviderProps = {
  children: ReactNode
  /** Puzzle grid dimension (NxN). Defaults to 3×3. */
  gridSize?: number
}

/**
 * Owns all post-capture state (captured image, board, moves, timing) at app
 * level, mirroring CameraProvider, so the game survives phase transitions
 * and replays without re-capturing.
 */
export function GameProvider({
  children,
  gridSize = DEFAULT_GRID_SIZE,
}: GameProviderProps) {
  const value = useGameState(gridSize)
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

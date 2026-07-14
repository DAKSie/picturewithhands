/**
 * Pure drag-and-swap puzzle engine (no React).
 *
 * A board is a flat array of length gridSize² where board[position] = tileId.
 * Tile ids are the solved positions (0..n²-1). There is no blank tile —
 * every cell has a piece, and the player swaps tiles by drag-and-drop.
 */

export const DEFAULT_GRID_SIZE = 3
export const MIN_GRID_SIZE = 2

export type Board = readonly number[]

export function createSolvedBoard(gridSize: number): number[] {
  return Array.from({ length: gridSize * gridSize }, (_, index) => index)
}

export function isSolved(board: Board): boolean {
  return board.every((tileId, position) => tileId === position)
}

export function tileCount(gridSize: number): number {
  return gridSize * gridSize
}

/**
 * Swaps the tiles at two board positions.
 * Returns the new board, or null when the indices are invalid or identical.
 */
export function swapTiles(
  board: Board,
  fromPosition: number,
  toPosition: number,
): number[] | null {
  if (
    fromPosition < 0 ||
    toPosition < 0 ||
    fromPosition >= board.length ||
    toPosition >= board.length ||
    fromPosition === toPosition
  ) {
    return null
  }

  const next = [...board]
  ;[next[fromPosition], next[toPosition]] = [
    next[toPosition],
    next[fromPosition],
  ]
  return next
}

/**
 * Uniform random permutation (Fisher–Yates). Re-rolls the rare already-solved
 * result. Any permutation is reachable via free tile swaps, so no parity
 * repair is needed (unlike sliding-puzzle solvability).
 */
export function shuffleBoard(
  gridSize: number,
  random: () => number = Math.random,
): number[] {
  const board = createSolvedBoard(gridSize)

  do {
    for (let i = board.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1))
      ;[board[i], board[j]] = [board[j], board[i]]
    }
  } while (isSolved(board))

  return board
}

/** Board cell under a local (px) point, or -1 when outside / in a gap. */
export function hitTestTile(
  localX: number,
  localY: number,
  boardWidth: number,
  boardHeight: number,
  gridSize: number,
  gapPx = 0,
): number {
  if (
    localX < 0 ||
    localY < 0 ||
    localX >= boardWidth ||
    localY >= boardHeight ||
    boardWidth <= 0 ||
    boardHeight <= 0 ||
    gridSize <= 0
  ) {
    return -1
  }

  const cellW = (boardWidth - gapPx * (gridSize - 1)) / gridSize
  const cellH = (boardHeight - gapPx * (gridSize - 1)) / gridSize
  if (cellW <= 0 || cellH <= 0) return -1

  for (let row = 0; row < gridSize; row += 1) {
    for (let col = 0; col < gridSize; col += 1) {
      const x0 = col * (cellW + gapPx)
      const y0 = row * (cellH + gapPx)
      if (
        localX >= x0 &&
        localX < x0 + cellW &&
        localY >= y0 &&
        localY < y0 + cellH
      ) {
        return row * gridSize + col
      }
    }
  }

  return -1
}

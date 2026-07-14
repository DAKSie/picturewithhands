import { useReducer } from 'react'

/**
 * Discrete app phases — one active screen/flow at a time.
 *
 * A union + reducer is used instead of scattered booleans
 * (`hasPermission`, `isFraming`, `isPlaying`, …) so invalid combinations
 * cannot exist and transitions stay explicit and readable.
 */
export type AppPhase =
  | 'permission'
  | 'camera-active'
  | 'framing'
  | 'captured'
  | 'puzzle-playing'
  | 'puzzle-complete'

export type AppPhaseAction =
  | { type: 'ADVANCE_TO'; phase: AppPhase }
  | { type: 'RESET' }

export function appPhaseReducer(
  _state: AppPhase,
  action: AppPhaseAction,
): AppPhase {
  switch (action.type) {
    case 'ADVANCE_TO':
      return action.phase
    case 'RESET':
      return 'permission'
  }
}

export type AppPhaseActions = {
  advanceTo: (phase: AppPhase) => void
  reset: () => void
}

/**
 * App navigation state machine hook.
 * Returns the current phase and named actions (no raw dispatch).
 */
export function useAppPhase(): [AppPhase, AppPhaseActions] {
  const [phase, dispatch] = useReducer(appPhaseReducer, 'permission')

  return [
    phase,
    {
      advanceTo: (nextPhase) => {
        dispatch({ type: 'ADVANCE_TO', phase: nextPhase })
      },
      reset: () => {
        dispatch({ type: 'RESET' })
      },
    },
  ]
}

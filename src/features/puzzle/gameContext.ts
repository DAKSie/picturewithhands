import { createContext } from 'react'
import type { UseGameReturn } from './useGame'

export const GameContext = createContext<UseGameReturn | null>(null)

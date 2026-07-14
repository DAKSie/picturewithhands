import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useAppPhase } from './AppStateMachine'
import { CameraProvider, useCamera } from '../features/camera'
import { PhotoStripProvider } from '../features/photo-strip'
import { GameProvider, useGame } from '../features/puzzle'
import { CameraFramingScreen } from '../screens/CameraFramingScreen'
import { CompleteScreen } from '../screens/CompleteScreen'
import { PermissionScreen } from '../screens/PermissionScreen'
import { PuzzleScreen } from '../screens/PuzzleScreen'

const screenMotion = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -24 },
  transition: { duration: 0.25 },
} as const

const immersiveMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.4, ease: 'easeOut' },
} as const

function AppScreens() {
  const [phase, { advanceTo }] = useAppPhase()
  const { stopCamera } = useCamera()
  const { status: gameStatus, startPuzzle, clearCapture } = useGame()

  useEffect(() => {
    if (phase === 'captured' && gameStatus === 'ready') {
      startPuzzle()
      advanceTo('puzzle-playing')
    }
  }, [phase, gameStatus, startPuzzle, advanceTo])

  useEffect(() => {
    if (phase === 'puzzle-complete') {
      stopCamera()
    }
  }, [phase, stopCamera])

  const returnToCamera = () => {
    clearCapture()
    advanceTo('camera-active')
  }

  return (
    <div className="min-h-screen bg-brand-bg font-body">
      <AnimatePresence mode="wait">
        {phase === 'permission' && (
          <motion.div
            key="permission"
            className="flex min-h-screen items-center justify-center p-6"
            {...screenMotion}
          >
            <div className="w-full max-w-md">
              <PermissionScreen
                onAllow={() => {
                  advanceTo('camera-active')
                }}
              />
            </div>
          </motion.div>
        )}
        {(phase === 'camera-active' ||
          phase === 'framing' ||
          phase === 'captured') && (
          <motion.div
            key="camera-framing"
            className="fixed inset-0 z-40"
            {...immersiveMotion}
          >
            <CameraFramingScreen
              onCaptured={() => {
                advanceTo('captured')
              }}
            />
          </motion.div>
        )}
        {phase === 'puzzle-playing' && (
          <motion.div
            key="puzzle"
            className="fixed inset-0 z-40"
            {...immersiveMotion}
          >
            <PuzzleScreen
              onWin={() => {
                advanceTo('puzzle-complete')
              }}
              onRetry={() => {
                clearCapture()
                advanceTo('camera-active')
              }}
            />
          </motion.div>
        )}
        {phase === 'puzzle-complete' && (
          <motion.div
            key="complete"
            className="flex min-h-screen items-center justify-center p-6"
            {...screenMotion}
          >
            <div className="w-full max-w-md">
              <CompleteScreen onNewCapture={returnToCamera} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function App() {
  return (
    <CameraProvider>
      <GameProvider>
        <PhotoStripProvider>
          <AppScreens />
        </PhotoStripProvider>
      </GameProvider>
    </CameraProvider>
  )
}

export default App

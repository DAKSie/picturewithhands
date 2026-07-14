import { AnimatePresence, motion } from 'framer-motion'
import { useAppPhase } from './AppStateMachine'
import { CameraProvider, useCamera } from '../features/camera'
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

function AppScreens() {
  const [phase, { advanceTo, reset }] = useAppPhase()
  const { stopCamera } = useCamera()

  const handleRestart = () => {
    stopCamera()
    reset()
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-bg p-6 font-body">
      <AnimatePresence mode="wait">
        {phase === 'permission' && (
          <motion.div
            key="permission"
            className="w-full max-w-md"
            {...screenMotion}
          >
            <PermissionScreen
              onAllow={() => {
                advanceTo('camera-active')
              }}
            />
          </motion.div>
        )}
        {(phase === 'camera-active' ||
          phase === 'framing' ||
          phase === 'captured') && (
          <motion.div
            key="camera-framing"
            className="w-full max-w-md"
            {...screenMotion}
          >
            <CameraFramingScreen
              onSkip={() => {
                advanceTo('puzzle-playing')
              }}
            />
          </motion.div>
        )}
        {phase === 'puzzle-playing' && (
          <motion.div
            key="puzzle"
            className="w-full max-w-md"
            {...screenMotion}
          >
            <PuzzleScreen
              onWin={() => {
                advanceTo('puzzle-complete')
              }}
            />
          </motion.div>
        )}
        {phase === 'puzzle-complete' && (
          <motion.div
            key="complete"
            className="w-full max-w-md"
            {...screenMotion}
          >
            <CompleteScreen onRestart={handleRestart} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function App() {
  // CameraProvider (not a bare hook in each screen) so Permission → Framing
  // keeps one MediaStream across the phase change; both screens still call
  // useCamera() against the same shared instance.
  return (
    <CameraProvider>
      <AppScreens />
    </CameraProvider>
  )
}

export default App

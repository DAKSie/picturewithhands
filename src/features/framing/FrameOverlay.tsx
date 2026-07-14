import { motion } from 'framer-motion'
import {
  DEFAULT_OVERLAY_MAPPING,
  mapNormalizedSquareToObjectCoverRect,
} from '../hand-tracking/gestureUtils'
import type { FrameSelectionPhase } from './useFrameSelection'
import type { NormalizedRect } from '../hand-tracking/gestureUtils'

type FrameOverlayProps = {
  phase: FrameSelectionPhase
  currentSquare: NormalizedRect | null
  holdProgress: number
  displayWidth: number
  displayHeight: number
  sourceWidth: number
  sourceHeight: number
  /**
   * 0–1 grace countdown after the frame locks. When set, shows a centered
   * "1" + depleting ring. Live camera continues underneath.
   */
  graceProgress?: number | null
}

const BRACKET = 22
const GRACE_RING_R = 42
const GRACE_RING_C = 2 * Math.PI * GRACE_RING_R

/**
 * Viewfinder overlay for the pinch-drag square.
 * Position/size come only from mapNormalizedSquareToObjectCoverRect so they
 * share the exact path HandLandmarkOverlay uses for dots.
 */
export function FrameOverlay({
  phase,
  currentSquare,
  holdProgress,
  displayWidth,
  displayHeight,
  sourceWidth,
  sourceHeight,
  graceProgress = null,
}: FrameOverlayProps) {
  if (
    phase === 'idle' ||
    !currentSquare ||
    (currentSquare.width <= 0 && currentSquare.height <= 0) ||
    displayWidth <= 0 ||
    displayHeight <= 0 ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return null
  }

  const { left, top, width, height } = mapNormalizedSquareToObjectCoverRect(
    currentSquare,
    sourceWidth,
    sourceHeight,
    displayWidth,
    displayHeight,
    DEFAULT_OVERLAY_MAPPING,
  )

  const cx = left + width / 2
  const cy = top + height / 2
  const isConfirmed = phase === 'confirmed'
  const isConfirming = phase === 'confirming'
  const inGrace = isConfirmed && graceProgress !== null
  const arm = Math.min(BRACKET, width / 3, height / 3)
  const ringR = 18
  const ringC = 2 * Math.PI * ringR
  const graceRemaining = inGrace ? 1 - Math.min(1, Math.max(0, graceProgress)) : 0

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute"
        initial={false}
        animate={{
          left,
          top,
          width,
          height,
          scale: isConfirmed && !inGrace ? [1, 1.04, 1] : 1,
        }}
        transition={{
          left: { duration: 0.05, ease: 'linear' },
          top: { duration: 0.05, ease: 'linear' },
          width: { duration: 0.05, ease: 'linear' },
          height: { duration: 0.05, ease: 'linear' },
          scale:
            isConfirmed && !inGrace
              ? { duration: 0.35, ease: 'easeOut' }
              : { duration: 0.15 },
        }}
      >
        <div
          className={`absolute inset-0 border-4 ${
            isConfirmed
              ? 'border-solid border-brand-accent-primary'
              : 'border-dashed border-brand-accent-primary'
          }`}
        />

        <svg
          className="absolute inset-0 h-full w-full overflow-visible text-brand-accent-primary"
          width={width}
          height={height}
          aria-hidden
        >
          <path
            d={`M 0 ${arm} L 0 0 L ${arm} 0`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="square"
            strokeDasharray={isConfirming ? `${arm * 2}` : undefined}
            strokeDashoffset={
              isConfirming ? arm * 2 * (1 - holdProgress) : undefined
            }
          />
          <path
            d={`M ${width - arm} 0 L ${width} 0 L ${width} ${arm}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="square"
            strokeDasharray={isConfirming ? `${arm * 2}` : undefined}
            strokeDashoffset={
              isConfirming ? arm * 2 * (1 - holdProgress) : undefined
            }
          />
          <path
            d={`M ${width} ${height - arm} L ${width} ${height} L ${width - arm} ${height}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="square"
            strokeDasharray={isConfirming ? `${arm * 2}` : undefined}
            strokeDashoffset={
              isConfirming ? arm * 2 * (1 - holdProgress) : undefined
            }
          />
          <path
            d={`M ${arm} ${height} L 0 ${height} L 0 ${height - arm}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="square"
            strokeDasharray={isConfirming ? `${arm * 2}` : undefined}
            strokeDashoffset={
              isConfirming ? arm * 2 * (1 - holdProgress) : undefined
            }
          />
        </svg>

        {inGrace ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg
                width={112}
                height={112}
                viewBox="0 0 112 112"
                className="absolute inset-0"
                aria-hidden
              >
                <circle
                  cx={56}
                  cy={56}
                  r={GRACE_RING_R}
                  fill="none"
                  stroke="#111111"
                  strokeWidth={8}
                  opacity={0.35}
                />
                <circle
                  cx={56}
                  cy={56}
                  r={GRACE_RING_R}
                  fill="none"
                  stroke="#FF3EA5"
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeDasharray={GRACE_RING_C}
                  strokeDashoffset={GRACE_RING_C * (1 - graceRemaining)}
                  transform="rotate(-90 56 56)"
                />
              </svg>
              <motion.span
                key="grace-one"
                className="border-4 border-brand-ink bg-brand-accent-primary px-4 py-1 font-display text-5xl leading-none text-brand-ink shadow-brutal"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{
                  scale: 1 + graceProgress! * 0.12,
                  opacity: 1,
                }}
                transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              >
                1
              </motion.span>
            </div>
          </div>
        ) : null}
      </motion.div>

      {isConfirming ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full text-brand-accent-primary"
          width={displayWidth}
          height={displayHeight}
          viewBox={`0 0 ${displayWidth} ${displayHeight}`}
          aria-hidden
        >
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            opacity={0.25}
          />
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={ringC}
            strokeDashoffset={ringC * (1 - holdProgress)}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        </svg>
      ) : null}
    </div>
  )
}

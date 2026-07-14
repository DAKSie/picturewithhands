import { AnimatePresence, motion } from 'framer-motion'
import type { Point2D } from './gestureUtils'

type ThumbsDownIndicatorProps = {
  /** Camera-surface display pixels (post object-cover + mirror mapping). */
  point: Point2D | null
  progress: number
  isHolding: boolean
  /** Brief success flash after confirmation. */
  showSuccess: boolean
}

const RING_R = 22
const RING_C = 2 * Math.PI * RING_R

/**
 * Thumbs-down HUD: icon + circular hold ring. Turns accent when near confirm.
 */
export function ThumbsDownIndicator({
  point,
  progress,
  isHolding,
  showSuccess,
}: ThumbsDownIndicatorProps) {
  const imminent = progress >= 0.7
  const stroke = imminent ? '#FF3EA5' : '#39C6F0'

  return (
    <AnimatePresence>
      {isHolding && point ? (
        <motion.div
          key="thumbs-hold"
          className="pointer-events-none absolute z-50"
          style={{ left: 0, top: 0 }}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{
            opacity: 1,
            scale: 1,
            x: point.x - 36,
            y: point.y - 36,
          }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        >
          <div className="relative flex h-[72px] w-[72px] items-center justify-center">
            <svg
              width={72}
              height={72}
              viewBox="0 0 72 72"
              className="absolute inset-0"
              aria-hidden
            >
              <circle
                cx={36}
                cy={36}
                r={RING_R}
                fill="none"
                stroke="#111111"
                strokeWidth={6}
                opacity={0.35}
              />
              <circle
                cx={36}
                cy={36}
                r={RING_R}
                fill="none"
                stroke={stroke}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - progress)}
                transform="rotate(-90 36 36)"
              />
            </svg>
            <div
              className={`flex h-11 w-11 items-center justify-center border-4 border-brand-ink font-display text-xl shadow-brutal ${
                imminent
                  ? 'bg-brand-accent-primary'
                  : 'bg-brand-surface'
              }`}
            >
              👎
            </div>
          </div>
        </motion.div>
      ) : null}

      {showSuccess ? (
        <motion.div
          key="thumbs-success"
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
        >
          <div className="border-4 border-brand-ink bg-brand-accent-primary px-5 py-3 font-display text-2xl text-brand-ink shadow-brutal">
            👎 Retrying…
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

import { motion } from 'framer-motion'
import type { Point2D } from './gestureUtils'

type PinchCursorProps = {
  point: Point2D | null
  isPinching: boolean
  className?: string
}

/**
 * Visual pinch midpoint cursor in camera-surface display space
 * (aligned with HandLandmarkOverlay).
 */
export function PinchCursor({
  point,
  isPinching,
  className = '',
}: PinchCursorProps) {
  if (!point) return null

  const size = isPinching ? 28 : 18

  return (
    <motion.div
      className={`pointer-events-none absolute top-0 left-0 z-40 ${className}`}
      initial={false}
      animate={{
        x: point.x - size / 2,
        y: point.y - size / 2,
        width: size,
        height: size,
      }}
      transition={{ type: 'spring', stiffness: 560, damping: 40, mass: 0.4 }}
    >
      <div
        className={`h-full w-full rounded-full border-2 ${
          isPinching
            ? 'border-brand-accent-primary bg-brand-accent-primary/55 shadow-[0_0_18px_rgba(255,62,165,0.85)]'
            : 'border-brand-info bg-brand-info/40 shadow-[0_0_12px_rgba(57,198,240,0.65)]'
        }`}
      />
    </motion.div>
  )
}

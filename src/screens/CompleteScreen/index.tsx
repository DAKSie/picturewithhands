import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { BrutalButton, BrutalCard } from '../../components'
import {
  MAX_STRIP_PHOTOS,
  usePhotoStrip,
} from '../../features/photo-strip'
import { useGame } from '../../features/puzzle'
import { formatDuration } from '../../lib'

type CompleteScreenProps = {
  /** Discard current solve and return to camera framing. */
  onNewCapture: () => void
}

export function CompleteScreen({ onNewCapture }: CompleteScreenProps) {
  const { capture, moves, startedAtMs, completedAtMs, clearCapture } =
    useGame()
  const {
    photos,
    isFull,
    canExport,
    exportStatus,
    exportError,
    addPhoto,
    clearStrip,
    exportStrip,
    dismissExportStatus,
  } = usePhotoStrip()

  const [isAdding, setIsAdding] = useState(false)
  const [addedThisSolve, setAddedThisSolve] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  const elapsedMs =
    startedAtMs && completedAtMs ? completedAtMs - startedAtMs : 0

  const handleAddToStrip = async () => {
    if (!capture || isFull || isAdding || addedThisSolve) return
    setIsAdding(true)
    setAddError(null)
    try {
      const ok = await addPhoto({
        imageUrl: capture.url,
        moves,
        elapsedMs,
      })
      if (!ok) {
        setAddError('Strip is full — export or clear it first.')
        setIsAdding(false)
        return
      }
      setAddedThisSolve(true)
      setIsAdding(false)
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : 'Could not add to strip',
      )
      setIsAdding(false)
    }
  }

  const handleNewCapture = () => {
    clearCapture()
    onNewCapture()
  }

  const handleClearStrip = () => {
    clearStrip()
    setAddedThisSolve(false)
  }

  const handleExport = () => {
    void exportStrip()
  }

  const addDisabled =
    !capture || isFull || isAdding || addedThisSolve

  return (
    <BrutalCard className="relative flex w-full max-w-md flex-col gap-5">
      <h1 className="font-display text-3xl text-brand-ink">Solved!</h1>

      {capture ? (
        <img
          src={capture.url}
          alt="Your completed puzzle photo"
          width={capture.side}
          height={capture.side}
          className="aspect-square w-full border-4 border-brand-ink object-cover shadow-brutal"
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        <div className="border-4 border-brand-ink bg-brand-accent-secondary px-3 py-1 font-body text-sm font-bold text-brand-ink shadow-brutal">
          {moves} {moves === 1 ? 'move' : 'moves'}
        </div>
        <div className="border-4 border-brand-ink bg-brand-info px-3 py-1 font-body text-sm font-bold text-brand-ink shadow-brutal">
          {formatDuration(elapsedMs)}
        </div>
        <div className="border-4 border-brand-ink bg-brand-surface px-3 py-1 font-body text-sm font-bold text-brand-ink shadow-brutal">
          Strip {photos.length}/{MAX_STRIP_PHOTOS}
        </div>
      </div>

      {photos.length > 0 ? (
        <div className="flex gap-2">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="relative flex-1 overflow-hidden border-4 border-brand-ink shadow-brutal"
            >
              <img
                src={photo.imageUrl}
                alt={`Strip photo ${index + 1}`}
                className="aspect-square w-full object-cover"
              />
              <span className="absolute top-1 left-1 border-2 border-brand-ink bg-brand-accent-primary px-1.5 font-display text-xs text-brand-ink">
                {index + 1}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {isFull && !addedThisSolve ? (
        <p className="font-body text-sm font-bold text-brand-ink">
          Strip is full — export your booth strip or clear it to keep shooting.
        </p>
      ) : null}

      {addError ? (
        <p className="font-body text-sm font-bold text-brand-ink">{addError}</p>
      ) : null}

      {addedThisSolve ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="border-4 border-brand-ink bg-brand-accent-secondary px-4 py-3 font-body text-base font-bold text-brand-ink shadow-brutal"
        >
          ✓ Added to Strip
        </motion.div>
      ) : (
        <BrutalButton
          onClick={() => void handleAddToStrip()}
          disabled={addDisabled}
          className={addDisabled ? 'opacity-50' : ''}
        >
          {isAdding ? 'Adding…' : isFull ? 'Strip Full' : 'Add to Strip'}
        </BrutalButton>
      )}

      <BrutalButton
        onClick={handleNewCapture}
        className="bg-brand-accent-secondary"
      >
        New Capture
      </BrutalButton>

      <BrutalButton
        onClick={handleExport}
        disabled={!canExport || exportStatus === 'exporting'}
        className={`bg-brand-info ${!canExport || exportStatus === 'exporting' ? 'opacity-50' : ''}`}
      >
        {exportStatus === 'exporting' ? 'Exporting…' : 'Export Strip'}
      </BrutalButton>

      <BrutalButton
        onClick={handleClearStrip}
        disabled={photos.length === 0}
        className={`bg-brand-surface ${photos.length === 0 ? 'opacity-50' : ''}`}
      >
        Clear Strip
      </BrutalButton>

      <AnimatePresence>
        {exportStatus === 'success' ? (
          <motion.div
            key="export-success"
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className="absolute inset-4 z-20 flex flex-col items-center justify-center gap-4 border-4 border-brand-ink bg-brand-accent-primary p-6 shadow-brutal"
          >
            <p className="font-display text-3xl text-brand-ink">Exported!</p>
            <p className="text-center font-body text-sm font-bold text-brand-ink">
              Your JPG downloaded. The strip stays until you clear it.
            </p>
            <BrutalButton
              onClick={dismissExportStatus}
              className="bg-brand-surface"
            >
              Nice
            </BrutalButton>
          </motion.div>
        ) : null}

        {exportStatus === 'error' ? (
          <motion.div
            key="export-error"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="border-4 border-brand-ink bg-brand-surface p-3 shadow-brutal"
          >
            <p className="font-body text-sm font-bold text-brand-ink">
              {exportError ?? 'Export failed'}
            </p>
            <BrutalButton
              onClick={dismissExportStatus}
              className="mt-2 bg-brand-accent-secondary"
            >
              Dismiss
            </BrutalButton>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </BrutalCard>
  )
}

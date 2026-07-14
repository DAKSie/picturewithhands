import { BrutalButton, BrutalCard } from '../../components'

type PuzzleScreenProps = {
  onWin: () => void
}

export function PuzzleScreen({ onWin }: PuzzleScreenProps) {
  return (
    <BrutalCard className="flex w-full max-w-md flex-col gap-6">
      <p className="font-body text-lg font-medium text-brand-ink">
        Puzzle board — Milestone 7/8
      </p>
      <BrutalButton onClick={onWin} className="bg-brand-info">
        Simulate Win (dev only)
      </BrutalButton>
    </BrutalCard>
  )
}

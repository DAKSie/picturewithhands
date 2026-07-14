import { BrutalButton, BrutalCard } from '../../components'

type CompleteScreenProps = {
  onRestart: () => void
}

export function CompleteScreen({ onRestart }: CompleteScreenProps) {
  return (
    <BrutalCard className="flex w-full max-w-md flex-col gap-6">
      <h1 className="font-display text-3xl text-brand-ink">Solved!</h1>
      <BrutalButton onClick={onRestart}>Play Again</BrutalButton>
    </BrutalCard>
  )
}

import { useEffect } from 'react'
import { BrutalButton, BrutalCard } from '../../components'
import { useCamera } from '../../features/camera'

type PermissionScreenProps = {
  onAllow: () => void
}

export function PermissionScreen({ onAllow }: PermissionScreenProps) {
  const { status, errorMessage, requestCamera } = useCamera()

  useEffect(() => {
    if (status === 'active') {
      onAllow()
    }
  }, [status, onAllow])

  if (status === 'denied') {
    return (
      <BrutalCard className="flex w-full max-w-md flex-col gap-6">
        <h1 className="font-display text-3xl text-brand-ink">Camera blocked</h1>
        <p className="font-body text-lg font-medium text-brand-ink">
          Camera access was denied. Open your browser site settings for this page,
          allow the camera, then try again.
        </p>
        <BrutalButton onClick={() => void requestCamera()}>Try Again</BrutalButton>
      </BrutalCard>
    )
  }

  if (status === 'no-camera') {
    return (
      <BrutalCard className="flex w-full max-w-md flex-col gap-6">
        <h1 className="font-display text-3xl text-brand-ink">No camera found</h1>
        <p className="font-body text-lg font-medium text-brand-ink">
          This device doesn&apos;t appear to have a usable camera. Connect one and
          reload the page, or try a different device.
        </p>
      </BrutalCard>
    )
  }

  if (status === 'error') {
    return (
      <BrutalCard className="flex w-full max-w-md flex-col gap-6">
        <h1 className="font-display text-3xl text-brand-ink">Camera error</h1>
        <p className="font-body text-lg font-medium text-brand-ink">
          Something went wrong while opening the camera.
          {errorMessage ? ` (${errorMessage})` : null}
        </p>
        <BrutalButton onClick={() => void requestCamera()}>Try Again</BrutalButton>
      </BrutalCard>
    )
  }

  const isBusy = status === 'requesting' || status === 'active'

  return (
    <BrutalCard className="flex w-full max-w-md flex-col gap-6">
      <h1 className="font-display text-3xl text-brand-ink">Ready to Play?</h1>
      <p className="font-body text-lg font-medium text-brand-ink">
        This puzzle uses your camera so you can frame a subject and turn it into
        tiles. Camera access is required to continue — nothing is recorded or
        uploaded in this milestone.
      </p>
      <BrutalButton
        onClick={() => void requestCamera()}
        disabled={isBusy}
        className={isBusy ? 'opacity-70' : ''}
      >
        {isBusy ? 'Requesting…' : 'Allow Camera'}
      </BrutalButton>
      {isBusy ? (
        <div
          className="h-3 w-full overflow-hidden border-4 border-brand-ink bg-brand-surface"
          aria-hidden
        >
          <div className="h-full w-1/3 animate-pulse bg-brand-accent-secondary" />
        </div>
      ) : null}
    </BrutalCard>
  )
}

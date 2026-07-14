import type { HTMLAttributes, ReactNode } from 'react'

type BrutalCardProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode
}

/**
 * Neo-brutalist surface card: white fill, thick ink border, and a hard
 * offset shadow. Use as the primary content shell for each app screen.
 */
export function BrutalCard({
  children,
  className = '',
  ...props
}: BrutalCardProps) {
  return (
    <div
      className={`border-4 border-brand-ink bg-brand-surface p-8 shadow-brutal ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

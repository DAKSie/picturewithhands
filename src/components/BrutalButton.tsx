import type { ButtonHTMLAttributes, ReactNode } from 'react'

type BrutalButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
}

/**
 * Neo-brutalist button: thick ink border, hard offset shadow, and a pressed
 * state that tucks the control into its shadow (translate + shadow collapse).
 * Use for primary CTAs across screens.
 */
export function BrutalButton({
  children,
  className = '',
  type = 'button',
  ...props
}: BrutalButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center border-4 border-brand-ink bg-brand-accent-primary px-6 py-3 font-body text-base font-bold text-brand-ink shadow-brutal transition-[transform,box-shadow] duration-75 active:translate-x-1 active:translate-y-1 active:shadow-none ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

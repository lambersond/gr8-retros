/** What can be done with a note, at the bottom of the canvas. */
export function Toolbar({
  label,
  children,
  ...rest
}: Readonly<{ label: string } & React.ComponentProps<'div'>>) {
  return (
    <div
      {...rest}
      role='toolbar'
      aria-label={label}
      className='flex w-max max-w-[92cqw] flex-wrap items-center justify-center gap-1 rounded-lg border border-border-light bg-paper p-1.5 text-text-primary shadow-card-hover'
    >
      {children}
    </div>
  )
}

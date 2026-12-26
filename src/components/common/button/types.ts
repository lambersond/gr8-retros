export type IconButtonProps = {
  ref?: React.Ref<HTMLButtonElement>
  icon: React.ElementType
  actionIcon?: React.ElementType
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void
  tooltip?: string
  /** For screen readers, where a tooltip would be in the way. */
  label?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  intent?:
    | 'primary'
    | 'normal'
    | 'warning'
    | 'danger'
    | 'success'
    | 'info'
    | 'custom'
    | 'text-primary'
    | 'text-secondary'
  className?: string
}

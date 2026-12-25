export function UnsavedNotesMessage({
  onRetry,
}: Readonly<{ onRetry: () => void }>) {
  return (
    <p role='alert' className='text-sm text-danger'>
      Some of your notes aren’t saved yet.{' '}
      <button
        type='button'
        onClick={onRetry}
        className='cursor-pointer font-semibold underline'
      >
        Try again
      </button>
    </p>
  )
}

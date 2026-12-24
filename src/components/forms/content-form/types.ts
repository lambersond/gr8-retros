export type ContentFormProps = {
  onSubmit(content: string | undefined): void
  defaultContent?: string
  placeholder?: string
  isSaving?: boolean
}

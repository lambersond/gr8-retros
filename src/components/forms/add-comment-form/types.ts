export type AddCommentFormProps = {
  /** Rejects when it wasn't saved, which keeps what was typed. */
  onSubmit(content: string | undefined, cardId?: string): Promise<unknown>
  memberCards?: { id: string; content: string }[]
}

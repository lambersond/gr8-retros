import { preloadable } from '@/utils/preloadable'

// In a file of its own: with its emojis and its validation it is a large part
// of what the board would otherwise wait for.
export const AddCommentForm = preloadable(() =>
  import('../forms/add-comment-form').then(form => form.AddCommentForm),
)

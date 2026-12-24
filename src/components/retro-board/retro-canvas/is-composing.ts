/**
 * Whether a key only picks a character, as Enter does when typing Japanese.
 * Safari says that is over just before the Enter that ends it, and only its key
 * code still tells.
 */
export const isComposing = ({ keyCode, nativeEvent }: React.KeyboardEvent) =>
  nativeEvent.isComposing || keyCode === 229

/** Something on its way to the server, which can take a few tries. */
export type Outgoing<T> = { value: T; hasFailed: boolean }

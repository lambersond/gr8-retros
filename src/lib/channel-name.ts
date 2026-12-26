/**
 * Whether Ably takes a board's name for the name of one channel. What starts
 * like this it refuses, or reads as options for a channel with another name.
 */
export const isChannelName = (name: string) => !/^\s*[[:]/.test(name)

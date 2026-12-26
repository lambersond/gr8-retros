import { useEffect, useState } from 'react'
import { useAbly } from 'ably/react'
import type { LivePath } from '@/types/live-objects'
import type { RealtimeChannel } from 'ably'

type ChannelWithObjects = Pick<RealtimeChannel, 'whenState'> & {
  object: { get(): Promise<LivePath> }
}

/**
 * The LiveObjects root of a channel, once it has synced. `channel.object` is
 * added at runtime by the LiveObjects plugin registered in the Ably provider.
 */
export function useLiveObjectsRoot(channelName: string) {
  const ably = useAbly()
  const [root, setRoot] = useState<LivePath>()
  const [error, setError] = useState<Error>()

  useEffect(() => {
    let isCurrent = true
    const channel = ably.channels.get(
      channelName,
    ) as unknown as ChannelWithObjects

    // Asking earlier fails for good if the first try to connect does.
    channel
      .whenState('attached')
      .then(() => channel.object.get())
      .then(rootObject => {
        if (isCurrent) setRoot(rootObject)
      })
      .catch((error_: Error) => {
        if (isCurrent) setError(error_)
      })

    return () => {
      isCurrent = false
    }
  }, [ably, channelName])

  return { root, error }
}

// Deliberately NOT a 'use server' module: only the server itself calls this.
import Ably from 'ably'
import { isChannelName } from './channel-name'

const ably = new Ably.Rest(process.env.ABLY_API_KEY!)

export async function publishMessageToChannel(channelName: string, body: any) {
  if (!isChannelName(channelName)) return

  const channel = ably.channels.get(channelName)
  const resp = await channel.publish(body, { quickAck: true })
  return resp
}

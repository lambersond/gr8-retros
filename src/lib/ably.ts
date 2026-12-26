// Deliberately NOT a 'use server' module: only the server itself calls this.
import Ably from 'ably'
import { accessRequestsChannel, boardChannel } from './channel-name'

const ably = new Ably.Rest(process.env.ABLY_API_KEY!)

const publish = (channelName: string, body: any) =>
  ably.channels.get(channelName).publish(body, { quickAck: true })

/** To everyone who has the board open. */
export async function publishMessageToChannel(boardId: string, body: any) {
  return publish(boardChannel(boardId), body)
}

/** To someone who asked for access, and may not be on any board. */
export async function publishMessageToRequester(userId: string, body: any) {
  return publish(accessRequestsChannel(userId), body)
}

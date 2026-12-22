import { useCallback, useEffect, useRef, useState } from 'react'
import { isRoundFrame } from './sumo'
import type { PlayerInput, Role, RoundFrame, Vector } from './sumo'

type Phase =
  | 'idle'
  | 'gathering'
  | 'sharing'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'closed'
  | 'failed'

export type GameMessage =
  | { type: 'input'; round: number; input: PlayerInput }
  | { type: 'frame'; frame: RoundFrame }

export type RemoteInput = {
  round: number
  input: PlayerInput
  receivedAt: number
}

type Packet = (GameMessage | { type: 'ping' | 'pong' }) & { id: number }

type Session = {
  peer: RTCPeerConnection
  role: Role
  abort: AbortController
  channel?: RTCDataChannel
  lastGameId: number
  pingAt: number
  pongAt: number
}

function parseJson<T>(text: string): T | undefined {
  try {
    return JSON.parse(text) as T
  } catch {
    return undefined
  }
}

function isDirection(direction: Vector | undefined) {
  return Boolean(
    direction &&
      [-1, 0, 1].includes(direction.x) &&
      [-1, 0, 1].includes(direction.y),
  )
}

function waitForIce(peer: RTCPeerConnection, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      window.clearTimeout(timeout)
      peer.removeEventListener('icegatheringstatechange', check)
      signal.removeEventListener('abort', abort)
    }

    function check() {
      if (peer.iceGatheringState === 'complete') {
        cleanup()
        resolve()
      }
    }

    function abort() {
      cleanup()
      reject(signal.reason)
    }

    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('Network setup timed out. Start over to try again.'))
    }, 45_000)

    peer.addEventListener('icegatheringstatechange', check)
    signal.addEventListener('abort', abort)
    if (signal.aborted) abort()
    else check()
  })
}

export function useFriendConnection(delay: number) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [localSignal, setLocalSignal] = useState('')
  const [error, setError] = useState('')
  const [remoteFrame, setRemoteFrame] = useState<RoundFrame>()
  const remoteInput = useRef<RemoteInput>()
  const [rtt, setRtt] = useState<number>()
  const current = useRef<Session | null>(null)
  const delayRef = useRef(delay)

  useEffect(() => {
    delayRef.current = delay
  }, [delay])

  const dispose = useCallback(() => {
    const session = current.current
    current.current = null
    session?.abort.abort()
    session?.channel?.close()
    session?.peer.close()
  }, [])

  useEffect(() => dispose, [dispose])

  function finish(next: 'idle' | 'closed' | 'failed', message = '') {
    dispose()
    setPhase(next)
    setLocalSignal('')
    setRemoteFrame(undefined)
    remoteInput.current = undefined
    setRtt(undefined)
    setError(message)
  }

  function readSignal(text: string, type: 'offer' | 'answer') {
    const value = parseJson<RTCSessionDescriptionInit>(text)
    if (value?.type === type && typeof value.sdp === 'string' && value.sdp) {
      return { type, sdp: value.sdp }
    }
    const label = type === 'offer' ? 'invite' : 'answer'
    setError(`Paste the entire ${label} copied from your friend’s page.`)
  }

  const send = useCallback((session: Session, packet: Packet) => {
    const { channel } = session
    if (!channel || channel.readyState !== 'open') return

    const deliver = () => {
      if (
        current.current === session &&
        channel.readyState === 'open' &&
        channel.bufferedAmount < 4096
      ) {
        try {
          channel.send(JSON.stringify(packet))
        } catch {
          // The channel can close while a snapshot is being sent.
        }
      }
    }

    if (delayRef.current) window.setTimeout(deliver, delayRef.current)
    else deliver()
  }, [])

  const sendGame = useCallback(
    (message: GameMessage) => {
      if (current.current) {
        send(current.current, {
          ...message,
          id: performance.now(),
        })
      }
    },
    [send],
  )

  useEffect(() => {
    const session = current.current
    if (!session || phase !== 'connected') return

    const ping = () => {
      session.pingAt = performance.now()
      if (session.pingAt - session.pongAt > 3000) setRtt(undefined)
      send(session, { type: 'ping', id: session.pingAt })
    }

    ping()
    const timer = window.setInterval(ping, 1000)
    return () => window.clearInterval(timer)
  }, [phase, send])

  function bindChannel(session: Session, channel: RTCDataChannel) {
    session.channel = channel

    function open() {
      if (current.current !== session) return
      setLocalSignal('')
      setError('')
      setPhase('connected')
    }

    channel.onopen = open
    if (channel.readyState === 'open') open()

    channel.onclose = () => {
      if (current.current === session) finish('closed')
    }

    channel.onerror = () => {
      if (current.current === session)
        finish('failed', 'The game connection dropped. Try a fresh invite.')
    }

    channel.onmessage = ({ data }) => {
      if (
        current.current !== session ||
        typeof data !== 'string' ||
        data.length > 512
      )
        return

      const packet = parseJson<Packet>(data)
      if (!packet || !Number.isFinite(packet.id)) return
      if (packet.type === 'ping') {
        send(session, { type: 'pong', id: packet.id })
      } else if (packet.type === 'pong' && packet.id === session.pingAt) {
        session.pongAt = performance.now()
        setRtt(Math.round(session.pongAt - session.pingAt))
      } else if (packet.id > session.lastGameId) {
        if (
          session.role === 'guest' &&
          packet.type === 'frame' &&
          isRoundFrame(packet.frame)
        ) {
          session.lastGameId = packet.id
          setRemoteFrame(packet.frame)
        } else if (session.role === 'host' && packet.type === 'input') {
          const { input, round } = packet
          if (
            !Number.isSafeInteger(round) ||
            !input ||
            !isDirection(input.direction) ||
            (input.dash !== undefined &&
              (!Number.isFinite(input.dash?.id) ||
                !isDirection(input.dash?.direction)))
          )
            return
          session.lastGameId = packet.id
          remoteInput.current = {
            input,
            round,
            receivedAt: performance.now(),
          }
        }
      }
    }
  }

  async function start(role: Role, invite: string) {
    if (current.current) return
    setError('')

    const offer = role === 'guest' ? readSignal(invite, 'offer') : undefined
    if (role === 'guest' && !offer) return

    if (typeof RTCPeerConnection === 'undefined') {
      setError('This browser does not support WebRTC peer connections.')
      return
    }

    let session: Session | undefined
    try {
      const peer = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      })
      const active: Session = {
        peer,
        role,
        abort: new AbortController(),
        lastGameId: -1,
        pingAt: -1,
        pongAt: 0,
      }
      session = active
      current.current = active
      setPhase('gathering')

      peer.onconnectionstatechange = () => {
        if (current.current !== active) return
        if (peer.connectionState === 'failed') {
          finish(
            'failed',
            'Couldn’t reach your friend directly. Try a fresh invite or a different network.',
          )
        } else if (peer.connectionState === 'closed') {
          finish('closed')
        } else if (
          peer.connectionState === 'disconnected' &&
          current.current.channel?.readyState === 'open'
        ) {
          setRtt(undefined)
          setPhase('reconnecting')
        } else if (
          peer.connectionState === 'connected' &&
          current.current.channel?.readyState === 'open'
        ) {
          setPhase('connected')
        }
      }

      if (offer) {
        peer.ondatachannel = ({ channel }) => {
          if (
            current.current === active &&
            channel.label === 'friend-play' &&
            !current.current.channel
          ) {
            bindChannel(active, channel)
          } else {
            channel.close()
          }
        }
        await peer.setRemoteDescription(offer)
        await peer.setLocalDescription(await peer.createAnswer())
      } else {
        bindChannel(
          active,
          peer.createDataChannel('friend-play', {
            ordered: false,
            maxRetransmits: 0,
          }),
        )
        await peer.setLocalDescription(await peer.createOffer())
      }

      await waitForIce(peer, active.abort.signal)
      if (current.current !== active || !peer.localDescription) return
      setLocalSignal(JSON.stringify(peer.localDescription.toJSON()))
      setPhase('sharing')
    } catch (error) {
      if (session && current.current !== session) return
      finish(
        'failed',
        error instanceof Error && error.name === 'Error'
          ? error.message
          : 'Couldn’t prepare a connection. Start over and use a fresh invite.',
      )
    }
  }

  async function acceptAnswer(text: string) {
    const session = current.current
    if (!session) return
    setError('')

    const answer = readSignal(text, 'answer')
    if (!answer) return

    setPhase('connecting')
    try {
      await session.peer.setRemoteDescription(answer)
    } catch {
      if (current.current !== session) return
      setPhase('sharing')
      setError(
        'This answer couldn’t be applied. Copy the answer for this invite and try again.',
      )
    }
  }

  return {
    phase,
    localSignal,
    error,
    remoteFrame,
    remoteInput,
    rtt,
    sendGame,
    start,
    acceptAnswer,
    reset: () => finish('idle'),
    disconnect: () => finish('closed'),
  }
}

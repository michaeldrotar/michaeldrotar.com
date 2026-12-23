import { useCallback, useEffect, useRef, useState } from 'react'
import { isInputBatch } from './rollback'
import type { InputBatch } from './rollback'
import type { Role } from './sumo'

type Phase =
  | 'idle'
  | 'gathering'
  | 'sharing'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'closed'
  | 'failed'

const protocolVersion = 3
type ConnectionPath = 'Direct' | 'Relayed'
type Packet = (({ type: 'input' } & InputBatch) | { type: 'ping' | 'pong' }) & {
  id: number
}

type Session = {
  peer: RTCPeerConnection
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

async function fetchRelayServers(signal: AbortSignal) {
  if (signal.aborted) return []
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timeout = window.setTimeout(abort, 4500)
  signal.addEventListener('abort', abort, { once: true })
  try {
    const response = await fetch('/api/friend-play/ice', {
      method: 'POST',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (response.ok) {
      const { iceServers } = (await response.json()) as {
        iceServers?: RTCIceServer[]
      }
      if (Array.isArray(iceServers)) return iceServers
    }
  } catch {
    // A credential request failure still allows a direct connection attempt.
  } finally {
    window.clearTimeout(timeout)
    signal.removeEventListener('abort', abort)
  }
  return []
}

function selectedPath(stats: RTCStatsReport): ConnectionPath | undefined {
  const transport = Array.from(stats.values()).find(
    (report) => report.type === 'transport' && report.selectedCandidatePairId,
  )
  const pair = transport && stats.get(transport.selectedCandidatePairId)
  const local = pair && stats.get(pair.localCandidateId)
  const remote = pair && stats.get(pair.remoteCandidateId)
  if (local && remote) {
    return local.candidateType === 'relay' || remote.candidateType === 'relay'
      ? 'Relayed'
      : 'Direct'
  }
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
  const remoteInput = useRef<InputBatch>()
  const [rtt, setRtt] = useState<number>()
  const [path, setPath] = useState<ConnectionPath>()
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
    remoteInput.current = undefined
    setRtt(undefined)
    setPath(undefined)
    setError(message)
  }

  function readSignal(text: string, type: 'offer' | 'answer') {
    const value = parseJson<RTCSessionDescriptionInit & { version?: number }>(
      text,
    )
    if (value?.type === type && typeof value.sdp === 'string' && value.sdp) {
      if (value.version === protocolVersion) return { type, sdp: value.sdp }
      setError('Both players need to open the same version of Friend Play.')
      return
    }
    const label = type === 'offer' ? 'invite' : 'answer'
    setError(`Paste the entire ${label} copied from your friend’s page.`)
  }

  const send = useCallback((session: Session, packet: Packet) => {
    const { channel } = session
    if (!channel || channel.readyState !== 'open') return
    const payload = JSON.stringify(packet)

    const deliver = () => {
      if (
        current.current === session &&
        channel.readyState === 'open' &&
        channel.bufferedAmount < 4096
      ) {
        try {
          channel.send(payload)
        } catch {
          // The channel can close before a delayed packet is sent.
        }
      }
    }

    if (delayRef.current) window.setTimeout(deliver, delayRef.current)
    else deliver()
  }, [])

  const sendInputs = useCallback(
    (batch: InputBatch) => {
      if (current.current) {
        send(current.current, {
          ...batch,
          type: 'input',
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
      void session.peer
        .getStats()
        .then((stats) => {
          if (
            current.current === session &&
            session.peer.connectionState === 'connected'
          ) {
            setPath(selectedPath(stats))
          }
        })
        .catch(() => {
          // Stats can be unavailable when the peer is closing.
        })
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
        data.length > 1024
      )
        return

      const packet = parseJson<Packet>(data)
      if (!packet || !Number.isFinite(packet.id)) return
      if (packet.type === 'ping') {
        send(session, { type: 'pong', id: packet.id })
      } else if (packet.type === 'pong' && packet.id === session.pingAt) {
        session.pongAt = performance.now()
        setRtt(Math.round(session.pongAt - session.pingAt))
      } else if (
        packet.type === 'input' &&
        packet.id > session.lastGameId &&
        isInputBatch(packet)
      ) {
        session.lastGameId = packet.id
        remoteInput.current = packet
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
        abort: new AbortController(),
        lastGameId: -1,
        pingAt: -1,
        pongAt: 0,
      }
      session = active
      current.current = active
      setPhase('gathering')

      const relayServers = await fetchRelayServers(active.abort.signal)
      if (current.current !== active) return
      if (relayServers.length) {
        const config = peer.getConfiguration()
        peer.setConfiguration({
          ...config,
          iceServers: [...(config.iceServers ?? []), ...relayServers],
        })
      }

      peer.onconnectionstatechange = () => {
        if (current.current !== active) return
        if (peer.connectionState === 'failed') {
          finish(
            'failed',
            'Couldn’t connect to your friend. Try a fresh invite or a different network.',
          )
        } else if (peer.connectionState === 'closed') {
          finish('closed')
        } else if (
          peer.connectionState === 'disconnected' &&
          current.current.channel?.readyState === 'open'
        ) {
          setRtt(undefined)
          setPath(undefined)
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
      setLocalSignal(
        JSON.stringify({
          ...peer.localDescription.toJSON(),
          version: protocolVersion,
        }),
      )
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
    remoteInput,
    rtt,
    path,
    sendInputs,
    start,
    acceptAnswer,
    reset: () => finish('idle'),
    disconnect: () => finish('closed'),
  }
}

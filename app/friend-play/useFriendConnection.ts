import { useCallback, useEffect, useRef, useState } from 'react'
import { connectRelay } from './relay'
import { packetSchema } from './rollback'
import type { InputBatch, Packet, Snapshot } from './rollback'
import { roomCapacity } from './room'
import type { Member, Room, RoomResponse } from './room'

type ConnectionPath = 'Direct' | 'Relayed' | 'WebSocket'
type Status =
  | 'joining'
  | 'hosting'
  | 'connecting'
  | 'connected'
  | 'full'
  | 'retrying'
  | 'failed'
  | 'left'
type ConnectionView = {
  status: Status
  hostId?: string
  self?: Member
  players: number
  rtt?: number
  path?: ConnectionPath
  failure?: string
}

type Peer = {
  id: string
  rtc?: RTCPeerConnection
  announced?: boolean
  abort: AbortController
  channel?: RTCDataChannel
  started: number
  lastHeard: number
  failed: boolean
  readingSignal: boolean
  rtt?: number
  path?: ConnectionPath
}

type Session = {
  room?: Room
  peers: Map<string, Peer>
  inputs: Map<string, InputBatch>
  snapshot?: Snapshot
  scores: Map<string, number>
  send: (peer: Peer, packet: Packet) => void
  isReady: (id: string) => boolean
}

const roomEndpoint = '/api/friend-play/room'
const connectingPollMs = 1400
const linkCheckMs = 2000
const openRoomPollMs = 6000
const fullRoomPollMs = 12_000
const peerTimeoutMs = 12_000

function isHealthy(peer: Peer | undefined, now: number) {
  return Boolean(
    peer &&
      (peer.path === 'WebSocket' || peer.channel?.readyState === 'open') &&
      peer.lastHeard > 0 &&
      now - peer.lastHeard < peerTimeoutMs,
  )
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
      reject(new Error('ICE gathering timed out'))
    }, 22_000)

    peer.addEventListener('icegatheringstatechange', check)
    signal.addEventListener('abort', abort)
    if (signal.aborted) abort()
    else check()
  })
}

export function useFriendConnection(delay: number) {
  const [view, setView] = useState<ConnectionView>({
    status: 'joining',
    players: 0,
  })
  const [run, setRun] = useState(0)
  const delayRef = useRef(delay)
  const session = useRef<Session>()
  delayRef.current = delay

  const leave = useCallback(() => {
    setView({ status: 'left', players: 0 })
    setRun(-1)
  }, [])
  const join = useCallback(() => {
    setView({ status: 'joining', players: 0 })
    setRun((previous) => (previous < 0 ? 0 : previous + 1))
  }, [])

  useEffect(() => {
    if (run < 0) return
    const abort = new AbortController()
    let token = crypto.randomUUID()
    let timer: number
    let lastStatus: Status = 'joining'
    let retries = 0
    let failure: string | undefined
    let relay: ReturnType<typeof connectRelay> | undefined
    let relayServers: Promise<RTCIceServer[]> | undefined
    let relayExpires = 0
    const peers = new Map<string, Peer>()
    const state: Session = {
      peers,
      inputs: new Map(),
      scores: new Map(),
      send,
      isReady: (id) => isHealthy(peers.get(id), Date.now()),
    }
    session.current = state

    function send(peer: Peer, packet: Packet) {
      const channel = peer.channel
      const viaSocket = peer.path === 'WebSocket'
      if (
        !viaSocket &&
        (channel?.readyState !== 'open' || channel.bufferedAmount > 64_000)
      )
        return
      const data = JSON.stringify(viaSocket ? { to: peer.id, packet } : packet)
      function deliver() {
        if (peer.abort.signal.aborted) return
        if (viaSocket) relay?.send(data)
        else if (channel?.readyState === 'open') {
          try {
            channel.send(data)
          } catch {
            // A data channel can close between checking its state and sending.
          }
        }
      }
      const delay = delayRef.current
      if (delay) window.setTimeout(deliver, delay)
      else deliver()
    }

    function update(status = lastStatus) {
      if (abort.signal.aborted) return
      lastStatus = status
      const room = state.room
      const now = Date.now()
      const open = Array.from(peers.values()).filter((peer) =>
        isHealthy(peer, now),
      )
      const timings = open.flatMap(({ rtt }) =>
        rtt === undefined ? [] : [rtt],
      )
      const path = open.some(({ path }) => path === 'WebSocket')
        ? 'WebSocket'
        : open.some(({ path }) => path === 'Relayed')
          ? 'Relayed'
          : open.some(({ path }) => path === 'Direct')
            ? 'Direct'
            : undefined
      setView({
        status,
        self: room?.self,
        hostId: room?.hostId,
        players: room
          ? room.self.id === room.hostId
            ? open.length + 1
            : state.snapshot?.arena.fighters.length ?? open.length + 1
          : 0,
        rtt: timings.length ? Math.max(...timings) : undefined,
        path,
        failure: status === 'failed' ? failure : undefined,
      })
    }

    function close(id: string) {
      const peer = peers.get(id)
      if (!peer) return
      peer.abort.abort()
      peer.rtc?.close()
      peers.delete(id)
      state.inputs.delete(id)
      if (
        peer.path === 'WebSocket' &&
        !Array.from(peers.values()).some(({ path }) => path === 'WebSocket')
      ) {
        relay?.close()
        relay = undefined
      }
    }

    function clearRoom() {
      for (const id of Array.from(peers.keys())) close(id)
      state.room = undefined
      state.snapshot = undefined
    }

    async function request(message: Record<string, unknown>) {
      const response = await fetch(roomEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...message, token }),
        cache: 'no-store',
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(7000)]),
      })
      if (!response.ok) throw new Error('The room could not be reached')
      return (await response.json()) as RoomResponse
    }

    function sendLeave() {
      return fetch(roomEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', token }),
        keepalive: true,
      }).catch(() => undefined)
    }

    function publish(sdp: string | undefined, to: string, hostId: string) {
      return request({ action: 'signal', to, hostId, sdp })
    }

    function getRelayServers() {
      if (!relayServers || Date.now() >= relayExpires) {
        relayExpires = Date.now() + 50 * 60_000
        relayServers = fetchRelayServers(abort.signal).then((servers) => {
          if (!servers.length) relayExpires = Date.now() + 5000
          return servers
        })
      }
      return relayServers
    }

    function receive(peer: Peer, data: unknown) {
      const room = state.room
      if (!room || peer.abort.signal.aborted) return
      const parsed = packetSchema.safeParse(data)
      if (!parsed.success) return
      const packet = parsed.data
      const hosting = room.self.id === room.hostId
      const wasOffline = !isHealthy(peer, Date.now())
      peer.lastHeard = Date.now()
      if (wasOffline) {
        if (!hosting) retries = 0
        update('connected')
      }
      if (packet.type === 'ping')
        send(peer, { type: 'pong', time: packet.time })
      if (packet.type === 'pong') {
        const rtt = performance.now() - packet.time
        if (rtt >= 0 && rtt <= 15_000) peer.rtt = Math.round(rtt)
      }
      if (hosting && packet.type === 'inputs') {
        const previous = state.inputs.get(peer.id)
        if (
          !previous ||
          packet.sequence + packet.inputs.length >
            previous.sequence + previous.inputs.length
        ) {
          state.inputs.set(peer.id, packet)
        }
      }
      if (
        !hosting &&
        packet.type === 'snapshot' &&
        (!state.snapshot || packet.tick > state.snapshot.tick)
      ) {
        state.snapshot = packet
      }
    }

    function attach(peer: Peer, channel: RTCDataChannel, hosting: boolean) {
      peer.channel = channel
      channel.onopen = () => {
        if (peer.abort.signal.aborted) return
        peer.lastHeard = Date.now()
        if (!hosting) retries = 0
        update('connected')
      }
      channel.onclose = () => {
        peer.failed = true
      }
      channel.onmessage = ({ data }) => {
        if (typeof data !== 'string' || data.length > 12_000) return
        try {
          receive(peer, JSON.parse(data))
        } catch {
          return
        }
      }
    }

    function startRelay(id: string) {
      const current = peers.get(id)
      if (current?.path === 'WebSocket') return current
      close(id)
      const peer: Peer = {
        id,
        path: 'WebSocket',
        abort: new AbortController(),
        started: Date.now(),
        lastHeard: 0,
        failed: false,
        readingSignal: false,
      }
      peers.set(id, peer)
      relay ??= connectRelay(token, (from, packet) => {
        const source = peers.get(from)
        if (source?.path === 'WebSocket') receive(source, packet)
      })
      return peer
    }

    function announceRelay(peer: Peer, hostId: string) {
      if (peer.announced) return
      peer.announced = true
      void publish(undefined, peer.id, hostId).catch(() => {
        peer.announced = false
      })
    }

    async function connect(room: Room, id: string, offer?: string) {
      const hosting = room.self.id === room.hostId
      const servers = await getRelayServers()
      if (
        abort.signal.aborted ||
        peers.has(id) ||
        state.room?.hostId !== room.hostId ||
        !state.room.members.some((member) => member.id === id)
      )
        return

      const rtc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...servers],
      })
      const peer: Peer = {
        id,
        rtc,
        abort: new AbortController(),
        started: Date.now(),
        lastHeard: 0,
        failed: false,
        readingSignal: !hosting,
      }
      peers.set(id, peer)
      try {
        if (hosting) {
          attach(
            peer,
            rtc.createDataChannel('sumo', {
              ordered: false,
              maxRetransmits: 0,
            }),
            true,
          )
          await rtc.setLocalDescription(await rtc.createOffer())
        } else {
          rtc.ondatachannel = ({ channel }) => attach(peer, channel, false)
          await rtc.setRemoteDescription({ type: 'offer', sdp: offer })
          await rtc.setLocalDescription(await rtc.createAnswer())
        }
        await waitForIce(rtc, peer.abort.signal)
        const sdp = rtc.localDescription?.sdp
        if (sdp && !peer.abort.signal.aborted)
          await publish(sdp, id, room.hostId)
      } catch {
        peer.failed = true
      }
    }

    async function acceptAnswer(peer: Peer, sdp: string) {
      if (
        peer.readingSignal ||
        peer.failed ||
        peer.rtc?.signalingState !== 'have-local-offer'
      )
        return
      peer.readingSignal = true
      try {
        await peer.rtc.setRemoteDescription({ type: 'answer', sdp })
      } catch {
        peer.failed = true
      }
    }

    function measureLinks() {
      for (const peer of Array.from(peers.values())) {
        send(peer, { type: 'ping', time: performance.now() })
        if (!peer.path && peer.rtc && peer.channel?.readyState === 'open') {
          void peer.rtc
            .getStats()
            .then((stats) => {
              peer.path = selectedPath(stats)
            })
            .catch(() => undefined)
        }
      }
      if (state.room) update()
    }

    async function poll() {
      let next = connectingPollMs
      try {
        const current = state.room
        const now = Date.now()
        if (
          current &&
          current.self.id !== current.hostId &&
          isHealthy(peers.get(current.hostId), now)
        ) {
          // The host maintains this guest's room lease while its channel is live.
          next = linkCheckMs
          return
        }
        const ready = Array.from(peers)
          .filter(([, peer]) => isHealthy(peer, now))
          .map(([id]) => id)
        const room = await request(
          state.room ? { action: 'poll', ready } : { action: 'join' },
        )
        if (abort.signal.aborted) return
        if ('status' in room) {
          clearRoom()
          update(room.status === 'full' ? 'full' : 'retrying')
          next = room.status === 'full' ? openRoomPollMs : connectingPollMs
          return
        }

        if (state.room?.hostId !== room.hostId) {
          clearRoom()
          selfJoinedAt = Date.now()
        }
        state.room = room
        const hosting = room.self.id === room.hostId
        for (const id of Array.from(peers.keys())) {
          if (!room.members.some((member) => member.id === id)) close(id)
        }

        const rtcAvailable = typeof RTCPeerConnection !== 'undefined'
        if (hosting) {
          for (const signal of room.signals) {
            const peer = peers.get(signal.from)
            if ('relay' in signal) startRelay(signal.from)
            else if (peer) void acceptAnswer(peer, signal.sdp)
          }
          for (const member of room.members) {
            if (member.id === room.self.id) continue
            if (!rtcAvailable) announceRelay(startRelay(member.id), room.hostId)
            else if (!peers.has(member.id))
              void connect(room, member.id).catch(() => undefined)
          }
        } else {
          const offer = room.signals.find(({ from }) => from === room.hostId)
          const host = peers.get(room.hostId)
          const healthy = isHealthy(host, now)
          if (offer && 'relay' in offer) startRelay(room.hostId)
          else if (
            !healthy &&
            host?.path !== 'WebSocket' &&
            (!rtcAvailable ||
              host?.failed ||
              host?.rtc?.connectionState === 'failed' ||
              now - (host?.started ?? selfJoinedAt) > 16_000)
          ) {
            startRelay(room.hostId)
          } else if (offer && 'sdp' in offer && !host) {
            void connect(room, room.hostId, offer.sdp).catch(() => undefined)
          }

          const selected = peers.get(room.hostId)
          if (selected?.path === 'WebSocket' && !isHealthy(selected, now)) {
            announceRelay(selected, room.hostId)
            if (now - (selected.lastHeard || selected.started) > 25_000) {
              failure = 'Couldn’t connect over WebRTC or WebSocket.'
              await sendLeave()
              clearRoom()
              token = crypto.randomUUID()
              selfJoinedAt = Date.now()
              update(++retries <= 1 ? 'retrying' : 'failed')
              return
            }
          }
        }

        const healthy = isHealthy(peers.get(room.hostId), now)
        const connected = hosting ? ready.length > 0 : healthy
        update(connected ? 'connected' : hosting ? 'hosting' : 'connecting')
        if (hosting && ready.length === room.members.length - 1) {
          next =
            room.members.length === roomCapacity
              ? fullRoomPollMs
              : openRoomPollMs
        } else if (connected && !hosting) {
          next = linkCheckMs
        }
      } catch {
        update('retrying')
        next = 2500
      } finally {
        if (!abort.signal.aborted && lastStatus !== 'failed') {
          timer = window.setTimeout(() => void poll(), next)
        }
      }
    }

    function stop() {
      window.clearTimeout(timer)
      window.clearInterval(linkTimer)
      abort.abort()
      clearRoom()
      void sendLeave()
    }

    function restore(event: PageTransitionEvent) {
      if (event.persisted) join()
    }

    let selfJoinedAt = Date.now()
    const linkTimer = window.setInterval(measureLinks, linkCheckMs)
    window.addEventListener('pagehide', stop)
    window.addEventListener('pageshow', restore)
    void poll()
    return () => {
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('pageshow', restore)
      if (!abort.signal.aborted) stop()
      if (session.current === state) session.current = undefined
    }
  }, [join, run])

  const canJoin = view.status === 'left' || view.status === 'failed'
  return { ...view, canJoin, session, join, leave }
}

const relayPath = '/api/friend-play/relay'
const refreshMs = 270_000
const maxBuffered = 32_000

export function connectRelay(
  token: string,
  receive: (from: string, packet: unknown) => void,
) {
  let active: WebSocket | undefined
  let pending: WebSocket | undefined
  let retry: number
  let renewal: number
  let stopped = false

  function connect() {
    if (stopped || pending) return
    const url = new URL(relayPath, window.location.href)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url)
    pending = socket
    const timeout = window.setTimeout(() => socket.close(), 9000)
    socket.onopen = () => socket.send(JSON.stringify({ token }))
    socket.onmessage = ({ data }) => {
      if (stopped || typeof data !== 'string' || data.length > 12_000) return
      let message
      try {
        message = JSON.parse(data)
      } catch {
        return
      }
      if (message?.ready === true && pending === socket) {
        window.clearTimeout(timeout)
        const previous = active
        active = socket
        pending = undefined
        window.clearTimeout(renewal)
        renewal = window.setTimeout(connect, refreshMs)
        previous?.close()
      }
      if (active === socket && typeof message?.from === 'string') {
        receive(message.from, message.packet)
      }
    }
    socket.onclose = () => {
      window.clearTimeout(timeout)
      if (pending === socket) pending = undefined
      else if (active === socket) active = undefined
      else return
      if (!stopped && !pending) {
        window.clearTimeout(retry)
        retry = window.setTimeout(connect, 850)
      }
    }
  }

  connect()
  return {
    send(data: string) {
      if (
        active?.readyState === WebSocket.OPEN &&
        active.bufferedAmount < maxBuffered
      ) {
        active.send(data)
      }
    },
    close() {
      stopped = true
      window.clearTimeout(retry)
      window.clearTimeout(renewal)
      active?.close()
      pending?.close()
    },
  }
}

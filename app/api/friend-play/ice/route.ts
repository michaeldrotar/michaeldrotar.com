const relayUrls = [
  'turn:turn.cloudflare.com:3478?transport=udp',
  'turn:turn.cloudflare.com:443?transport=udp',
  'turns:turn.cloudflare.com:443?transport=tcp',
  'turn:turn.cloudflare.com:3478?transport=tcp',
  'turn:turn.cloudflare.com:80?transport=tcp',
  'turns:turn.cloudflare.com:5349?transport=tcp',
]
const noStore = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return Response.json({}, { status: 403, headers: noStore })
  }

  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID
  const secret = process.env.CLOUDFLARE_TURN_KEY_SECRET
  if (!keyId || !secret) {
    return Response.json({ iceServers: [] }, { headers: noStore })
  }

  try {
    const response = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl: 3600 }),
        cache: 'no-store',
        signal: AbortSignal.timeout(3500),
      },
    )
    if (response.ok) {
      const { iceServers } = (await response.json()) as {
        iceServers?: RTCIceServer[]
      }
      const relay = iceServers?.find(
        ({ username, credential }) =>
          typeof username === 'string' && typeof credential === 'string',
      )
      if (relay?.username && relay.credential) {
        return Response.json(
          {
            iceServers: [
              {
                urls: relayUrls,
                username: relay.username,
                credential: relay.credential,
              },
            ],
          },
          { headers: noStore },
        )
      }
    }
  } catch {
    // The browser can still attempt a direct connection when TURN is unavailable.
  }

  return Response.json({ iceServers: [] }, { status: 503, headers: noStore })
}

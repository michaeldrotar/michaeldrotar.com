// Counts visits without cookies, and says which site someone went on to and
// whether they took the resume. The privacy page lists what is sent, so keep
// them in step. The README says who gets it.

export {}

const KEY = 'phc_BAB2VZljdFI4ihSLVaIkLumI1d0xoR9tKGIQskpS4SR' // public: it can only add counts
const { hostname, pathname, origin } = location

const asksForPrivacy =
  'globalPrivacyControl' in navigator && navigator.globalPrivacyControl
const counting =
  hostname === 'www.michaeldrotar.com' &&
  !asksForPrivacy &&
  navigator.doNotTrack !== '1' &&
  !navigator.webdriver &&
  !/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)

function count(event: string, properties: Record<string, string> = {}) {
  if (!counting) return
  fetch('/ingest/i/v0/e', {
    method: 'POST',
    keepalive: true, // still arrives when the page is closing
    credentials: 'omit',
    body: JSON.stringify({
      api_key: KEY,
      event,
      distinct_id: '$posthog_cookieless',
      properties: {
        $cookieless_mode: true,
        $process_person_profile: false,
        $geoip_disable: true,
        // PostHog turns this and the IP address into a code for the day, and keeps neither.
        $raw_user_agent: navigator.userAgent,
        $timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        $host: hostname,
        $pathname: pathname,
        $current_url: origin + pathname,
        ...properties,
      },
    }),
  }).catch(() => {})
}

const from = document.referrer.startsWith('http')
  ? new URL(document.referrer)
  : null
count('$pageview', {
  $referrer: from ? `${from.origin}/` : '$direct',
  $referring_domain: from?.hostname ?? '$direct',
})

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest('a')
  if (!link) return
  if (link.hasAttribute('download')) count('resume_downloaded')
  else if (link.target === '_blank') count('site_visited', { site: link.host })
})

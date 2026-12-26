const withBuilderDevTools = require('@builder.io/dev-tools/next')()

/** @type {import('next').NextConfig} */
const nextConfig = withBuilderDevTools({
  images: { domains: ['cdn.builder.io'] },
  pageExtensions: ['js', 'jsx', 'ts', 'tsx'],
  async rewrites() {
    return [
      { source: '/riftwright', destination: '/riftwright/index.html' },
      { source: '/parallax', destination: '/parallax/index.html' },
      { source: '/parallax/play', destination: '/parallax/play/index.html' },
    ]
  },
  async redirects() {
    return [
      {
        source: '/projects/tabby',
        destination: 'https://www.gettabby.org/',
        permanent: true,
      },
      {
        source: '/projects/tabby/:design(companion|focus|playground)',
        destination: 'https://www.gettabby.org/:design',
        permanent: true,
      },
    ]
  },
})

module.exports = nextConfig

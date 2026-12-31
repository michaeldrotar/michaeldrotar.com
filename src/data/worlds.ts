/** What someone can catch in a world. It also decides what poking the world does. */
export type Toy =
  'star' | 'bell' | 'bolt' | 'comet' | 'coin' | 'house' | 'paw' | 'ring'

export interface World {
  id: string
  name: string
  kind: string
  line: string
  url: string
  video?: string
  /** The video's poster, or the whole picture where there is no video. */
  image?: string
  /** The image without its animation. */
  stillImage?: string
  /** The video holds here instead of looping, in seconds. */
  stopAt?: number
  look: {
    background: string
    ink: string
    accent: string
    font: string
    weight: number
    spacing: string
    /** Evens out how big each font looks. */
    scale: number
    /** Which part of the picture stays in view. */
    crop: string
    /** How much ink the softer words in quotes keep, so they stay readable. */
    soft: string
  }
  toy: {
    kind: Toy
    /** Where it floats: the distance from the right, and the line of the list. */
    right: string
    line: number
  }
}

/** Each game's promo is the one that all my sites share. Its addresses are written in full, because publishing adds their versions. */
export const WORLDS: World[] = [
  {
    id: 'ascension',
    name: 'Parallax Ascension',
    kind: 'Idle game',
    line: 'Starts as a paddle and a ball in the dark, and travels deep into a rich, vibrant universe.',
    url: 'https://parallaxascension.stayputgames.com/',
    video: 'https://media.stayputgames.workers.dev/parallax-ascension/demo.mp4',
    image: 'https://media.stayputgames.workers.dev/parallax-ascension/demo.jpg',
    look: {
      background: '#0a0b1c',
      ink: '#ffffff',
      accent: '#ffb93b',
      font: "'Jura Variable'",
      weight: 500,
      spacing: '0',
      scale: 1,
      crop: '50% 50%',
      soft: '74%',
    },
    toy: { kind: 'star', right: '9%', line: 5 },
  },
  {
    id: 'bellamy',
    name: 'Bellamy’s Big Adventure',
    kind: 'Musical hide-and-seek',
    line: 'You’re a little bell on a tiny, singing planet. There’s nowhere you need to be.',
    url: 'https://bellamy.stayputgames.com/',
    video:
      'https://media.stayputgames.workers.dev/bellamys-big-adventure/demo.mp4',
    image:
      'https://media.stayputgames.workers.dev/bellamys-big-adventure/demo.jpg',
    look: {
      background: '#ffd9ee',
      ink: '#46204f',
      accent: '#c2185b',
      font: "'Fredoka Variable'",
      weight: 600,
      spacing: '-.01em',
      scale: 1,
      crop: '50% 60%',
      soft: '80%',
    },
    toy: { kind: 'bell', right: '20%', line: 5 },
  },
  {
    id: 'riftwright',
    name: 'Riftwright',
    kind: 'Mech builder',
    line: 'The aliens have an army. You have a garage.',
    url: 'https://riftwright.stayputgames.com/',
    video: 'https://media.stayputgames.workers.dev/riftwright/demo.mp4',
    image: 'https://media.stayputgames.workers.dev/riftwright/demo.jpg',
    look: {
      background: '#2b1b4d',
      ink: '#ffffff',
      accent: '#ffc53d',
      font: "'Chakra Petch'",
      weight: 700,
      spacing: '-.02em',
      scale: 1,
      crop: '60% 50%',
      soft: '74%',
    },
    toy: { kind: 'bolt', right: '12%', line: 3 },
  },
  {
    id: 'duel',
    name: 'Parallax Duel',
    kind: 'Online paddle game',
    line: 'A twist on an old classic. A minute to learn, and real mastery to win.',
    url: 'https://parallaxduel.stayputgames.com/',
    video: 'https://media.stayputgames.workers.dev/parallax-duel/demo.mp4',
    image: 'https://media.stayputgames.workers.dev/parallax-duel/demo.jpg',
    look: {
      background: '#04171d',
      ink: '#eafcff',
      accent: '#ed7900',
      font: "'Outfit Variable'",
      weight: 300,
      spacing: '0',
      scale: 1.02,
      crop: '50% 50%',
      soft: '74%',
    },
    toy: { kind: 'comet', right: '26%', line: 2 },
  },
  {
    id: 'nope',
    name: 'Book of Nope',
    kind: 'Trick platformer and editor',
    line: 'Learn every dirty trick, then build a level for someone who trusts you.',
    url: 'https://bookofnope.stayputgames.com/',
    video: 'https://media.stayputgames.workers.dev/book-of-nope/demo.mp4',
    image: 'https://media.stayputgames.workers.dev/book-of-nope/demo.jpg',
    look: {
      background: '#f6efd9',
      ink: '#27405f',
      accent: '#c0392b',
      font: "'Caveat Variable'",
      weight: 700,
      spacing: '0',
      scale: 1.12,
      crop: '100% 100%',
      soft: '84%',
    },
    toy: { kind: 'coin', right: '14%', line: 0 },
  },
  {
    id: 'stayput',
    name: 'Stay Put Games',
    kind: 'Game studio',
    line: 'The home of my five games, all playable right in your browser.',
    url: 'https://www.stayputgames.com/',
    video: 'https://www.stayputgames.com/intro/stay-put-games.mp4',
    stopAt: 5.2, // the house is built and its door is open
    look: {
      background: '#15171c',
      ink: '#f4efe4',
      accent: '#ffc83d',
      font: 'system-ui',
      weight: 900,
      spacing: '-.03em',
      scale: 0.97,
      crop: '50% 50%',
      soft: '74%',
    },
    toy: { kind: 'house', right: '10%', line: 0 },
  },
  {
    id: 'tabby',
    name: 'Tabby',
    kind: 'Chrome extension',
    line: 'Every window in view, and any tab a few keystrokes away.',
    url: 'https://www.gettabby.org/',
    video: 'https://www.gettabby.org/media/tabby-tour.webm',
    image: 'https://www.gettabby.org/media/tour-poster.png',
    look: {
      background: '#fbeee0',
      ink: '#33222e',
      accent: '#b8420f',
      font: "'Nunito Variable'",
      weight: 900,
      spacing: '-.03em',
      scale: 0.97,
      crop: '70% 100%',
      soft: '74%',
    },
    toy: { kind: 'paw', right: '7%', line: 3 },
  },
  {
    id: 'focus',
    name: 'Proper Focus',
    kind: 'Accessibility library',
    line: 'Makes keyboard focus easy to follow, by moving it smoothly from place to place.',
    url: 'https://focus-tracker.michaeldrotar.com/',
    image: '/proper-focus.svg',
    stillImage: '/proper-focus-still.svg',
    look: {
      background: '#14161a',
      ink: '#ffffff',
      accent: '#f0452d',
      font: "'Atkinson Hyperlegible'",
      weight: 700,
      spacing: '-.01em',
      scale: 0.98,
      crop: '50% 50%',
      soft: '74%',
    },
    toy: { kind: 'ring', right: '16%', line: 2 },
  },
]

/** The colors and type that the whole page takes on in a world. */
export const pageStyle = ({ look }: World): Record<string, string> => ({
  '--bg': look.background,
  '--ink': look.ink,
  '--hot': look.accent,
  '--f': look.font,
  '--fw': `${look.weight}`,
  '--ls': look.spacing,
  '--fs': `${look.scale}`,
  '--soft': look.soft,
})

/** Where a world's toy floats over the list of names. */
export const toyStyle = ({ toy }: World): Record<string, string> => ({
  '--right': toy.right,
  '--top': `calc(${(toy.line / WORLDS.length) * 100}% + 4px)`,
})

export const describe = ({ kind, line }: World) => `<b>${kind}.</b> ${line}`

export const visitLabel = ({ name }: World) =>
  `Visit the site: ${name} (opens in a new tab)`

/** A world's clip or picture. Everything it shows is also said in words. */
export const picture = (world: World, moving = true) =>
  world.video
    ? `<video src="${world.video}" ${world.stopAt ? `data-stop="${world.stopAt}"` : `poster="${world.image}"`} muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>`
    : `<img src="${moving ? world.image : world.stillImage}" alt="">`

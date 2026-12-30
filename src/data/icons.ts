import type { Toy } from './worlds'

const PATHS: Record<Toy, string> = {
  house:
    '<path vector-effect="non-scaling-stroke" transform="scale(.375)" d="M27.5 0L32 3.2L37 .5L42 6.500L39 9L62.500 26.500L58 34L32 16.500L6 34.500L1.500 27L25 9L22 6ZM11 35.500L25 26L27 49L37.500 50.500L39 26L53 35L49.500 63L15.500 60.500Z"/>',
  star: '<path d="m12 1 3.2 7.2 7.8.8-5.9 5.2 1.7 7.800L12 18l-6.8 4 1.7-7.800L1 9l7.8-.8z"/>',
  bell: '<path d="M12 2a2 2 0 0 1 2 2.200c3 .9 4.5 3.6 4.5 7.3 0 3 .8 4.3 2.5 5.500v1.500H3V17c1.7-1.2 2.5-2.5 2.5-5.5 0-3.7 1.5-6.4 4.5-7.300A2 2 0 0 1 12 2zM9 20h6a3 3 0 0 1-6 0z"/>',
  bolt: '<path d="M14 1 4 14h6l-2 9L20 9h-7z"/>',
  comet:
    '<circle cx="15.5" cy="8.5" r="6"/><path d="M1.5 22.5 8 9.500a8 8 0 0 0 6.5 6.500z" opacity=".6"/>',
  coin: '<path fill-rule="evenodd" d="M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zm0 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 2.5 1.7 3.6 3.9.5-2.9 2.7.8 3.900L12 15.300l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/>',
  paw: '<ellipse cx="5" cy="11" rx="2.5" ry="3.2"/><ellipse cx="9.3" cy="5.5" rx="2.5" ry="3.5"/><ellipse cx="14.7" cy="5.5" rx="2.5" ry="3.5"/><ellipse cx="19" cy="11" rx="2.5" ry="3.2"/><path d="M12 11c3.5 0 6.5 4 6.5 7 0 2-1.5 3-3.2 3-1.3 0-2-.6-3.3-.6s-2 .6-3.3.6c-1.7 0-3.2-1-3.2-3 0-3 3-7 6.5-7z"/>',
  ring: '<path fill-rule="evenodd" d="M7 4h10a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H7a6 6 0 0 1-6-6v-4a6 6 0 0 1 6-6zm0 3.500A2.5 2.5 0 0 0 4.5 10v4A2.5 2.5 0 0 0 7 16.500h10a2.5 2.5 0 0 0 2.5-2.500v-4A2.5 2.5 0 0 0 17 7.500z"/>',
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${paths}</svg>`

export const toyIcon = (kind: Toy) => svg(PATHS[kind])
export const PLAY = svg('<path d="M6 3v18l15-9z"/>')
export const PAUSE = svg('<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>')

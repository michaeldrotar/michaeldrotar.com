import { z } from 'zod'

const adjectives = [
  'Bold',
  'Bouncy',
  'Brave',
  'Bright',
  'Curious',
  'Daring',
  'Dizzy',
  'Fierce',
  'Gentle',
  'Lucky',
  'Mighty',
  'Quick',
  'Sleepy',
  'Sneaky',
  'Swift',
  'Wily',
]
const animals = [
  'Badger',
  'Bear',
  'Crab',
  'Fox',
  'Gecko',
  'Hare',
  'Heron',
  'Koala',
  'Lynx',
  'Mole',
  'Otter',
  'Owl',
  'Panda',
  'Raven',
  'Tiger',
  'Yak',
]

export const maxNameLength = 24
export const playerName = z
  .string()
  .trim()
  .min(1)
  .max(maxNameLength)
  .regex(new RegExp('^[^\\p{Cc}\\p{Cf}]+$', 'u'))

export function randomName() {
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${animals[Math.floor(Math.random() * animals.length)]}`
}

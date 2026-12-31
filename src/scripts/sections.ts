import { properFocus } from 'proper-focus'
import { $, $$, CALM } from './dom'

const header = $('header')
let pull: Animation | undefined

/** What the logo does when there's nowhere to go: the page gives way a little. */
function nudge() {
  if (CALM || pull?.playState === 'running') return
  pull = $('main').animate(
    {
      transform: ['none', 'translateY(8px)', 'none'],
      easing: [
        'cubic-bezier(.2, .6, .4, 1)',
        'cubic-bezier(.45, 0, .4, 1)',
        'linear',
      ],
      offset: [0, 0.4, 1],
    },
    260,
  )
}

function goTo(id: string) {
  if (id === '#work') {
    if (scrollY < 8) nudge()
    scrollTo({ top: 0 })
  } else $(id).scrollIntoView()
  const heading = $(id === '#work' ? '.hero h1' : `${id} h2`)
  heading.focus({ preventScroll: true })
}

function markPlace() {
  header.classList.toggle('solid', scrollY > 8)
  const atEnd =
    scrollY > 8 &&
    innerHeight + scrollY > document.documentElement.scrollHeight - 4
  const passed = ['#experience', '#contact'].filter(
    (id) => $(id).getBoundingClientRect().top < innerHeight * 0.45,
  )
  const here = atEnd ? '#contact' : passed.at(-1)
  for (const link of $$('nav a', header))
    link.classList.toggle('here', link.getAttribute('href') === here)
}

/** The quotes pop up one after another, once they're in view. */
function revealQuotes() {
  if (CALM) return
  const chat = $('.chat')
  chat.classList.add('wait')
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry!.isIntersecting) return
      chat.classList.replace('wait', 'seen')
      observer.disconnect()
    },
    { threshold: 0.25 },
  ).observe(chat)
}

async function copy(button: HTMLElement) {
  const text = button.dataset['copy']!
  const label = button.textContent
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied'
  } catch {
    button.textContent = text
  }
  button.dataset['copied'] = ''
  setTimeout(() => {
    button.textContent = label
    delete button.dataset['copied']
  }, 1800)
}

export function startSections() {
  header.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a')
    if (!link) return
    event.preventDefault()
    goTo(link.getAttribute('href')!)
  })
  $('[data-copy]').addEventListener('click', ({ currentTarget }) => {
    const button = currentTarget as HTMLElement
    if (button.dataset['copied'] === undefined) copy(button)
  })
  addEventListener('scroll', markPlace, { passive: true })
  markPlace()
  revealQuotes()

  properFocus.register(document.body, {
    color: 'var(--hot)',
    thickness: 4,
    offset: 4,
  })
  properFocus.register($('.resume'), { color: 'var(--bg)' })
  properFocus.start()
}

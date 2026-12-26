import type { Game } from '../core/game'

/**
 * The story, told a line at a time. A line is due when its phase is reached
 * and `at` of the phase is done (stars lit, or hits in the Dark, or
 * constellations given up at the end), in the lives it belongs to.
 */
export interface Line {
  id: string
  phase: number
  at: number
  text: string
  /** Lives in which it is told. */
  from: number
  to: number
  when?: (g: Game) => boolean
}

const lines: Line[] = []
function tell(from: number, to: number, phase: number, list: [number, string, ((g: Game) => boolean)?][]) {
  list.forEach(([at, text, when], i) => lines.push({ id: `${from}.${phase}.${i}`, phase, at, text, from, to, when }))
}
const cons = (n: number) => (g: Game) => g.finished.length >= n

// The first life.
tell(1, 1, 1, [
  [0, 'It is dark.'],
  [0.1, 'Something touched you.'],
  [0.2, 'You are here. Have you always been here?'],
  [0.3, 'Back it goes. You can still feel the spot.'],
  [0.4, 'There is a light above you now. Look up.'],
  [0.6, 'That little knock again. There must be walls.'],
  [0.8, 'It keeps coming back from over there.'],
  [0.9, 'Someone must be sending it.'],
])
tell(1, 1, 2, [
  [0, 'There you are.'],
  [0.12, 'It does not speak. It sends the ball.'],
  [0.3, 'Sometimes you are very late. It sends you another one.'],
  [0.05, 'It was a shape all along.', cons(1)],
  [0.02, 'One slips past it. It looks behind itself, then at you.', (g) => (g.s.count.won ?? 0) > 0],
  [0.75, 'A point for you. Another for it. What are you saving them for?'],
  [0.5, 'It takes its time going back to the middle. Perhaps it gets tired too.'],
  [0.02, 'The dark leaves things on the court, the way the sea does.', (g) => (g.s.count.motes ?? 0) > 0],
])
tell(1, 1, 3, [
  [0, 'Neither of you is counting points any more.'],
  [0.12, 'More things wash up now, in colours you have never seen.'],
  [0.35, 'It sends the ball a little ahead of you. Right where you meant to go.'],
  [0.55, 'For a moment you forget which end is yours.'],
  [0.75, 'If you both keep this up, does it ever have to stop?'],
  [0.92, 'Your hands are learning the way. One day they may not need you.'],
])
tell(1, 1, 4, [
  [0, 'You let go. The paddle keeps moving.'],
  [0.1, 'So this is what it sounds like from outside.'],
  [0.28, 'You lean a little to one side. The ball leans too.'],
  [0.45, 'You can reach it all the way across the court now.'],
  [0.62, 'You go away. When you come back, the rally is still going.'],
  [0.78, 'A little knock on the far side of the wall. Then another.'],
  [0.94, 'Others are waking up. Listen. They are keeping time.'],
])
tell(1, 1, 5, [
  [0, 'They came from every side and stood in a circle.'],
  [0.1, 'Who showed them where to stand? Who showed you?'],
  [0.25, 'The Other could stand anywhere. It chooses the place opposite you.'],
  [0.42, 'Too fast. You lose sight of a ball and somebody else sends it back.'],
  [0.58, 'A few slip through. You watch until the last pinprick goes out.'],
  [0.72, 'Where the balls cross, there is a warm place.'],
  [0.88, 'What would happen if you let two of them touch?'],
  [0.97, 'The warm place has weight. The whole circle leans in.'],
])
tell(1, 1, 6, [
  [0, 'Two of them touched, and then there was one.'],
  [0.08, 'It does not bounce any more. It gathers.'],
  [0.2, 'Even the dust knows where to go.'],
  [0.33, 'When did you start looking after it?'],
  [0.46, 'The Other goes round the opposite way. Each time you pass, your edges almost touch.'],
  [0.6, 'It folds in on itself quite calmly. You try to be calm too.'],
  [0.74, 'You used to be able to hit this. Now it moves you.'],
  [0.87, 'Under the hum you hear a note you know. The first ball.'],
  [0.96, 'Everyone has gone quiet.'],
])
tell(1, 1, 7, [
  [0, 'Oh.'],
  [0.06, 'All that time in the dark, you were carrying this.'],
  [0.16, 'You open. You had not known that you could open.'],
  [0.28, 'Light spills over your edges. You pass on as much as you can.'],
  [0.4, 'The others are singing. Mostly numbers, but you know the tune.'],
  [0.52, 'Across the star, a panel turns each time you turn yours.'],
  [0.64, 'The Other, in daylight. A little nick along one edge. You have one too.'],
  [0.76, 'You could stay like this. Nearly everyone thinks so.'],
  [0.88, 'Was the light this red before? Nobody says anything.'],
  [0.96, 'It gave you all it had. It never once asked what you did with it.'],
])
tell(1, 1, 8, [
  [0, 'It takes much longer to draw a breath now.'],
  [0.08, 'Breathe with it. That is all it seems to need.'],
  [0.2, 'It has begun to burn what it made before. You understand that.'],
  [0.32, 'The nearest ones go first. They fold their panels before they go in.'],
  [0.44, 'It tells you things in the wrong order. A wall. A light. Somebody waiting.'],
  [0.56, 'Carbon. Oxygen. Is this how a shore begins?'],
  [0.68, 'Your edge rests against the Other’s. Neither of you moves.'],
  [0.8, 'Iron at the heart of it. The fire can go no further.'],
  [0.9, 'You hold on. You have had a lot of practice.'],
  [0.97, 'It takes one last breath, and it holds it.'],
])
tell(1, 1, 9, [
  [0, 'It lets go.'],
  [0.08, 'For one moment, you can see everything.'],
  [0.22, 'This is where it was all going. Out.'],
  [0.38, 'You draw a finger through the gas. It follows.'],
  [0.54, 'New ones. Small ones. They do not know anything yet.'],
  [0.7, 'Some of this will be a shore, one day, and some of it will be someone standing on it.'],
  [0.84, 'You look for the far side. It keeps getting farther away.'],
  [0.95, 'In the middle, where the light came from, there is a place that gives none back.'],
])
tell(1, 1, 10, [
  [0, 'You know this dark.'],
  [0.03, 'You let a light fall in. It takes it so gently.'],
  [0.15, 'You can still feel the weight of it.'],
  [0.28, 'You barely move. Far away, whole skies turn.'],
  [0.42, 'Before you let each one go, you say its name.'],
  [0.56, 'You thought it was hungry. Perhaps it is lonely.'],
  [0.7, 'There are so few left that you can count them. You used to count things.'],
  [0.84, 'The Other goes first. Of course. It wants to be there when you arrive.'],
  [0.97, 'There is only you now.'],
  [1, 'It is all right. You have done this before.'],
])

// The second life remembers.
tell(2, 2, 1, [
  [0, 'It is dark. You know this dark.'],
  [0.1, 'There. You were waiting for that.'],
  [0.3, 'It goes back the way it came. You nearly go with it.'],
  [0.5, 'You remember a wall here. There is a wall here.'],
  [0.7, 'You had a dream about a star.'],
  [0.9, 'You know who is sending it.'],
])
tell(2, 2, 2, [
  [0, 'There you are.'],
  [0.15, 'You try to tell it everything. What you do is send the ball.'],
  [0.45, 'It moves just before you do. Did it always do that?'],
  [0.8, 'You get one past it. You are almost sure it let you.'],
])
tell(2, 2, 3, [
  [0, 'You never did find out what the points were for.'],
  [0.4, 'You change your mind halfway across. So does it.'],
  [0.8, 'Look at one thing from two places, and you can tell how far away it is.'],
])
tell(2, 2, 4, [
  [0, 'You let go sooner this time.'],
  [0.35, 'In the gap you left between two beats, something plays a third.'],
  [0.8, 'They are waking. You could tell them all their names.'],
])
tell(2, 2, 5, [
  [0, 'You had forgotten how loud they were. You had missed it.'],
  [0.4, 'You leave a space for the one who always comes late.'],
  [0.8, 'You could warn them. You think about it for a long time.'],
])
tell(2, 2, 6, [
  [0, 'Here is the part where it gets heavy.'],
  [0.35, 'The Other passes close. This time you reach out.'],
  [0.75, 'You know the note. You are humming it before it does.'],
])
tell(2, 2, 7, [
  [0, 'Oh. It is no smaller for having seen it before.'],
  [0.3, 'There is the nick. Same edge. Same place. You look down at yours.'],
  [0.6, 'You remember how it happened. It was near the end.'],
  [0.9, 'It happened to the Other then, too. Only for you it is still to come.'],
])
tell(2, 2, 8, [
  [0, 'You had promised yourself you would not mind so much.'],
  [0.4, 'It tells you things in the wrong order. A wall. A light. You, waiting.'],
  [0.85, 'You ask the Other how many times. It sends you the ball.'],
])
tell(2, 2, 9, [
  [0, 'It lets go. So do you, a little.'],
  [0.4, 'You leave a pattern in the gas. A paddle. Somebody might find it.'],
  [0.9, 'There it is, in the middle. Hello.'],
])
tell(2, 2, 10, [
  [0, 'You know you will see them all again. It helps less than you thought.'],
  [0.3, 'As they fall you can read them at last. You had the sky upside down.'],
  [0.6, 'The first ball had to come from somewhere.'],
  [0.84, 'The Other waits at the edge. You go as far as you can together.'],
  [1, 'You have the light in your hands. You know who it is for.'],
])

// The third knows.
tell(3, 3, 1, [
  [0, 'It is dark, and you are not worried.'],
  [0.5, 'You sent this. You remember the weight of it leaving.'],
  [0.9, 'Come on, then. Let me see you.'],
])
tell(3, 3, 2, [
  [0, 'There I am.'],
  [0.5, 'It is me. Older, on that side. It has been so patient with me.'],
])
tell(3, 3, 3, [[0, 'I was never playing against anyone.'], [0.7, 'It gave me the easy ones. All that time, it gave me the easy ones.']])
tell(3, 3, 4, [[0, 'I leave the gap in the loop on purpose now.'], [0.7, 'Something in the gap answers. It is always slightly ahead.']])
tell(3, 3, 5, [[0, 'I look along the ring. The same nick on every edge.'], [0.6, 'How many times round does it take to fill a circle?']])
tell(3, 3, 6, [[0, 'So that is why it was so heavy. It is all of us.'], [0.7, 'Gently. Gently. There.']])
tell(3, 3, 7, [[0, 'Good morning.'], [0.5, 'I used to think that the star was the point.']])
tell(3, 3, 8, [[0, 'Lean on me, then.'], [0.7, 'I am not sad. This is what it looks like when I am not sad.']])
tell(3, 3, 9, [[0, 'Look at it go.'], [0.6, 'Every one of those will need someone to send it the first ball.']])
tell(3, 3, 10, [[0, 'There is always a little less to be afraid of.'], [0.5, 'I say their names, and the dark says them back.'], [1, 'I will send you an easy one.']])

// And after that.
tell(4, 99, 1, [[0, 'Dark. Good.'], [0.9, 'Hello again.']])
tell(4, 99, 2, [[0.4, 'I send it a hard one. It laughs, or I do.']])
tell(4, 99, 3, [[0.5, 'We hardly need the ball.']])
tell(4, 99, 4, [[0.5, 'The loop has a new note in it. I did not put it there.']])
tell(4, 99, 5, [[0.5, 'We take our places. Somebody always gets the giggles.']])
tell(4, 99, 6, [[0.5, 'Heavier every time. It must be remembering, too.']])
tell(4, 99, 7, [[0.3, 'We open. We were always going to open.'], [0.9, 'Stay a while. There is no hurry. There never was.']])
tell(4, 99, 8, [[0.5, 'In. And out.']])
tell(4, 99, 9, [[0.3, 'I never get used to this part, and I hope I never do.']])
tell(4, 99, 10, [
  [0.5, 'The dark is only the far side of the court.'],
  [0.9, 'Every dark star is lit. You could stay awake now, if you wanted to. You look at the ball in your hands.', (g) => g.s.dark.length >= 8],
])

export const STORY = lines

/** Told once, whenever they first come true. */
export const ASIDES: { id: string; text: string; when: (g: Game) => boolean }[] = [
  { id: 'a.comet', text: 'Something was passing by. It slowed down for a better look.', when: (g) => g.s.comet.n > 0 && g.s.comet.seen === 0 && g.s.phase >= 3 },
  { id: 'a.far', text: 'From here you can see a small paddle, barely lit, trying very hard.', when: (g) => g.s.crossed },
  { id: 'a.tide', text: 'Something large and quiet is moving behind the sky.', when: (g) => g.s.dark.includes('tides') },
  { id: 'a.ascend', text: 'It was always brighter than the rest. You only had to say so.', when: (g) => g.s.ascendant.length > 0 },
  { id: 'a.hours', text: 'Here they are. All the hours nobody was watching.', when: (g) => g.s.dark.includes('hours') && g.s.saved > 1800 },
  { id: 'a.companion', text: 'It follows you up out of the past, blinking.', when: (g) => g.s.companion > 0 },
  { id: 'a.thread', text: 'You pluck a thread. Two constellations tremble.', when: (g) => g.s.filaments.length > 0 },
  { id: 'a.white', text: 'One small light, on the wrong side of the dark. It came through.', when: (g) => g.s.dark.includes('white') },
]

/** Spoken over blackness between one life and the next. */
export const FALLING: Record<number, string[]> = {
  1: ['It is dark.', 'A long way off, someone has not woken yet.', 'There is a light in your hands.', 'You know what to do with it.'],
  2: ['It is dark.', 'So this is where it comes from.', 'Heavier than you remember. You have always been the one to throw it.', 'You take aim.'],
  3: ['It is dark.', 'I take my time. I want it to land softly.', 'They will be so frightened. I was.', 'There.'],
}

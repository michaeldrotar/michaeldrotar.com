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
  [0.2, 'You are here. Were you always?'],
  [0.3, 'It went back into the dark.'],
  [0.4, 'There is a light above you now. Look up.'],
  [0.6, 'There are walls. You can hear where it has been.'],
  [0.8, 'It always comes from the same place.'],
  [0.9, 'Someone must be sending it.'],
])
tell(1, 1, 2, [
  [0, 'There you are.'],
  [0.12, 'It does not speak. It sends the ball.'],
  [0.3, 'You are slow. It does not seem to mind waiting.'],
  [0.05, 'It was a shape all along.', cons(1)],
  [0.5, 'You get one past it. It looks at the place where the ball went. Then it looks at you.'],
  [0.7, 'The points are adding up. You are no longer sure what for.'],
  [0.9, 'It gets tired too. You can see that from here.'],
])
tell(1, 1, 3, [
  [0, 'Neither of you is counting any more.'],
  [0.12, 'The dark leaves things on the court, the way the sea does.'],
  [0.35, 'It has started sending the ball to where you are going to be.'],
  [0.55, 'You cannot tell whose turn it is.'],
  [0.75, 'If you both keep this up, does it ever have to stop?'],
  [0.92, 'Your hands know this. You could do it asleep.'],
])
tell(1, 1, 4, [
  [0, 'You let go. The paddle keeps moving.'],
  [0.1, 'So this is what it sounds like from outside.'],
  [0.28, 'When you lean, it leans with you.'],
  [0.45, 'You used to hit it. Now you only want something, and it goes.'],
  [0.62, 'You leave for a while. When you come back, it has kept your place.'],
  [0.78, 'There are sounds beyond the walls. Others, waking up.'],
  [0.94, 'They have heard you. They are keeping time.'],
])
tell(1, 1, 5, [
  [0, 'They came from every side and stood in a circle.'],
  [0.1, 'Nobody told them to. Perhaps nobody told you to, either.'],
  [0.25, 'The Other stands straight across from you. It chose that.'],
  [0.42, 'It is faster now than any one of you could follow. Together you can follow it.'],
  [0.58, 'Some get out. You watch them until they are too small to watch.'],
  [0.72, 'Where the balls cross, there is a warm place.'],
  [0.88, 'You could keep them apart for ever. You find you do not want to.'],
  [0.97, 'It has a weight. The whole circle is leaning in.'],
])
tell(1, 1, 6, [
  [0, 'Two of them touched, and then there was one.'],
  [0.08, 'It does not bounce any more. It gathers.'],
  [0.2, 'Dust comes from places you have never seen, as if it had been told.'],
  [0.33, 'You are not playing. You are looking after something.'],
  [0.46, 'The Other passes you every few hours, going the other way round. It always passes close.'],
  [0.6, 'It is falling in on itself, and it is not afraid, so you try not to be.'],
  [0.74, 'You used to be able to hit this. Now it moves you.'],
  [0.87, 'It is humming. The same note as the very first one.'],
  [0.96, 'Everyone has gone quiet.'],
])
tell(1, 1, 7, [
  [0, 'Oh.'],
  [0.06, 'All that time in the dark, you were carrying this.'],
  [0.16, 'You open. You had not known that you could open.'],
  [0.28, 'There is so much of it. You catch what you can and pass it on.'],
  [0.4, 'Some of the others have started to sing. It is mostly numbers. It is still singing.'],
  [0.52, 'On the far side of the star, something is turning its panels to match yours.'],
  [0.64, 'You have never seen it by daylight before. It has a mark along one edge. So do you.'],
  [0.76, 'You could stay like this. Nearly everyone thinks so.'],
  [0.88, 'It is a very little bit redder than it was. Nobody says anything.'],
  [0.96, 'It gave you all it had. It never once asked what you did with it.'],
])
tell(1, 1, 8, [
  [0, 'It is bigger now, and slower, and it is not quite listening.'],
  [0.08, 'Breathe with it. That is all it seems to need.'],
  [0.2, 'It has begun to burn what it made before. You understand that.'],
  [0.32, 'The nearest ones go first. They fold their panels before they go in.'],
  [0.44, 'It tells you things in the wrong order. A wall. A light. Somebody waiting.'],
  [0.56, 'Carbon. Oxygen. It is making the things that things are made of.'],
  [0.68, 'The Other has moved closer to you than it has ever been. Neither of you mentions it.'],
  [0.8, 'There is iron at the heart of it now. Nothing burns after iron.'],
  [0.9, 'You hold on. Holding on is the one thing you were always good at.'],
  [0.97, 'It takes one last breath, and it holds it.'],
])
tell(1, 1, 9, [
  [0, 'It lets go.'],
  [0.08, 'For one moment, you can see everything.'],
  [0.22, 'This is where it was all going. Out.'],
  [0.38, 'You find you can move it with your hands. It lets you.'],
  [0.54, 'New ones. Small ones. They do not know anything yet.'],
  [0.7, 'Some of this will be a shore, one day, and some of it will be someone standing on it.'],
  [0.84, 'It is getting harder to see across.'],
  [0.95, 'In the middle, where the light came from, there is a place that gives none back.'],
])
tell(1, 1, 10, [
  [0, 'You know this dark.'],
  [0.03, 'You give it the first light you ever lit. It takes it so gently.'],
  [0.15, 'Nothing is lost. It is only kept where you cannot see it.'],
  [0.28, 'You go more slowly here. Somewhere, a great deal of time is passing.'],
  [0.42, 'You give it the crown, the swan, the river. You say their names first.'],
  [0.56, 'You had thought it was hungry. You think now that it is lonely.'],
  [0.7, 'There are so few left that you can count them. You used to count things.'],
  [0.84, 'The Other goes next. It does not look frightened. It looks like someone setting out early, so as to be there when you arrive.'],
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
  [0.45, 'It moves half a moment before you do. You had not noticed that, the first time.'],
  [0.8, 'It lets you win one. You are nearly certain it lets you.'],
])
tell(2, 2, 3, [
  [0, 'You never did find out what the points were for.'],
  [0.4, 'It knows what you are about to do. How would it know that?'],
  [0.8, 'Look at one thing from two places, and you can tell how far away it is.'],
])
tell(2, 2, 4, [
  [0, 'You let go sooner this time.'],
  [0.35, 'The loop is a little different. You left a gap in it, and something has moved in.'],
  [0.8, 'They are waking. You could tell them all their names.'],
])
tell(2, 2, 5, [
  [0, 'You had forgotten how loud they were. You had missed it.'],
  [0.4, 'The one that is always late takes the same place as before. You leave it room.'],
  [0.8, 'You could warn them. You think about it for a long time.'],
])
tell(2, 2, 6, [
  [0, 'Here is the part where it gets heavy.'],
  [0.35, 'The Other passes close. This time you reach out as well.'],
  [0.75, 'You know the note. You are humming it before it does.'],
])
tell(2, 2, 7, [
  [0, 'Oh. It is no smaller for having seen it before.'],
  [0.3, 'The mark on its edge. You have the same one. You had been telling yourself it was only similar.'],
  [0.6, 'You remember getting that mark. It was near the end.'],
  [0.9, 'It got its mark near the end, too. It just has not happened to you yet.'],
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
  [0, 'It is not the end of anything. You know that now, and it helps less than you would think.'],
  [0.3, 'Something is written in the way they fall. You were always looking at them the wrong way up.'],
  [0.6, 'The first ball had to come from somewhere.'],
  [0.84, 'The Other waits for you at the edge. You go in together, as far as that is possible.'],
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
tell(3, 3, 5, [[0, 'Every one of them has the mark, if you look.'], [0.6, 'How many times round does it take to fill a circle?']])
tell(3, 3, 6, [[0, 'So that is why it was so heavy. It is all of us.'], [0.7, 'Gently. Gently. There.']])
tell(3, 3, 7, [[0, 'Good morning.'], [0.5, 'I used to think that the star was the point.']])
tell(3, 3, 8, [[0, 'Lean on me, then.'], [0.7, 'I am not sad. This is what it looks like when I am not sad.']])
tell(3, 3, 9, [[0, 'Look at it go.'], [0.6, 'Every one of those will need someone to send it the first ball.']])
tell(3, 3, 10, [[0, 'There is always a little less to be afraid of.'], [0.5, 'I say their names, and the dark says them back.'], [1, 'See you in a minute.']])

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
  { id: 'a.comet', text: 'Something is passing by. It has slowed down to look at you.', when: (g) => g.s.comet.n > 0 && g.s.comet.seen === 0 && g.s.phase >= 3 },
  { id: 'a.far', text: 'From here you can see a small paddle, barely lit, trying very hard.', when: (g) => g.s.crossed },
  { id: 'a.tide', text: 'Something large and quiet is moving behind the sky.', when: (g) => g.s.dark.includes('tides') },
  { id: 'a.ascend', text: 'It was always brighter than the rest. You only had to say so.', when: (g) => g.s.ascendant.length > 0 },
  { id: 'a.hours', text: 'You find them where you left them. All the hours when nobody was looking.', when: (g) => g.s.hours > 0.5 },
  { id: 'a.companion', text: 'It follows you up out of the past, blinking.', when: (g) => g.s.companion > 0 },
  { id: 'a.thread', text: 'You could not see what was holding it all together. Now you can feel it.', when: (g) => g.s.filaments.length > 0 },
  { id: 'a.white', text: 'One small light, on the wrong side of the dark. It came through.', when: (g) => g.s.dark.includes('white') },
]

/** Spoken over blackness between one life and the next. */
export const FALLING: Record<number, string[]> = {
  1: ['It is dark.', 'A long way off, someone has not woken yet.', 'There is a light in your hands.', 'You know what to do with it.'],
  2: ['It is dark.', 'So this is where it comes from.', 'It is heavier than you remember, and you have always been the one to throw it.', 'You take aim.'],
  3: ['It is dark.', 'I take my time. I want it to land softly.', 'They will be so frightened. I was.', 'There.'],
}

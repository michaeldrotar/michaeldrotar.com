/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { Scoreboard } from './Scoreboard'

const fighters = [
  { id: 'a', name: 'Bold Fox', seat: 0, score: 2.6667 },
  { id: 'b', name: 'Wily Owl', seat: 1, score: 1 },
]

function setup() {
  const onRename = jest.fn()
  render(
    <Scoreboard
      fighters={fighters}
      playerId="a"
      name="Bold Fox"
      onRename={onRename}
    />,
  )
  return onRename
}

function submitName(value: string) {
  fireEvent.click(screen.getByRole('button', { name: /Change your name/ }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Save name' }))
}

it('lists each player with their score', () => {
  setup()
  expect(
    screen.getAllByRole('listitem').map(({ textContent }) => textContent),
  ).toEqual(['Bold Fox2.7 points', 'Wily Owl1 point'])
})

it('renames the local player', () => {
  const onRename = setup()
  submitName('  Champ ')
  expect(onRename).toHaveBeenCalledWith('Champ')
  expect(screen.queryByRole('textbox')).toBeNull()
})

it('rejects a blank name', () => {
  const onRename = setup()
  submitName('   ')
  expect(onRename).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toBeTruthy()
})

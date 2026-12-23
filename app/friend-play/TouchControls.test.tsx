/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { input, neutral } from './sumo'
import { TouchControls } from './TouchControls'

// jsdom has no pointer events, so carry the coordinates on a mouse event.
class TestPointerEvent extends MouseEvent {
  pointerId = 1
}

beforeAll(() => {
  Object.assign(window, { PointerEvent: TestPointerEvent })
  Element.prototype.setPointerCapture = () => undefined
})

function setup() {
  const onMove = jest.fn()
  render(<TouchControls canDash onMove={onMove} onDash={jest.fn()} />)
  const pad = screen.getByRole('group', { name: 'Touch movement pad' })
  fireEvent.pointerDown(pad, { clientX: 150, clientY: 300 })
  const moveTo = (clientX: number, clientY: number) =>
    fireEvent.pointerMove(pad, { clientX, clientY })
  return { onMove, moveTo, pad }
}

it('stays still until the finger moves from where it touched', () => {
  const { onMove, moveTo } = setup()
  moveTo(153, 302)
  expect(onMove.mock.calls.flat().every((move) => move === neutral)).toBe(true)
  moveTo(170, 300)
  expect(onMove).toHaveBeenLastCalledWith(input.right)
})

it('turns back without returning to the first touch', () => {
  const { onMove, moveTo } = setup()
  moveTo(300, 300)
  expect(onMove).toHaveBeenLastCalledWith(input.right)
  moveTo(250, 300)
  expect(onMove).toHaveBeenLastCalledWith(input.left)
})

it('stops when the finger lifts', () => {
  const { onMove, moveTo, pad } = setup()
  moveTo(150, 270)
  expect(onMove).toHaveBeenLastCalledWith(input.up)
  fireEvent.pointerUp(pad)
  expect(onMove).toHaveBeenLastCalledWith(neutral)
})

import {
  advanceRound,
  copyRound,
  isPlayerInput,
  neutral,
  roundFrame,
  startRound,
} from './sumo'
import type { PlayerInput, Role, Round } from './sumo'

const predictionLimit = 36
const inputLimit = 120

export type InputBatch = { first: number; inputs: PlayerInput[]; ack: number }

type SavedTick = {
  state: Round
  previousInput: PlayerInput
  remoteInput: PlayerInput
}

export function isInputBatch(batch: InputBatch) {
  return (
    Number.isSafeInteger(batch.first) &&
    batch.first >= 0 &&
    Number.isSafeInteger(batch.ack) &&
    batch.ack >= -1 &&
    Array.isArray(batch.inputs) &&
    batch.inputs.length <= inputLimit &&
    Number.isSafeInteger(batch.first + batch.inputs.length) &&
    batch.inputs.every(isPlayerInput)
  )
}

export class RollbackMatch {
  private state = startRound()
  private tick = 0
  private localThrough = -1
  private remoteThrough = -1
  private peerAck = -1
  private prunedThrough = -1
  private previousInput = neutral
  private local = new Map<number, PlayerInput>()
  private remote = new Map<number, PlayerInput>()
  private history = new Map<number, SavedTick>()

  constructor(private role: Role) {}

  sample(readInput: () => PlayerInput) {
    const next = this.localThrough + 1
    if (next > this.tick + predictionLimit || next > this.peerAck + inputLimit)
      return
    this.local.set(next, readInput())
    this.localThrough = next
  }

  step(predict: boolean) {
    const limit = predict ? predictionLimit : 0
    if (this.tick > this.localThrough || this.tick > this.remoteThrough + limit)
      return false
    this.advance()
    this.prune()
    return true
  }

  batch(): InputBatch {
    const first = this.peerAck + 1
    const inputs: PlayerInput[] = []
    for (let tick = first; tick <= this.localThrough; tick++) {
      inputs.push(this.local.get(tick)!)
    }
    return { first, inputs, ack: this.remoteThrough }
  }

  receive({ first, inputs, ack }: InputBatch) {
    this.peerAck = Math.max(this.peerAck, Math.min(ack, this.localThrough))
    let mismatch = this.tick
    for (let offset = 0; offset < inputs.length; offset++) {
      const tick = first + offset
      if (
        tick <= this.remoteThrough ||
        tick > this.tick + inputLimit ||
        this.remote.has(tick)
      )
        continue
      const input = inputs[offset]
      this.remote.set(tick, input)
      const saved = this.history.get(tick)
      if (saved && saved.remoteInput !== input)
        mismatch = Math.min(mismatch, tick)
    }

    while (this.remote.has(this.remoteThrough + 1)) this.remoteThrough++

    const end = this.tick
    if (mismatch < end) {
      const saved = this.history.get(mismatch)!
      this.state = saved.state
      this.previousInput = saved.previousInput
      this.tick = mismatch
      while (this.tick < end) this.advance()
    }
    this.prune()
    return end - mismatch
  }

  frame() {
    // A fall and the next round become visible once the inputs that caused them are confirmed.
    const confirmed =
      this.history.get(this.remoteThrough + 1)?.state ?? this.state
    if (confirmed.round !== this.state.round) return roundFrame(confirmed)
    return roundFrame({ ...this.state, fallen: confirmed.fallen })
  }

  private advance() {
    const local = this.local.get(this.tick)!
    const remote = this.remote.get(this.tick) ?? this.previousInput
    if (this.tick > this.remoteThrough) {
      this.history.set(this.tick, {
        state: copyRound(this.state),
        previousInput: this.previousInput,
        remoteInput: remote,
      })
    }
    this.previousInput = remote
    this.state =
      this.role === 'host'
        ? advanceRound(this.state, local, remote)
        : advanceRound(this.state, remote, local)
    this.tick++
  }

  private prune() {
    const through = Math.min(this.tick - 1, this.remoteThrough, this.peerAck)
    while (this.prunedThrough < through) {
      const tick = ++this.prunedThrough
      this.local.delete(tick)
      this.remote.delete(tick)
      this.history.delete(tick)
    }
  }
}

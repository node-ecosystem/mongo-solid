import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'

import createSerialQueue from '@/components/common/functions/createSerialQueue'

describe('createSerialQueue', () => {
  it('runs tasks one at a time, in the order they were added', async () => {
    const queue = createSerialQueue()
    const events: string[] = []

    queue.add(async () => {
      events.push('slow starts')
      await wait(20)
      events.push('slow ends')
    })
    queue.add(async () => {
      events.push('fast runs')
    })
    await queue.idle()

    assert.deepEqual(events, ['slow starts', 'slow ends', 'fast runs'])
  })

  it('keeps running after a task fails', async (t) => {
    const logged = t.mock.method(console, 'error', () => {})
    const queue = createSerialQueue()
    let ran = false

    queue.add(async () => {
      throw new Error('validation crashed')
    })
    queue.add(async () => {
      ran = true
    })
    await queue.idle()

    assert.equal(ran, true)
    assert.equal(logged.mock.callCount(), 1)
  })
})

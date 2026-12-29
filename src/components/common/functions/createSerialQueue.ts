/**
Runs async tasks one at a time, in call order, so the outcome of the latest change is always the last one applied.
*/
export default function createSerialQueue() {
  let tail = Promise.resolve()

  const runAfter = async (previous: Promise<void>, task: () => Promise<unknown>) => {
    await previous
    try {
      await task()
    } catch (error) {
      console.error(error)
    }
  }

  return {
    add(task: () => Promise<unknown>) {
      tail = runAfter(tail, task)
    },
    // Resolves once every task added so far has completed
    idle: () => tail
  }
}

import { globSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'

const TESTS_DIR = fileURLToPath(new URL('../../public/tests/', import.meta.url))
const BASELINE = new URL('./baseline.json', import.meta.url)

// Takes a minute and expects a buffer to be empty that is not
const TOO_SLOW = ['failure/issue-geos-344.xml']

// Best first. A test that starts to be supported is an improvement whatever its result
const RANK = ['pass', 'mismatch', 'exception', 'timeout', 'unsupported']

export const readBaseline = () => JSON.parse(readFileSync(BASELINE, 'utf8'))

export const writeBaseline = (actual) => {
  const failures = Object.keys(actual).filter(key => actual[key] !== 'pass')
  const collator = new Intl.Collator('en', { numeric: true })
  const sorted = Object.fromEntries(failures.sort(collator.compare).map(key => [key, actual[key]]))
  writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n')
}

export const diffBaseline = (baseline, actual) => {
  const regressions = []
  const improvements = []
  for (const [key, status] of Object.entries(actual)) {
    const change = RANK.indexOf(status) - RANK.indexOf(baseline[key] ?? 'pass')
    if (change > 0) regressions.push(key)
    if (change < 0) improvements.push(key)
  }
  return { regressions, improvements }
}

/** Resolves to false when the file did not finish in time. */
const runFile = (worker, file, timeoutMs, onResult) => new Promise((resolve, reject) => {
  const settle = (settler, value) => {
    clearTimeout(timer)
    worker.off('message', onMessage)
    worker.off('error', onError)
    settler(value)
  }
  const onMessage = (message) => {
    if (message.done) settle(resolve, true)
    else onResult(file, message)
  }
  const onError = (error) => settle(reject, new Error(`${file}: ${error.message}`, { cause: error }))
  const timer = setTimeout(() => settle(resolve, false), timeoutMs)
  worker.on('message', onMessage)
  worker.on('error', onError)
  worker.postMessage(TESTS_DIR + file)
})

/** Takes files from the shared queue, replacing the worker after a timeout. */
const runFiles = async (queue, timeoutMs, onResult) => {
  let worker = null
  while (queue.length > 0) {
    worker ??= new Worker(new URL('./worker.js', import.meta.url))
    if (!await runFile(worker, queue.shift(), timeoutMs, onResult)) {
      await worker.terminate()
      worker = null
    }
  }
  await worker?.terminate()
}

/**
 * Runs the test XML files, including those not listed in testxml.json.
 * @returns {Promise<Record<string, 'pass'|'mismatch'|'exception'|'unsupported'|'timeout'>>}
 */
export const runAll = async ({ timeoutMs = 30000, onDetail = () => {} } = {}) => {
  const statuses = {}
  // Largest first, so that no worker is left alone with a long file at the end
  const size = (file) => statSync(TESTS_DIR + file).size
  const queue = globSync('**/*.xml', { cwd: TESTS_DIR })
    .filter(file => !TOO_SLOW.includes(file))
    .sort((a, b) => size(b) - size(a))
  const workerCount = Math.max(1, availableParallelism() - 1)
  await Promise.all(Array.from({ length: workerCount }, () =>
    runFiles(queue, timeoutMs, (file, detail) => {
      statuses[`${file}#${detail.key}`] = detail.status
      onDetail(`${file}#${detail.key}`, detail)
    })))
  return statuses
}

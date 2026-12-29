import { runAll, writeBaseline } from './runner.js'

const actual = await runAll()
writeBaseline(actual)
const counts = Object.groupBy(Object.values(actual), status => status)
console.log(Object.entries(counts).map(([status, { length }]) => `${status}: ${length}`).join(', '))

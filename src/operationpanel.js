import { findOperation, searchOperations } from './operations/index.js'

const DEFAULT_OPERATION = 'envelope'

const createElement = (tagName, properties, children = []) => {
  const element = Object.assign(document.createElement(tagName), properties)
  element.append(...children)
  return element
}

const createInput = ({ choices, isFlag }, id, value) => {
  if (isFlag) return createElement('input', { type: 'checkbox', id, checked: Number(value) === 1 })
  if (!choices) return createElement('input', { type: 'text', id, value })
  const select = createElement('select', { id }, choices.map(option => createElement('option', option)))
  select.value = value
  return select
}

const readInput = (input) => input.type === 'checkbox' ? String(Number(input.checked)) : input.value

export default function OperationPanel (context) {
  const self = this
  let operation
  let argInputs = []
  let isSwapped = false
  const searchInput = document.getElementById('operation-search')
  const operationSelect = document.getElementById('operation-select')

  this.init = () => {
    showMatches()
    searchInput.addEventListener('input', () => {
      showMatches()
      highlightCurrent()
    })
    searchInput.addEventListener('keydown', ({ key }) => {
      if (key !== 'Enter') return
      const match = findOperation(searchInput.value.trim()) ?? searchOperations(searchInput.value)[0]?.operations[0]
      if (match) self.select(match.name)
    })
    operationSelect.addEventListener('change', () => {
      self.select(operationSelect.selectedOptions[0].text)
    })
    const computeButton = document.getElementById('compute-button')
    computeButton.addEventListener('click', () => {
      context.geosOp.compute()
    })
    self.select(DEFAULT_OPERATION)
    return self
  }

  // Rebuilds the list, as Safari does not hide single options
  const showMatches = () => {
    const groups = searchOperations(searchInput.value).map(({ label, operations }) =>
      createElement('optgroup', { label }, operations.map(({ name, fn, inputs }) =>
        createElement('option', { value: fn, text: name, className: inputs.length > 1 ? 'binary' : 'unary' }))))
    if (groups.length === 0) groups.push(createElement('option', { text: 'No matches', disabled: true }))
    operationSelect.replaceChildren(...groups)
  }

  /** @returns {boolean} whether the current operation is in the list */
  const highlightCurrent = () => {
    const option = Array.from(operationSelect.options).find(({ text }) => text === operation.name)
    if (option) option.selected = true
    return Boolean(option)
  }

  const createField = (idx, arg, value) => {
    const input = createInput(arg, `arg${idx}-text`, value)
    const field = createElement('div', { className: 'arg' },
      [createElement('label', { htmlFor: input.id, textContent: arg.label }), input])
    return { field, input }
  }

  /**
   * Selects an operation and fills in its arguments. Missing arguments get their default.
   * @param {string} name
   * @param {string[]} args
   * @param {boolean} swapped - use B as the first geometry
   */
  this.select = (name, args = [], swapped = false) => {
    isSwapped = swapped
    operation = findOperation(name)
    if (!highlightCurrent()) {
      searchInput.value = ''
      showMatches()
      highlightCurrent()
    }
    document.getElementById('method-span').innerText = operation.fn

    const geometryFields = (swapped ? ['B', 'A'] : ['A', 'B'])
      .slice(0, operation.inputs.length)
      .map((input, i) => createField(i + 1, { label: 'Geometry' }, input))
    geometryFields.forEach(({ input }) => { input.disabled = true })
    const argFields = operation.args.map((arg, i) =>
      createField(operation.inputs.length + i + 1, arg, args[i] ?? arg.default))
    argInputs = argFields.map(({ input }) => input)
    document.getElementById('args').replaceChildren(...[...geometryFields, ...argFields].map(({ field }) => field))
  }

  /** @returns {{ name: string, args: string[], swapped: boolean }} */
  this.current = () => ({
    name: operation.name,
    args: argInputs.map(readInput),
    swapped: isSwapped
  })
}

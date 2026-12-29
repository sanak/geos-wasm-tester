import { findOperation, operationGroups } from './operations/index.js'

const DEFAULT_OPERATION = 'envelope'

const createElement = (tagName, properties, children = []) => {
  const element = Object.assign(document.createElement(tagName), properties)
  element.append(...children)
  return element
}

export default function OperationPanel (context) {
  const self = this
  let operation
  let argInputs = []
  let isSwapped = false

  this.init = () => {
    const operationSelect = document.getElementById('operation-select')
    operationSelect.append(...operationGroups().map(({ label, operations }) =>
      createElement('optgroup', { label }, operations.map(({ name, fn, inputs }) =>
        createElement('option', { value: fn, text: name, className: inputs.length > 1 ? 'binary' : 'unary' })))))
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

  const createField = (idx, label, value, disabled = false) => {
    const input = createElement('input', { type: 'text', id: `arg${idx}-text`, value, disabled })
    const field = createElement('div', { className: 'arg' },
      [createElement('label', { htmlFor: input.id, textContent: label }), input])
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
    const options = Array.from(document.getElementById('operation-select').options)
    options.find(({ text }) => text === operation.name).selected = true
    document.getElementById('method-span').innerText = operation.fn

    const geometryFields = (swapped ? ['B', 'A'] : ['A', 'B'])
      .slice(0, operation.inputs.length)
      .map((input, i) => createField(i + 1, 'Geometry', input, true))
    const argFields = operation.args.map(({ label, default: defaultValue }, i) =>
      createField(operation.inputs.length + i + 1, label, args[i] ?? defaultValue))
    argInputs = argFields.map(({ input }) => input)
    document.getElementById('args').replaceChildren(...[...geometryFields, ...argFields].map(({ field }) => field))
  }

  /** @returns {{ name: string, args: string[], swapped: boolean }} */
  this.current = () => ({
    name: operation.name,
    args: argInputs.map(({ value }) => value),
    swapped: isSwapped
  })
}

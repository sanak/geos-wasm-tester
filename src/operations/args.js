/**
 * @typedef {{ label: string, type: 'int'|'float'|'string', default: string|number, min?: number, max?: number,
 *   choices?: { value: number, text: string }[], isFlag?: boolean }} Arg
 *   `choices` is shown as a drop-down list and `isFlag` as a checkbox, anything else as a text field.
 */

export const int = (label, value, min, max) => ({ label, type: 'int', default: value, min, max })
export const float = (label, value, min, max) => ({ label, type: 'float', default: value, min, max })
export const string = (label, value) => ({ label, type: 'string', default: value })
export const flag = (label, value) => ({ ...int(label, value, 0, 1), isFlag: true })

/** An enum of GEOS: `names` belong to consecutive values starting at `first`. */
export const choice = (label, value, first, names) => ({
  ...int(label, value, first, first + names.length - 1),
  choices: names.map((name, i) => ({ value: first + i, text: `${first + i}: ${name}` }))
})

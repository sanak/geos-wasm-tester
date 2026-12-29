/**
 * @typedef {{ label: string, type: 'int'|'float'|'string', default: string|number, min?: number, max?: number }} Arg
 */

export const int = (label, value, min, max) => ({ label, type: 'int', default: value, min, max })
export const float = (label, value, min, max) => ({ label, type: 'float', default: value, min, max })
export const string = (label, value) => ({ label, type: 'string', default: value })
export const flag = (label, value) => int(label, value, 0, 1)

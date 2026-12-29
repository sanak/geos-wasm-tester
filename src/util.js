export const isEmpty = (value) => {
  switch (typeof value) {
    case 'undefined':
      return true
    case 'object':
      if (value == null) {
        return true
      } else if (Array.isArray(value)) {
        return value.length === 0
      }
      break
    case 'string':
      if (value === '') {
        return true
      }
      break
  }
  return false
}

export const isWkt = (str) => {
  // TODO: Better definition
  return str.match(/^[PLMG]+/)
}

/** The first byte of WKB is 00 or 01. The shortest WKB, of an empty collection, has 9 bytes. */
export const isHexWkb = (str) => /^0[01][\dA-F\s]{16,}$/i.test(str.trim())

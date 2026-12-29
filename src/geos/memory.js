import { isHexWkb } from '../util.js'

const encoder = new TextEncoder()

/**
 * Runs `fn` with helpers that allocate WASM memory, then releases everything
 * in reverse order, also when `fn` throws.
 */
export const withScope = (geos, fn) => {
  const releases = []
  const defer = (release) => { releases.push(release) }

  const owned = new Set()
  const own = (geom) => {
    if (geom && !owned.has(geom)) {
      owned.add(geom)
      defer(() => geos.GEOSGeom_destroy(geom))
    }
    return geom
  }

  const alloc = (bytes) => {
    const ptr = geos.Module._malloc(bytes)
    if (ptr) defer(() => geos.Module._free(ptr))
    return ptr
  }

  const cstr = (str) => {
    const size = encoder.encode(str).length + 1
    const ptr = alloc(size)
    geos.Module.stringToUTF8(str, ptr, size)
    return ptr
  }

  const takeString = (ptr) => {
    if (!ptr) return ''
    try {
      return geos.Module.UTF8ToString(ptr)
    } finally {
      geos.GEOSFree(ptr)
    }
  }

  const pointers = (ptrs) => {
    const ptr = alloc(ptrs.length * geos.pointerSize)
    geos.writePointers(ptr, ptrs)
    return ptr
  }

  /** Allocates pointers for GEOS to fill in, initially null. */
  const outPointers = (count) => {
    const ptrs = Array.from({ length: count }, () => pointers([0]))
    return { ptrs, read: () => ptrs.map(ptr => geos.readPointer(ptr)) }
  }

  const outDoubles = (count) => {
    const ptrs = Array.from({ length: count }, () => alloc(8))
    return { ptrs, read: () => ptrs.map(ptr => geos.Module.getValue(ptr, 'double')) }
  }

  let wktReader, wkbReader, writer
  const readWkt = (wkt) => {
    if (!wktReader) {
      wktReader = geos.GEOSWKTReader_create()
      defer(() => geos.GEOSWKTReader_destroy(wktReader))
    }
    return own(geos.GEOSWKTReader_read(wktReader, cstr(wkt)))
  }
  const readHexWkb = (text) => {
    if (!wkbReader) {
      wkbReader = geos.GEOSWKBReader_create()
      defer(() => geos.GEOSWKBReader_destroy(wkbReader))
    }
    const hex = text.replace(/\s+/g, '')
    return own(geos.GEOSWKBReader_readHEX(wkbReader, cstr(hex), hex.length))
  }
  /** Reads a geometry entered as WKT or as WKB in hexadecimal digits. */
  const readGeom = (text) => isHexWkb(text) ? readHexWkb(text) : readWkt(text)
  const writeWkt = (geom) => {
    if (!writer) {
      writer = geos.GEOSWKTWriter_create()
      defer(() => geos.GEOSWKTWriter_destroy(writer))
    }
    return takeString(geos.GEOSWKTWriter_write(writer, geom))
  }

  try {
    return fn({ defer, own, alloc, cstr, takeString, pointers, outPointers, outDoubles, readGeom, writeWkt })
  } finally {
    while (releases.length > 0) releases.pop()()
  }
}

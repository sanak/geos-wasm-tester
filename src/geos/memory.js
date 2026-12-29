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

  let reader, writer
  const readWkt = (wkt) => {
    if (!reader) {
      reader = geos.GEOSWKTReader_create()
      defer(() => geos.GEOSWKTReader_destroy(reader))
    }
    return own(geos.GEOSWKTReader_read(reader, cstr(wkt)))
  }
  const writeWkt = (geom) => {
    if (!writer) {
      writer = geos.GEOSWKTWriter_create()
      defer(() => geos.GEOSWKTWriter_destroy(writer))
    }
    return takeString(geos.GEOSWKTWriter_write(writer, geom))
  }

  try {
    return fn({ defer, own, alloc, cstr, takeString, pointers, outPointers, outDoubles, readWkt, writeWkt })
  } finally {
    while (releases.length > 0) releases.pop()()
  }
}

import { defineConfig } from 'vite'

export default defineConfig({
  base: '/geos-wasm-tester/',
  build: {
    // The supported browsers in README.md, older than the default of Vite
    target: ['chrome95', 'firefox100', 'safari15.2']
  }
})

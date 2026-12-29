# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## Overview

Browser-based tester for [GEOS WASM](https://github.com/chrispahm/geos-wasm) with an interface similar to JTS TestBuilder. Plain JavaScript (ES modules, no framework) built with Vite; maps use OpenLayers and ol-ext. Deployed to https://sanak.github.io/geos-wasm-tester/.

## Commands

Requires Node.js >= 24.

```sh
npm install
npm run dev                   # dev server, under the /geos-wasm-tester/ base path
npm run build                 # output to dist/
npm run preview               # serve the built output
npm run lint                  # ESLint, "neostandard" config
npm test                      # all tests; one file: node --test test/compute.test.js
npm run test:baseline         # rewrite test/xml/baseline.json after an intended change
npm run test:e2e              # Playwright; one browser: npm run test:e2e -- --project=chromium
```

`npm test` runs every `<op>` of the XML files in `public/tests/` (`test/xml/runner.js`, in worker threads) and fails when one does worse than in `test/xml/baseline.json`, which lists only the tests that do not pass. Refactoring must leave the baseline unchanged.

`npm run test:e2e` builds the app and runs `e2e/*.spec.js` against `vite preview` in Chromium, Firefox and WebKit (`npx playwright install` once). The `app` fixture in `e2e/fixtures.js` fails a test on an uncaught error or an alert it did not take with `app.takeAlert()`. Run it after changing the UI or updating `ol`, `ol-ext` or `vite`. CI runs all checks on pull requests and before deploying.

## Architecture

Computation does not touch the DOM, so the UI and the Node tests share it:

- `src/operations/`: the table of all operations. The operation list, the argument fields and the calls to GEOS are all derived from it.
- `src/geos/compute.js`: `compute(geos, request)` validates the input, runs one operation and returns `{ type, value, note, parts }`. `value` is what GEOS returned, unmodified, except for the operations in `src/operations/xmltester.js`, which are calculated as in the XMLTester of GEOS; `note` explains the value and is not compared; `parts` is the WKT to draw.
- `src/geos/compare.js`: compares a result with an expected value, following the `<tolerance>` and `<resultMatcher>` of the test. Normalization happens only here.
- `src/geos/display.js`: splits a geometry into WKT that OpenLayers can parse (no empty members, no curves).
- `src/xmltest.js`: reads test XML and maps its op names and arguments to operations.

`src/main.js` creates a shared `context` and attaches the UI components, which call each other only through it: `mapIoPanel` (map, input and output text), `geosOp` (reads the request from the DOM, shows the result), `operationPanel` and `testCasePanel`. `geosOp.init()` is async and must finish before the panels that follow it.

### Adding an operation

Add an entry to a file in `src/operations/` and a test in `test/`. `result` selects the reader in `compute.js` (`geometry`, `inPlace`, `boolean`, `float`, `floatOut`, `string`, `detail`, `clusters`). Add `run` only when the function needs more than its geometries and arguments in order. If the tests use a different op name, add an alias in `src/xmltest.js`.

### GEOS memory

Pointers returned by GEOS must be freed. Everything runs inside `withScope` (`src/geos/memory.js`), which releases what was registered in reverse order, also after an error. Use `scope.readGeom(text)` (WKT or hexadecimal WKB), `scope.own(geom)`, `scope.takeString(ptr)`, `scope.outPointers(n)` and `scope.defer(fn)`; the readers in `compute.js` already own the geometry that `run` returns.

### Things to know

- **geos-wasm** is an npm dependency pinned to an exact version. Its functions take and return string pointers, and GEOS errors are thrown as JavaScript errors.
- **Test index**: a new XML file must be listed in `public/tests/testxml.json` to appear in the UI. Keys are directory names. Keys and entries starting with `//` are skipped, with the reason in the prefix (e.g. `//--todo--/`).
- **Supported browsers**: listed in `README.md`; `build.target` in `vite.config.js` must match, as the default of Vite is newer.
- **Base path**: `/geos-wasm-tester/` is set in `vite.config.js` and also hardcoded in `src/mapiopanel.js` and the `og:image` tag in `index.html`.
- **`src/lib/ol-ext/control/EditBarExt.js`** is a modified copy of ol-ext's `EditBar`, not a stock import.

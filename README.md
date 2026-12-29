# geos-wasm-tester

This is a [GEOS WASM](https://github.com/chrispahm/geos-wasm) tester app which interface is similiar with [JTS TestBuilder](https://www.eclipse.org/community/eclipse_newsletter/2018/december/jts.php).

URL: https://sanak.github.io/geos-wasm-tester/

## Supported browsers

Chrome 95, Firefox 100 and Safari 15.2 or newer (native WebAssembly exception handling is required).

## Development

### Prerequisites

- [Node.js](https://nodejs.org/en/download/) >= v24

### Setup

```sh
git clone https://github.com/sanak/geos-wasm-tester
cd geos-wasm-tester
npm install
npm run dev
```

### Test

```sh
npm run lint
npm test
npx playwright install  # only once, and after updating Playwright
npm run test:e2e
```

`npm test` also runs every GEOS/JTS test in `public/tests` and compares the outcome with `test/xml/baseline.json`, which lists the tests that are known not to pass. After an intended change, update it with `npm run test:baseline`.

`npm run test:e2e` builds the app and tests it in Chromium, Firefox and WebKit with [Playwright](https://playwright.dev/). Use `npm run test:e2e -- --project=chromium` to run a single browser.

### Contribution

Contributions are welcome!

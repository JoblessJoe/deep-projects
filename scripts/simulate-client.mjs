// Client-bundle simulation: load lib/client.js the way dsh's module loader
// does (window.__ModuleLoader__), run apply() against a mock cordis context,
// dispose, re-apply (hot reload), and assert the lifecycle is clean. Catches
// import-time crashes, missing exports, and effect/disposer mistakes without
// a browser. Not a UI test — the real render path needs dsh-web.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { strict as assert } from 'node:assert'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const bundle = readFileSync(join(root, 'lib', 'client.js'), 'utf8')

// ---- browser/DOM stubs -----------------------------------------------------
const effects = []          // [label, disposer]
const listeners = { change: 0 }
let fetches = []

globalThis.window = globalThis
globalThis.document = {
  getElementById: () => null,
  createElement: () => ({ style: { setProperty() {} }, appendChild() {}, remove() {}, classList: { add() {}, remove() {} } }),
  head: { appendChild() {} },
  addEventListener() {}, removeEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
  body: { appendChild: (e) => e },
}
globalThis.MutationObserver = class { observe() {} disconnect() {} }
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.fetch = async (url) => {
  fetches.push(String(url))
  return { json: async () => ({ ok: true, projects: [], assignments: [] }) }
}
globalThis.Intl = Intl
globalThis.setTimeout = setTimeout

// ---- module loader + external stubs ---------------------------------------
const loaded = {}
globalThis.window.__ModuleLoader__ = {
  load({ id, factory }) {
    const require = (name) => {
      if (name === 'react') return {
        useEffect: () => {}, useMemo: (fn) => fn(), useState: (v) => [v, () => {}],
        useCallback: (fn) => fn, useSyncExternalStore: (_s, g) => g(),
      }
      if (name === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null, Fragment: 'Fragment' }
      if (name === 'react-dom/client') return { createRoot: () => ({ render() {}, unmount() {} }) }
      if (name.startsWith('@deepseek-ai/')) return {}
      throw new Error('unexpected require: ' + name)
    }
    loaded[id] = factory(require)
  },
}

// Run the bundle (executes the factory body: defines everything, no side effects).
new Function('window', bundle)(globalThis.window)
const mod = loaded['deep-projects']
assert.ok(mod, 'bundle did not register under id deep-projects')
assert.equal(typeof mod.apply, 'function', 'missing apply export')
assert.ok(Array.isArray(mod.inject), 'missing inject export')

// ---- mock cordis context ----------------------------------------------------
const noop = () => () => {}
const sessionsList = {
  subscribe: () => () => {},
  getSnapshot: () => ({ byId: {}, all: [] }),
}
function mockCtx() {
  const ctx = {
    effect(fn, label) {
      const dispose = fn()
      effects.push([label, typeof dispose === 'function' ? dispose : noop])
    },
    locale: {
      register: () => noop,
      bind: () => (k) => k,
    },
    slots: {
      inject: (name, fn) => {
        const out = fn()
        if (out && typeof out[Symbol.iterator] === 'function') { for (const d of out) void d }
        return noop
      },
      register: () => noop,
      entriesOfSlot: (name) => [{ component: () => null, inject: () => ({}) }],
    },
    layout: {
      selectPanel: () => {},
      panelInfo: { subscribe: () => () => {}, getSnapshot: () => ({ activePanelId: null }) },
    },
    sessions: { list: sessionsList, create: async () => 's1', retain: () => ({ ready: Promise.resolve(), release() {} }) },
    contextMenus: { register: () => noop, open: noop, close: noop, active: { getSnapshot: () => null } },
    sidebarRight: { openTab: () => {} },
    sidebarRightTabs: { register: () => noop },
    get: (name) => {
      if (name === 'sessions') return ctx.sessions
      if (name === 'uiWorkspace') return { openSession: () => {} }
      if (name === 'uiSession') return { sessionStatus: { subscribe: () => () => {}, getSnapshot: () => new Map() } }
      if (name === 'workspaces') return { list: { subscribe: () => () => {}, getSnapshot: () => ({ phase: 'ready', items: [] }) } }
      return undefined
    },
  }
  return ctx
}

// ---- run the lifecycle -------------------------------------------------------
const wait = () => new Promise(r => setTimeout(r, 60)) // let retry timers/settles fire

fetches = []
mod.apply(mockCtx())
await wait()
const afterFirst = effects.length
assert.ok(afterFirst >= 10, `expected many registered effects, got ${afterFirst}`)
const firstFetchCount = fetches.length
assert.ok(firstFetchCount >= 2, 'apply should fetch list + assignments')
assert.ok(fetches.some(f => f.includes('/assignments')), 'assignments route never fetched')

// hot reload: dispose everything, re-apply
for (const [, dispose] of effects.splice(0)) dispose()
fetches = []
mod.apply(mockCtx())
await wait()
assert.equal(effects.length, afterFirst, 'effect count changed across hot reload — registration leaked')
assert.ok(fetches.length >= 2 && fetches.length <= firstFetchCount + 2,
  `fetch count drifted across reload (${fetches.length} vs ${firstFetchCount}) — listener leak`)

// dispose again cleanly
for (const [, dispose] of effects.splice(0)) dispose()
console.log(`CLIENT SIMULATION PASSED (${afterFirst} effects, reload clean)`)

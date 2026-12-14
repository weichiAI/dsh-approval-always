/**
 * Smoke test for the Client half of dsh-approval-always.
 *
 * Runs on plain Node: it stubs the browser module loader, localStorage and
 * React, then checks the parts that are easy to break — registration shape,
 * chain selector, the stock-card call, the session flag and the auto answer.
 */
const assert = require('node:assert')
const path = require('node:path')

let factory = null
const storage = new Map()

global.window = {
  __ModuleLoader__: {
    load(definition) {
      factory = definition.factory
    },
  },
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null },
    setItem(key, value) { storage.set(key, String(value)) },
    removeItem(key) { storage.delete(key) },
  },
  addEventListener() {},
  removeEventListener() {},
}

const effects = []
const React = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  useEffect: (fn) => { effects.push(fn) },
  useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  Component: class {
    constructor(props) { this.props = props }
  },
}

function fakeRequire(id) {
  if (id === 'react') return React
  throw new Error('unexpected require: ' + id)
}

require(path.join(__dirname, '..', 'client.js'))
assert.ok(factory, 'client module did not register a factory')

const plugin = factory(fakeRequire)
assert.deepStrictEqual(plugin.inject, ['slots', 'locale'])
assert.strictEqual(typeof plugin.apply, 'function')

const registrations = []
const ctx = {
  effect(fn) { fn() },
  locale: {
    register(namespace, dictionaries) {
      assert.strictEqual(namespace, 'approvalAlways')
      assert.strictEqual(Object.keys(dictionaries).length, 8)
      return () => {}
    },
    resolveText(reason) { return reason.en },
    bind(namespace) { return (key) => `${namespace}.${key}` },
  },
  slots: {
    inject(name, register) {
      assert.ok(typeof register === 'function', 'slots.inject needs a registration callback')
      register()
    },
    register(options, component) {
      registrations.push({ options, component })
      return () => {}
    },
  },
}

plugin.apply(ctx)

const composer = registrations.filter((r) => r.options.name === 'conversation.composer')
const dock = registrations.filter((r) => r.options.name === 'conversation.composer.dock')
assert.strictEqual(composer.length, 2, 'composer must register both priority extremes')
assert.deepStrictEqual(composer.map((r) => r.options.priority).sort((a, b) => a - b), [-10000, 10000])
assert.strictEqual(dock.length, 1)

const [{ options, component: ApprovalPanel }] = composer
assert.strictEqual(options.select({ pendingInteraction: undefined, sessionId: 's1' }), null)
assert.strictEqual(options.select({ pendingInteraction: { kind: 'question' }, sessionId: 's1' }), null)

const pending = {
  kind: 'approval',
  key: 'approval:1',
  toolName: 'pwsh',
  answerable: true,
  answers: [],
  answer(decision) { this.answers.push(decision) },
}
const matched = options.select({ pendingInteraction: pending, sessionId: 's1' })
assert.strictEqual(matched.sessionId, 's1')
assert.strictEqual(matched.approval, pending)

const baseProps = {
  matched,
  t: (key) => 'T:' + key,
  tApproval: (key) => 'A:' + key,
  resolveReason: (reason) => reason.en,
}

let cardInput = null
const cardElement = ApprovalPanel({
  ...baseProps,
  renderFactorySlot(name, input) {
    assert.strictEqual(name, 'conversation.approval.card')
    cardInput = input
    return { type: 'stock-card', props: input }
  },
})
assert.ok(cardElement, 'panel must render something')
assert.strictEqual(cardInput.requestKey, 'approval:1')
assert.strictEqual(typeof cardInput.onAlways, 'function')

// A missing or crashing stock card must degrade to the local decision row.
storage.delete('dsh.approvalAlways.s1')
const fallback = ApprovalPanel({
  ...baseProps,
  renderFactorySlot() { throw new Error('no factory') },
})
assert.ok(fallback && fallback.type.name === 'FallbackCard')

// The third button: persist the session, then answer exactly once.
cardInput.onAlways()
assert.strictEqual(storage.get('dsh.approvalAlways.s1'), '1')
assert.deepStrictEqual(pending.answers, ['allowed-once'])

// Flag on: the next request is answered without showing the card.
effects.length = 0
storage.set('dsh.approvalAlways.s1', '1')
let cardOpened = false
const autoElement = ApprovalPanel({
  ...baseProps,
  renderFactorySlot() { cardOpened = true; return null },
})
for (const effect of effects) effect()
assert.deepStrictEqual(pending.answers, ['allowed-once', 'allowed-once'])
assert.strictEqual(cardOpened, false)
assert.strictEqual(autoElement.props.role, 'status')

// The dock chip disappears again once the flag is cleared.
const Chip = dock[0].component
const chipProps = { sessionId: 's1', t: (key) => 'T:' + key }
assert.strictEqual(typeof Chip(chipProps), 'object')
storage.delete('dsh.approvalAlways.s1')
assert.strictEqual(Chip(chipProps), null)

console.log('smoke: all assertions passed')

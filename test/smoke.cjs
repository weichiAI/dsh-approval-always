/**
 * Smoke test for the Client half of dsh-approval-always.
 *
 * Runs on plain Node: it stubs the browser module loader, localStorage and
 * React, then checks the parts that are easy to break — registration shape,
 * chain selector, the stock-card call (both the 0.2 `onAlways` contract and
 * the 0.3 `remember` contract), the session mode and the automatic answer.
 */
const assert = require('node:assert')
const path = require('node:path')

let factory = null
const storage = new Map()
const KEY = 'dsh.approvalAlways.s1'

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
  useState: (initial) => [initial, () => {}],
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
      // every dictionary must carry the same keys
      const first = Object.keys(dictionaries.zh).sort().join(',')
      for (const [name, dict] of Object.entries(dictionaries)) {
        assert.strictEqual(Object.keys(dict).sort().join(','), first, 'dictionary ' + name + ' has a different key set')
      }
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

function renderCard() {
  let input = null
  const element = ApprovalPanel({
    ...baseProps,
    renderFactorySlot(name, arg) {
      assert.strictEqual(name, 'conversation.approval.card')
      input = arg
      return { type: 'stock-card', props: arg }
    },
  })
  return { element, input }
}

storage.delete(KEY)
let { element, input } = renderCard()
assert.ok(element, 'panel must render something')
assert.strictEqual(input.requestKey, 'approval:1')
// 0.2.x card contract: a third button.
assert.strictEqual(typeof input.onAlways, 'function')
// 0.3.x card contract: a "remember" checkbox paired with both buttons.
assert.ok(input.remember && typeof input.remember.onAllow === 'function' && typeof input.remember.onReject === 'function')

// A missing or crashing stock card must degrade to the local decision row.
const fallback = ApprovalPanel({
  ...baseProps,
  renderFactorySlot() { throw new Error('no factory') },
})
assert.ok(fallback && fallback.type.name === 'FallbackCard')

// remember + allow: persist the session mode, then answer exactly once.
input.remember.onAllow()
assert.strictEqual(storage.get(KEY), 'allow')
assert.deepStrictEqual(pending.answers, ['allowed-once'])

// remember + reject: persist the deny mode, then reject exactly once.
input.remember.onReject()
assert.strictEqual(storage.get(KEY), 'deny')
assert.deepStrictEqual(pending.answers, ['allowed-once', 'rejected'])

// Auto mode (allow): the next request is answered without showing the card.
effects.length = 0
storage.set(KEY, 'allow')
let cardOpened = false
let autoElement = ApprovalPanel({
  ...baseProps,
  renderFactorySlot() { cardOpened = true; return null },
})
for (const effect of effects) effect()
assert.deepStrictEqual(pending.answers, ['allowed-once', 'rejected', 'allowed-once'])
assert.strictEqual(cardOpened, false)
assert.strictEqual(autoElement.props.role, 'status')

// Auto mode (deny): the next request is rejected without showing the card.
effects.length = 0
storage.set(KEY, 'deny')
autoElement = ApprovalPanel({
  ...baseProps,
  renderFactorySlot() { cardOpened = true; return null },
})
for (const effect of effects) effect()
assert.deepStrictEqual(pending.answers, ['allowed-once', 'rejected', 'allowed-once', 'rejected'])
assert.strictEqual(cardOpened, false)
assert.strictEqual(autoElement.props.role, 'status')

// The v1 flag value '1' still means allow.
effects.length = 0
storage.set(KEY, '1')
ApprovalPanel({ ...baseProps, renderFactorySlot() { cardOpened = true; return null } })
for (const effect of effects) effect()
assert.strictEqual(pending.answers.at(-1), 'allowed-once')

// The 0.2 third button still means remember allow.
storage.delete(KEY)
;({ input } = renderCard())
input.onAlways()
assert.strictEqual(storage.get(KEY), 'allow')
assert.strictEqual(pending.answers.at(-1), 'allowed-once')

// The dock chip shows the mode and disappears once cleared.
const Chip = dock[0].component
const chipProps = { sessionId: 's1', t: (key) => 'T:' + key }
const allowChip = Chip(chipProps)
assert.ok(allowChip, 'chip must render while a mode is remembered')
assert.strictEqual(allowChip.props.children[0], 'T:chipAllow')
storage.set(KEY, 'deny')
assert.strictEqual(Chip(chipProps).props.children[0], 'T:chipDeny')
storage.delete(KEY)
assert.strictEqual(Chip(chipProps), null)

console.log('smoke: all assertions passed')

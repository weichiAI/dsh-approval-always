# dsh-approval-always

[中文](README.zh.md) | English

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle that remembers your approval decision for the rest of the current conversation.

Stock DSH tool-approval prompts offer `Reject` and `Allow once` every time. This bundle answers every later approval of the same conversation automatically — allowed or rejected — until you switch it off.

## Install

```sh
dsh plugin add github:weichiAI/dsh-approval-always
```

Or from a local checkout:

```sh
dsh plugin add /path/to/approval-always
```

In the Desktop app, use the plugin manager with the same repository reference. Reload the page (or restart the app) after installing; client bundles are fetched at page start.

## Usage

**DSH 0.3.x** — the shared card gained a remember checkbox:

1. Trigger a tool that needs approval.
2. Tick **Remember my choice**, then click **Allow** (to allow this and every later approval of this conversation) or **Reject** (to reject this and every later one).
3. A chip in the composer shows the remembered mode: `Auto-approve: on` or `Auto-reject: on`. Click it to ask again.

**DSH 0.2.2-rc.5** — the card has no checkbox; the bundle restores the third button:

1. Trigger a tool that needs approval.
2. Click **Always allow** in `Reject` / `Allow once` / `Always allow`.
3. A composer chip `Auto-approve: on` lets you switch back to asking.

The remembered choice is only created when you tick the checkbox (0.3) or press the third button (0.2). Plain `Allow once` / `Reject` stays one-shot.

## Behaviour and safety

- The scope is the **current conversation** (one session id), not the whole app. Opening a new conversation asks normally again.
- The choice is kept in `localStorage` per session, so it survives a page reload and is not shared between conversations.
- While it is on, each request is still answered one by one (`allowed-once` / `rejected`) and audited by the host's approval log.
- Automatic answers only fire while a conversation view is mounted. An approval that arrives in a background conversation waits until you open it.
- Turning the bundle off removes the extra choice; the stock prompt returns. Pending approvals keep working.
- Remembering **Reject** turns every later approval of that conversation into a rejection (tools fail closed). Clear the chip to get prompts back.

> This is a convenience feature for trusted work. It deliberately removes the per-action confirmation for the rest of a conversation, so only enable it where you would have clicked "Allow once" anyway.

## Compatibility

DSH `>=0.2.2-rc.5 <0.4.0` (`engines.dsh`), and declared per release in `dsh.compatibility.dshReleases`:

| DSH | UI |
|---|---|
| `0.2.2-rc.5` | third button **Always allow** (`onAlways`) |
| `0.3.0-rc.4` | **Remember my choice** checkbox (`remember`) |

Both card contracts are passed at once; each card generation ignores the prop it does not know.

## How it works

This bundle claims the same pending approval as the stock composer takeover (`conversation.composer`, chain slot) and renders the stock card through `renderFactorySlot`, adding:

- `onAlways` (0.2.x) and `remember: { onAllow, onReject }` (0.3.x) → store `allow` / `deny` for the session in `localStorage`, then answer the current request;
- an effect that answers later requests automatically while a mode is stored;
- a composer-dock chip to clear the mode.

It registers at extreme opposite priorities because the chain's priority sort direction is an implementation detail; the first non-null selector wins, so both registrations only ever elect one panel. If the shared card fails to render, an error boundary falls back to a local checkbox-and-buttons row so approvals never get stuck.

## Limitations

- Labels (`Remember my choice`, `Allow`, `Reject`, `Auto-approve: on`) come from the core `approval` locale namespace or this bundle's own dictionary; a client plugin cannot override an existing namespace/locale pair, so different wording would require a core change.
- Per-session modes accumulate in `localStorage`; they are tiny, but no automatic pruning is done.

## Development

```sh
npm test      # node test/smoke.cjs — stubs React and the client ctx
```

The client half is plain JavaScript with no build step; `index.js` is an empty host half that only exists so the bundle mounts.

## License

MIT

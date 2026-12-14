# dsh-approval-always

[中文](README.zh.md) | English

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) bundle that adds a **session-scoped** third choice to tool-approval prompts.

Stock DSH approval prompts offer `Reject` and `Allow once`. This bundle makes the shared approval card's built-in third slot useful for tools: **Always allow** grants the current request *and* answers every later approval of the same conversation automatically, until you turn it off.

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

1. Trigger a tool that needs approval.
2. The prompt now shows three buttons: `Reject` / `Allow once` / `Always allow`.
3. Click **Always allow**. The current action runs, and later approvals in that conversation are allowed without a prompt.
4. A small `Auto-approve: on` chip appears in the composer. Click it to ask again.

## Behaviour and safety

- The scope is the **current conversation** (one session id), not the whole app. Opening a new conversation asks normally again.
- The choice is kept in `localStorage` per session, so it survives a page reload and is not shared between conversations.
- While it is on, approvals are answered as `allowed-once` one by one — each one is still audited by the host's approval log.
- Auto-allow only fires while a conversation view is mounted. An approval that arrives in a background conversation waits until you open it.
- Turning the bundle off removes the extra button; the stock two-button prompt returns. Pending approvals keep working.

> This is a convenience feature for trusted work. It deliberately removes the per-action confirmation for the rest of a conversation, so only enable it where you would have clicked "Allow once" anyway.

## Compatibility

DSH `>=0.2.2-rc.5 <0.3.0` (`engines.dsh`), declared as `dsh.compatibility.dshReleases` → `0.2.2-rc.5: compatible` for plugin registries. Built against `@deepseek-ai/dsh-client-ui-approval` 0.2.2-rc.5.

## How it works

The shared card (`conversation.approval.card`) already renders a third button when its caller passes `onAlways`; tool approvals simply never pass it. This bundle claims the same pending approval as the stock composer takeover (`conversation.composer`, chain slot) and renders the stock card through `renderFactorySlot`, adding:

- `onAlways` → persist the session flag, then answer `allowed-once`;
- an auto-answer effect for later requests while the flag is on;
- a composer-dock chip to clear the flag.

It registers at extreme opposite priorities because the chain's priority sort direction is an implementation detail; the first non-null selector wins, so both registrations only ever elect one panel. If the shared card fails to render, an error boundary falls back to a local three-button row so approvals never get stuck.

## Limitations

- The third button's label is **Always allow**, the wording fixed by the core `approval` locale namespace. Client plugins cannot override an existing namespace/locale pair, so a different label would require a core change.
- Per-session flags accumulate in `localStorage`; they are tiny, but no automatic pruning is done.

## Development

```sh
npm test      # node test/smoke.cjs — stubs React and the client ctx
```

The client half is plain JavaScript with no build step; `index.js` is an empty host half that only exists so the bundle mounts.

## License

MIT

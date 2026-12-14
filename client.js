/**
 * Session-scoped "always allow" for tool approval prompts.
 *
 * The shipped approval card already knows how to render a third, persistent
 * choice (`onAlways`); tool approvals simply never pass it. This module claims
 * the same pending approval the stock composer takeover claims, renders the
 * stock card through `renderFactorySlot`, and supplies `onAlways` with a
 * conversation-scoped meaning: from then on every approval request of that
 * session is answered as `allowed-once` without showing a prompt again.
 *
 * The decision is stored per session in localStorage, so it survives a page
 * reload and never leaks into another conversation.
 */
window.__ModuleLoader__.load({
  id: 'dsh-approval-always',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'approvalAlways'

    const zh = {
      auto: '本对话已开启自动允许审批',
      chip: '自动审批：开',
      chipTitle: '本对话内后续审批会自动允许，点击恢复逐次询问',
      reject: '拒绝',
      allowOnce: '允许一次',
      always: '始终允许',
    }

    const en = {
      auto: 'Automatic approval is on for this conversation',
      chip: 'Auto-approve: on',
      chipTitle: 'Later approvals in this conversation are allowed automatically. Click to ask again.',
      reject: 'Reject',
      allowOnce: 'Allow once',
      always: 'Always allow',
    }

    const ja = {
      auto: 'この会話では自動承認が有効です',
      chip: '自動承認：オン',
      chipTitle: 'この会話の以降の承認は自動で許可されます。クリックで都度確認に戻します。',
      reject: '拒否',
      allowOnce: '1 回だけ許可',
      always: '常に許可',
    }

    const es = {
      auto: 'La aprobación automática está activa en esta conversación',
      chip: 'Aprobación automática: sí',
      chipTitle: 'Las aprobaciones posteriores de esta conversación se permiten automáticamente. Haz clic para volver a preguntar.',
      reject: 'Rechazar',
      allowOnce: 'Permitir una vez',
      always: 'Permitir siempre',
    }

    const fr = {
      auto: "L'approbation automatique est active pour cette conversation",
      chip: 'Approbation auto : oui',
      chipTitle: 'Les approbations suivantes de cette conversation sont autorisées automatiquement. Cliquez pour redemander.',
      reject: 'Rejeter',
      allowOnce: 'Autoriser une fois',
      always: 'Toujours autoriser',
    }

    const de = {
      auto: 'Automatische Genehmigung ist für diese Unterhaltung aktiv',
      chip: 'Auto-Genehmigung: an',
      chipTitle: 'Spätere Genehmigungen in dieser Unterhaltung werden automatisch erlaubt. Klicken, um wieder zu fragen.',
      reject: 'Ablehnen',
      allowOnce: 'Einmal zulassen',
      always: 'Immer zulassen',
    }

    const ru = {
      auto: 'В этом диалоге включено автоматическое одобрение',
      chip: 'Автоодобрение: вкл',
      chipTitle: 'Последующие одобрения в этом диалоге разрешаются автоматически. Нажмите, чтобы снова спрашивать.',
      reject: 'Отклонить',
      allowOnce: 'Разрешить один раз',
      always: 'Всегда разрешать',
    }

    const pt = {
      auto: 'A aprovação automática está ativa nesta conversa',
      chip: 'Aprovação automática: sim',
      chipTitle: 'As próximas aprovações desta conversa são permitidas automaticamente. Clique para voltar a perguntar.',
      reject: 'Rejeitar',
      allowOnce: 'Permitir uma vez',
      always: 'Sempre permitir',
    }

    const STORAGE_PREFIX = 'dsh.approvalAlways.'
    const listeners = new Set()

    function notify() {
      for (const listener of [...listeners]) {
        try { listener() } catch { /* a broken observer must not block the toggle */ }
      }
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }

    function flagKey(sessionId) {
      return STORAGE_PREFIX + String(sessionId)
    }

    function readFlag(sessionId) {
      if (sessionId === undefined || sessionId === null) return false
      try { return window.localStorage.getItem(flagKey(sessionId)) === '1' } catch { return false }
    }

    function writeFlag(sessionId, on) {
      if (sessionId === undefined || sessionId === null) return
      try {
        if (on) window.localStorage.setItem(flagKey(sessionId), '1')
        else window.localStorage.removeItem(flagKey(sessionId))
      } catch { /* storage unavailable: the choice still applies to this page */ }
      notify()
    }

    /** Cross-tab sync: another tab toggling the flag updates this one. */
    function watchStorage() {
      const onStorage = (event) => {
        if (typeof event.key === 'string' && event.key.startsWith(STORAGE_PREFIX)) notify()
      }
      window.addEventListener('storage', onStorage)
      return () => { window.removeEventListener('storage', onStorage) }
    }

    function useFlag(sessionId) {
      return React.useSyncExternalStore(
        subscribe,
        () => readFlag(sessionId),
        () => false,
      )
    }

    /** Minimal decision row, used only when the shared card cannot render. */
    function FallbackCard(props) {
      const button = (label, action, primary) => h('button', {
        type: 'button',
        onClick: () => { void Promise.resolve(action()).catch(() => {}) },
        style: {
          font: 'inherit',
          fontSize: '0.85em',
          padding: '5px 12px',
          borderRadius: 6,
          cursor: 'pointer',
          border: '1px solid currentColor',
          background: primary ? 'currentColor' : 'transparent',
          color: primary ? 'var(--dsw-alias-bg, #fff)' : 'inherit',
        },
      }, label)
      return h('div', { style: { padding: '12px 14px', display: 'grid', gap: 10 } },
        h('div', { style: { fontSize: '0.92em', lineHeight: 1.5 } }, props.title),
        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
          button(props.t('reject'), props.onReject, false),
          button(props.t('allowOnce'), props.onAllow, false),
          props.onAlways === undefined ? null : button(props.t('always'), props.onAlways, true)))
    }

    /** Keeps a crashing card from stranding the pending approval. */
    class CardBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }

      static getDerivedStateFromError() {
        return { failed: true }
      }

      componentDidCatch(error) {
        console.error('[approval-always] shared approval card failed to render', error)
      }

      render() {
        return this.state.failed ? this.props.fallback : this.props.children
      }
    }

    /** Composer takeover: the stock card, plus the session-scoped third choice. */
    function ApprovalPanel(props) {
      const matched = props.matched
      const approval = matched.approval
      const sessionId = matched.sessionId
      const auto = useFlag(sessionId)

      React.useEffect(() => {
        if (!auto) return
        if (!approval.answerable) return
        void Promise.resolve(approval.answer('allowed-once')).catch(() => {})
      }, [auto, approval])

      if (auto) {
        return h('div', {
          role: 'status',
          style: {
            padding: '10px 14px',
            font: 'inherit',
            fontSize: '0.9em',
            opacity: 0.75,
          },
        }, props.t('auto'))
      }

      const reason = approval.displayReason !== undefined && typeof props.resolveReason === 'function'
        ? props.resolveReason(approval.displayReason)
        : approval.reason
      const title = reason ?? (typeof props.tApproval === 'function'
        ? props.tApproval('escalation', { toolName: approval.toolName })
        : approval.toolName)
      const input = {
        requestKey: approval.key,
        title,
        canAnswer: () => approval.answerable,
        onAllow: () => approval.answer('allowed-once'),
        onReject: () => approval.answer('rejected'),
        onAlways: () => {
          writeFlag(sessionId, true)
          return approval.answer('allowed-once')
        },
      }
      if (approval.callId !== undefined) input.callId = approval.callId
      const fallback = h(FallbackCard, {
        title,
        t: props.t,
        onAllow: input.onAllow,
        onReject: input.onReject,
        onAlways: input.onAlways,
      })
      if (typeof props.renderFactorySlot !== 'function') return fallback
      let card
      try {
        card = props.renderFactorySlot('conversation.approval.card', input)
      } catch {
        return fallback
      }
      if (card === null || card === undefined) return fallback
      return h(CardBoundary, { fallback }, card)
    }

    /** Composer dock chip: the only way back once the session auto-allows. */
    function AutoApproveChip(props) {
      const sessionId = props.sessionId
      const on = useFlag(sessionId)
      if (!on) return null
      return h('button', {
        type: 'button',
        title: props.t('chipTitle'),
        'aria-label': props.t('chipTitle'),
        onClick: () => { writeFlag(sessionId, false) },
        style: {
          font: 'inherit',
          fontSize: '0.78em',
          lineHeight: 1.4,
          padding: '2px 8px',
          borderRadius: 999,
          border: '1px solid currentColor',
          background: 'transparent',
          color: 'inherit',
          opacity: 0.7,
          cursor: 'pointer',
        },
      }, props.t('chip'))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }),
          'approval-always: dictionaries',
        )
        ctx.effect(() => watchStorage(), 'approval-always: cross-tab sync')

        // Registered twice with extreme opposite priorities: chain entries are
        // priority-sorted and the first non-null selector wins, and the sort
        // direction is an implementation detail we do not want to bet on.
        for (const priority of [10000, -10000]) {
          ctx.slots.inject('conversation.composer', () => ctx.slots.register({
            name: 'conversation.composer',
            priority,
            locale: NS,
            select: (owner) => {
              const pending = owner.pendingInteraction
              const sessionId = owner.sessionId
              if (!pending || pending.kind !== 'approval' || sessionId === undefined) return null
              return { approval: pending, sessionId }
            },
            inject: () => ({
              resolveReason: (reason) => ctx.locale.resolveText(reason),
              tApproval: ctx.locale.bind('approval'),
            }),
          }, ApprovalPanel))
        }

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'approval-always',
          order: 40,
          locale: NS,
          inject: (sessionId) => ({ sessionId }),
        }, AutoApproveChip))
      },
    }
  },
})

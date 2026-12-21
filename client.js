/**
 * Session-scoped "always allow" for tool approval prompts.
 *
 * Two card generations are supported because the shared approval card changed:
 *
 *  - 0.2.x renders a third button when the caller passes `onAlways`.
 *  - 0.3.x renders a "Remember my choice" checkbox when the caller passes
 *    `remember: { onAllow, onReject }`; the two buttons stay.
 *
 * Both callbacks map onto the same conversation-scoped switch kept in this
 * module: allowing remembers "allow" for this session, rejecting remembers
 * "deny". From then on every approval request of the session is answered
 * automatically (allowed-once / rejected) until the chip clears the switch.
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
      autoAllow: '本对话已开启自动允许审批',
      autoDeny: '本对话已开启自动拒绝审批',
      chipAllow: '自动审批：允许',
      chipDeny: '自动审批：拒绝',
      chipTitleAllow: '本对话内后续审批会自动允许，点击恢复逐次询问',
      chipTitleDeny: '本对话内后续审批会自动拒绝，点击恢复逐次询问',
      remember: '记住我的选择',
      reject: '拒绝',
      allowOnce: '允许一次',
      always: '始终允许',
    }

    const en = {
      autoAllow: 'Automatic approval is on for this conversation',
      autoDeny: 'Automatic rejection is on for this conversation',
      chipAllow: 'Auto-approve: on',
      chipDeny: 'Auto-reject: on',
      chipTitleAllow: 'Later approvals in this conversation are allowed automatically. Click to ask again.',
      chipTitleDeny: 'Later approvals in this conversation are rejected automatically. Click to ask again.',
      remember: 'Remember my choice',
      reject: 'Reject',
      allowOnce: 'Allow once',
      always: 'Always allow',
    }

    const ja = {
      autoAllow: 'この会話では自動承認が有効です',
      autoDeny: 'この会話では自動拒否が有効です',
      chipAllow: '自動承認：オン',
      chipDeny: '自動拒否：オン',
      chipTitleAllow: 'この会話の以降の承認は自動で許可されます。クリックで都度確認に戻します。',
      chipTitleDeny: 'この会話の以降の承認は自動で拒否されます。クリックで都度確認に戻します。',
      remember: 'この選択を記憶する',
      reject: '拒否',
      allowOnce: '1 回だけ許可',
      always: '常に許可',
    }

    const es = {
      autoAllow: 'La aprobación automática está activa en esta conversación',
      autoDeny: 'El rechazo automático está activo en esta conversación',
      chipAllow: 'Aprobación automática: sí',
      chipDeny: 'Rechazo automático: sí',
      chipTitleAllow: 'Las aprobaciones posteriores de esta conversación se permiten automáticamente. Haz clic para volver a preguntar.',
      chipTitleDeny: 'Las aprobaciones posteriores de esta conversación se rechazan automáticamente. Haz clic para volver a preguntar.',
      remember: 'Recordar mi elección',
      reject: 'Rechazar',
      allowOnce: 'Permitir una vez',
      always: 'Permitir siempre',
    }

    const fr = {
      autoAllow: "L'approbation automatique est active pour cette conversation",
      autoDeny: 'Le refus automatique est actif pour cette conversation',
      chipAllow: 'Approbation auto : oui',
      chipDeny: 'Refus auto : oui',
      chipTitleAllow: 'Les approbations suivantes de cette conversation sont autorisées automatiquement. Cliquez pour redemander.',
      chipTitleDeny: 'Les approbations suivantes de cette conversation sont refusées automatiquement. Cliquez pour redemander.',
      remember: 'Mémoriser mon choix',
      reject: 'Rejeter',
      allowOnce: 'Autoriser une fois',
      always: 'Toujours autoriser',
    }

    const de = {
      autoAllow: 'Automatische Genehmigung ist für diese Unterhaltung aktiv',
      autoDeny: 'Automatische Ablehnung ist für diese Unterhaltung aktiv',
      chipAllow: 'Auto-Genehmigung: an',
      chipDeny: 'Auto-Ablehnung: an',
      chipTitleAllow: 'Spätere Genehmigungen in dieser Unterhaltung werden automatisch erlaubt. Klicken, um wieder zu fragen.',
      chipTitleDeny: 'Spätere Genehmigungen in dieser Unterhaltung werden automatisch abgelehnt. Klicken, um wieder zu fragen.',
      remember: 'Meine Auswahl merken',
      reject: 'Ablehnen',
      allowOnce: 'Einmal zulassen',
      always: 'Immer zulassen',
    }

    const ru = {
      autoAllow: 'В этом диалоге включено автоматическое одобрение',
      autoDeny: 'В этом диалоге включён автоматический отказ',
      chipAllow: 'Автоодобрение: вкл',
      chipDeny: 'Автоотказ: вкл',
      chipTitleAllow: 'Последующие одобрения в этом диалоге разрешаются автоматически. Нажмите, чтобы снова спрашивать.',
      chipTitleDeny: 'Последующие одобрения в этом диалоге отклоняются автоматически. Нажмите, чтобы снова спрашивать.',
      remember: 'Запомнить мой выбор',
      reject: 'Отклонить',
      allowOnce: 'Разрешить один раз',
      always: 'Всегда разрешать',
    }

    const pt = {
      autoAllow: 'A aprovação automática está ativa nesta conversa',
      autoDeny: 'A rejeição automática está ativa nesta conversa',
      chipAllow: 'Aprovação automática: sim',
      chipDeny: 'Rejeição automática: sim',
      chipTitleAllow: 'As próximas aprovações desta conversa são permitidas automaticamente. Clique para voltar a perguntar.',
      chipTitleDeny: 'As próximas aprovações desta conversa são rejeitadas automaticamente. Clique para voltar a perguntar.',
      remember: 'Lembrar minha escolha',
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

    /**
     * @returns {'allow' | 'deny' | null} the remembered decision for a session.
     *   '1' is the v1.0/1.1 flag: it always meant allow.
     */
    function readMode(sessionId) {
      if (sessionId === undefined || sessionId === null) return null
      try {
        const value = window.localStorage.getItem(flagKey(sessionId))
        if (value === 'deny') return 'deny'
        if (value === 'allow' || value === '1') return 'allow'
        return null
      } catch { return null }
    }

    function writeMode(sessionId, mode) {
      if (sessionId === undefined || sessionId === null) return
      try {
        if (mode === 'allow' || mode === 'deny') window.localStorage.setItem(flagKey(sessionId), mode)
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

    function useMode(sessionId) {
      return React.useSyncExternalStore(
        subscribe,
        () => readMode(sessionId),
        () => null,
      )
    }

    /** Minimal decision row, used only when the shared card cannot render. */
    function FallbackCard(props) {
      const [remembered, setRemembered] = React.useState(false)
      const remember = props.remember
      const allow = () => (remember !== undefined && remembered ? remember.onAllow() : props.onAllow())
      const reject = () => (remember !== undefined && remembered ? remember.onReject() : props.onReject())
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
        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
          remember === undefined ? null : h('label', { style: { display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: '0.85em' } },
            h('input', {
              type: 'checkbox',
              checked: remembered,
              onChange: (event) => { setRemembered(Boolean(event.target.checked)) },
            }),
            props.t('remember')),
          button(props.t('reject'), reject, false),
          button(props.t('allowOnce'), allow, true)))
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

    /** Composer takeover: the stock card, plus the session-scoped remember choice. */
    function ApprovalPanel(props) {
      const matched = props.matched
      const approval = matched.approval
      const sessionId = matched.sessionId
      const mode = useMode(sessionId)

      React.useEffect(() => {
        if (mode === null) return
        if (!approval.answerable) return
        void Promise.resolve(approval.answer(mode === 'allow' ? 'allowed-once' : 'rejected')).catch(() => {})
      }, [mode, approval])

      if (mode !== null) {
        return h('div', {
          role: 'status',
          style: {
            padding: '10px 14px',
            font: 'inherit',
            fontSize: '0.9em',
            opacity: 0.75,
          },
        }, props.t(mode === 'allow' ? 'autoAllow' : 'autoDeny'))
      }

      const reason = approval.displayReason !== undefined && typeof props.resolveReason === 'function'
        ? props.resolveReason(approval.displayReason)
        : approval.reason
      const title = reason ?? (typeof props.tApproval === 'function'
        ? props.tApproval('escalation', { toolName: approval.toolName })
        : approval.toolName)
      const allowOnce = () => approval.answer('allowed-once')
      const rejectOnce = () => approval.answer('rejected')
      const rememberAllow = () => {
        writeMode(sessionId, 'allow')
        return approval.answer('allowed-once')
      }
      const rememberReject = () => {
        writeMode(sessionId, 'deny')
        return approval.answer('rejected')
      }
      const input = {
        requestKey: approval.key,
        title,
        canAnswer: () => approval.answerable,
        onAllow: allowOnce,
        onReject: rejectOnce,
        // 0.2.x card: third button next to Reject / Allow once.
        onAlways: rememberAllow,
        // 0.3.x card: "Remember my choice" checkbox paired with both buttons.
        remember: { onAllow: rememberAllow, onReject: rememberReject },
      }
      if (approval.callId !== undefined) input.callId = approval.callId
      const fallback = h(FallbackCard, {
        title,
        t: props.t,
        onAllow: allowOnce,
        onReject: rejectOnce,
        remember: input.remember,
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

    /** Composer dock chip: the only way back once the session remembers a choice. */
    function AutoApproveChip(props) {
      const sessionId = props.sessionId
      const mode = useMode(sessionId)
      if (mode === null) return null
      const allow = mode === 'allow'
      return h('button', {
        type: 'button',
        title: props.t(allow ? 'chipTitleAllow' : 'chipTitleDeny'),
        'aria-label': props.t(allow ? 'chipTitleAllow' : 'chipTitleDeny'),
        onClick: () => { writeMode(sessionId, null) },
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
      }, props.t(allow ? 'chipAllow' : 'chipDeny'))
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

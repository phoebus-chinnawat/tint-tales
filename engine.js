// Only the host owns this mutable state. Send a separate view to each peer.
const emojis = new Set(['😂', '😍', '🤯', '👏', '🔥', '😭'])
const active = (state) => state.players.filter((p) => !p.observer)

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function clean(value, limit, label) {
  check(typeof value === 'string', label + 'ไม่ถูกต้อง')
  const text = value.normalize('NFC').trim()
  check(
    text && text.length <= limit && !/[\p{Cc}\p{Bidi_Control}]/u.test(text),
    label + 'ต้องมีความยาว 1–' + limit + ' ตัวอักษร',
  )
  return text
}

function clearRound() {
  return {
    giver: null,
    target: null,
    clues: [],
    guesses: {},
    ready: [],
    gains: {},
  }
}

function lobby(state) {
  Object.assign(state, clearRound(), {
    phase: 'lobby',
    round: 0,
    winners: [],
    reactions: [],
  })
  for (const p of state.players) p.score = 0
}

export function create(name, mode = 'quick') {
  check(mode === 'quick' || mode === 'duo', 'โหมดเกมไม่ถูกต้อง')
  const state = { mode, players: [], seq: 0 }
  lobby(state)
  join(state, 'host', name)
  return state
}

export function join(state, id, name, observer = false) {
  check(
    typeof id === 'string' &&
      id &&
      !(id in Object.prototype) &&
      !state.players.some((p) => p.id === id),
    'รหัสผู้เล่นไม่ถูกต้องหรือซ้ำ',
  )
  check(typeof observer === 'boolean', 'บทบาทไม่ถูกต้อง')
  check(observer || state.phase === 'lobby', 'เกมเริ่มแล้ว เข้าชมได้เท่านั้น')
  check(observer || active(state).length < 8, 'ผู้เล่นเต็มแล้ว')
  const display = clean(name, 20, 'ชื่อ')
  check(
    !state.players.some((p) => p.name.toLowerCase() === display.toLowerCase()),
    'ชื่อนี้มีคนใช้แล้ว',
  )
  state.players.push({ id, name: display, observer, score: 0 })
}

export function leave(state, id) {
  const index = state.players.findIndex((p) => p.id === id)
  check(index > 0, 'ไม่พบผู้เล่นหรือเจ้าของห้องต้องปิดห้อง')
  const [player] = state.players.splice(index, 1)
  state.reactions = state.reactions.filter((r) => r.id !== id)
  if (!player.observer && state.phase !== 'lobby') lobby(state)
}

function beginRound(state, players) {
  Object.assign(state, clearRound(), {
    phase: 'clue',
    giver: players[state.round].id,
    round: state.round + 1,
    target: Math.floor(Math.random() * 96),
  })
}

function distance(a, b) {
  return (
    Math.abs((a % 12) - (b % 12)) +
    Math.abs(Math.floor(a / 12) - Math.floor(b / 12))
  )
}

function reveal(state, players) {
  let bonus = 0
  for (const p of players) {
    if (p.id === state.giver) continue
    const best = Math.min(
      ...state.guesses[p.id].map((cell) => distance(cell, state.target)),
    )
    state.gains[p.id] = [5, 3, 1][best] ?? 0
    if (best <= 1) bonus += 2
  }
  state.gains[state.giver] = bonus
  for (const p of players) p.score += state.gains[p.id]
  state.phase = 'reveal'
}

export function act(state, id, action) {
  const actor = state.players.find((p) => p.id === id)
  check(actor && action && typeof action === 'object', 'ผู้ส่งหรือคำสั่งไม่ถูกต้อง')
  if (action.type === 'emoji') {
    check(emojis.has(action.text), 'อีโมจิไม่ถูกต้อง')
    state.reactions.push({ id, text: action.text, seq: ++state.seq })
    if (state.reactions.length > 12) state.reactions.shift()
    return
  }
  check(!actor.observer, 'ผู้ชมส่งได้เฉพาะอีโมจิ')
  const players = active(state)
  switch (action.type) {
    case 'reset':
      check(id === 'host', 'เฉพาะเจ้าของห้องเท่านั้น')
      return lobby(state)
    case 'start':
      check(id === 'host' && state.phase === 'lobby', 'เริ่มเกมไม่ได้')
      check(players.length >= 2, 'ต้องมีผู้เล่นอย่างน้อย 2 คน')
      return beginRound(state, players)
    case 'next': {
      check(id === 'host' && state.phase === 'reveal', 'ยังไปต่อไม่ได้')
      if (state.round < players.length) return beginRound(state, players)
      const top = Math.max(...players.map((p) => p.score))
      state.winners = players.filter((p) => p.score === top).map((p) => p.id)
      state.phase = 'end'
      return
    }
    case 'clue':
      check(state.phase === 'clue' && id === state.giver, 'ยังไม่ถึงตาคุณใบ้')
      state.clues.push(clean(action.text, 60, 'คำใบ้'))
      state.phase = 'guess'
      return
    case 'guess': {
      check(state.phase === 'guess' && id !== state.giver, 'ยังไม่ถึงตาคุณทาย')
      check(!state.ready.includes(id), 'คุณทายไปแล้ว')
      const cell = action.cell
      check(Number.isInteger(cell) && cell >= 0 && cell < 96, 'ช่องสีไม่ถูกต้อง')
      ;(state.guesses[id] ??= []).push(cell)
      state.ready.push(id)
      if (state.ready.length === players.length - 1) {
        if (state.mode === 'duo' && state.clues.length === 1) {
          state.ready = []
          state.phase = 'clue'
        } else reveal(state, players)
      }
      return
    }
    default:
      throw new Error('ไม่รู้จักคำสั่ง')
  }
}

export function view(state, id) {
  check(
    state.players.some((p) => p.id === id),
    'ไม่พบสมาชิกในห้อง',
  )
  const publicRound = state.phase === 'reveal' || state.phase === 'end'
  const own = state.guesses[id]
  return structuredClone({
    players: state.players,
    mode: state.mode,
    phase: state.phase,
    round: state.round,
    giver: state.giver,
    target: publicRound || id === state.giver ? state.target : null,
    clues: state.clues,
    guesses: publicRound ? state.guesses : own ? { [id]: own } : {},
    ready: state.ready,
    gains: state.gains,
    winners: state.winners,
    reactions: state.reactions,
  })
}

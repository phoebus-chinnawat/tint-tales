import test from 'node:test'
import assert from 'node:assert/strict'
import { create, join, leave, act, view } from './engine.js'

const start = (s) => act(s, 'host', { type: 'start' })
const next = (s) => act(s, 'host', { type: 'next' })
const clue = (s, text = 'ท้องฟ้า') => act(s, s.giver, { type: 'clue', text })
const guess = (s, id, cell) => act(s, id, { type: 'guess', cell })

function room(mode = 'quick') {
  const s = create('เอ', mode)
  join(s, 'watch', 'ผู้ชม', true)
  join(s, 'b', 'บี')
  join(s, 'c', 'ซี')
  start(s)
  return s
}

test('quick rotates in join order, awards boundaries, handles ties and resets', () => {
  const s = room()
  assert.equal(s.giver, 'host')
  s.target = 11
  clue(s)
  guess(s, 'b', 11)
  guess(s, 'c', 12) // Next row, opposite edge, never wraps
  assert.deepEqual(s.gains, { host: 2, b: 5, c: 0 })
  assert.throws(() => guess(s, 'b', 11))
  next(s)
  assert.equal(s.giver, 'b')
  s.target = 95
  clue(s)
  guess(s, 'host', 82) // diagonal
  guess(s, 'c', 83) // vertical
  assert.deepEqual(s.gains, { host: 1, b: 2, c: 3 })
  next(s)
  assert.equal(s.giver, 'c')
  s.target = 0
  clue(s)
  guess(s, 'host', 1)
  guess(s, 'b', 95)
  next(s)
  assert.equal(s.phase, 'end')
  assert.deepEqual(s.winners, ['b'])
  assert.deepEqual(
    s.players.map((p) => p.score),
    [6, 0, 7, 5],
  )
  assert.throws(() => next(s))
  act(s, 'host', { type: 'reset' })
  assert.equal(s.phase, 'lobby')
  assert.ok(s.players.every((p) => p.score === 0))
  start(s)
  for (const id of ['host', 'b', 'c']) {
    assert.equal(s.giver, id)
    clue(s)
    for (const p of s.players)
      if (!p.observer && p.id !== id) guess(s, p.id, s.target)
    next(s)
  }
  assert.deepEqual(s.winners, ['host', 'b', 'c'])
})

test('duo conceals guesses until both waves end and scores the closest only once', () => {
  const s = room('duo')
  s.target = 0
  assert.equal(view(s, 'host').target, 0)
  clue(s)
  guess(s, 'b', 0)
  assert.throws(() => guess(s, 'b', 2))
  assert.deepEqual(view(s, 'b').guesses, { b: [0] })
  assert.deepEqual(view(s, 'host').guesses, {})
  for (const id of ['watch', 'c']) {
    const snapshot = view(s, id)
    assert.equal(snapshot.target, null)
    assert.deepEqual(snapshot.guesses, {})
    assert.deepEqual(snapshot.ready, ['b'])
    snapshot.players[0].score = 99
    assert.equal(s.players[0].score, 0)
  }
  guess(s, 'c', 11)
  assert.equal(s.phase, 'clue')
  assert.deepEqual(s.ready, [])
  assert.deepEqual(s.gains, {})
  clue(s, 'ทะเล')
  guess(s, 'c', 1)
  assert.deepEqual(view(s, 'b').guesses, { b: [0] })
  guess(s, 'b', 0)
  assert.deepEqual(s.gains, { host: 4, b: 5, c: 3 })
  assert.deepEqual(view(s, 'watch').guesses, { b: [0, 0], c: [11, 1] })
  assert.equal(view(s, 'watch').target, 0)
})

test('invalid inputs, role and phase checks do not advance state', () => {
  const s = room()
  assert.throws(() => join(s, 'd', 'ดี'))
  assert.throws(() => view(s, 'unknown'))
  assert.throws(() => start(s))
  assert.throws(() => next(s))
  for (const id of ['watch', 'b', 'unknown']) {
    for (const type of ['start', 'clue', 'next', 'reset'])
      assert.throws(() => act(s, id, { type, text: 'x' }))
  }
  for (const text of [null, {}, ' ', 'a'.repeat(61)])
    assert.throws(() => clue(s, text))
  assert.deepEqual(s.clues, [])
  clue(s)
  for (const id of ['watch', 'host']) assert.throws(() => guess(s, id, 4))
  for (const cell of [-1, 96, 1.1, NaN, '0', null])
    assert.throws(() => guess(s, 'b', cell))
  assert.deepEqual(s.ready, [])
  assert.deepEqual(s.guesses, {})
})

test('observer presence and reactions never count as turns', () => {
  const s = room()
  join(s, 'later', 'ผู้ชมสอง', true)
  assert.throws(() => act(s, 'watch', { type: 'emoji', text: 'x' }))
  for (let i = 0; i < 15; i++) act(s, 'watch', { type: 'emoji', text: '🔥' })
  assert.equal(s.reactions.length, 12)
  assert.deepEqual(s.reactions.at(-1), { id: 'watch', text: '🔥', seq: 15 })
  leave(s, 'watch')
  assert.equal(s.phase, 'clue')
  clue(s)
  guess(s, 'b', 0)
  leave(s, 'c')
  assert.equal(s.phase, 'lobby')
  assert.equal(s.target, null)
  assert.deepEqual(s.guesses, {})
  start(s)
  clue(s)
  guess(s, 'b', 0)
  assert.equal(s.phase, 'reveal')
})

test('lobby requires 2–8 active players, unique IDs and names', () => {
  assert.throws(() => create('A', 'slow'))
  assert.throws(() => create('  '))
  const s = create('A')
  join(s, 'spectator', 'Viewer', true)
  assert.throws(() => start(s))
  assert.throws(() => join(s, 'host', 'B'))
  assert.throws(() => join(s, '__proto__', 'B'))
  assert.throws(() => join(s, 'b', ' a '))
  for (let i = 1; i <= 7; i++) join(s, String(i), 'Player ' + i)
  assert.throws(() => join(s, 'extra', 'extra'))
  start(s)
  assert.ok(Number.isInteger(s.target) && s.target >= 0 && s.target <= 95)
})

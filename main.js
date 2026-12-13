import '@fontsource/mitr/400.css'
import '@fontsource/mitr/500.css'
import '@fontsource/nunito/latin-900.css'
import {
  createIcons,
  Palette,
  Music,
  Volume2,
  VolumeX,
  BookOpen,
  Plus,
  LogIn,
  Users,
  Eye,
  Zap,
  Layers,
  ArrowRight,
  Copy,
  LogOut,
  Crown,
  Check,
  Music2,
  Trophy,
  Paintbrush,
  UserRound,
  KeyRound,
} from 'lucide'
import { connect } from './network'
import * as audio from './sound'
import pals from './pals.svg'
import './style.css'

const $ = (s) => document.querySelector(s)
const icon = (n) => '<i data-lucide="' + n + '"></i>'
const icons = () =>
  createIcons({
    icons: {
      Palette,
      Music,
      Volume2,
      VolumeX,
      BookOpen,
      Plus,
      LogIn,
      Users,
      Eye,
      Zap,
      Layers,
      ArrowRight,
      Copy,
      LogOut,
      Crown,
      Check,
      Music2,
      Trophy,
      Paintbrush,
      UserRound,
      KeyRound,
    },
  })
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const invite = new URLSearchParams(location.search).get('room') || ''
let joining = !!invite,
  mode = 'quick',
  session,
  s,
  id,
  code,
  selected = null,
  busy = false,
  timer
const colors = Array.from(
  { length: 96 },
  (_, i) =>
    'hsl(' +
    (((i % 12) * 30 + 348) % 360) +
    ' 79% ' +
    (90 - 9 * Math.floor(i / 12)) +
    '%)',
)
const coord = (i) => 'ABCDEFGH'[Math.floor(i / 12)] + ((i % 12) + 1)
const nameOf = (k) => esc(s.players.find((p) => p.id === k)?.name || '')
function toast(t) {
  $('output').textContent = t
  clearTimeout(timer)
  timer = setTimeout(() => ($('output').textContent = ''), 3200)
}
$('#app').innerHTML =
  `<header><span class="logo">${icon('palette')} Tint Tales</span><nav><button data-do="rules">${icon('book-open')} วิธีเล่น</button><button aria-label="เพลง" data-do="music"></button><button aria-label="เอฟเฟกต์เสียง" data-do="effects"></button></nav></header><main></main>`
function audioButtons() {
  for (const key of ['music', 'effects']) {
    const b = $('[data-do=' + key + ']')
    b.innerHTML = icon(
      key === 'music' ? 'music-2' : audio.effects ? 'volume-2' : 'volume-x',
    )
    b.setAttribute('aria-pressed', audio[key])
  }
  icons()
}
audioButtons()
function home() {
  $('main').innerHTML = `<section class="home"><article>
 <div class="badge">${icon('users')} 2–8 PLAYERS <b>✦</b> ONLINE PARTY GAME</div>
 <h1>Tint <em>Tales</em></h1>
 <h2>ใบ้ให้โดน ทายให้ตรงสี!</h2>
 <img src="${pals}" alt="ดอกไม้ ดาวถือพู่กัน และหยดสีเล่นด้วยกัน">
 </article>
 <form class="panel" id="entry">
 <div class="tabs"><button type="button" data-do="create">${icon('plus')} สร้างห้อง</button><button type="button" data-do="join">${icon('log-in')} เข้าร่วมห้อง</button></div>
 <label>${icon('user-round')} ชื่อเล่นของคุณ<input name="nickname" required maxlength="20" placeholder="ใส่ชื่อเล่น" autocomplete="off" value="${esc(sessionStorage.nickname || '')}"></label>
 <div id="modes"><strong>เลือกโหมดเกม</strong>
 ${[
   ['quick', 'zap', 'รอบไว', 'ใบ้ 1 ครั้ง • ทาย 1 ครั้ง'],
   ['duo', 'layers', 'สองจังหวะ', 'ใบ้ 2 ครั้ง • นับครั้งที่ดีที่สุด'],
 ]
   .map(
     ([k, i, t, d]) =>
       `<button type="button" class="option" data-do="${k}"><span>${icon(i)}</span><div>${t}<small>${d}</small></div><b></b></button>`,
   )
   .join('')}</div>
 <div id="invite"><label>${icon('key-round')} รหัสห้อง<input name="code" maxlength="6" placeholder="ABC123" value="${esc(invite)}"></label><label class="watch"><input type="checkbox" name="observer">${icon('eye')} เข้าชมอย่างเดียว</label></div>
 <button class="primary"></button></form></section>`
  tabs()
  icons()
}
function tabs() {
  $('#modes').hidden = joining
  $('#invite').hidden = !joining
  $('[name=code]').required = joining
  for (const k of ['join', 'create', 'quick', 'duo'])
    $('[data-do=' + k + ']').classList.toggle(
      'active',
      k === mode || k === (joining ? 'join' : 'create'),
    )
  $('#entry .primary').innerHTML =
    (busy ? 'กำลังเชื่อมต่อ…' : joining ? 'เข้าร่วมห้อง' : 'สร้างห้องเล่น') +
    icon('arrow-right')
  $('#entry .primary').disabled = busy
  icons()
}
home()
function update(next, who, key) {
  const changed = s?.round !== next.round || s?.phase !== next.phase
  if (changed) {
    selected = null
    audio.play(next.phase)
  }
  if (next.ready.includes(who)) selected = null
  const reaction = next.reactions.at(-1)
  if (s && reaction && reaction.seq !== s.reactions.at(-1)?.seq) {
    audio.play('emoji')
    toast(
      (next.players.find((p) => p.id === reaction.id)?.name || '') +
        '  ' +
        reaction.text,
    )
  }
  if (
    next.phase === 'lobby' &&
    s &&
    s.phase !== 'lobby' &&
    s.players.length > next.players.length
  )
    toast('ผู้เล่นออกจากเกม กลับมารอที่ล็อบบี้')
  s = next
  id = who
  code = key
  busy = false
  render()
}
const action = (k, t) =>
  `<button class="primary" data-do="${k}">${t} ${icon('arrow-right')}</button>`
function render() {
  const entry = $('#clue input'),
    draft = entry?.value,
    focus = entry && document.activeElement === entry,
    caret = entry?.selectionStart
  const host = id === 'host',
    me = s.players.find((p) => p.id === id)
  const players = s.players.filter((p) => !p.observer),
    watchers = s.players.length - players.length
  const { phase, giver, round, ready, clues, target } = s
  const guessing =
    phase === 'guess' && !me.observer && id !== giver && !ready.includes(id)
  const result = phase === 'reveal'
  const lobby = phase === 'lobby'
  let center = ''
  if (lobby)
    center = `<img class="small" src="${pals}" alt=""><h2>รอเพื่อนเข้าห้อง</h2><p>ส่งรหัสห้องหรือลิงก์ให้เพื่อนมาเล่นด้วยกัน</p><button class="code" data-do="copy"><b>${code}</b> ${icon('copy')} คัดลอกลิงก์</button>
 ${host ? action('start', players.length < 2 ? 'รอผู้เล่นอย่างน้อย 2 คน' : 'เริ่มเกม') : 'รอเจ้าของห้องเริ่มเกม'}`
  else if (phase === 'end')
    center = `<img class="small" src="${pals}" alt=""><h2>${icon('trophy')} ผู้ชนะ${s.winners.length > 1 ? 'ร่วม' : ''}</h2><h2 class="winner">${s.winners.map(nameOf).join(' • ')}</h2>${host ? action('reset', 'กลับล็อบบี้') : 'รอเจ้าของห้องเริ่มเกมใหม่'}`
  else
    center = `<strong>รอบ ${round}/${players.length} · ${nameOf(giver)} เป็นคนใบ้</strong>
 <h2>${result ? 'เฉลยสี ' + coord(target) : clues.length ? '“' + clues.map(esc).join('” → “') + '”' : 'สีนี้ทำให้นึกถึงอะไร?'}</h2>
 ${phase === 'clue' ? (id === giver ? `<form id="clue"><input aria-label="คำใบ้" required maxlength="60" placeholder="คำใบ้ที่ ${clues.length + 1} ห้ามบอกพิกัด"><button class="primary">ส่งคำใบ้</button></form>` : 'กำลังรอคำใบ้ที่ ' + (clues.length + 1)) : phase === 'guess' ? (guessing ? 'เลือกสีที่ตรงกับคำใบ้' : `ทายแล้ว ${ready.length}/${players.length - 1} คน`) : '★ สีเป้าหมาย · คะแนนรอบนี้ / รวม'}
 <div class="board">${colors.map((c, i) => `<button aria-label="${coord(i)}" data-cell="${i}" style="background:${c}" ${guessing ? '' : 'disabled'} class="${selected === i ? 'picked' : ''}">${target === i ? '★' : s.guesses[id]?.includes(i) ? '●' : ''}</button>`).join('')}</div>
 ${guessing ? action('guess', selected === null ? 'เลือกสีก่อนทาย' : 'ยืนยันทาย ' + coord(selected)) : result && host ? action('next', round === players.length ? 'ดูผู้ชนะ' : 'รอบถัดไป') : ''}`
  $('main').innerHTML =
    `<div class="roomtop"><strong>ห้อง ${code} · ${s.mode === 'quick' ? 'รอบไว' : 'สองจังหวะ'} ${me.observer ? '· ผู้ชม' : ''}</strong><button data-do="leave">${icon('log-out')} ออก</button></div>
 <section class="room"><div class="panel stage">${center}</div><aside class="panel">
 <strong>${icon('users')} ผู้เล่น ${players.length}/8</strong>
 ${players
   .sort((a, b) => b.score - a.score)
   .map(
     (p) =>
       `<div class="person"><span>${p.id === 'host' ? icon('crown') : ''}${nameOf(p.id)}${p.id === id ? ' (คุณ)' : ''}${p.id === giver ? icon('paintbrush') : ready.includes(p.id) ? icon('check') : ''}<small>${result && s.guesses[p.id] ? s.guesses[p.id].map(coord).join(' · ') : ''}</small></span><b>${result ? '+' + s.gains[p.id] + ' / ' : ''}${p.score}</b></div>`,
   )
   .join('')}
 <p>${icon('eye')} ผู้ชม ${watchers} คน</p><div class="emojis">${['😂', '😍', '🤯', '👏', '🔥', '😭'].map((t) => `<button data-do="emoji">${t}</button>`).join('')}</div>
 <div class="history">${s.reactions
   .slice(-3)
   .map((r) => nameOf(r.id) + ' ' + r.text)
   .join('<br>')}</div></aside></section>`
  if ($('#clue input') && draft !== undefined) {
    $('#clue input').value = draft
    if (focus) {
      $('#clue input').focus()
      $('#clue input').setSelectionRange(caret, caret)
    }
  }
  if (guessing) $('[data-do=guess]').disabled = selected === null
  if (lobby && host) $('[data-do=start]').disabled = players.length < 2
  icons()
}
function exit(reason) {
  session?.stop()
  s = null
  busy = false
  home()
  if (reason) toast(reason)
}
document.addEventListener('submit', (e) => {
  e.preventDefault()
  if (e.target.id === 'clue')
    return session.send({ type: 'clue', text: $('#clue input').value })
  if (busy) return
  const fields = new FormData(e.target),
    name = fields.get('nickname').trim(),
    key = joining ? fields.get('code').trim().toUpperCase() : ''
  if (!name) return toast('กรุณาใส่ชื่อเล่น')
  if (joining && !/^[A-Z2-9]{6}$/.test(key))
    return toast('ตรวจรหัสห้อง 6 ตัวอีกครั้ง')
  sessionStorage.nickname = name
  busy = true
  tabs()
  try {
    session = connect(
      { name, mode, code: key, observer: fields.has('observer') },
      update,
      exit,
      toast,
    )
  } catch (err) {
    busy = false
    tabs()
    toast(err.message)
  }
})
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const k = b.dataset.do
  if (k === 'music' || k === 'effects') {
    audio.toggle(k)
    audioButtons()
    return
  }
  audio.play()
  if (k === 'rules') {
    $('dialog').innerHTML =
      '<h2>วิธีเล่น Tint Tales</h2><p>1. ผลัดกันเป็นคนใบ้คนละ 1 รอบ ดาวบอกสีลับให้คนใบ้เห็นเท่านั้น ใบ้ด้วยสิ่งที่นึกถึง เช่น “แตงโม” ห้ามบอกพิกัดหรือรหัสสี</p><p>2. ทุกคนที่ทายเลือกสีพร้อมกัน เลือกซ้ำกันได้ โหมดสองจังหวะให้ใบ้และทายอีกครั้ง แล้วใช้ผลที่ดีที่สุด</p><p>3. ตรงสีได้ 5 แต้ม ห่าง 1 หรือ 2 ช่องได้ 3 หรือ 1 แต้ม นับแนวนอนบวกแนวตั้ง คนใบ้ได้ 2 แต้มต่อคนที่ห่างไม่เกิน 1 ช่อง</p><p>คะแนนรวมสูงสุดชนะ เสมอชนะร่วมกัน ผู้ชมส่งอีโมจิได้ตลอดเกม</p><button class="primary" data-do="close">เข้าใจแล้ว</button>'
    return $('dialog').showModal()
  }
  if (k === 'close') return $('dialog').close()
  if (busy) return
  if (['create', 'join'].includes(k)) {
    joining = k === 'join'
    return tabs()
  }
  if (['quick', 'duo'].includes(k)) {
    mode = k
    return tabs()
  }
  if (k === 'leave') {
    if (
      confirm(
        id === 'host'
          ? 'ปิดห้องสำหรับทุกคน?'
          : s.phase === 'lobby' || s.players.find((p) => p.id === id).observer
            ? 'ออกจากห้อง?'
            : 'ออกแล้วเกมจะกลับล็อบบี้สำหรับทุกคน ยืนยันไหม?',
      )
    )
      exit()
    return
  }
  if (k === 'copy') {
    const url = new URL(location.pathname, location.origin)
    url.searchParams.set('room', code)
    try {
      await navigator.clipboard.writeText(url.href)
      toast('คัดลอกลิงก์แล้ว')
    } catch {
      prompt('ลิงก์ห้อง', url.href)
    }
    return
  }
  if (b.dataset.cell !== undefined) {
    selected = Number(b.dataset.cell)
    render()
    return
  }
  if (k === 'emoji') session.send({ type: k, text: b.textContent })
  if (k === 'guess') session.send({ type: k, cell: selected })
  if (['start', 'next', 'reset'].includes(k)) session.send({ type: k })
})

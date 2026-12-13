import Peer from 'peerjs'
import { create, join, leave, act, view } from './engine.js'

export function connect({ name, mode, code, observer }, update, fail, warn) {
  const host = !code
  code ||= Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
  ).join('')
  const config = import.meta.env.VITE_PEER_HOST
    ? {
        host: import.meta.env.VITE_PEER_HOST,
        port: Number(import.meta.env.VITE_PEER_PORT || 9000),
        path: '/peerjs',
        secure: location.protocol === 'https:',
      }
    : {}
  const room = 'tint-v1-' + code
  const state = host ? create(name, mode) : null
  const peer = new Peer(host ? room : undefined, config)
  const clients = new Map()
  let channel,
    closed = false,
    connected = false
  const timer = setTimeout(
    () => stop('เชื่อมต่อไม่สำเร็จ ลองตรวจรหัสห้องและเครือข่าย'),
    15000,
  )
  function stop(reason) {
    if (closed) return
    closed = true
    clearTimeout(timer)
    peer.destroy()
    if (reason) fail(reason)
  }
  const publish = (v, id) => {
    if (closed) return
    connected = true
    clearTimeout(timer)
    update(v, id, code)
  }
  function sync() {
    publish(view(state, 'host'), 'host')
    for (const [id, c] of clients)
      if (c.open) c.send({ snapshot: view(state, id) })
  }
  peer.on('error', (e) => {
    if (host && connected && ['peer-unavailable', 'webrtc'].includes(e.type))
      return warn('ผู้ร่วมเล่นเชื่อมต่อไม่สำเร็จ')
    stop(
      e.type === 'peer-unavailable'
        ? 'ไม่พบห้องนี้ กรุณาตรวจรหัสอีกครั้ง'
        : 'เชื่อมต่อ PeerJS ไม่สำเร็จ ลองอีกครั้ง',
    )
  })
  peer.on('disconnected', () => {
    if (!closed) peer.reconnect()
  })
  peer.on('connection', (c) => {
    if (!host) {
      c.close()
      return
    }
    const id = c.peer
    const remove = () => {
      if (closed || clients.get(id) !== c) return
      clients.delete(id)
      leave(state, id)
      sync()
    }
    c.on('close', remove)
    c.on('error', remove)
    c.on('data', (a) => {
      if (closed) return
      const member = clients.get(id) === c
      try {
        if (!member) {
          if (a?.type !== 'join' || clients.has(id)) throw Error('เข้าห้องไม่ได้')
          join(state, id, a.name, a.observer === true)
          clients.set(id, c)
        } else act(state, id, a)
        sync()
      } catch (e) {
        if (c.open) c.send({ error: e.message, fatal: !member })
      }
    })
  })
  peer.on('open', (id) => {
    if (host) return sync()
    channel = peer.connect(room, { reliable: true })
    channel.on('open', () => channel.send({ type: 'join', name, observer }))
    channel.on('data', (m) =>
      m.error ? (m.fatal ? stop : warn)(m.error) : publish(m.snapshot, id),
    )
    channel.on('close', () => stop('ห้องปิดหรือการเชื่อมต่อขาดหาย'))
    channel.on('error', () => stop('ติดต่อเจ้าของห้องไม่ได้'))
  })
  return {
    stop,
    send(a) {
      if (!host) return channel?.send(a)
      try {
        act(state, 'host', a)
        sync()
      } catch (e) {
        warn(e.message)
      }
    },
  }
}

let ctx, loop
export let music = false,
  effects = true
function note(n, d = 0.18, volume = 0.045) {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime
  o.frequency.value = 440 * 2 ** ((n - 69) / 12)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(volume, t + 0.016)
  g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(g).connect(ctx.destination)
  o.start()
  o.stop(t + d)
}
export function play(kind) {
  if (!effects || !window.AudioContext) return
  const notes = {
    end: [60, 64, 67, 72, 76, 79],
    reveal: [67, 72, 76],
    emoji: [79, 83],
  }[kind] || [72]
  notes.forEach((n, i) => setTimeout(() => note(n), 90 * i))
}
export function toggle(type) {
  if (type === 'effects') {
    effects = !effects
    play()
    return
  }
  music = !music
  clearInterval(loop)
  if (!music) return
  let i = 0
  const beat = () => {
    const chord = [
      [48, 55, 64, 67],
      [45, 52, 60, 64],
      [41, 48, 57, 60],
      [43, 50, 59, 62],
    ][Math.floor(i / 8) % 4]
    note(chord[[0, 2, 1, 3, 0, 1, 3, 2][i % 8]], 0.7, 0.026)
    if (i % 4 === 0) note(chord[2] + 12, 1, 0.012)
    i++
  }
  beat()
  loop = setInterval(beat, 275)
}

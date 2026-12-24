let ctx = null
const contexte = () => {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
const note = (f, debut, duree, volume) => {
  const c = contexte()
  const o = c.createOscillator()
  const g = c.createGain()
  const t = c.currentTime + debut
  o.connect(g)
  g.connect(c.destination)
  o.frequency.value = f
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(volume, t + 0.03)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree)
  o.start(t)
  o.stop(t + duree + 0.05)
}
const sur = (f) => { try { f() } catch { /* audio indisponible */ } }

export const bip = (aigu) => sur(() => note(aigu ? 1040 : 760, 0, 0.18, 0.12))
/* Trois notes descendantes : reconnaissable de loin, sans être agressif. */
export const carillon = () => sur(() => [[880, 0], [660, 0.18], [440, 0.36]].forEach(([f, t]) => note(f, t, 0.55, 0.2)))
export const cloche = () => sur(() => [[784, 0], [1175, 0], [1568, 0.02]].forEach(([f, t]) => note(f, t, 1.4, 0.13)))

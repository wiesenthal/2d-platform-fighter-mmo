let ctx = globalThis.fighterAudio
let beat = 0
let next = 0
const notes = [
  0, 7, 12, 14, 15, 14, 12, 7, -2, 5, 10, 12, 14, 12, 10, 5, -4, 3, 8, 10, 12, 10, 8, 3, -5, 2, 7, 9, 10, 9,
  7, 2,
]
export const settings = {
  sound: localStorage.getItem('sound') !== '0',
  hitboxes: localStorage.getItem('hitboxes') === '1',
  shake: localStorage.getItem('shake') !== '0',
  music: localStorage.getItem('music') === '1',
}
export function wake() {
  if (!settings.sound || !window.AudioContext) return
  ctx ??= globalThis.fighterAudio = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
function tone(hz, end, duration, volume, type = 'triangle', when = 0) {
  if (!ctx || !settings.sound || document.hidden) return
  const t = ctx.currentTime + when
  const wave = ctx.createOscillator()
  const gain = ctx.createGain()
  wave.type = type
  wave.frequency.setValueAtTime(hz, t)
  wave.frequency.exponentialRampToValueAtTime(end, t + duration)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  wave.connect(gain).connect(ctx.destination)
  wave.start(t)
  wave.stop(t + duration)
}
export function sound(type) {
  if (type === 'combo') {
    tone(565, 1128, 0.102, 0.04, 'triangle')
  } else if (type === 'upTilt' || type === 'upAir') {
    tone(164, 868, 0.126, 0.08, 'triangle')
    tone(308, 1020, 0.102, 0.038, 'sawtooth', 0.03)
  } else if (['forwardAir', 'backAir', 'tilt', 'dashAttack', 'aerial'].includes(type)) {
    tone(type === 'backAir' ? 825 : 573, 69, 0.14, 0.065, 'sawtooth')
    tone(155, 55, 0.113, 0.11, 'triangle', 0.03)
  } else if (type === 'sweep' || type === 'dive') {
    tone(310, 38, 0.16, 0.115, 'triangle')
    tone(160, 35, 0.12, 0.034, 'square', 0.035)
  } else if (type === 'power' || type === 'burst') {
    tone(123, 26, 0.34, 0.25, 'sine')
    tone(844, 49, 0.19, 0.087, 'sawtooth')
    tone(210, 25, 0.33, 0.16, 'triangle', 0.07)
  } else if (type === 'parry') {
    tone(1235, 997, 0.31, 0.18)
    tone(1865, 1760, 0.26, 0.09, 'sine', 0.04)
  } else if (type === 'side' || type === 'rise' || type === 'low') {
    tone(type === 'low' ? 380 : 142, type === 'low' ? 35 : 840, 0.18, 0.09, 'sawtooth')
    tone(715, 95, 0.23, 0.085, 'triangle', 0.06)
  } else if (type === 'hit') {
    tone(141, 35, 0.21, 0.19, 'sine')
    tone(238, 45, 0.098, 0.043, 'square')
  } else if (type === 'jump') tone(278, 666, 0.19, 0.068)
  else if (type === 'swing') tone(473, 74, 0.115, 0.061, 'sawtooth')
  else if (type === 'dash') tone(658, 134, 0.155, 0.05)
  else if (type === 'level' || type === 'swap' || type === 'ko') {
    const arp =
      type === 'level' ? [392, 494, 587, 784, 988] : type === 'swap' ? [330, 493, 660] : [622, 466, 233, 116]
    arp.forEach((n, i) => tone(n, n, 0.27, 0.055, 'square', i * 0.064))
  } else tone(658, 941, 0.109, 0.044)
}
clearInterval(globalThis.fighterMusic)
globalThis.fighterMusic = setInterval(() => {
  if (!ctx || !settings.music || !settings.sound || document.hidden) return
  next = Math.max(next, ctx.currentTime)
  while (next < ctx.currentTime + 0.12) {
    const n = 220 * 2 ** (notes[beat] / 12)
    const t = next - ctx.currentTime
    if (beat % 4 !== 3) tone(n, n * 0.998, 0.57, 0.033, 'triangle', t)
    if (beat % 8 === 0) tone(n / 2, n / 2, 2.2, 0.046, 'sine', t)
    if (beat % 8 === 4) tone(n * 2, n * 2, 0.95, 0.016, 'sine', t)
    beat = (beat + 1) % notes.length
    next += 0.245
  }
}, 70)

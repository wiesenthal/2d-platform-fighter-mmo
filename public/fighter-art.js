// A small jointed pixel rig, rendered once per pose. Each fighter has a
// different silhouette, materials and equipment. The feet are the origin.
const sheets = new Map()
// prettier-ignore
const palettes=[
 ['#532556','#9d3c64','#ee8551','#ffd065','#6b325c','#c5444f','#f47839'],
 ['#532434','#af5741','#ed9d69','#ffe0a2','#293653','#516787','#c2dfed'],
 ['#103546','#196554','#40b880','#9cebab','#20455a','#266e75','#62cbbe'],
 ['#642c5e','#bc6782','#ffad93','#ffe1b7','#3e214c','#8a398d','#ff72c8'],
 ['#472436','#944737','#d87953','#ffbe77','#163e40','#247452','#a1ce5b'],
 ['#3d244a','#624589','#9675bc','#d5b2e3','#374241','#539243','#afce55'],
 ['#243458','#4061a1','#77c6f4','#e0faff','#43315b','#a45468','#ffad45'],
 ['#572738','#aa5843','#e9a36d','#ffe4aa','#981e41','#ea3843','#ff8354'],
]
const ink = '#1e1229',
  midnight = '#2d203e',
  gold = '#ffc354',
  honey = '#ab542c',
  ice = '#b8faff',
  pearl = '#fff5c8'
// prettier-ignore
const poses={
 // shoulder shift, crouch, front hand, rear hand, front foot, rear foot
 idle:[0,0,29,48,-23,38,17,4,-18,4],
 wind:[-8,-5,10,47,-38,63,24,4,-19,4],
 guard:[-1,-7,23,69,8,50,21,4,-17,4],
 strike:[11,-8,66,52,3,45,30,4,-25,4],
 low:[9,-19,48,22,-20,32,24,4,-28,4],
 upper:[4,0,23,104,-15,48,18,4,-19,4],
 kick:[-10,-7,18,65,-33,41,61,46,-13,4],
 reverse:[-4,-4,-58,55,19,41,-19,4,18,4],
 air:[0,2,26,65,-26,49,19,26,-14,6],
 evade:[-3,-4,22,75,-18,71,19,24,-6,22],
 plunge:[6,-5,22,14,-28,73,8,4,-21,24],
 reel:[-12,-4,16,60,-39,40,25,10,-12,4],
 run:[12,-8,23,51,-27,45,18,4,-27,13]
}
// Side specials have independent windup, contact, follow-through and exit
// joint positions. Keep interpolation in actor space, before rasterizing.
// prettier-ignore
const sidePoses = [
  // Shoulder back, pitch the crown and open the off hand for the return.
  [[-11,-13,-41,64,22,36,19,4,-28,4],[14,-8,55,46,-26,59,32,4,-24,4],[12,-5,48,65,-24,50,30,4,-21,4],[4,0,32,68,-19,42,17,4,-20,4]],
  // Grip the hilt low with both hands and finish above the lead shoulder.
  [[-14,-16,-31,32,-21,32,30,4,-23,4],[9,-15,36,29,23,31,35,4,-23,4],[15,-6,55,59,31,52,38,4,-21,4],[7,-1,34,93,14,78,27,4,-16,6]],
  // Lower under the victim, lift them onto the shell, roll the weight back.
  [[6,-15,28,34,15,20,20,4,-25,4],[16,-12,61,47,40,42,24,4,-18,4],[2,0,-16,102,36,99,31,4,-23,4],[-17,-10,-52,60,-35,52,25,8,-24,4]],
  // A sliding kick uses the lead foot. Raise the trailing knee on the way out.
  [[-10,-20,24,42,-26,27,30,4,-22,6],[-15,-21,7,42,-37,18,67,12,-12,4],[-12,-7,18,65,-41,55,57,45,3,5],[-5,0,34,69,-15,41,21,51,-20,12]],
  // Hook, pull hand-over-hand and bring both feet forward.
  [[-8,-8,16,58,-25,60,17,4,-25,4],[12,-7,50,59,3,48,26,4,-25,4],[9,0,33,67,11,48,43,26,7,13],[-3,1,-1,60,-25,55,36,13,14,23]],
  // Sink, raise both hands, bring them down together, stay planted.
  [[-9,0,-22,99,18,96,31,4,-28,4],[-6,0,12,101,-10,93,33,4,-27,4],[14,-19,55,18,33,17,28,4,-32,4],[7,-20,41,14,25,12,28,4,-30,4]],
  // Open two coils around the field.
  [[-7,-7,10,57,4,34,17,4,-18,4],[5,-5,43,74,36,23,17,4,-18,4],[-5,0,31,86,40,18,17,4,-18,4],[-8,-4,13,64,16,42,17,4,-18,4]],
  // Crouch, change edges, slide out on the front skate.
  [[22,-22,10,23,-33,42,35,6,-13,6],[25,-16,51,36,-36,46,25,4,-51,10],[18,-12,18,37,-50,49,47,5,-21,4],[8,-10,39,41,-17,46,32,4,-30,4]],
]
export function sideJoints(k, step) {
  const marks = [0, 3, 4, 8, 12, 16]
  const cues = [poses.idle, ...sidePoses[k], poses.idle]
  const j = marks.findIndex((m) => m >= step)
  if (j <= 0) return poses.idle
  const t = (step - marks[j - 1]) / (marks[j] - marks[j - 1])
  return cues[j - 1].map((v, i) => Math.round(v + (cues[j][i] - v) * t))
}

// Cues are joint positions in the pixel rig. Active limbs reach toward the
// very segment that made contact, including reversals and late swings.
// prettier-ignore
const castCues=[
  [[-13,-13,-31,69,26,24,27,4,-21,4],[14,-10,56,44,23,36,29,4,-26,4]],
  [[-8,-2,-6,100,-3,85,29,4,-19,4],[16,-17,47,27,30,31,37,4,-26,4]],
  [[-4,-14,34,31,-16,40,21,4,-18,4],[14,-7,42,48,-27,34,26,4,-28,4]],
  [[-10,1,23,87,-32,68,21,23,-12,4],[9,-6,60,65,21,36,35,7,-22,4]],
  [[-7,-6,45,59,-13,59,31,4,-25,4],[5,0,56,62,-42,57,30,4,-23,4]],
  [[-14,-19,-41,35,-38,53,33,4,-21,4],[12,-7,29,94,51,89,26,4,-39,4]],
  [[0,-12,12,49,-11,49,16,4,-18,4],[-7,0,41,71,39,22,22,11,-10,16]],
  [[22,-24,-19,24,29,29,21,4,-49,4],[30,-12,64,58,-35,38,42,12,-42,6]]
]
// Shoulder, hands and feet at the deep point of each charge. During
// contact the wrist or foot follows the actual edge in the attack sample.
// prettier-ignore
const chargeCues=[
 null,
 [[-14,-3,-22,91,-13,81,31,4,-27,5],[-6,-18,44,18,33,19,36,4,-28,5],[7,-16,29,35,14,31,39,4,-22,4]],
 [[-18,-8,5,94,-30,20,34,4,-26,4],[3,-23,24,23,-34,31,22,14,-30,15],[-6,-17,-29,66,38,60,17,4,-24,5]],
 [[-14,2,5,100,-38,61,25,32,-21,4],[1,-15,35,16,-33,17,30,5,-18,4],[7,-21,50,37,29,36,36,4,-17,4]],
 [[-16,-12,20,56,-38,48,35,5,-23,5],[-11,-9,-31,60,-12,74,22,4,-26,4],[-3,5,16,94,7,77,28,4,-30,4]],
 [[-15,-7,-32,82,-12,76,39,4,-25,4],[8,-21,19,16,-38,28,26,4,-21,4],[5,0,28,99,-26,92,30,4,-26,4]],
 [[-12,-11,17,62,21,26,21,4,-17,4],[1,-20,40,17,-35,17,19,7,-19,7],[4,-4,58,66,-56,68,16,4,-16,4]],
 [[-18,-7,20,72,-55,39,-29,28,22,4],[4,-20,34,12,-30,55,31,42,-15,4],[-11,-18,21,47,-26,27,-13,29,22,4]]
]
const chargeIndex = { power: 0, upPower: 1, downPower: 2 }
const clampJoint = (x, min, max) => Math.round(Math.max(min, Math.min(max, x)))
const blendJoints = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
export function actionJoints(k, s) {
  if (s.joints) return s.joints
  if (s.move === 'side') return sideJoints(k, s.sideStep)
  const step = s.step,
    t = s.t
  const high = ['upAir', 'upPower', 'upTilt', 'rise'].includes(s.move)
  const inAir = ['aerial', 'upAir', 'forwardAir', 'backAir', 'dive', 'rise'].includes(s.move)
  const low = ['downPower', 'sweep', 'low'].includes(s.move)
  const twist = s.move === 'backAir'
  const casting = s.move === 'special' || s.move === 'follow'
  const rest = inAir ? poses.air : stances[k]
  const charged = chargeCues[k]?.[chargeIndex[s.move]]
  const prepare =
    charged ??
    (casting
      ? castCues[k][0]
      : s.move === 'low' && k === 4
        ? castCues[1][0]
        : low
          ? poses.guard
          : high
            ? poses.low
            : twist
              ? poses.kick
              : poses.wind)
  if (step < 4) return blendJoints(rest, prepare, step / 3)
  const pulse = Math.sin(Math.PI * t),
    turn = Math.cos(Math.PI * t)
  let p
  if (s.move === 'grab') {
    const reach = [9, -9, 62, 48, 53, 41, 24, 4, -21, 4]
    p =
      t < 0.25
        ? blendJoints(poses.guard, reach, 0.78 + t * 0.88)
        : blendJoints(reach, poses.upper, Math.min(1, (t - 0.25) * 1.46))
  } else if (casting) {
    const [draw, release] = castCues[k]
    if (s.move === 'follow')
      p = blendJoints(
        release,
        [
          poses.low,
          poses.upper,
          poses.plunge,
          poses.air,
          poses.reverse,
          poses.strike,
          poses.wind,
          poses.kick,
        ][k],
        Math.min(1, t * 1.7),
      )
    else p = blendJoints(draw, release, Math.min(1, 0.7 + t * 1.8) - 0.14 * t)
  } else if (s.move === 'low' && !s.strokes.length) {
    const holds = [
      poses.guard,
      poses.upper,
      poses.plunge,
      poses.reverse,
      poses.upper,
      poses.low,
      poses.low,
      poses.kick,
    ]
    p = blendJoints(holds[k], castCues[k][1], pulse * 0.61)
  } else {
    const track = twist
      ? poses.reverse
      : low
        ? poses.low
        : high
          ? poses.upper
          : s.move === 'dive'
            ? poses.plunge
            : s.move === 'jab2'
              ? poses.kick
              : poses.strike
    p = blendJoints(prepare, track, 0.63 + 0.37 * pulse)
    const stroke = s.strokes.find(([x, y, u, v]) => Math.abs(x - u) + Math.abs(y - v) > 7)
    const part = s.parts?.[0]
    const kick = part
      ? ['greave', 'heel', 'boot'].includes(part)
      : (k === 7 || k === 3) && !['jab1', 'jab2', 'upTilt'].includes(s.move)
    if (stroke) {
      const [x, y, u, v] = stroke
      const a = Math.atan2(v - y, u - x)
      const X = Math.cos(a),
        Y = -Math.sin(a)
      const hand = k === 1 ? 34 : k === 5 ? 43 : 48
      const sign = twist ? -1 : 1
      p[0] = clampJoint(X * 12 + (s.move === 'dashAttack' ? 10 : 0) + (kick ? -14 : 0), -21, 23)
      p[1] = Math.round((low ? -17 : -6) + 4 * pulse)
      if (kick) {
        p[2] = Math.round(-20 * X)
        p[3] = 67
        p[4] = -31
        p[5] = Math.round(29 + 12 * turn)
        p[6] = clampJoint(X * 65, -68, 68)
        p[7] = clampJoint(37 + Y * 49, 5, 92)
      } else {
        p[2] = clampJoint(X * hand + p[0] + 5 * sign, -68, 71)
        p[3] = clampJoint((low ? 32 : 55) + Y * hand, 7, 103)
        if (k === 1 || k === 5 || k === 4) {
          p[4] = Math.round(p[2] - X * 17)
          p[5] = clampJoint(p[3] - Y * 17, 7, 99)
        } else {
          p[4] = Math.round(-X * 31)
          p[5] = clampJoint(42 - Y * 25, 11, 85)
        }
        p[6] = Math.round(21 + pulse * (s.move === 'power' ? 20 : 9))
      }
    }
    p[8] = Math.round(-17 - (s.move === 'dashAttack' ? 28 : 11) * pulse)
    if (part === 'strut' && s.parts?.[3] === 'strut') {
      const [, , x, y] = s.strokes[3]
      p[4] = clampJoint((x - s.dx) * 0.57, -59, 59)
      p[5] = clampJoint(-y * 0.72, 11, 91)
    }
    if (part === 'blade' || part === 'hilt') {
      p[2] = clampJoint(((s.strokes[0][0] - s.dx) * 116) / s.h, -60, 60)
      p[3] = clampJoint(((-s.strokes[0][1] + s.dy) * 116) / s.h, 8, 97)
      p[4] = p[2] - 10
      p[5] = p[3] - 3
    }
    if (part === 'stone' && s.move === 'dive') {
      p[2] = 41 - 25 * pulse
      p[4] = -p[2]
      p[3] = p[5] = 32 - 29 * pulse
    }
    if (inAir) {
      if (!kick) p[7] = Math.round((s.move === 'dive' ? 7 : 19) + 11 * turn)
      p[9] = Math.round(14 - 8 * turn)
      if (s.move === 'rise') {
        p[8] = Math.round(-19 - 11 * turn)
        if (k === 2) {
          p[6] = Math.round(38 * turn)
          p[8] = -p[6]
          p[7] = p[9] = 19
        }
        if (k === 6) {
          p[6] = 16
          p[8] = -16
          p[3] = p[5] = 23
          p[2] = 40
          p[4] = -40
        }
      }
    }
  }
  if (step > 12) return blendJoints(p, rest, (step - 12) / 4)
  return p
}
// Resting balance and stride are separate from the attack tracks. The hand and
// foot targets on active frames stay in the same 116-unit space as the weapons.
// prettier-ignore
const stances = [
  [  0, -2, 38, 47, -31, 42, 21, 4, -23, 4], // broad, low and open
  [ -3,  0, 25, 41,   8, 34, 21, 4, -21, 4], // two hands at the guard
  [  8, -7, 46, 42, -27, 33, 25, 4, -25, 4], // shoulder ahead of the shell
  [ -6,  2, 29, 65, -26, 36, 14, 5, -16, 8], // raised wrist, weight on the back heel
  [  2,  0, 36, 53,  -8, 59, 18, 4, -24, 4],
  [  1, -3, 42, 37, -35, 32, 23, 4, -27, 4], // hanging stone fists
  [  0,  1, 34, 54, -31, 37,  0, 0,   0, 0],
  [  8, -5, 36, 65,  -8, 51, 22, 4, -29, 5], // sprinter's high guard
]
const tempos = [0.74, 0.86, 0.65, 1.06, 0.83, 0.62, 1.16, 1.24]
export function restFrame(k, time, key = 0) {
  return Math.floor(time * tempos[k] * 0.006 + key * 5) % 12
}
export function travelJoints(k, pose, step) {
  const rest = stances[k]
  const p = (poses[pose] || rest).slice()
  if (pose === 'idle') {
    const breath = Math.sin((step * Math.PI) / 6)
    const swing = Math.cos((step * Math.PI) / 6)
    const lift = k === 6 ? 5 : k === 0 || k === 5 ? 3 : 2
    return rest.map((v, i) =>
      Math.round(
        v +
          (i === 1
            ? breath * lift
            : i === 3
              ? breath * 2 + swing * 2
              : i === 5
                ? breath * 3 - swing
                : i === 2
                  ? swing * 2
                  : i === 4
                    ? -swing
                    : 0),
      ),
    )
  }
  if (pose === 'run') {
    const reach = [26, 34, 27, 33, 32, 28, 0, 43][k]
    const a = (step * Math.PI) / 6,
      wave = Math.sin(a),
      lift = Math.cos(a)
    const lean = [12, 17, 18, 10, 16, 14, 13, 26][k]
    const gait = [17, 26, 17, 29, 26, 17, 0, 34][k]
    const sweep = [22, 6, 25, 34, 11, 29, 6, 42][k]
    return [
      lean + 3 * lift,
      -10 + (k === 6 ? 5 * Math.sin(2 * a) : 5 * Math.abs(wave)),
      (k === 1 || k === 4 ? 33 : lean) - sweep * wave,
      (k === 1 ? 41 : 46) + 11 * lift - (k === 7 ? wave * 11 : 0),
      (k === 1 ? 19 : k === 6 ? -23 : 0) + sweep * wave,
      (k === 1 ? 34 : 44) - 10 * lift + 8 * wave,
      reach * wave,
      4 + Math.max(0, -gait * lift),
      -reach * wave,
      4 + Math.max(0, gait * lift),
    ].map(Math.round)
  }
  if (pose === 'air') {
    const rise = Math.max(0, -step) / 4,
      fall = Math.max(0, step) / 4
    const pull = [7, 15, 9, 19, 14, 7, 11, 21][k]
    return [
      rest[0] + pull * (rise - fall) * 0.5,
      1 - 6 * fall,
      rest[2] - 7 * rise + 8 * fall,
      rest[3] + (k === 1 ? 10 : 26) * rise + 14 * fall,
      rest[4] - 8 * fall,
      rest[5] + 27 * fall - 19 * rise,
      rest[6] + 10 * rise - 9 * fall,
      23 + 14 * rise - 17 * fall,
      rest[8] - 10 * rise,
      9 + 17 * fall,
    ].map(Math.round)
  }
  if (pose === 'guard') return [rest[0] - 4, -9, 32, 69, 19, 52, rest[6] + 3, 4, rest[8] - 3, 4]
  if (pose === 'wind')
    return [
      rest[0] - 6,
      -10,
      rest[2] - 4,
      rest[3] - 9,
      rest[4] - 6,
      rest[5] - 4,
      rest[6] + 6,
      4,
      rest[8] - 4,
      4,
    ]
  if (pose === 'evade') {
    const tuck = Math.sin((step * Math.PI) / 6)
    return p.map((v, i) => Math.round(v + [-8, -7, -12, -21, 31, -9, 7, 11, 12, 6][i] * tuck))
  }
  return p
}

const sequences = new Map()
export function fighterSprite(k, pose, step = 0, action = null) {
  const bank = action || pose === 'side' ? sequences : sheets
  const code =
    k +
    '/' +
    (action ? action.move : pose) +
    '/' +
    (action?.joints ? action.joints.join(',') : action?.grip ? action.grip + action.gripFrame : '') +
    '/' +
    pose +
    '/' +
    step
  if (bank.has(code)) return bank.get(code)
  const image = document.createElement('canvas')
  // Overscan animated frames so raised weapons, feet and fins are never
  // cropped to the idle rectangle. The feet remain the origin.
  const compact = !action && pose === 'idle'
  const extended = bank === sequences || (k === 1 && !compact)
  image.width = compact ? 184 : extended ? 250 : 216
  image.height = compact ? 128 : extended ? 180 : 148
  image.rigHeight = 116
  image.baseline = compact ? 124 : extended ? 151 : 135
  const c = image.getContext('2d')
  c.translate(image.width / 2, image.baseline - 1)
  c.scale(1, -1)
  const [dark, shade, skin, lit, coat, cloth, trim] = palettes[k]
  const poly = (fill, ...p) => {
    c.beginPath()
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.closePath()
    if (fill[0] === '!') {
      c.strokeStyle = ink
      c.lineJoin = 'round'
      c.lineWidth = 4
      c.stroke()
      fill = fill.slice(1)
    }
    c.fillStyle = fill
    c.fill()
  }
  const box = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const gem = (x, y, r, base, shine) => {
    poly('!' + base, x - r, y, x, y + r, x + r, y, x, y - r)
    poly(shine, x - r + 1, y, x, y + r - 1, x + 1, y, x, y - r + 2)
  }
  // Faceted plates, shaded lower edge and a small specular ridge.
  const plate = (x, y, w, h, col, shadow, shine) => {
    c.save()
    c.translate(x, y)
    poly(
      '!' + col,
      -w,
      -h * 0.46,
      -w,
      h * 0.53,
      -w * 0.5,
      h,
      w * 0.44,
      h,
      w,
      h * 0.56,
      w,
      -h * 0.45,
      w * 0.5,
      -h,
      -w * 0.43,
      -h,
    )
    poly(
      shadow,
      -w,
      h * 0.36,
      -w * 0.51,
      -h * 0.35,
      w * 0.48,
      -h * 0.6,
      w,
      -h * 0.24,
      w,
      -h * 0.48,
      w * 0.5,
      -h,
      -w * 0.43,
      -h,
      -w,
      -h * 0.46,
    )
    if (shine)
      poly(shine, -w * 0.87, h * 0.54, -w * 0.45, h, w * 0.46, h, w * 0.77, h * 0.64, -w * 0.29, h * 0.7)
    c.restore()
  }
  const shaft = (x, y, u, v, w, col, shadow, highlight) => {
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(v - y, u - x))
    const len = Math.hypot(u - x, v - y)
    poly('!' + col, -1, -w, 0, w, len - 2, w * 0.81, len + 1, 0, len, -w * 0.82)
    poly(shadow, 0, -w, len, -w * 0.79, len, -1, 0, -w * 0.26)
    if (highlight) poly(highlight, 0, w * 0.3, 1, w, len - 2, w * 0.79, len - 5, w * 0.42)
    c.restore()
  }
  const eye = (x, y, color = gold) => {
    poly(ink, x - 8, y + 6, x + 6, y + 2, x + 4, y - 5, x - 4, y - 4)
    poly(pearl, x - 5, y + 3, x + 4, y + 1, x + 3, y - 3, x - 1, y - 3)
    box(x + 1, y - 3, 3, 5, color)
    box(x + 2, y - 2, 2, 4, ink)
    box(x - 1, y, 2, 2, '#ffffff')
  }
  const bulky = k === 0 || k === 2 || k === 5
  const runner = pose === 'run' && !action
  const idle = pose === 'idle' && !action
  const wave = Math.sin((step * Math.PI) / (idle || runner ? 6 : 8))
  const lift = Math.cos((step * Math.PI) / (idle || runner ? 6 : 8))
  let [x, y, fx, fy, bx, by, toe, ty, heel, hy] = action
    ? actionJoints(k, action)
    : pose === 'side'
      ? sideJoints(k, step)
      : travelJoints(k, pose, step)
  image.rootX = x
  image.rootY = y
  const stream = runner ? 1 : pose === 'air' ? 0.68 : action || pose === 'side' ? 0.45 : 0
  const flutter = wave * (idle ? 4 : 8)
  if (pose === 'reverse' && !action?.parts?.length && !action?.joints) {
    c.scale(-1, 1)
    fx = 59
    bx = -18
    toe = 19
    heel = -18
  }
  const hip = (bulky ? 33 : k === 3 ? 44 : 40) + y * 0.74
  const shoulder = (bulky ? 61 : 65) + y
  const wide = bulky ? 1.31 : k === 3 ? 0.79 : k === 4 ? 0.91 : 1

  const joint = (front) => {
    const side = front ? 1 : -1
    const foot = front ? toe : heel,
      z = front ? ty : hy
    const knee = foot * 0.56 + side * (bulky ? 13 : 7) + (runner ? 10 : 0)
    const ky = hip * 0.51 + z * 0.57 + (front ? 3 : 0)
    const metal = k === 1 || k === 7
    shaft(side * 7, hip, knee, ky, 9 * wide, front ? coat : midnight, ink, front ? cloth : coat)
    shaft(knee, ky, foot, z + 4, 7 * wide, front ? cloth : coat, midnight, front ? trim : cloth)
    if (!bulky) {
      shaft(
        knee,
        ky - 3,
        (knee + foot) * 0.5,
        (ky + z) * 0.5,
        6 * wide,
        front ? cloth : coat,
        midnight,
        front ? (metal ? pearl : trim) : shade,
      )
    }
    plate(knee, ky, 7.4 * wide, 5, front ? cloth : coat, midnight, front ? trim : cloth)
    if (front && !bulky)
      poly(
        metal ? pearl : gold,
        knee - 4,
        ky + 3,
        knee + 6,
        ky + 3,
        knee + 6,
        ky + 1,
        knee,
        ky + 1,
        knee + 2,
        ky - 3,
      )
    c.save()
    c.translate(foot, z)
    if (z > 13) c.rotate(Math.atan2(z - hip, foot) * 0.45)
    if (k === 3) {
      poly('!' + coat, -6, 9, 4, 9, 7, 4, 15, 0, 15, -2, 4, -2, -2, 2, -5, -4, -7, -4)
      poly(trim, -5, 7, 4, 8, 8, 2, -2, 5, -6, 2)
      box(4, -2, 11, 2, pearl)
    } else if (bulky) {
      plate(1, 3, 14, 6, front ? skin : shade, dark, front ? lit : skin)
      for (let j = 0; j < 3; j++) {
        const a = -5 + j * 8
        poly('!' + (front ? pearl : honey), a, 4, a + 3, 6, a + 8, -2, a - 1, -2)
        poly(gold, a, 2, a + 8, -2, a, -2)
      }
    } else {
      poly('!' + (front ? cloth : coat), -8, 6, 5, 9, 10, 4, 16, 2, 16, -2, -8, -2)
      poly(front ? trim : shade, -7, 6, 1, 8, 8, 4, 3, 4, -1, 2)
      box(-7, -2, 22, 2, front ? pearl : honey)
      if (k === 7) {
        box(-10, -2, 25, 2, ice)
        poly('!#1598a0', -13, 7, 1, 4, -5, 1, -12, 2)
        box(-13, 4, 7, 2, '#98ffff')
      }
    }
    c.restore()
  }
  const arm = (front) => {
    const side = front ? 1 : -1
    const a = x + side * (bulky ? 16 : 11),
      b = shoulder - 1
    const u = front ? fx : bx,
      v = front ? fy : by
    const elbow = (a + u) * 0.5 - side * (bulky ? 3 : 6)
    const ey = (b + v) * 0.5 - (k === 6 ? 14 : Math.min(13, Math.max(5, 22 - Math.abs(u - a) * 0.32)))
    const r = wide * (k === 6 ? 5 : 6.6)
    if (k === 6) {
      shaft(a, b, elbow, ey, 5, shade, dark, ice)
      shaft(elbow, ey, u, v, 7, shade, ink, skin)
      plate(elbow, ey, 7, 7, cloth, coat, trim)
      gem(elbow, ey, 3, trim, pearl)
      plate(u, v, 9, 8, skin, dark, ice)
      for (const s of [-1, 1]) {
        poly(
          '!' + coat,
          u + 3,
          v + 3 * s,
          u + 12,
          v + 7 * s,
          u + 16,
          v + 4 * s,
          u + 13,
          v + 11 * s,
          u + 3,
          v + 9 * s,
        )
        box(u + 5, v + 7 * s, 6, 2, trim)
      }
      return
    }
    shaft(a, b, elbow, ey, r, front ? skin : shade, dark, lit)
    shaft(elbow, ey, u, v, r + 1, front ? cloth : coat, midnight, front ? trim : shade)
    plate(a, b, r + 3, r + 2, front ? cloth : coat, midnight, front ? trim : honey)
    if (k === 1 || k === 7 || k === 5 || k === 2) {
      const rim = k === 7 ? ice : k === 1 ? '#c1ebff' : gold
      poly(
        '!' + (front ? cloth : coat),
        a - 10,
        b + 2,
        a - 5,
        b + 11,
        a + 6,
        b + 10,
        a + 13,
        b + 2,
        a + 5,
        b - 5,
        a - 5,
        b - 4,
      )
      poly(front ? rim : honey, a - 10, b + 2, a - 5, b + 11, a + 6, b + 10, a + 11, b + 5, a - 3, b + 7)
      poly(front ? trim : cloth, a - 6, b + 1, a + 3, b + 4, a + 10, b + 2, a + 3, b - 3)
      if (k === 5) gem(a + 2, b + 2, 5, '#1b5b54', '#86ffbd')
    }
    if (bulky) {
      const stone = k === 5
      const size = stone ? 16 : k === 0 ? 13 : 12
      plate(u, v, size, size - 1, front ? skin : shade, dark, lit)
      for (let j = 0; j < 3; j++) {
        const digit = u + size - 12 + j * 4
        box(digit, v - 5, 2, 8, shade)
        if (k === 2) poly(pearl, digit, v, digit + 3, v + 4, digit + 5, v - 5)
        else box(digit - 1, v + 4, 3, 2, lit)
      }
      if (stone) {
        poly(
          '!#254547',
          u - 16,
          v + 1,
          u - 12,
          v + 13,
          u + 3,
          v + 14,
          u + 13,
          v + 7,
          u - 2,
          v + 7,
          u - 8,
          v - 9,
          u - 13,
          v - 8,
        )
        poly('#97dc5b', u - 12, v + 12, u + 3, v + 13, u + 9, v + 9, u - 9, v + 9, u - 12, v + 1)
        gem(u - 7, v + 5, 4, '#13ad9a', ice)
      } else {
        poly(dark, u - 11, v + 1, u - 6, v + 4, u + 2, v, u - 2, v - 6, u - 9, v - 4)
        poly(skin, u - 11, v + 2, u - 6, v + 6, u + 1, v + 1, u - 3, v - 3, u - 10, v - 2)
      }
    } else {
      plate(u, v, r + 1, r, front ? coat : midnight, ink, front ? trim : honey)
      box(u + 2, v - 4, 4, 6, front ? lit : shade)
      if (k === 3) gem(u - 2, v + 4, 4, '#eb269a', pearl)
      if (k === 7) {
        box(u - 5, v + 2, 9, 2, ice)
        box(u - 3, v - 1, 7, 1, '#21f0ef')
      }
    }

    if (
      front &&
      k === 1 &&
      !['special', 'follow', 'low', 'grab'].includes(action?.move) &&
      !action?.bladePose &&
      !action?.strokes.length &&
      !(pose === 'side' && step >= 4 && step <= 12)
    ) {
      const ready = pose === 'idle' || pose === 'guard' || runner
      c.save()
      c.translate(u, v)
      c.rotate(
        pose === 'side' && step < 4
          ? 2.7
          : ready
            ? 0.94 - stream * 0.39 + 0.043 * wave
            : pose === 'upper'
              ? 1.7
              : pose === 'low'
                ? -0.26
                : 0.03,
      )
      shaft(-16, 0, 12, 0, 3, honey, dark, gold)
      plate(9, 0, 4, 14, gold, honey, pearl)
      const blade = ready ? 74 : 43
      poly('!#c6dffd', 12, -9, blade - 8, -9, blade + 6, 0, blade - 8, 9, 12, 9)
      poly('#64759b', 12, 0, blade + 5, 0, blade - 8, 7, 12, 7)
      poly('#fff7dd', 13, -8, blade - 8, -8, blade + 4, -1, blade - 9, -5, 13, -5)
      box(14, -1, 20, 2, gold)
      gem(10, 0, 5, '#e23f33', gold)
      c.restore()
    }
    if (
      front &&
      k === 4 &&
      !action?.weaponPose &&
      !['special', 'grab'].includes(action?.move) &&
      !action?.strokes.length
    ) {
      c.save()
      c.translate(u, v)
      c.rotate(pose === 'upper' ? 1.1 : -0.16)
      for (const s of [-1, 1]) {
        poly('!' + cloth, 0, 0, 5, 12 * s, 0, 23 * s, -9, 31 * s, -5, 16 * s, -7, 10 * s, -4, 0)
        poly(trim, 1, 6 * s, 3, 13 * s, -7, 28 * s, -2, 14 * s)
        shaft(-9, 31 * s, -11, 0, 0.86, pearl, pearl)
      }
      gem(2, 0, 5, '#6fca54', pearl)
      c.restore()
    }
  }
  // Cloth, fins and wings articulate behind the shoulders and hips.
  c.save()
  if (k === 0) {
    c.translate(0, hip)
    const bend = 6 * lift - 11 * stream
    poly(
      '!' + shade,
      5,
      18,
      -27,
      -4,
      -48,
      -2,
      -65,
      10 + bend,
      -75,
      32 + bend,
      -77,
      14 + bend,
      -70,
      -4 + bend,
      -49,
      -19,
      -25,
      -19,
      4,
      -5,
    )
    poly(
      skin,
      1,
      6,
      -26,
      -7,
      -50,
      -6,
      -68,
      7 + bend,
      -75,
      28 + bend,
      -72,
      6 + bend,
      -55,
      -9,
      -37,
      -13,
      -22,
      -13,
    )
    poly(lit, -63, -7 + bend, -45, -16, -18, -15, -26, -19, -48, -18)
    for (let i = 0; i < 5; i++) {
      const u = -63 + i * 8,
        v = 7 - 10 * Math.sin(i * 0.65) + bend * (1 - i / 4)
      poly('!' + gold, u - 5, v + 11, u + 1, v + 1, u + 7, v - 2, u, v - 3)
    }
  } else if (k === 1 || k === 4) {
    c.translate(x - 6, shoulder + 7)
    c.rotate(-stream * 0.4)
    const cape = k === 1 ? '#bf263e' : '#196653',
      edge = k === 1 ? '#ff7137' : '#ade350'
    const end = -52 + flutter
    poly(
      '!' + cape,
      6,
      2,
      -14,
      1,
      -31,
      -16,
      -46,
      -27,
      -64,
      end + 5,
      -46,
      end,
      -36,
      end + 4,
      -32,
      end - 6,
      -12,
      end + 3,
      0,
      -17,
    )
    poly(
      k === 1 ? '#641d38' : '#13354a',
      1,
      -8,
      -20,
      -6,
      -39,
      -33,
      -55,
      end + 6,
      -30,
      -38,
      -31,
      end - 2,
      -12,
      end + 4,
    )
    poly(edge, -12, 0, -32, -16, -50, -30, -63, end + 6, -47, -35, -30, -23)
    poly(
      gold,
      -54,
      end + 6,
      -42,
      end + 7,
      -34,
      end + 12,
      -31,
      end,
      -23,
      end + 3,
      -33,
      end - 3,
      -36,
      end + 7,
      -45,
      end + 4,
    )
    if (k === 1) {
      poly('#ff4732', -6, -3, -23, -12, -41, -39, -22, -24, -23, -37, -8, -23)
      poly('!#fe4c32', 5, 7, -21, 9, -40, 4 + flutter, -57, 12 + flutter, -44, -4 + flutter, -21, 1, -4, -3)
      poly(gold, -20, 7, -38, 5 + flutter, -46, 7 + flutter, -40, 2 + flutter)
    } else {
      for (let i = 0; i < 3; i++) {
        const u = -25 + i * 6,
          v = 12 + i * 5
        shaft(0, -35, u, v, 1.6, honey, ink, gold)
        poly('!#f46b37', u, v - 2, u - 9, v + 4, u - 8, v + 14, u + 1, v + 7)
        poly(gold, u - 8, v + 11, u - 6, v + 3, u, v)
      }
      poly('!#b94f28', -16, -7, -33, 4, -34, 0, -21, -20, -9, -29, 0, -22)
      box(-27, -8, 7, 3, pearl)
    }
  } else if (k === 2) {
    c.translate(x - 18, shoulder - 9)
    // The hollow reef is a dome of overlapping hexagonal scutes.
    plate(-6, 1, 40, 39, '#f8d993', '#a55239', pearl)
    plate(-6, 3, 37, 35, '#143f58', '#0e293a', '#42beac')
    for (const [xx, yy, r] of [
      [-13, -18, 12],
      [-23, 16, 14],
      [3, 24, 12],
      [-32, -4, 11],
      [-9, 3, 15],
      [11, -7, 12],
    ]) {
      plate(xx, yy, r, r, '#127c79', '#17445c', '#66e6b4')
      poly('#27be91', xx - r + 3, yy, xx, yy + r - 3, xx + 6, yy + 3, xx, yy + 2, xx - 4, yy - 5)
    }
    for (const [xx, yy, turn, h] of [
      [-37, -10, 1.7, 14],
      [-39, 9, 1.05, 19],
      [-26, 26, 0.7, 20],
      [-6, 35, 0.15, 19],
    ]) {
      c.save()
      c.translate(xx, yy)
      c.rotate(turn)
      poly('!#db422d', -8, -3, -6, 6, 1, h, 8, 4, 9, -3, 0, -5)
      poly('#ff8241', -6, 1, 1, h, 1, 0, 6, -2, 0, -4)
      poly(pearl, -3, h * 0.59, 1, h, 3, h * 0.62, 0, h * 0.29)
      c.restore()
    }
  } else if (k === 3) {
    c.translate(x, shoulder - 4)
    // The near and far wings beat on offset phases, folding in a sprint.
    for (const far of [true, false]) {
      c.save()
      c.rotate((far ? -0.42 : 0.08) + stream * 0.27 + wave * (idle ? 0.09 : 0.22))
      c.scale(far ? 0.65 : 1, far ? 0.82 : 1)
      poly(
        '!#411c59',
        -6,
        3,
        -27,
        31,
        -57,
        43,
        -68,
        39,
        -64,
        14,
        -52,
        2,
        -31,
        -6,
        -51,
        -10,
        -53,
        -21,
        -36,
        -36,
        -33,
        -26,
        -22,
        -30,
        -6,
        -10,
      )
      poly('#a5329a', -10, 4, -32, 28, -64, 39, -57, 13, -35, 1)
      poly('#ff67bc', -17, 6, -40, 23, -57, 29, -43, 11)
      poly('#ffa5de', -34, 27, -59, 42, -65, 38, -52, 31)
      poly('#d649a7', -16, -7, -48, -13, -50, -20, -37, -30, -29, -17, -25, -26)
      for (const [u, v, r] of [
        [-45, 18, 9],
        [-37, -17, 6],
      ]) {
        gem(u, v, r, '#4b217d', '#884ac7')
        gem(u, v, r * 0.5, '#ffbb53', '#fff2bc')
      }
      for (let i = 0; i < 3; i++) box(-62 + 4 * i, 24 - i * 9, 3, 4, pearl)
      c.restore()
    }
    poly('!#8f268d', 4, -14, -19, -24, -27, -40, -38, -45 + flutter, -30, -49 + flutter, -11, -40, 2, -31)
    poly('#ff71ba', -10, -23, -25, -41, -38, -45 + flutter, -29, -45 + flutter)
  } else if (k === 5) {
    c.translate(x - 10, shoulder - 5)
    for (const [u, v, size, turn] of [
      [-25, -4, 18, 1.22],
      [-22, 13, 28, 0.6],
      [-9, 14, 30, 0.21],
      [6, 13, 21, 0.1],
    ]) {
      c.save()
      c.translate(u, v)
      c.rotate(turn)
      poly('!#4f427a', -13, -5, -12, size * 0.7, 1, size, 11, size - 9, 11, -10)
      poly('#9675bd', -12, size * 0.7, 1, size, 5, size - 7, -4, 6)
      poly(
        '#afe350',
        -12,
        size * 0.6,
        -13,
        size * 0.8,
        0,
        size + 2,
        8,
        size - 3,
        9,
        size - 10,
        1,
        size - 5,
        -6,
        size * 0.58,
        -8,
        size * 0.3,
      )
      poly('#c9f88e', -9, size * 0.8, -1, size + 2, 6, size - 1, 0, size - 1)
      c.restore()
    }
  } else if (k === 6) {
    c.translate(x - 11, shoulder - 8)
    plate(-9, 0, 13, 17, '#33548a', ink, ice)
    for (let i = 0; i < 3; i++) box(-21, -5 + i * 6, 9, 3, trim)
  } else {
    c.translate(x, shoulder + 5)
    for (const i of [1, -1]) {
      const u = i === 1 ? -71 : -57,
        v = i * 9 + flutter - 5
      poly('!#18b8b6', 0, 4, -24, 6 * i, -42, v + 5, u, v + 3, -47, v - 4, -37, v - 3, -22, -4, -3, -4)
      poly(i === 1 ? '#c8fff3' : '#61f7f9', -9, 1, -42, v + 5, u, v + 3, -43, v + 1)
    }
  }
  c.restore()
  if (k !== 6) joint(false)
  else {
    const float = idle ? 3 * wave : 0
    c.save()
    c.translate(0, 16 + float * 0.5)
    c.rotate(runner ? -0.23 : 0)
    for (let i = -1; i < 2; i++) {
      const u = i * 14
      poly('!#237bcd', u - 5, -5, u + 5, -5, u, -16 - 2 * wave)
      poly(ice, u - 3, -4, u + 3, -4, u, -13 - 2 * wave)
    }
    plate(0, 4, 26, 10, skin, dark, lit)
    plate(0, 2, 22, 6, coat, ink, shade)
    for (let i = -2; i < 3; i++) box(i * 8 - 2, 0, 5, 4, i === 0 ? pearl : ice)
    gem(0, 8, 7, cloth, gold)
    shaft(0, 14, x, 31 + y, 6, shade, ink, lit)
    c.restore()
  }
  arm(false)

  c.save()
  c.translate(x * 0.5, hip)
  c.rotate(-x * 0.008)
  const w = [27, 18, 25, 12, 15, 26, 18, 17][k]
  const top = shoulder - hip + 4
  poly('!' + coat, -w + 5, -4, -w - 3, top - 7, -w + 3, top + 3, w - 6, top + 4, w + 4, top - 6, w - 6, -5)
  poly(cloth, -w - 1, top - 6, w - 4, top + 3, w + 2, top - 6, w - 3, 6, 5, 5, -w + 7, 11)
  if (k === 0 || k === 2) {
    const body = k === 0 ? '#ffbd51' : '#ffe28d'
    plate(6, 10, w - 4, 21, body, k === 0 ? '#db6537' : '#bc7141', pearl)
    for (let i = 0; i < 3; i++) {
      const v = i * 9
      poly(k === 0 ? '#ab4539' : '#cc7e42', -11, v + 5, 4, v, 22, v + 2, 19, v - 1, 4, v - 3, -10, v + 1)
      poly('#fff3ae', -11, v + 5, 4, v + 3, 19, v + 5, 4, v + 1, -7, v + 4)
    }
    poly('!' + coat, -w - 1, top, -3, top - 5, 18, top + 4, 8, top - 4, -4, top - 12, -19, top - 7)
    gem(-3, top - 7, 8, gold, pearl)
    gem(-3, top - 7, 4, k === 0 ? '#119e9c' : '#ef4435', ice)
  } else if (k === 6) {
    plate(0, 15, 18, 14, skin, shade, ice)
    plate(3, 15, 13, 9, midnight, ink, dark)
    gem(3, 15, 7, '#ff6c29', gold)
    box(2, 13, 4, 5, pearl)
    box(-10, 1, 20, 3, trim)
  } else {
    if (k === 3 || k === 4 || k === 1 || k === 5) {
      poly('!' + cloth, -w + 6, 6, -w - 9, -19, -3, -9, w, -18, w - 6, 5)
      poly(trim, -w + 7, 0, -w - 6, -16, -4, -7)
      poly(coat, 0, -9, w - 6, 2, w - 1, -16)
    }
    if (k === 5) {
      poly('!' + shade, -23, top - 1, -10, top + 5, 15, top - 4, 22, 12, 13, 4, -18, 6)
      for (let i = 0; i < 3; i++)
        poly(lit, -13 + i * 9, top, -8 + i * 9, top - 3, -13 + i * 8, top - 13, -16 + i * 9, top - 8)
      shaft(-16, 4, 17, top, 4, coat, ink, trim)
      gem(0, 15, 8, gold, pearl)
      gem(0, 15, 4, '#2bd997', ice)
    } else {
      poly(trim, -w, top - 6, 4, 10, w, top - 4, w - 2, top - 10, 4, 5, -w + 3, top - 12)
      poly(pearl, -w + 1, top - 6, -1, 15, -w + 3, top - 9)
      if (k === 4 || k === 1) shaft(-w + 4, 6, w - 1, top, 2.7, honey, ink, gold)
      if (k === 3) gem(4, 14, 5, '#ff5caa', pearl)
      if (k === 7) poly(ice, -6, top, 1, top + 1, 10, top - 6, 4, top - 6, 13, top - 14, 3, top - 11)
    }
    box(-w + 5, 0, w * 2 - 9, 5, honey)
    box(-w + 5, 3, w * 2 - 9, 2, gold)
    gem(5, 2, 5, trim, pearl)
  }
  c.restore()
  if (k !== 6) joint(true)
  arm(true)
  c.save()
  const head = [0.94, 0.85, 1, 0.81, 0.83, 0.98, 1.02, 0.83][k]
  c.translate(x + [7, 4, 14, 2, 4, 7, 5, 9][k], [79, 86, 79, 86, 87, 80, 80, 85][k] + y)
  c.rotate(
    (runner ? -0.13 : pose === 'reel' ? 0.32 : pose === 'guard' ? -0.11 : 0) + (idle ? wave * 0.025 : 0),
  )
  c.scale(head, head)

  // Expressions are bound to the same pose key as the body. On a heavy
  // blow the jaw and brow open together, while a guard tucks the chin.
  const shout =
    !!action &&
    step >= 4 &&
    step <= 11 &&
    ['power', 'upPower', 'downPower', 'rise', 'low', 'dashAttack'].includes(action.move)
  const flinch = pose === 'reel'
  const gaze = (u, v, color) => {
    if (flinch) poly(ink, u - 7, v + 4, u + 4, v, u - 6, v - 3, u - 1, v)
    else eye(u, v, color)
  }
  if (k === 0) {
    // Broad sun-frill, three tiers of amber scales and a split fang.
    for (let i = 0; i < 7; i++) {
      c.save()
      c.rotate(-1.01 + i * 0.33 + 0.023 * lift)
      poly('!' + shade, -5, -6, -29, -5, -40, 3, -33, 12, -7, 9)
      poly(skin, -11, 1, -40, 3, -33, 12)
      poly(gold, -31, 4, -37, 5, -32, 11, -21, 8)
      c.restore()
    }
    plate(1, -1, 22, 18, skin, dark, lit)
    poly('!#722d48', -9, -4, 14, -10, 31, -9, 28, -18 - (shout ? 6 : 0), 6, -20 - (shout ? 4 : 0), -9, -13)
    poly('#fb6a48', 6, -14, 24, -13, 26, -16 - (shout ? 6 : 0), 7, -17 - (shout ? 5 : 0))
    poly('!' + skin, -9, 0, 10, 5, 28, 5, 36, 1, 38, -7, 27, -11, 0, -9, -10, -5)
    poly(lit, 4, 2, 30, 4, 36, 0, 21, 0, 13, -3, -6, -4)
    poly('#ad3643', -14, 7, -9, 2, -11, -3, 8, -10, -8, -10, -18, -4)
    for (const n of [5, 15, 28]) poly(pearl, n - 3, -8, n + 3, -8, n, -15)
    box(28, 0, 4, 3, dark)
    gaze(9, 8, '#23bcaa')
    poly('!#cc4641', -6, 16, 2, 16, 17, 11, 14, 9, 0, 12)
    poly(gold, -4, 16, 4, 16, 15, 11, 7, 12)
    gem(-11, 10, 7, gold, pearl)
    gem(-11, 10, 4, '#0fa693', ice)
  }
  if (k === 1) {
    plate(2, 0, 16, 18, skin, shade, lit)
    poly(
      '!#a53432',
      -8,
      -6,
      -20,
      -3,
      -26,
      9,
      -36,
      11,
      -25,
      16,
      -30,
      23,
      -14,
      21,
      -19,
      28,
      1,
      23,
      12,
      27,
      17,
      19,
      26,
      16,
      22,
      5,
      17,
      10,
      10,
      3,
      7,
      11,
      -6,
      5,
    )
    poly(
      '#f45e2c',
      -30,
      12,
      -20,
      16,
      -24,
      20,
      -10,
      19,
      -15,
      25,
      2,
      19,
      12,
      26,
      15,
      19,
      21,
      16,
      21,
      11,
      13,
      15,
      8,
      11,
      -5,
      15,
      -15,
      8,
      -7,
      7,
      -17,
      -2,
    )
    poly('#ffba46', -17, 22, -7, 19, 0, 21, 9, 18, 14, 22, 16, 18, 21, 15, 12, 16, 7, 14, -5, 17)
    poly(dark, -24, 8, -11, 10, -8, 1, -4, -13, -17, -9)
    plate(-10, -2, 5, 6, skin, shade, lit)
    gem(-12, -6, 3, honey, pearl)
    poly(shade, -5, -5, 1, -12, 16, -14, 11, -18, -3, -16)
    gaze(10, 3, ice)
    poly(dark, 4, 9, 16, 7, 17, 5, 9, 6)
    box(8, -10, 9, shout ? 5 : 2, dark)
    box(11, -9, 5, 1, pearl)
    poly('!#e23629', -19, -10, 1, -16, 16, -14, 13, -22, -2, -26, -17, -21)
    poly('#ff8f30', -16, -11, 2, -17, 14, -15, 7, -19, -6, -18)
    gem(-13, -17, 4, gold, pearl)
  }
  if (k === 2) {
    plate(4, -2, 20, 19, skin, shade, lit)
    poly('!#246151', -7, -5, 10, -10, 30, -8, 25, -21 - (shout ? 6 : 0), 9, -22 - (shout ? 5 : 0), -4, -15)
    poly('#f9da82', 1, -15, 16, -15, 27, -12, 23, -19 - (shout ? 5 : 0), 10, -20 - (shout ? 4 : 0))
    poly('!#aedb79', -2, -3, 12, 3, 28, 2, 33, -3, 32, -12, 24, -10, 14, -14, 2, -11)
    poly('#f5f2aa', 5, 0, 24, 2, 31, -1, 27, -4, 15, -2, 9, -5)
    poly(pearl, 5, -10, 10, -12, 8, -18)
    box(24, -4, 4, 2, dark)
    poly('!#0b424e', -21, 0, -18, 14, -6, 22, 8, 22, 21, 13, 22, 8, 4, 9, -11, 2, -13, -10)
    poly('#21878a', -19, 7, -17, 15, -4, 21, 9, 20, 18, 14, -6, 14)
    poly(gold, -19, 3, -2, 14, 20, 10, 10, 8, 0, 11, -15, 0)
    gem(3, 18, 7, '#c3402e', gold)
    poly('!#f5b142', -11, 9, -22, 14, -24, 22, -17, 20, -4, 15)
    gaze(13, 4, '#ef4d34')
    poly('#198474', -4, 4, 3, 8, 16, 6, 20, 4, 7, 5, 1, 2)
    for (let i = 0; i < 3; i++) box(-11 + i * 4, -9 - i, 3, 4 - i, lit)
  }
  if (k === 3) {
    const t = flutter
    poly(
      '!#381a44',
      -7,
      19,
      -28,
      8,
      -31,
      -11,
      -45,
      -24 + t,
      -34,
      -23 + t,
      -48,
      -38 + t,
      -23,
      -32,
      -9,
      -19,
      -19,
      -28,
      2,
      -21,
      15,
      10,
    )
    poly('#8a398d', -18, 12, -26, 3, -29, -15, -39, -20 + t, -26, -18, -41, -33 + t, -24, -26, -13, -10)
    poly('#f076d3', -25, 6, -22, -10, -32, -19, -26, -11)
    plate(3, -1, 14, 17, skin, shade, lit)
    poly(
      '!#5a235b',
      -13,
      -12,
      -22,
      4,
      -17,
      17,
      -2,
      21,
      9,
      24,
      21,
      20,
      25,
      10,
      15,
      11,
      19,
      6,
      6,
      8,
      -7,
      -1,
      -8,
      -17,
    )
    poly('#c54499', -18, 7, -14, 17, -3, 19, 9, 23, 17, 19, 23, 12, 9, 17, -5, 10, -10, 1, -10, -6)
    poly('#ff96d3', -12, 16, -1, 16, 10, 21, 21, 14, 10, 17, -4, 11, -9, 9)
    for (const [u, v] of [
      [-14, 14],
      [-5, 19],
    ]) {
      shaft(u, v, u - 9, v + 6, 1.35, gold, honey, pearl)
      shaft(u - 9, v + 6, u - 17, v + 7 + lift, 1.1, gold, ink, pearl)
      gem(u - 18, v + 7 + lift, 4, '#ff3881', pearl)
    }
    gaze(11, 1, '#b135b4')
    poly(ink, 1, 7, 15, 4, 15, 2, 7, 3)
    box(10, -10, 6, 2, '#a42355')
    gem(-11, -6, 6, '#e647ac', pearl)
    gem(-12, -14, 3, gold, pearl)
  }
  if (k === 4) {
    poly('!' + coat, -21, -14, -27, 6, -13, 18, -3, 22, 18, 12, 18, -12, 8, -21)
    plate(5, -1, 15, 16, skin, shade, lit)
    poly('!' + cloth, -22, -13, -24, 9, -11, 21, 8, 19, 24, 8, 3, 11, -6, 1, -13, -15)
    poly(trim, -22, 10, -10, 20, 7, 18, 19, 11, 2, 15, -11, 14, -19, 3)
    poly('#bf5431', -9, 10, 6, 13, 16, 9, 4, 10, 1, 1, 0, 7, -8, -6)
    poly(
      '!#fca93b',
      -17,
      6,
      -25,
      13,
      -31,
      28,
      -22,
      23,
      -17,
      16,
      -15,
      29,
      -10,
      23,
      -8,
      13,
      -3,
      23,
      0,
      17,
      -7,
      10,
    )
    poly(pearl, -24, 17, -29, 26, -22, 22, -17, 13, -12, 12, -14, 27, -8, 12, -14, 9)
    gaze(12, 3, '#91ed49')
    poly('!' + coat, -12, 1, 19, -6, 12, -19, -4, -20, -15, -13)
    poly(cloth, -8, -3, 17, -7, 6, -10, -9, -6, 4, -13, -3, -13)
    gem(-13, -5, 7, '#d65429', gold)
    gem(-13, -5, 3, gold, pearl)
  }
  if (k === 5) {
    plate(1, -1, 23, 20, skin, shade, lit)
    poly('!' + coat, -19, -5, -26, 8, -19, 22, -7, 20, 4, 27, 11, 20, 23, 17, 17, 8, 3, 11, -16, 2)
    poly(trim, -23, 10, -17, 22, -8, 20, 4, 26, 10, 16, 18, 17, 19, 11, 1, 14, -11, 9, -15, 16)
    poly('#d7ff74', -21, 17, -16, 22, -7, 19, 4, 26, 1, 18, -9, 15, -14, 19)
    poly('!' + shade, -4, -3, 12, -1, 26, -5, 27, -16, 19, -24, -2, -18, -8, -10)
    poly(dark, -3, -10, 13, -11, 26, -9, 23, -15 - (shout ? 6 : 0), 9, -16 - (shout ? 5 : 0), -3, -14)
    for (const u of [0, 18]) {
      poly('!' + pearl, u, -15, u + 1, -7, u - 1, 1, u + 6, -6, u + 7, -16)
      poly(gold, u + 2, -13, u + 6, -8, u + 7, -16)
    }
    gaze(13, 6, gold)
    poly('#4f3970', -12, 4, -4, 11, 19, 8, 16, 6, -4, 7)
    poly('#684697', -17, -6, -24, -1, -32, 10, -14, 6, -6, 2)
    gem(-16, 1, 8, '#28897a', '#75fcd6')
    gem(-16, 1, 3, ice, pearl)
    box(-10, -6, 4, 2, lit)
    box(-8, -10, 3, 2, lit)
  }
  if (k === 6) {
    shaft(-9, 10, -16, 24 + wave * 2, 2, shade, ink, ice)
    gem(-16, 25 + wave * 2, 4, '#e3423c', gold)
    plate(1, 0, 24, 17, skin, shade, lit)
    poly('#2779b5', -17, 7, -12, 14, 5, 14, 18, 11, 1, 11, -8, 9)
    poly(pearl, -15, 12, -9, 16, 6, 16, 1, 14)
    plate(9, 0, 20, 11, midnight, ink, '#547ba9')
    for (const u of [2, 17]) {
      plate(u, 0, 6.5, 7, '#186ead', '#103854', '#4288d5')
      if (flinch) box(u - 4, 0, 9, 3, gold)
      else {
        box(u - 2, -4, 7, 9, ice)
        box(u, -1, 4, 5, '#ffffff')
        box(u - 4, -1, 2, 5, '#20bee4')
      }
    }
    plate(-20, 1, 6, 10, cloth, dark, gold)
    box(-22, -3, 3, 8, pearl)
    for (let i = 0; i < 3; i++) box(-12 + i * 4, -13, 2, 4, ink)
    box(7, -14, 8, 2, ice)
  }
  if (k === 7) {
    plate(3, 0, 16, 17, skin, shade, lit)
    poly(
      '!#192843',
      -15,
      -9,
      -25,
      1,
      -32,
      9,
      -18,
      7,
      -33,
      21,
      -4,
      16,
      -16,
      26,
      10,
      20,
      22,
      10,
      21,
      6,
      2,
      7,
      -12,
      -3,
    )
    poly('#235574', -19, 13, -27, 19, 0, 14, -10, 23, 10, 18, 16, 12, 3, 14, -5, 10)
    poly('!' + cloth, -22, 6, -13, 16, 7, 15, 21, 9, 15, 5, 0, 9, -19, 0)
    poly('#ff864c', -11, 15, 5, 15, 14, 11, 1, 12, -18, 6)
    poly('!#117490', -14, 3, 1, 8, 22, 6, 20, -3, 12, -5, 0, -1, -15, -5)
    poly('#39f5ee', -8, 4, 6, 7, 21, 5, 17, -1, 9, -2, 4, 2)
    poly('#eeffff', 4, 6, 14, 6, 8, -1, 4, 0)
    poly(ink, 2, -8, 15, -10, 19, -7, 17, -12, 5, -12)
    box(9, -10, 7, 2, pearl)
    plate(-14, -2, 7, 9, cloth, coat, gold)
    box(-18, -1, 8, 3, ice)
    poly('!#17bcb3', -13, -11, -1, -16, 18, -14, 11, -21, -4, -23)
  }

  c.restore()
  // Cap both banks. Idle and locomotion frames share the hot bank.
  const maxFrames = bank === sequences ? 144 : 192
  if (bank.size >= maxFrames) bank.delete(bank.keys().next().value)
  bank.set(code, image)
  return image
}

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
  const rest = inAir ? poses.air : poses.idle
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
const sequences = new Map()
export function fighterSprite(k, pose, step = 0, action = null) {
  const bank = action ? sequences : sheets
  const code =
    k +
    '/' +
    (action ? action.move : pose) +
    '/' +
    (action?.joints ? action.joints.join(',') : action?.grip ? action.grip + action.gripFrame : step)
  if (bank.has(code)) return bank.get(code)
  const image = document.createElement('canvas')
  image.width = 184
  image.height = 116
  const c = image.getContext('2d')
  c.translate(92, 115)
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
  const bulky = [0, 2, 5].includes(k)
  const runner = pose === 'run' && !action
  const wave = Math.sin((step * Math.PI) / 4),
    lift = Math.cos((step * Math.PI) / 4)
  let [x, y, fx, fy, bx, by, toe, ty, heel, hy] = action
    ? actionJoints(k, action)
    : pose === 'side'
      ? sideJoints(k, step)
      : poses[pose] || poses.idle
  if (!action && pose === 'evade') {
    // Fold both knees under the chest, protect the face and unfold to drift.
    const tuck = Math.sin((step * Math.PI) / 6)
    x -= 8 * tuck
    y -= 7 * tuck
    fx -= 12 * tuck
    fy -= 21 * tuck
    bx += 31 * tuck
    by -= 9 * tuck
    toe += 7 * tuck
    heel += 12 * tuck
    ty += 11 * tuck
    hy += 6 * tuck
  }
  if (!action && pose === 'air') {
    // A rising knee opens into a braced landing as vertical velocity changes.
    const rise = Math.max(0, -step) / 4
    const fall = Math.max(0, step) / 4
    x += (bulky ? 5 : 9) * (rise - fall)
    fx -= 16 * rise
    fy += 22 * rise + 13 * fall
    by += 26 * fall - 24 * rise
    bx -= 8 * fall
    toe += 8 * rise - 9 * fall
    ty += 7 * rise - 21 * fall
    heel -= 12 * rise
    hy += 12 * fall
  }
  if (runner) {
    toe = 29 * wave
    heel = -toe
    ty += Math.max(0, -15 * lift)
    hy = 4 + Math.max(0, 15 * lift)
    fx = 10 - 31 * wave
    bx = 12 + 32 * wave
    fy += 6 * lift
    by -= 7 * lift
    y += Math.abs(lift) * 5
  }
  if (pose === 'reverse' && !action?.parts?.length && !action?.joints) {
    c.scale(-1, 1)
    fx = 59
    bx = -18
    toe = 19
    heel = -18
  }
  const hip = 35 + y * 0.85
  const shoulder = 60 + y
  const wide = bulky ? 1.32 : 1
  const joint = (front) => {
    const side = front ? 1 : -1,
      foot = front ? toe : heel,
      z = front ? ty : hy
    const knee = foot * 0.57 + side * (bulky ? 11 : 8) + (runner ? 9 : 0)
    const kneeY = hip * 0.54 + z * 0.68 + (front ? 4 : 0)
    shaft(side * 8, hip + 1, knee, kneeY, 9 * wide, front ? coat : midnight, ink, front ? cloth : coat)
    shaft(knee, kneeY, foot, z + 4, 7 * wide, front ? cloth : coat, midnight, front ? trim : cloth)
    plate(knee, kneeY, 8 * wide, 6.5, front ? cloth : coat, midnight, front ? gold : honey)
    const tint = k === 7 ? '#75eada' : trim
    poly(
      '!' + (front ? cloth : coat),
      foot - 8,
      z + 6,
      foot + 6,
      z + 9,
      foot + 14,
      z + 3,
      foot + 13,
      z - 2,
      foot - 8,
      z - 2,
    )
    box(foot - 7, z - 2, 19, 2, front ? tint : honey)
    if (k === 7) {
      box(foot - 9, z - 3, 25, 2, ice)
      box(foot - 9, z - 1, 4, 4, '#25bbb5')
    }
    if (bulky)
      for (let i = 0; i < 3; i++)
        poly(front ? pearl : honey, foot + i * 6, z + 5, foot + i * 6 + 5, z - 1, foot + i * 6 - 1, z)
  }
  const arm = (front) => {
    const side = front ? 1 : -1
    const a = x + side * 11,
      b = shoulder - 1
    const u = front ? fx : bx,
      v = front ? fy : by
    const elbow = (a + u) / 2 - side * 4,
      ey = (b + v) / 2 - 10
    const r = wide * (k === 3 ? 5.5 : 7)
    shaft(a, b, elbow, ey, r, front ? skin : shade, dark, lit)
    shaft(elbow, ey, u, v, r + 1, front ? cloth : coat, midnight, front ? trim : shade)
    plate(a, b, r + 3, r + 2, front ? cloth : coat, midnight, front ? gold : honey)
    if (k === 5 || k === 0 || k === 2) {
      plate(u, v, r + 4, r + 3, front ? skin : shade, dark, lit)
      for (let j = 0; j < 3; j++) box(u + 2 + j * 4, v - 3, 2, 7, shade)
    } else {
      plate(u, v, r + 1, r, front ? coat : midnight, ink, front ? trim : honey)
      box(u + 2, v - 4, 4, 6, front ? lit : shade)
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
            ? 1.14
            : pose === 'upper'
              ? 1.7
              : pose === 'low'
                ? -0.26
                : 0.03,
      )
      shaft(-16, 0, 12, 0, 3, honey, dark, gold)
      plate(9, 0, 4, 14, gold, honey, pearl)
      const blade = ready ? 59 : 38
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
  // Tail, silk, wings and packs sit behind the joints.
  if (k === 0) {
    poly('!' + shade, 1, 51 + y, -30, 28, -54, 34, -65, 47, -69, 36, -64, 21, -43, 14, -20, 15, 3, 31 + y)
    poly(skin, -7, 38 + y, -28, 20, -48, 21, -61, 28, -54, 19, -35, 15, -14, 21)
    for (let i = 0; i < 4; i++) poly(gold, -53 + i * 8, 28, -55 + i * 8, 39 + i, -46 + i * 8, 30)
  }
  if (k === 1 || k === 7) {
    const hue = k === 7 ? '#47e2da' : '#f04731'
    poly(
      '!' + hue,
      x,
      74 + y,
      -21,
      73 + y,
      -44,
      81 + y,
      -70,
      73 + y,
      -46,
      68 + y,
      -63,
      55 + y,
      -33,
      61 + y,
      -20,
      56 + y,
      x,
      64 + y,
    )
    poly(k === 7 ? '#196484' : '#921d36', -4, 65 + y, -28, 70 + y, -56, 60 + y, -36, 62 + y, -18, 55 + y)
    poly(pearl, -19, 71 + y, -42, 80 + y, -59, 75 + y, -41, 77 + y)
  }
  if (k === 2) {
    plate(x - 14, 55 + y, 34, 31, '#1b6873', '#12334e', '#74d0a8')
    for (const [u, v] of [
      [-28, 48],
      [-27, 65],
      [-13, 74],
      [-14, 38],
    ])
      gem(x + u, v + y, 10, '#137172', '#5ed790')
    poly('!#ee7441', x - 48, 78 + y, x - 30, 87 + y, x - 23, 100 + y, x - 16, 86 + y, x + 2, 77 + y)
    box(x - 39, 77 + y, 35, 4, gold)
  }
  if (k === 3) {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(x, 56 + y)
      c.scale(side === 1 ? 1 : -1, 1)
      poly('!#6b326e', 2, 1, 21, 30, 47, 42, 43, 16, 29, 1, 40, -6, 28, -25, 11, -16)
      poly('#fb7bc8', 6, 3, 22, 26, 43, 38, 34, 16, 18, 8)
      poly('#91499c', 16, -4, 32, -6, 27, -20, 14, -14)
      gem(28, 20, 6, '#652766', pearl)
      gem(21, -11, 4, gold, pearl)
      c.restore()
    }
  }
  if (k === 4) {
    for (let j = 0; j < 4; j++) {
      const u = x - 29 + j * 5,
        v = 79 + y + j * 2
      shaft(x - 13, 43 + y, u, v, 1.5, honey, ink, gold)
      poly('!#f48d52', u, v, u - 7, v + 7, u - 4, v + 15, u + 2, v + 6)
    }
  }
  if (k === 5) {
    for (const [a, b] of [
      [-30, 64],
      [-14, 72],
      [20, 69],
    ])
      poly(
        '!' + shade,
        x + a - 12,
        b - 14 + y,
        x + a - 6,
        b + 13 + y,
        x + a + 5,
        b + 17 + y,
        x + a + 9,
        b + y,
      )
  }
  if (k !== 6) joint(false)
  else {
    plate(0, 19, 20, 17, midnight, ink, shade)
    plate(0, 19, 13, 12, shade, dark, lit)
    gem(0, 19, 8, '#67d4fc', pearl)
    for (let j = -1; j < 2; j++) box(j * 10 - 2, 1, 6, 4, skin)
  }
  arm(false)
  c.save()
  c.translate(x * 0.55, hip)
  const width = bulky ? 24 : k === 3 ? 12 : 17
  poly('!' + coat, -width + 5, -3, -width - 3, 22, width - 2, 30, width + 4, 14, width - 5, -5)
  poly(cloth, -width - 1, 21, width - 2, 27, width + 2, 14, 4, 6, -11, 11)
  poly(trim, -width, 19, 2, 8, width + 1, 20, 3, 14)
  poly(gold, -width + 2, 6, width - 3, 3, width - 4, -3, -width + 2, -1)
  gem(3, 2, 6, shade, pearl)
  if (k === 3 || k === 4) {
    poly('!' + cloth, -9, 5, -22, -14, 0, -9, 14, -13, 8, 2)
    poly(trim, -7, 1, -14, -10, -3, -8)
  }
  if (k === 0 || k === 5) for (let j = 0; j < 3; j++) box(-10 + j * 5, 10 + j * 5, 22 - j * 4, 3, lit)
  c.restore()
  if (k !== 6) joint(true)
  arm(true)
  c.save()
  c.translate(x + 4, 80 + y)
  if (k === 0) {
    // A desert frill of amber shards and berry-colored scales.
    for (let i = 0; i < 7; i++) {
      c.save()
      c.rotate(-1.16 + i * 0.4)
      poly('!' + shade, -3, -10, -37, 0, -30, 12, -8, 12)
      poly(skin, -12, 1, -37, 0, -30, 12)
      box(-33, 3, 5, 4, gold)
      c.restore()
    }
    plate(2, 1, 23, 18, skin, dark, lit)
    poly('!' + skin, 4, 3, 29, 3, 35, -6, 26, -14, 0, -12, -6, -4)
    poly(lit, 3, 2, 28, 1, 29, -3, 1, -5)
    box(26, -3, 4, 2, ink)
    box(11, -10, 18, 2, dark)
    eye(10, 6, '#75f4ca')
    gem(-6, 16, 10, gold, pearl)
    gem(-6, 16, 5, '#5ae8da', '#fffcc8')
  }
  if (k === 1) {
    plate(3, 0, 16, 18, skin, shade, lit)
    poly(
      '!#793039',
      -11,
      -5,
      -17,
      -17,
      -31,
      -5,
      -25,
      1,
      -38,
      7,
      -26,
      11,
      -32,
      21,
      -15,
      18,
      -6,
      26,
      5,
      21,
      13,
      25,
      23,
      10,
      8,
      13,
      3,
      5,
      -10,
      8,
    )
    poly('#e8542b', -25, 14, -16, 16, -7, 23, 1, 17, 14, 21, 20, 12, 5, 15, -6, 12)
    poly(gold, -22, 16, -7, 23, -1, 19, -9, 19)
    plate(-12, -1, 6, 7, shade, dark, lit)
    eye(10, 3, ice)
    box(7, -10, 9, 2, dark)
    box(1, -10, 4, 5, shade)
    poly('!#d02c31', -14, -11, -2, -16, 16, -13, 11, -22, -8, -24)
    box(-6, -18, 15, 2, gold)
  }
  if (k === 2) {
    plate(3, 0, 19, 18, skin, shade, lit)
    plate(15, -6, 15, 10, '#a9dc87', shade, pearl)
    box(17, -10, 11, 2, ink)
    poly('!#244e54', -18, 8, 0, 25, 16, 18, 23, 9, 13, 7, -8, 4)
    poly(gold, -17, 8, 1, 17, 22, 9, 0, 13)
    gem(5, 17, 6, '#e75e3a', pearl)
    eye(13, 3, '#e96741')
    box(-11, -6, 5, 7, lit)
  }
  if (k === 3) {
    poly('!#472451', -11, 18, -29, 8, -22, 1, -35, -22, -23, -17, -27, -31, 3, -9, 17, 10)
    plate(3, -1, 15, 17, skin, shade, lit)
    poly('!#643571', -11, -8, -23, 10, -14, 21, -2, 19, 11, 24, 23, 9, 7, 11, 1, 5, -8, 0)
    poly('#ed7ac6', -17, 14, -8, 18, 1, 15, 13, 21, 20, 12, 10, 14, -4, 8)
    for (const [u, v] of [
      [-11, 13],
      [-1, 14],
    ]) {
      shaft(u, v, u - 12, 29, 1.4, pearl, gold)
      box(u - 15, 27, 5, 5, gold)
    }
    eye(10, 2, '#bf3ac8')
    box(8, -10, 6, 2, '#a42355')
    gem(-11, -5, 6, '#e647ac', pearl)
  }
  if (k === 4) {
    poly('!' + coat, -21, -12, -22, 9, -10, 20, 3, 23, 20, 7, 12, -12, 5, -20)
    plate(5, -1, 15, 16, skin, shade, lit)
    poly('!' + cloth, -20, -13, -20, 11, -7, 21, 10, 16, 23, 9, 4, 9, -7, 0, -12, -15)
    poly(trim, -18, 10, -7, 20, 7, 15, -6, 14, -17, 4)
    for (const a of [-12, 5]) {
      poly('!' + gold, a, 8, a - 11, 25, a - 9, 30, a - 3, 21, a - 1, 30, a + 3, 16, a + 7, 11)
      box(a - 5, 18, 3, 5, pearl)
    }
    eye(11, 2, '#9de946')
    poly('!' + coat, -10, -2, 18, -7, 11, -19, -4, -16)
    gem(-9, -7, 5, '#fb8f37', pearl)
  }
  if (k === 5) {
    plate(1, -1, 23, 20, skin, shade, lit)
    poly('!' + coat, -19, -5, -26, 8, -19, 22, -7, 20, 5, 27, 13, 18, 25, 16, 19, 7, 2, 10, -16, 2)
    poly(trim, -23, 10, -17, 22, -8, 20, 5, 26, 10, 16, 18, 17, 20, 11, -7, 14)
    plate(11, -8, 16, 10, shade, dark, skin)
    box(4, -9, 20, 3, ink)
    for (const u of [4, 19]) poly(pearl, u, -11, u + 2, 0, u + 6, -11)
    eye(12, 5, gold)
    gem(-16, 2, 7, '#88e6c7', pearl)
  }
  if (k === 6) {
    shaft(-6, 9, -10, 25, 2, shade, ink, ice)
    gem(-11, 25, 4, gold, pearl)
    plate(1, 0, 24, 17, skin, shade, lit)
    plate(8, 0, 18, 10, midnight, ink, '#547ba9')
    box(4, -3, 4, 9, ice)
    box(18, -3, 4, 9, ice)
    box(10, -6, 5, 2, '#65b2ff')
    plate(-20, 1, 6, 10, cloth, dark, gold)
    box(-22, -3, 3, 8, pearl)
    for (let i = 0; i < 3; i++) box(-12 + i * 4, -13, 2, 4, ink)
  }
  if (k === 7) {
    plate(3, 0, 16, 17, skin, shade, lit)
    poly(
      '!' + midnight,
      -12,
      -11,
      -21,
      1,
      -16,
      9,
      -28,
      19,
      -5,
      18,
      -11,
      27,
      6,
      20,
      17,
      21,
      23,
      8,
      6,
      12,
      -10,
      0,
    )
    poly('#2d697b', -20, 17, 4, 15, -6, 23, 14, 18, 19, 11, -8, 10)
    poly('!#31d3cb', -18, 11, 2, 14, 19, 11, 21, 5, 2, 8, -19, 4)
    eye(10, 1, '#42cfdf')
    box(8, -10, 8, 3, pearl)
    plate(-13, -2, 7, 8, cloth, coat, gold)
    box(-17, -2, 8, 3, ice)
  }
  c.restore()
  // A bounded bank prevents a long session with a rotating crowd from keeping every pose.
  if (action && bank.size >= 280) bank.delete(bank.keys().next().value)
  bank.set(code, image)
  return image
}

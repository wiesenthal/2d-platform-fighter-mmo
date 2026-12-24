// Every launch uses the direction of release, relative to the original grip.
// The front/back coefficient multiplies launch force. Vertical lift is in world units/s.
export const throws = {
  frill: {
    forward: ['Palm Cannon', 'Kick off both palms for a flat launch.', 1.69, 131, 0],
    back: ['Royal Reversal', 'Hurl them over your crown for distance.', 1.91, 190, 3],
    up: ['Crown Lift', 'Leap under the rival and headbutt them higher.', 0.25, 809, 0],
    down: ['Sand Press', 'Pin them low long enough to line up a clap.', 175, 109, -2],
  },
  fork: {
    forward: ['Bell Ringer', 'Kick them forward to reset your spacing.', 1.72, 242, 1],
    back: ['Crossbeam', 'Pivot and boot them behind you.', 1.92, 166, 2],
    up: ['High Anvil', 'Toss nearly straight up for an overhead cut.', 0.12, 574, 1],
    down: ['Pommel Check', 'Bounce them into reach for a jump attack.', 116, 537, -3],
  },
  shell: {
    forward: ['Undercurrent', 'Drive them away with a low shell check.', 1.97, 70, 2],
    back: ['Tidal Roll', 'Sling them high over the shell.', 1.67, 349, 4],
    up: ['Blowhole', 'Pop them just ahead, then jump straight into a claw swipe.', 0.32, 539, -3],
    down: ['Reef Pin', 'Crush them under the shell for damage at close range.', 141, 209, 6],
  },
  silk: {
    forward: ['Partner Step', 'Launch on a diagonal and follow through the air.', 0.94, 418, -1],
    back: ['Silk Exchange', 'Turn the toss into another side special.', 1.34, 259, 0],
    up: ['Duet', 'Chase the rising rival and regain Side B.', 0.14, 606, -2],
    down: ['Snap Thread', 'Bounce them straight up. They stay within reach.', 34, 511, -3],
  },
  arrow: {
    forward: ['Long Cast', 'Push them out to spear-tip range.', 1.63, 137, 0],
    back: ['Briar Sling', 'Cast the rival behind you and slow their retreat.', 1.42, 258, 1],
    up: ['High Branch', 'Send them overhead for a vine chase.', 0.23, 652, 1],
    down: ['Root Bind', 'Bounce them in front. Jump into a forward thrust.', 369, 488, -3],
  },
  stone: {
    forward: ['Quarry Punt', 'Finish the lift with a crushing forward blow.', 2.11, 122, 4],
    back: ['Overburden', 'Heave them behind you in a steep arc.', 1.83, 387, 5],
    up: ['Fault Lift', 'Launch almost vertically with both fists.', 0.07, 923, 3],
    down: ['Bedrock', 'Bury them at your feet for a heavy punish.', 50, 96, 2],
  },
  magnet: {
    forward: ['Repulsor', 'Fire horizontally and recoil away.', 1.8, 60, 0],
    back: ['Pole Switch', 'Reverse the field and recharge your rotor.', 1.46, 179, 1],
    up: ['Sky Magnet', 'Release high over your head. The pulse slows them.', 0.11, 803, -1],
    down: ['Ground Fault', 'Discharge into the floor to slow your rival.', 113, 291, -1],
  },
  thruster: {
    forward: ['Relay Pass', 'Follow your toss with a running start.', 1.26, 226, 0],
    back: ['Baton Turn', 'Kick behind you, turn and recover your dodge.', 1.7, 188, 2],
    up: ['Pole Position', 'Leap beside the target. Regain Side B.', 0.42, 631, -1],
    down: ['Starting Gun', 'Bounce them into a close running follow-up.', 185, 390, -2],
  },
}

// A fresh attack during the grip buys one extra hit at the cost of a longer hold.
// One per catch keeps a team from trapping a player in an endless clinch.
export const clinches = {
  frill: ['Jaw Check', 4, 'glove', 69],
  fork: ['Hilt Strike', 3, 'pommel', 48],
  shell: ['Reef Bash', 4, 'scale', 66],
  silk: ['Silk Knee', 2, 'heel', 41],
  arrow: ['Short Haft', 3, 'haft', 54],
  stone: ['Crag Hook', 5, 'knuckle', 62],
  magnet: ['Clamp Shock', 3, 'clamp', 64],
  thruster: ['Relay Knee', 3, 'skate', 51],
}
export function throwRows(weapon) {
  const [title, damage] = clinches[weapon]
  return [
    ['U J', title, 'Tap J once during the grab for ' + damage + '% before the throw.', 'pummel'],
    ...Object.entries(throws[weapon]).map(([dir, [name, detail]]) => [
      'U ' + { forward: '→', back: '←', up: '↑', down: '↓' }[dir],
      name,
      detail,
      'throw' + dir[0].toUpperCase() + dir.slice(1),
    ]),
  ]
}
export function launchThrow(f, b, face, dir, force, weapon) {
  const [, , x, lift] = throws[weapon][dir]
  const low = dir === 'down'
  b.vx = face * (low ? x : x * force)
  b.vy = -(lift + (low ? 0 : force * (dir === 'up' ? 0.79 : 0.425)))
  if (low) {
    b.stun = {
      frill: 0.432,
      fork: 0.405,
      shell: 0.453,
      silk: 0.315,
      arrow: 0.48,
      stone: 0.492,
      magnet: 0.352,
      thruster: 0.324,
    }[weapon]
    f.lock = 0.097
  }
  switch (weapon) {
    case 'frill':
      if (dir === 'up') {
        f.vy = -311
        f.ground = -1
      }
      break
    case 'fork':
      if (dir === 'up') {
        f.lock = 0.13
        b.stun = 0.4
      }
      if (dir === 'back') f.vx = -face * 138
      break
    case 'shell':
      if (low) f.lock = 0.236
      if (dir === 'up') {
        f.lock = 0.094
        b.stun = 0.48
      }
      break
    case 'silk':
      if (dir === 'back' || dir === 'up') f.sideCd = 0
      if (dir === 'forward' || dir === 'up') {
        f.ground = -1
        f.vy = dir === 'up' ? -703 : -510
        f.vx = dir === 'up' ? 0 : face * 461
        f.lock = 0.08
      }
      break
    case 'arrow':
      if (dir === 'back') b.slow = 0.8
      if (dir === 'up') {
        f.lock = 0.145
        b.stun = 0.378
      }
      break
    case 'stone':
      f.lock = low ? 0.158 : 0.245
      break
    case 'magnet':
      if (low || dir === 'up') b.slow = 0.89
      if (dir === 'back') f.sideCd = 0
      if (dir === 'forward') f.vx = -face * 520
      break
    case 'thruster':
      if (dir === 'up') {
        f.ground = -1
        f.vy = -703
        f.lock = 0.08
        f.sideCd = 0
      } else if (dir === 'back') {
        f.face = face
        f.dashCd = 0
      } else {
        f.vx = face * (low ? 294 : 619)
        f.lock = 0.06
        f.sprintTime = 0.28
      }
      break
  }
}

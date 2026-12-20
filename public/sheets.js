import { poses } from './poses.js'
import { sequences } from './animation-frames.js'

const boxes = {
  idle: [
    [12, 53, 636, 574],
    [692, 46, 517, 581],
    [3, 677, 588, 551],
    [632, 677, 607, 551],
  ],
  strike: [
    [21, 159, 614, 369],
    [630, 132, 606, 396],
    [15, 772, 612, 358],
    [634, 767, 606, 363],
  ],
  run: [
    [25, 97, 565, 452],
    [665, 88, 580, 481],
    [18, 725, 564, 465],
    [645, 715, 580, 485],
  ],
  step: [
    [33, 68, 529, 529],
    [692, 54, 520, 543],
    [21, 682, 577, 532],
    [640, 680, 569, 534],
  ],
  air: [
    [41, 10, 562, 592],
    [689, 1, 477, 611],
    [50, 625, 487, 596],
    [650, 624, 560, 602],
  ],
  hurt: [
    [5, 75, 593, 508],
    [627, 49, 595, 554],
    [4, 700, 570, 500],
    [616, 705, 609, 506],
  ],
  ready: [
    [10, 119, 574, 452],
    [659, 121, 572, 450],
    [14, 750, 582, 450],
    [635, 773, 594, 427],
  ],
}

const cuts = {
  town: [
    [32, 69, 450, 405],
    [533, 97, 470, 379],
    [1051, 20, 462, 464],
    [22, 573, 478, 419],
    [539, 571, 455, 419],
    [1039, 582, 480, 415],
  ],
  props: [
    [18, 19, 481, 479],
    [558, 4, 412, 502],
    [1050, 6, 466, 502],
    [39, 618, 428, 317],
    [594, 590, 350, 352],
    [1129, 562, 291, 396],
  ],
  beasts: [
    [44, 146, 337, 268],
    [452, 58, 476, 357],
    [978, 8, 554, 402],
    [1, 510, 415, 490],
    [411, 446, 509, 557],
    [915, 442, 619, 561],
  ],
  folk: [
    [99, 0, 291, 472],
    [532, 8, 414, 463],
    [1064, 5, 464, 463],
    [2, 500, 471, 522],
    [471, 469, 545, 549],
    [1023, 462, 507, 555],
  ],
}

const motionTracks = [
  ['wind', 'upper', 'low', 'plunge'],
  ['kick', 'guard', 'reel', 'reverse'],
]
const baseTracks = ['idle', 'run', 'strike', 'air']
const frame = (source, box, threshold, pose) => ({ source, box, threshold, pose })

// Each entry identifies both a source cell and its slot in the renderer.
// The packer, the browser and the original-art fallback share these coordinates.
export function fighterCells(k) {
  const group = Math.floor(k / 4)
  const row = k % 4
  const company = group >= 4 ? group - 4 : group + 4
  const cells =
    group === 0
      ? Object.entries(boxes).map(([pose, rows]) => frame(pose, rows[row], 151, pose))
      : baseTracks.map((pose, i) => frame('company' + company, poses[company][row][i], 163, pose))
  for (const [n, tracks] of motionTracks.entries()) {
    const id = group + n * 9
    tracks.forEach((pose, i) => cells.push(frame('motion' + id, sequences[id][row][i], 163, pose)))
  }
  return cells
}

export const sceneryCells = [
  frame('terrain', [0, 0, 2172, 724], 0),
  frame('island', [0, 0, 2172, 724], 0),
  ...Object.entries(cuts).flatMap(([name, rows]) =>
    rows.map((box) => frame(name, box, name === 'folk' ? 231 : 170)),
  ),
]

// Leave a gutter around each cell to avoid bleeding between nearby silhouettes.
export function layout(cells, limit) {
  let x = 2,
    y = 2,
    row = 0
  const boxes = []
  for (const cell of cells) {
    const [, , w, h] = cell.box
    const scale = Math.min(1, limit(cell) / Math.max(w, h))
    const width = Math.round(w * scale)
    const height = Math.round(h * scale)
    if (x + width + 2 > 1536) {
      x = 2
      y += row + 4
      row = 0
    }
    boxes.push([x, y, width, height])
    x += width + 4
    row = Math.max(row, height)
  }
  return { cells, boxes, width: 1536, height: y + row + 2 }
}

export function arrivalSheet(count) {
  const idle = Array.from({ length: count }, (_, i) => fighterCells(i)[0])
  const limits = { terrain: 768, island: 304, town: 176, props: 128 }
  return layout([...idle, ...sceneryCells], ({ source }) => limits[source] || 112)
}

export function actionSheet(k) {
  return layout(fighterCells(k), ({ pose }) => (pose === 'idle' ? 248 : 224))
}

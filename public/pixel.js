export function poly(c, fill, xy, stroke, width = 3) {
  c.beginPath()
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.closePath()
  if (stroke) {
    c.lineJoin = 'round'
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
  c.fillStyle = fill
  c.fill()
}
export function disk(c, x, y, r, col) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
export function box(c, x, y, w, h, col) {
  c.fillStyle = col
  c.fillRect(x, y, w, h)
}
export function spark(c, x, y, r, col) {
  poly(c, col, [
    x - r,
    y,
    x - r * 0.24,
    y - r * 0.22,
    x,
    y - r,
    x + r * 0.18,
    y - r * 0.22,
    x + r,
    y,
    x + r * 0.24,
    y + r * 0.22,
    x,
    y + r,
    x - r * 0.24,
    y + r * 0.22,
  ])
}

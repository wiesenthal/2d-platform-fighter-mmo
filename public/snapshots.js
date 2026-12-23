// A full fighter has at least 28 fields. A short row contains its ID, a
// bit for each changed field, then those values in order. A bare ID reuses
// the whole row. Each packet still lists everyone visible in draw order.
const fullLength = 28
export function frameIndex(rows) {
  return new Map(rows.map((row) => [row[0], row]))
}
export function changes(rows, previous) {
  return rows.map((row) => {
    const old = previous.get(row[0])
    if (!old || old.length !== row.length || row.length > 31) return row
    const diff = [row[0], 0]
    for (let i = 1; i < row.length; i++) {
      if (row[i] === old[i]) continue
      diff[1] |= 1 << i
      diff.push(row[i])
    }
    return diff.length >= fullLength ? row : diff.length === 2 ? row[0] : diff
  })
}

export class SnapshotReader {
  read(packet) {
    if (packet.base != null) {
      if (packet.base !== this.tick || !this.index) return false
      const rows = packet.frames
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        if (typeof row === 'number') {
          if (!this.index.has(row)) return false
          rows[i] = this.index.get(row)
        } else if (row.length < fullLength) {
          const old = this.index.get(row[0])
          if (!old) return false
          const copy = old.slice()
          let j = 2
          for (let field = 1; field < copy.length; field++) if (row[1] & (1 << field)) copy[field] = row[j++]
          rows[i] = copy
        }
      }
    }
    this.tick = packet.tick
    this.index = frameIndex(packet.frames)
    return true
  }
}

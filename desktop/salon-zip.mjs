// USC-HairSalon 发型库（hairstyles.zip，3.2GB）离线读取工具。
// 该 zip 的目录在文件尾部（zip64），按需只解压单个条目，避免把 3.2GB 整包载入内存。
import fs from 'node:fs'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const SALON_ZIP_DEFAULT = fileURLToPath(new URL('./.cache/hairstyles.zip', import.meta.url))

export function openSalonZip(zipPath = SALON_ZIP_DEFAULT) {
  const file = String(zipPath)
  const fd = fs.openSync(file, 'r')
  const size = fs.fstatSync(fd).size
  const tailLen = Math.min(size, 1 << 20)
  const tail = Buffer.alloc(tailLen)
  fs.readSync(fd, tail, 0, tailLen, size - tailLen)
  let e = -1
  for (let i = tailLen - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) { e = i; break }
  }
  if (e < 0) { fs.closeSync(fd); throw new Error('not a zip (no EOCD): ' + file) }
  let n = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16)
  if (n === 0xffff || cdOff === 0xffffffff) {
    const zoff = Number(tail.readBigUInt64LE(e - 20 + 8))
    const z = Buffer.alloc(56)
    fs.readSync(fd, z, 0, 56, zoff)
    n = Number(z.readBigUInt64LE(32)); cdSize = Number(z.readBigUInt64LE(40)); cdOff = Number(z.readBigUInt64LE(48))
  }
  const cd = Buffer.alloc(cdSize)
  fs.readSync(fd, cd, 0, cdSize, cdOff)
  const entries = new Map()
  let ptr = 0
  for (let i = 0; i < n; i++) {
    if (cd.readUInt32LE(ptr) !== 0x02014b50) break
    const method = cd.readUInt16LE(ptr + 10)
    const csize = cd.readUInt32LE(ptr + 20), usize = cd.readUInt32LE(ptr + 24)
    const nl = cd.readUInt16LE(ptr + 28), el = cd.readUInt16LE(ptr + 30), cl = cd.readUInt16LE(ptr + 32)
    const lho = cd.readUInt32LE(ptr + 42)
    const name = cd.slice(ptr + 46, ptr + 46 + nl).toString('utf8')
    entries.set(name, { name, method, csize, usize, lho })
    ptr += 46 + nl + el + cl
  }
  return {
    file, size, entries,
    read(name) {
      const ent = entries.get(name)
      if (!ent) throw new Error('no such entry: ' + name)
      const head = Buffer.alloc(30)
      fs.readSync(fd, head, 0, 30, ent.lho)
      if (head.readUInt32LE(0) !== 0x04034b50) throw new Error('bad local header for ' + name)
      const off = ent.lho + 30 + head.readUInt16LE(26) + head.readUInt16LE(28)
      const raw = Buffer.alloc(ent.csize)
      fs.readSync(fd, raw, 0, ent.csize, off)
      if (ent.method === 0) return raw
      if (ent.method === 8) return zlib.inflateRawSync(raw)
      throw new Error('unsupported compression method ' + ent.method + ' for ' + name)
    },
    close() { fs.closeSync(fd) },
  }
}

/** 读取 USC .data 发丝文件：int32 n；每条 int32 m + m*3 float32 (x,y,z)。 */
export function parseUscStrands(buf) {
  let off = 0
  const n = buf.readInt32LE(off); off += 4
  const strands = []
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  for (let i = 0; i < n; i++) {
    const m = buf.readInt32LE(off); off += 4
    if (m <= 0) continue
    const pts = new Float32Array(m * 3)
    for (let j = 0; j < m * 3; j++) {
      const v = buf.readFloatLE(off + j * 4)
      pts[j] = v
      if (v < (j % 3 === 0 ? minX : j % 3 === 1 ? minY : minZ)) {
        if (j % 3 === 0) minX = v; else if (j % 3 === 1) minY = v; else minZ = v
      }
      if (v > (j % 3 === 0 ? maxX : j % 3 === 1 ? maxY : maxZ)) {
        if (j % 3 === 0) maxX = v; else if (j % 3 === 1) maxY = v; else maxZ = v
      }
    }
    off += m * 12
    strands.push({ m, pts })
  }
  return { n, strands, bbox: { minX, minY, minZ, maxX, maxY, maxZ }, consumed: off }
}

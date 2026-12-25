// 人偶工坊 · 极简 WebM（Matroska）封装器
// 把 WebCodecs VideoEncoder 产出的 VP9 帧（EncodedVideoChunk）封装成可播放的 .webm 文件。
// 输出结构：EBML 头 + Segment{ Info, Tracks, Cluster... }，单个视频轨，单簇可覆盖 32 秒。
// 参考资料：Matroska / WebM 规范（EBML 变长整数、元素 ID、SimpleBlock 布局）。

const encoder = new TextEncoder()

function concat(parts) {
  let length = 0
  for (const p of parts) length += p.length
  const out = new Uint8Array(length)
  let offset = 0
  for (const p of parts) { out.set(p, offset); offset += p.length }
  return out
}

function idBytes(id) {
  const bytes = []
  let v = id
  while (v > 0) { bytes.unshift(v & 0xff); v = Math.floor(v / 256) }
  return new Uint8Array(bytes)
}

function uintBytes(n) {
  const bytes = []
  let v = Math.max(0, Math.floor(n))
  do { bytes.unshift(v & 0xff); v = Math.floor(v / 256) } while (v > 0)
  return new Uint8Array(bytes)
}

// EBML 变长整数（带长度标记位）
function vint(n, len) {
  if (!len) {
    len = 1
    while (len < 8 && n >= 2 ** (7 * len) - 1) len++
  }
  const out = new Uint8Array(len)
  let v = n
  for (let i = len - 1; i >= 0; i--) { out[i] = v % 256; v = Math.floor(v / 256) }
  out[0] |= 0x80 >> (len - 1)
  return out
}

// 通用元素：ID + 长度 + 子内容（二进制块或数字）
function elem(id, ...parts) {
  const payload = concat(parts)
  return concat([idBytes(id), vint(payload.length), payload])
}
const uintElem = (id, n) => elem(id, uintBytes(n))
const floatElem = (id, n) => {
  const b = new Uint8Array(8)
  new DataView(b.buffer).setFloat64(0, n)
  return elem(id, b)
}
const strElem = (id, s) => elem(id, encoder.encode(s))

/**
 * @param {{data: Uint8Array, ts: number, key: boolean}[]} frames VideoEncoder 输出的帧（ts 单位为微秒）
 * @param {{width:number, height:number, fps:number, durationMs:number}} meta
 * @returns {Uint8Array} 完整的 .webm 文件字节
 */
export function muxWebM(frames, meta) {
  const {width, height, fps, durationMs} = meta

  const ebml = elem(0x1A45DFA3,
    uintElem(0x4286, 1), // EBMLVersion
    uintElem(0x42F7, 1), // EBMLReadVersion
    uintElem(0x42F2, 4), // EBMLMaxIDLength
    uintElem(0x42F3, 8), // EBMLMaxSizeLength
    strElem(0x4282, 'webm'), // DocType
    uintElem(0x4287, 4), // DocTypeVersion
    uintElem(0x4285, 2), // DocTypeReadVersion
  )

  const info = elem(0x1549A966,
    uintElem(0x2AD7B1, 1000000), // TimecodeScale = 1ms
    floatElem(0x4489, durationMs), // Duration
    strElem(0x4D80, 'Humanoit Studio'), // MuxingApp
    strElem(0x5741, 'Humanoit Studio'), // WritingApp
  )

  const video = elem(0xE0, uintElem(0xB0, width), uintElem(0xBA, height))
  const track = elem(0xAE,
    uintElem(0xD7, 1), // TrackNumber
    uintElem(0x73C5, 1), // TrackUID
    uintElem(0x83, 1), // TrackType: video
    uintElem(0x23E383, Math.round(1e9 / fps)), // DefaultDuration（纳秒）
    strElem(0x86, 'V_VP9'), // CodecID
    video,
  )
  const tracks = elem(0x1654AE6B, track)

  // 按簇切分：每簇时间码从 0 开始，SimpleBlock 相对时间码为有符号 16 位（毫秒）
  const clusters = []
  let clusterTime = 0
  let blocks = []
  const flushCluster = () => {
    if (!blocks.length) return
    clusters.push(elem(0x1F43B675, uintElem(0xE7, clusterTime), ...blocks))
    blocks = []
  }
  for (const frame of frames) {
    const ms = Math.round(frame.ts / 1000)
    if (!blocks.length) clusterTime = ms
    let rel = ms - clusterTime
    if (rel > 30000) { flushCluster(); clusterTime = ms; rel = 0 }
    const header = new Uint8Array([0x81, (rel >> 8) & 0xff, rel & 0xff, frame.key ? 0x80 : 0x00])
    blocks.push(elem(0xA3, header, frame.data))
  }
  flushCluster()

  const segment = elem(0x18538067, info, tracks, ...clusters)
  return concat([ebml, segment])
}

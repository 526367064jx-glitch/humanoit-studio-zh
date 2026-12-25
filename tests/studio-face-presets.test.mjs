// 人偶工坊 · 更多脸型 40 款命名面部预设的纯数据校验（node --test tests/studio-face-presets.test.mjs）
import test from 'node:test'
import assert from 'node:assert/strict'
import { FACE_PRESET_GROUPS, FACE_PRESETS } from '../src/studio-app/face-presets.js'

// 编辑器原生 face.* 控制项（36 项，范围均为 -100..100，0 为默认）
const FACE_IDS = [
  'face.faceWidth', 'face.forehead', 'face.temples', 'face.skullDepth', 'face.browHeight', 'face.browArch',
  'face.browDepth', 'face.eyeSize', 'face.eyeSpace', 'face.eyeHeight', 'face.eyeDepth', 'face.eyeTilt', 'face.eyeOpen',
  'face.eyeWidth', 'face.bridge', 'face.noseWidth', 'face.noseLength', 'face.noseDepth', 'face.tipAngle',
  'face.cheekbone', 'face.cheekHeight', 'face.cheekVolume', 'face.mouthWidth', 'face.mouthHeight', 'face.mouthDepth',
  'face.upperLip', 'face.lowerLip', 'face.cornerLift', 'face.jawWidth', 'face.jawHeight', 'face.chinLength',
  'face.chinDepth', 'face.chinWidth', 'face.earSize', 'face.earHeight', 'face.earAngle'
]

test('更多脸型共 40 款，分 5 组每组 8 款', () => {
  assert.equal(FACE_PRESETS.length, 40)
  assert.equal(FACE_PRESET_GROUPS.length, 5)
  assert.deepEqual(FACE_PRESET_GROUPS.map(g => g.id), ['classic', 'mood', 'trend', 'editorial', 'cinematic'])
  for (const g of FACE_PRESET_GROUPS) {
    assert.match(g.zh, /^[\u4e00-\u9fff]{2,8}$/)
    assert.ok(g.en.length > 0)
    assert.equal(FACE_PRESETS.filter(p => p.group === g.id).length, 8, `分组 ${g.id} 数量不是 8`)
  }
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.id)).size)
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.zh)).size)
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.en)).size)
})

test('每款预设的名称、描述与双语字段齐全', () => {
  for (const p of FACE_PRESETS) {
    assert.match(p.id, /^[a-zA-Z][a-zA-Z0-9]*$/, `id 格式 ${p.id}`)
    assert.match(p.zh, /^[\u4e00-\u9fff]{2,8}$/, `${p.id} 中文名不是 2-8 个汉字：${p.zh}`)
    assert.match(p.en, /^[\x20-\x7E]+$/, `${p.id} 英文名含非 ASCII 字符：${p.en}`)
    assert.ok(p.descZh.length >= 12 && /[\u4e00-\u9fff]/.test(p.descZh), `${p.id} 中文描述过短或缺失`)
    assert.ok(p.descEn.length >= 20 && /^[\x20-\x7E\u2014\u2018\u2019\u201C\u201D]+$/.test(p.descEn), `${p.id} 英文描述缺失或含不支持字符`)
  }
})

test('预设只写入合法的 face.* 控制项，数值为 -40..40 内的整数', () => {
  for (const p of FACE_PRESETS) {
    const entries = Object.entries(p.values)
    assert.ok(entries.length >= 8, `${p.id} 改动项过少（${entries.length}）`)
    for (const [id, value] of entries) {
      assert.ok(FACE_IDS.includes(id), `${p.id} 使用了未登记的控件 ${id}`)
      assert.equal(typeof value, 'number', `${p.id} ${id} 不是数字`)
      assert.ok(Number.isInteger(value), `${p.id} ${id}=${value} 不是整数`)
      assert.ok(value >= -40 && value <= 40, `${p.id} ${id}=${value} 超出范围`)
    }
  }
})

test('全部预设合计覆盖大部分面部控制项，且任意两款互不相同', () => {
  const used = new Set()
  for (const p of FACE_PRESETS) for (const id of Object.keys(p.values)) used.add(id)
  assert.ok(used.size >= 30, `预设仅覆盖 ${used.size} 个面部控制项`)
  // 骨相与五官都应被调到：至少覆盖脸宽、颧骨、下颌、下巴、眼、眉、鼻、唇
  for (const id of ['face.faceWidth', 'face.cheekbone', 'face.jawWidth', 'face.chinLength', 'face.eyeSize', 'face.browArch',
    'face.bridge', 'face.noseWidth', 'face.mouthWidth', 'face.upperLip']) {
    assert.ok(used.has(id), `没有预设调整 ${id}`)
  }
  const signatures = FACE_PRESETS.map(p => JSON.stringify(Object.keys(p.values).sort().map(k => [k, p.values[k]])))
  assert.equal(new Set(signatures).size, FACE_PRESETS.length)
})

test('预设数据可被安全地序列化往返（WebView 消息传输无函数/NaN/undefined）', () => {
  const round = JSON.parse(JSON.stringify({ groups: FACE_PRESET_GROUPS, presets: FACE_PRESETS }))
  assert.deepEqual(round.groups, FACE_PRESET_GROUPS)
  assert.deepEqual(round.presets, FACE_PRESETS)
  for (const p of FACE_PRESETS) assert.equal(Object.getPrototypeOf(p), Object.prototype)
})

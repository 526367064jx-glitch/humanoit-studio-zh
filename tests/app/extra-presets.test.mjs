// 人偶工坊 · 扩展脸型/服装预设的纯数据与衣柜构建校验
import test from 'node:test'
import assert from 'node:assert/strict'
import { FACE_PRESET_GROUPS, FACE_PRESETS } from '../../src/studio-app/face-presets.js'
import { CLOTH_CATEGORIES, CLOTH_GARMENTS, CLOTH_OUTFITS } from '../../src/studio-app/clothing.js'
import { addGarmentPreset, findPreset, garmentPresets, presetRegions } from '../../src/clothing/atelier.js'
import { conflicts, garmentSlot } from '../../src/clothing/definitions.js'
import { createGarment, createWardrobe, packWardrobe, resetRegion } from '../../src/clothing/wardrobe.js'
import { wearOutfit } from '../../src/clothing/outfits.js'

// 编辑器原生 face.* 控制项（36 项，范围均为 -40..40，0 为默认）
const FACE_IDS = [
  'face.faceWidth', 'face.forehead', 'face.temples', 'face.skullDepth', 'face.browHeight', 'face.browArch',
  'face.browDepth', 'face.eyeSize', 'face.eyeSpace', 'face.eyeHeight', 'face.eyeDepth', 'face.eyeTilt', 'face.eyeOpen',
  'face.eyeWidth', 'face.bridge', 'face.noseWidth', 'face.noseLength', 'face.noseDepth', 'face.tipAngle',
  'face.cheekbone', 'face.cheekHeight', 'face.cheekVolume', 'face.mouthWidth', 'face.mouthHeight', 'face.mouthDepth',
  'face.upperLip', 'face.lowerLip', 'face.cornerLift', 'face.jawWidth', 'face.jawHeight', 'face.chinLength',
  'face.chinDepth', 'face.chinWidth', 'face.earSize', 'face.earHeight', 'face.earAngle'
]

const NEW_GROUPS = ['editorial', 'cinematic']
const NEW_FACES = [
  'highCheekSquare', 'sharpHeart', 'facetedDiamond', 'longOval', 'neotenous', 'elder', 'rugged', 'runway',
  'exotic', 'fragile', 'villain', 'noirDetective', 'warrior', 'vampire', 'tragic', 'sculpted'
]
const NEW_GARMENTS = [
  'cardiganMist', 'knitStripe', 'leatherCognac', 'satinSlip',
  'hoodieTangerine', 'longTeeCream', 'cutoffLight', 'plaidSage'
]
const NEW_OUTFITS = [
  'smart-cardigan', 'smart-satin-tights', 'casual-stripe', 'casual-tangerine', 'casual-cream',
  'work-sage', 'work-cognac', 'home-cream', 'sleep-satin', 'winter-cognac', 'formal-satin'
]

function faceDistance(a, b) {
  let n = 0
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) n++
  return n
}

test('脸型扩到至少 40 款，新增 editorial / cinematic 组各有 8 款', () => {
  assert.ok(FACE_PRESETS.length >= 40, `脸型仅 ${FACE_PRESETS.length} 款`)
  assert.ok(FACE_PRESET_GROUPS.length >= 5)
  const ids = FACE_PRESET_GROUPS.map(g => g.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of NEW_GROUPS) {
    const group = FACE_PRESET_GROUPS.find(g => g.id === id)
    assert.ok(group, `缺少分组 ${id}`)
    assert.equal(FACE_PRESETS.filter(p => p.group === id).length, 8, `分组 ${id} 不是 8 款`)
  }
  for (const p of FACE_PRESETS) assert.ok(ids.includes(p.group), `${p.id} 分组不存在`)
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.id)).size)
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.zh)).size)
  assert.equal(FACE_PRESETS.length, new Set(FACE_PRESETS.map(p => p.en)).size)
  for (const id of NEW_FACES) assert.ok(FACE_PRESETS.some(p => p.id === id), `缺少新脸型 ${id}`)
})

test('每款脸型双语名称描述齐全，至少 8 个合法 face.* 键且在 [-40,40] 内', () => {
  for (const p of FACE_PRESETS) {
    assert.match(p.id, /^[a-zA-Z][a-zA-Z0-9]*$/, `id 格式 ${p.id}`)
    assert.match(p.zh, /^[\u4e00-\u9fff]{2,8}$/, `${p.id} 中文名 ${p.zh}`)
    assert.match(p.en, /^[\x20-\x7E]+$/, `${p.id} 英文名含非 ASCII 字符：${p.en}`)
    assert.ok(p.descZh.length >= 12 && /[\u4e00-\u9fff]/.test(p.descZh), `${p.id} 中文描述过短`)
    assert.ok(p.descEn.length >= 20 && /^[\x20-\x7E\u2014\u2018\u2019\u201C\u201D]+$/.test(p.descEn), `${p.id} 英文描述无效`)
    const entries = Object.entries(p.values)
    assert.ok(entries.length >= 8, `${p.id} 仅 ${entries.length} 个键`)
    for (const [id, value] of entries) {
      assert.ok(FACE_IDS.includes(id), `${p.id} 使用了未登记控件 ${id}`)
      assert.ok(Number.isInteger(value), `${p.id} ${id}=${value} 不是整数`)
      assert.ok(value >= -40 && value <= 40, `${p.id} ${id}=${value} 超出 [-40,40]`)
    }
  }
})

test('新增 16 款脸型两两及与旧款之间至少 8 个键的取值不同', () => {
  const fresh = FACE_PRESETS.filter(p => NEW_FACES.includes(p.id))
  assert.equal(fresh.length, NEW_FACES.length)
  for (const p of fresh) {
    for (const q of FACE_PRESETS) {
      if (p === q) continue
      assert.ok(faceDistance(p.values, q.values) >= 8, `${p.id} 与 ${q.id} 仅差 ${faceDistance(p.values, q.values)} 个键`)
    }
  }
})

test('新增 8 个服装变体可被 findPreset / garmentPresets 查到，中英文名齐全且类型可构建', () => {
  const ids = garmentPresets.map(p => p.id)
  assert.equal(new Set(ids).size, ids.length, 'garmentPresets id 不唯一')
  for (const id of NEW_GARMENTS) {
    const preset = findPreset(id)
    assert.ok(preset, `findPreset 找不到 ${id}`)
    assert.equal(preset.id, id)
    assert.ok(garmentSlot(preset.type), `${id} 的 type ${preset.type} 不是可用服装类型`)
    const names = CLOTH_GARMENTS[id]
    assert.ok(Array.isArray(names) && names.length === 2, `CLOTH_GARMENTS 缺少 ${id}`)
    assert.ok(/[\u4e00-\u9fff]/.test(names[0]), `${id} 缺少中文名`)
    assert.match(names[1], /^[\x20-\x7E]+$/, `${id} 英文名含非 ASCII 字符`)
    assert.equal(typeof preset.name, 'string')
    assert.ok(preset.name.length > 0)
  }
})

test('新服装变体通过 addGarmentPreset 构建后与原款配色/面料不同，且 presetRegions 可完整重置', () => {
  const signature = regions => JSON.stringify(Object.entries(regions).map(([key, r]) => [
    key, r.fabric, r.material?.color, r.material?.shader, r.material?.roughness,
    r.material?.woolStripe ?? null, r.material?.stripeColor ?? null
  ]))
  for (const id of NEW_GARMENTS) {
    const state = { look: {}, wardrobe: createWardrobe() }
    const item = addGarmentPreset(state, id)
    assert.ok(item && item.visible, `${id} 未生成可见衣物`)
    assert.equal(item.preset, id)
    const regions = presetRegions(item)
    assert.ok(regions && Object.keys(regions).length > 0, `${id} 无法重置`)
    const base = createGarment(item.type)
    assert.notEqual(signature(regions), signature(base.regions), `${id} 与原款 ${item.type} 无任何配色/面料差异`)
    const copy = structuredClone(item)
    const expected = structuredClone(copy.regions)
    copy.regions.whole.material.color = '#ffffff'
    resetRegion(copy, 'whole', presetRegions(copy))
    assert.deepEqual(copy.regions, expected, `${id} 重置后与预设状态不一致`)
  }
})

test('服装库至少 40 套搭配，新增 11 套全部使用真实 preset id、无同槽冲突、中英文名齐全', () => {
  assert.ok(CLOTH_OUTFITS.length >= 40, `搭配仅 ${CLOTH_OUTFITS.length} 套`)
  assert.equal(CLOTH_OUTFITS.length, new Set(CLOTH_OUTFITS.map(o => o.id)).size)
  assert.equal(CLOTH_OUTFITS.length, new Set(CLOTH_OUTFITS.map(o => o.zh)).size)
  const categoryIds = new Set(CLOTH_CATEGORIES.map(c => c.id))
  for (const outfit of CLOTH_OUTFITS) {
    assert.ok(categoryIds.has(outfit.cat), `${outfit.id} 分类不存在`)
    assert.ok(outfit.ids.length >= 2, `${outfit.id} 组成过少`)
    assert.ok(/[\u4e00-\u9fff]/.test(outfit.zh))
    assert.match(outfit.en, /^[\x20-\x7E\u00B7\u2014]+$/)
    for (const id of outfit.ids) {
      assert.ok(findPreset(id), `${outfit.id} 使用了不存在的 preset ${id}`)
      assert.ok(CLOTH_GARMENTS[id], `${outfit.id} 的 ${id} 缺少 CLOTH_GARMENTS 中英文名`)
    }
    for (let i = 0; i < outfit.ids.length; i++) {
      for (let j = i + 1; j < outfit.ids.length; j++) {
        const a = findPreset(outfit.ids[i]).type
        const b = findPreset(outfit.ids[j]).type
        assert.equal(conflicts(a, b), false, `${outfit.id} 内 ${outfit.ids[i]} 与 ${outfit.ids[j]} 槽位冲突`)
      }
    }
  }
  for (const id of NEW_OUTFITS) assert.ok(CLOTH_OUTFITS.some(o => o.id === id), `缺少新搭配 ${id}`)
})

test('新搭配可通过 wearOutfit 完整穿上并保持所有件可见', () => {
  for (const id of NEW_OUTFITS) {
    const outfit = CLOTH_OUTFITS.find(o => o.id === id)
    const build = { look: {}, wardrobe: createWardrobe() }
    for (const piece of outfit.ids) addGarmentPreset(build, piece)
    const packed = packWardrobe(build.wardrobe)
    const state = { look: {} }
    wearOutfit(state, packed)
    const visible = state.wardrobe.items.filter(i => i.visible)
    // 配饰按名称识别（item.accessory 是设计对象，不写回 preset 字段）。
    const expected = outfit.ids.map(piece => findPreset(piece).name).sort()
    assert.deepEqual(visible.map(i => i.name).sort(), expected, `${id} 穿上后可见件不匹配`)
    assert.equal(state.look.clothing, true)
    assert.equal(state.look.shade, 'studio')
  }
})

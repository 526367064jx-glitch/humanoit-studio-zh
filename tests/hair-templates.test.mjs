// 人偶工坊 · 发型模板库的纯数据校验（node --test tests/hair-templates.test.mjs）
// 区间与 src/automation/groom-protocol.js 的 finish schema 保持一致。
import test from 'node:test'
import assert from 'node:assert/strict'
import { HAIR_TEMPLATES, HAIR_LENGTHS, CURL_TYPES, findHairTemplate, hairTemplateCatalog, curlTypeCatalog, findCurlType, hairMatrixCatalog } from '../src/data/hair-templates.js'

const CUTS = new Set(['silk', 'bob', 'waves', 'coils', 'tail', 'braid', 'cascade'])
const NUMBER_RANGES = {
  length: [35, 700], volume: [-30, 100], curl: [0, 100], curlStart: [0, 100], curlFreq: [2, 8], part: [-100, 100], hold: [0, 98],
  width: [30, 210], coverage: [0, 150], density: [1, 20000], clump: [0, 100], frizz: [0, 100], gloss: [0, 100],
  roots: [0, 100], tips: [0, 100], stiffness: [0, 100], strandDepth: [0, 100], strandChroma: [0, 100],
  tipFullness: [0, 100], rootFade: [0, 24], rootLength: [0, 120], rootFeather: [1, 80],
}
const TYPES = { strandDetail: 'boolean', rootColor: 'string' }

test('发型模板 = 8 个长度 × 5 档卷度 = 40 款', () => {
  assert.equal(HAIR_LENGTHS.length, 8)
  assert.equal(CURL_TYPES.length, 5)
  assert.equal(HAIR_TEMPLATES.length, 40)
  assert.deepEqual(HAIR_LENGTHS.map(r => r.label), ['超短', '短发', '齐耳', '齐颌', '齐肩', '过肩', '及胸', '及腰'])
  assert.deepEqual(CURL_TYPES.map(c => c.name), ['直发', '微卷发', '卷发', '小卷发', '爆卷'])
  for (const r of HAIR_LENGTHS) for (const c of CURL_TYPES) {
    assert.ok(HAIR_TEMPLATES.some(t => t.id === `mx-${r.id}-${c.id}` && t.name === `${r.label}·${c.name}`), `缺 ${r.label}·${c.name}`)
  }
})

test('模板 id 与名称在各自库内唯一', () => {
  assert.equal(new Set(HAIR_TEMPLATES.map(t => t.id)).size, HAIR_TEMPLATES.length)
  assert.equal(new Set(HAIR_TEMPLATES.map(t => t.name)).size, HAIR_TEMPLATES.length)
  assert.equal(new Set(CURL_TYPES.map(t => t.id)).size, CURL_TYPES.length)
  assert.equal(new Set(CURL_TYPES.map(t => t.name)).size, CURL_TYPES.length)
})

test('长轴从短到长、卷轴从直到爆：长度递增，卷幅与卷频递增', () => {
  for (let i = 1; i < HAIR_LENGTHS.length; i++) assert.ok(HAIR_LENGTHS[i].length > HAIR_LENGTHS[i - 1].length, '长度行应递增')
  for (let j = 1; j < CURL_TYPES.length; j++) {
    assert.ok(CURL_TYPES[j].curl > CURL_TYPES[j - 1].curl, '卷幅应递增')
    assert.ok(CURL_TYPES[j].curlFreq > CURL_TYPES[j - 1].curlFreq, '卷频应递增')
    assert.ok(CURL_TYPES[j].frizz > CURL_TYPES[j - 1].frizz, '毛躁度应递增')
  }
  for (let i = 0; i < HAIR_LENGTHS.length; i++) for (let j = 0; j < CURL_TYPES.length; j++) {
    const tpl = HAIR_TEMPLATES[i * CURL_TYPES.length + j]
    assert.equal(tpl.row, HAIR_LENGTHS[i].id)
    assert.equal(tpl.col, CURL_TYPES[j].id)
    assert.equal(tpl.changes.length, HAIR_LENGTHS[i].length)
    assert.equal(tpl.changes.curlFreq, CURL_TYPES[j].curlFreq)
    assert.equal(tpl.changes.curl, CURL_TYPES[j].curl)
  }
})

test('每个发型模板的 cut 合法、参数落在 finish schema 区间内', () => {
  for (const tpl of HAIR_TEMPLATES) {
    assert.ok(CUTS.has(tpl.cut), `${tpl.id} 的 cut=${tpl.cut} 不在合法刀型内`)
    assert.ok(tpl.name && tpl.summary && tpl.note, `${tpl.id} 缺中文名称/摘要/说明`)
    for (const [key, value] of Object.entries(tpl.changes)) {
      if (key in NUMBER_RANGES) {
        const [min, max] = NUMBER_RANGES[key]
        assert.equal(typeof value, 'number', `${tpl.id} ${key} 应为数字`)
        assert.ok(Number.isFinite(value) && value >= min && value <= max, `${tpl.id} ${key}=${value} 超出 [${min}, ${max}]`)
        if (key === 'density') assert.ok(Number.isInteger(value), `${tpl.id} density 应为整数`)
      } else if (key in TYPES) {
        assert.equal(typeof value, TYPES[key], `${tpl.id} ${key} 类型不对`)
        if (key === 'rootColor') assert.match(value, /^#[\da-f]{6}$/i, `${tpl.id} rootColor 格式不对`)
      } else {
        assert.fail(`${tpl.id} 含未登记的 finish 字段 ${key}`)
      }
    }
  }
})

test('卷度类型只改卷曲相关字段且在合法区间内', () => {
  for (const curl of CURL_TYPES) {
    for (const [key, value] of Object.entries(curl.changes)) {
      assert.ok(key in NUMBER_RANGES, `${curl.id} 含未登记字段 ${key}`)
      const [min, max] = NUMBER_RANGES[key]
      assert.ok(value >= min && value <= max, `${curl.id} ${key}=${value} 超出 [${min}, ${max}]`)
    }
    assert.ok(curl.name && curl.summary, `${curl.id} 缺中文说明`)
    assert.ok(curl.changes.curlFreq >= 2 && curl.changes.curlFreq <= 8, `${curl.id} 卷频越界`)
  }
})

test('findHairTemplate / findCurlType 支持 id 与中文名查找', () => {
  assert.equal(findHairTemplate('mx-shoulder-curly')?.name, '齐肩·小卷发')
  assert.equal(findHairTemplate('及腰·爆卷')?.id, 'mx-waist-afro')
  assert.equal(findHairTemplate('不存在'), null)
  assert.equal(findCurlType('afro')?.name, '爆卷')
  assert.equal(findCurlType('羊毛卷'), null)
})

test('目录函数输出纯数据副本，不泄漏内部引用', () => {
  const hair = hairTemplateCatalog()
  assert.equal(hair.length, 40)
  hair[0].changes.length = -1
  assert.notEqual(HAIR_TEMPLATES[0].changes.length, -1)
  for (const item of hair) for (const k of ['id', 'name', 'cut', 'summary', 'note', 'changes']) assert.ok(k in item)
  const curls = curlTypeCatalog()
  assert.equal(curls.length, 5)
  for (const item of curls) for (const k of ['id', 'name', 'summary', 'changes']) assert.ok(k in item)
  const matrix = hairMatrixCatalog()
  assert.equal(matrix.rows.length, 8)
  assert.equal(matrix.cols.length, 5)
  assert.equal(matrix.templates.length, 40)
})

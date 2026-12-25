// 人偶工坊 · 预置模板矩阵的纯数据校验（node --test tests/studio-templates.test.mjs）
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BODY_TEMPLATES, FACE_TEMPLATES, TEMPLATE_LIBRARY, BODY_ROWS, BODY_COLS, FACE_ROWS, FACE_COLS,
  templateChanges, findTemplate, templateCatalog, bodyTemplateValues, faceTemplateValues
} from '../src/data/templates.js'

// 与编辑器控件目录一致的合法区间（只列出模板会写入的字段）
const RANGES = {
  'body.0': [135, 220], 'body.27': [-2.75, 2.75], 'body.29': [-2.32, 2.32],
  'proportion.head': [-12, 35], 'proportion.shoulder': [-22, 18], 'proportion.chest': [-24, 28],
  'proportion.waist': [-30, 30], 'proportion.hip': [-22, 32], 'proportion.thigh': [-22, 30],
  'proportion.calf': [-30, 30], 'proportion.neck': [-32, 20]
}
const FACE_IDS = ['forehead', 'chinLength', 'jawHeight', 'noseLength', 'mouthHeight', 'eyeHeight', 'browHeight',
  'faceWidth', 'jawWidth', 'cheekbone', 'cheekVolume', 'temples', 'mouthWidth', 'noseWidth', 'chinWidth', 'eyeWidth', 'eyeSpace']

test('身材与脸型模板各 25 个（5×5）', () => {
  assert.equal(BODY_TEMPLATES.length, 25)
  assert.equal(FACE_TEMPLATES.length, 25)
  assert.equal(BODY_ROWS.length, 5); assert.equal(BODY_COLS.length, 5)
  assert.equal(FACE_ROWS.length, 5); assert.equal(FACE_COLS.length, 5)
})

test('模板 id 与名称在各自库内唯一，名称全为中文', () => {
  for (const list of [BODY_TEMPLATES, FACE_TEMPLATES]) {
    assert.equal(new Set(list.map(t => t.id)).size, list.length)
    assert.equal(new Set(list.map(t => t.name)).size, list.length)
    for (const t of list) assert.match(t.name, /^[\u4e00-\u9fff]{2,4}$/)
  }
})

test('身材模板数值全部落在控件区间内', () => {
  for (const t of BODY_TEMPLATES) {
    for (const [id, value] of Object.entries(t.values)) {
      assert.ok(id in RANGES, `未登记的字段 ${id}`)
      const [min, max] = RANGES[id]
      assert.ok(value >= min && value <= max, `${t.id} ${id}=${value} 超出 [${min}, ${max}]`)
    }
    assert.equal(Object.keys(t.values).length, Object.keys(bodyTemplateValues(BODY_ROWS[0], BODY_COLS[0])).length)
  }
})

test('脸型模板数值全部落在 -100..100 内', () => {
  for (const t of FACE_TEMPLATES) {
    for (const id of FACE_IDS) {
      const value = t.values['face.' + id]
      assert.equal(typeof value, 'number', `${t.id} 缺 face.${id}`)
      assert.ok(value >= -100 && value <= 100, `${t.id} face.${id}=${value}`)
    }
  }
})

test('身材矩阵沿行单调升高、沿列单调增重', () => {
  const at = (r, c) => BODY_TEMPLATES.find(t => t.row === r && t.col === c).values
  for (let c = 0; c < 5; c++) for (let r = 1; r < 5; r++) assert.ok(at(r, c)['body.0'] > at(r - 1, c)['body.0'])
  for (let r = 0; r < 5; r++) for (let c = 1; c < 5; c++) assert.ok(at(r, c)['body.27'] > at(r, c - 1)['body.27'])
})

test('脸型矩阵沿列单调变宽、沿行单调变长', () => {
  const at = (r, c) => FACE_TEMPLATES.find(t => t.row === r && t.col === c).values
  for (let r = 0; r < 5; r++) for (let c = 1; c < 5; c++) assert.ok(at(r, c)['face.faceWidth'] > at(r, c - 1)['face.faceWidth'])
  for (let c = 0; c < 5; c++) for (let r = 1; r < 5; r++) assert.ok(at(r, c)['face.chinLength'] > at(r - 1, c)['face.chinLength'])
})

test('findTemplate 支持按 id 与中文名查找；templateChanges 与 values 对齐', () => {
  const tao = findTemplate('face', '桃夭')
  assert.equal(tao?.id, 'face-brief-lean')
  assert.equal(findTemplate('body', 'body-towering-ample')?.name, '沉香')
  assert.equal(findTemplate('body', '不存在'), null)
  for (const t of [...BODY_TEMPLATES, ...FACE_TEMPLATES]) {
    const changes = templateChanges(t)
    assert.equal(changes.length, Object.keys(t.values).length)
    assert.ok(changes.every(ch => t.values[ch.id] === ch.value))
  }
})

test('templateCatalog 输出完整目录且不泄漏内部实现', () => {
  const all = templateCatalog()
  assert.equal(all.body.templates.length, 25)
  assert.equal(all.face.templates.length, 25)
  assert.equal(all.body.rows.length, 5)
  assert.equal(all.face.cols.length, 5)
  assert.equal(templateCatalog('body').face, undefined)
  assert.equal(typeof faceTemplateValues(FACE_ROWS[0], FACE_COLS[0])['face.faceWidth'], 'number')
  assert.equal(Object.keys(TEMPLATE_LIBRARY.body).length, 25)
})

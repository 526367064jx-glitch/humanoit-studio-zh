// 单元测试：逐条校验动态文案翻译规则与补充词典（node desktop/test-i18n-rules.mjs）
import { ZH } from '../src/studio-app/dict.js'
import { buildMap, makeTranslator } from '../src/studio-app/i18n.js'

const map = buildMap(ZH)
const missing = new Set()
const { translateText } = makeTranslator(map, missing)
const cases = [
  ['These values follow the current pose. The optional target is interpolated at 154 cm from AIST’s 1997–98 adult female sample.', '这些数值随当前姿势变化。可选目标值按 AIST 1997–98 成年女性样本在 154 厘米处插值。'],
  ['These values follow the current pose. The optional target is interpolated at 162.5 cm from AIST’s 1997–98 adult female sample.', '这些数值随当前姿势变化。可选目标值按 AIST 1997–98 成年女性样本在 162.5 厘米处插值。'],
  ['Show 154 cm survey targets', '显示 154 厘米人群测量目标'],
  ['Show 160 cm survey targets', '显示 160 厘米人群测量目标'],
  ['Peak indentation 2.5 mm · 4× local detail', '峰值凹陷 2.5 毫米 · 4× 局部细节'],
  ['Peak indentation 2.5 mm', '峰值凹陷 2.5 毫米'],
  ['Right ← balance → left', '右 ← 平衡 → 左'],
  ['Heel ← lean → toes', '脚跟 ← 前倾 → 脚趾'],
  ['Peak stretch\u30000%', '峰值拉伸\u30000%'],
  ['Peak stretch\u3000128%', '峰值拉伸 128%'],
  ['Contact\u3000—', '接触\u3000—'],
  ['Contact\u300062%', '接触 62%'],
  ['Damage\u30000%', '损伤 0%'],
  ['Damage\u300012%', '损伤 12%'],
  ['Reset selection', '重置「所选内容」'],
  ['Reset garment', '重置「服装」'],
  ['Apply Shadow Blonde · Layered Waves', '应用「暗影金 · 层叠波浪」'],
  ['Shadow Blonde · Layered Waves', '暗影金 · 层叠波浪'],
  // 回归：原有规则不受影响
  ['Reset Outfit', '重置「套装」'],
  ['Show 154 cm survey targets', '显示 154 厘米人群测量目标'],
  ['Sole samples 12 / 40 · Finger contacts 3', '足底采样 12 / 40 · 手指接触 3'],
]
let fail = 0
for (const [src, want] of cases) {
  const got = translateText(src)
  const ok = got === want
  if (!ok) fail++
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + JSON.stringify(src) + ' => ' + JSON.stringify(got) + (ok ? '' : '  (want ' + JSON.stringify(want) + ')'))
}
console.log('missing after rules:', JSON.stringify([...missing]))
console.log(fail === 0 ? 'i18n-rules: ALL PASS (' + cases.length + ')' : 'i18n-rules: ' + fail + ' FAILED')
process.exit(fail === 0 ? 0 : 1)

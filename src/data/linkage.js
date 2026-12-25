// 人偶工坊 · 横向联动规则（身材 ↔ 脸型、身高 ↔ 头身比）
//
// 设计目标：让“拉一下滑块 / 点一个模板”得到协调的整体，而不是互不相干的数字。
//   · 身高：按照真实人像摄影的经验，人会随着身高增加而显得头小、腿长。
//     这里把 166cm 视作头身比的“中性点”：每高 1cm，头略缩小约 0.37%，
//     系数写入编辑器比例控件 proportion.head（-12 ~ 35）。
//   · 胖瘦：体脂变化会同步改变面部脂肪垫——脸宽、下颌、面颊、太阳穴。
//     系数由 25 个脸型模板的两端回归而来（脸宽 ±18/单位脂肪），
//     与专业造型中“胖瘦先看脸”的经验一致。
// 所有输出都限制在编辑器控件合法范围内；人脸宽度上限 100%。

export const BUILD_FACE_CONTROLS = ['face.faceWidth', 'face.jawWidth', 'face.cheekVolume', 'face.temples']

// 每 1 单位体脂（body.27）对面部四个维度的影响（百分比）
const BUILD_FACE_SLOPE = {
  'face.faceWidth': 18,
  'face.jawWidth': 12,
  'face.cheekVolume': 15,
  'face.temples': 9
}

const round1 = value => Math.round(Number(value) * 10) / 10
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value))

/** 身高（cm）→ 推荐的头身比例偏移（proportion.head，整数步长） */
export function headProportionForHeight(cm) {
  const n = Number(cm)
  if (!Number.isFinite(n)) return 0
  return Math.round(clamp((166 - n) * 0.37, -12, 35))
}

/** 体脂（body.27）→ 面部的四项增量（face.* 控件为整数步长，取整） */
export function buildFaceDelta(fat) {
  const f = Number(fat) || 0
  const out = {}
  for (const id of BUILD_FACE_CONTROLS) out[id] = Math.round(f * BUILD_FACE_SLOPE[id])
  return out
}

/** 把体脂联动叠加到一组脸型数值上（返回新对象，不修改入参） */
export function mergeBuildIntoFace(faceValues, fat) {
  const delta = buildFaceDelta(fat)
  const out = {}
  for (const [id, value] of Object.entries(faceValues || {})) {
    out[id] = BUILD_FACE_CONTROLS.includes(id)
      ? Math.round(clamp(Number(value) + delta[id], -100, 100))
      : value
  }
  return out
}

/** 体脂从 fromFat 变到 toFat 时，面部四个维度需要偏移的量 */
export function buildFaceChange(fromFat, toFat) {
  const a = buildFaceDelta(fromFat)
  const b = buildFaceDelta(toFat)
  return BUILD_FACE_CONTROLS.map(id => ({ id, delta: b[id] - a[id] }))
}

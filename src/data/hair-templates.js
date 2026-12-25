// 人偶工坊 · 发型模板库（纯数据模块，浏览器与 Node 共用）
//
// 发型矩阵 = 8 个长度阶段（竖，从短到长）× 5 个卷度阶段（横，从直到爆卷）= 40 款一键发型模板。
//   · 竖轴 HAIR_LENGTHS：超短 → 短发 → 齐耳 → 齐颌 → 齐肩 → 过肩 → 及胸 → 及腰；
//   · 横轴 CURL_TYPES ：直发 → 微卷发 → 卷发 → 小卷发 → 爆卷；
//   · 每一格 = 基础刀型 cut + 一组滑块参数（全部落在 groom-protocol.js 的 finish schema 合法范围内）。
//
// 卷度递进用两个维度表达：
//   · 卷的范围大小 → curl（振幅，0 → 18 → 40 → 64 → 86，单位 0.22mm/点）；
//   · 卷的密度      → curlFreq（一根发丝从头到尾起伏的拍数，2 → 3 → 4 → 5 → 6；24 个采样点可无混叠地表达）。
//   同时卷度越高，frizz 越大、clump 越小、体积 volume 越大、光泽 gloss 越低；发长越长，hold 越低、越垂坠。

export const HAIR_LENGTHS = [
  { id: 'crop',     label: '超短', short: '超短', length: 35,  note: '利落露耳，干净短寸', hold: 64, density: 13200 },
  { id: 'short',    label: '短发', short: '短发', length: 46,  note: '轻盈短发，蓬松发顶', hold: 58, density: 13200 },
  { id: 'ear',      label: '齐耳', short: '齐耳', length: 58,  note: '耳际长度，包住耳廓', hold: 52, density: 13000 },
  { id: 'jaw',      label: '齐颌', short: '齐颌', length: 72,  note: '齐颌短发，修饰脸型', hold: 46, density: 12800 },
  { id: 'shoulder', label: '齐肩', short: '齐肩', length: 88,  note: '齐肩中发，最百搭', hold: 40, density: 12500 },
  { id: 'past',     label: '过肩', short: '过肩', length: 108, note: '过肩中长发', hold: 34, density: 12200 },
  { id: 'chest',    label: '及胸', short: '及胸', length: 138, note: '及胸长发，温柔垂坠', hold: 30, density: 12000 },
  { id: 'waist',    label: '及腰', short: '及腰', length: 175, note: '及腰长发，修长飘逸', hold: 26, density: 12000 }
]

// 横轴 5 档卷度。数值描述的是“这一档卷度”本身，模板块再与长度行合并。
export const CURL_TYPES = [
  {
    id: 'straight', name: '直发', short: '直', summary: '顺滑笔直', note: '零卷度，发丝顺直垂落',
    curl: 0, curlFreq: 2, curlStart: 0, frizz: 2, clump: 30, volume: 0, glossDelta: 16, widthBoost: 0, part: 0,
    changes: { curl: 0, curlFreq: 2, curlStart: 0, frizz: 2, clump: 30, volume: 0, gloss: 62 }
  },
  {
    id: 'micro', name: '微卷发', short: '微卷', summary: '发尾轻弧', note: '只在发尾带一点柔和弧度',
    curl: 18, curlFreq: 3, curlStart: 42, frizz: 7, clump: 42, volume: 6, glossDelta: 10, widthBoost: 0, part: 6,
    changes: { curl: 18, curlFreq: 3, curlStart: 42, frizz: 7, clump: 42, volume: 6, gloss: 56, part: 6 }
  },
  {
    id: 'wave', name: '卷发', short: '卷', summary: '清晰成束的中卷', note: 'S 形中卷，卷度成束清晰',
    curl: 40, curlFreq: 4, curlStart: 22, frizz: 10, clump: 46, volume: 14, glossDelta: 2, widthBoost: 4, part: 6,
    changes: { curl: 40, curlFreq: 4, curlStart: 22, frizz: 10, clump: 46, volume: 14, gloss: 48, width: 104, part: 6 }
  },
  {
    id: 'curly', name: '小卷发', short: '小卷', summary: '密集有弹性的小卷', note: '小卷径高密度，弹性饱满',
    curl: 64, curlFreq: 5, curlStart: 10, frizz: 15, clump: 40, volume: 24, glossDelta: -4, widthBoost: 10, part: 4,
    changes: { curl: 64, curlFreq: 5, curlStart: 10, frizz: 15, clump: 40, volume: 24, gloss: 42, width: 110, part: 4 }
  },
  {
    id: 'afro', name: '爆卷', short: '爆卷', summary: '蓬松炸开的爆卷', note: '最大卷径与拍数，体积感拉满',
    curl: 86, curlFreq: 6, curlStart: 0, frizz: 24, clump: 28, volume: 46, glossDelta: -8, widthBoost: 22, part: 0,
    changes: { curl: 86, curlFreq: 6, curlStart: 0, frizz: 24, clump: 28, volume: 46, gloss: 38, width: 122, part: 0 }
  }
]

/** 把“长度行 + 卷度列”合并成一份可写入 groom 的滑块参数。 */
export function hairMatrixChanges(lengthRow, curlCol) {
  const l = lengthRow.length / 100
  return {
    length: lengthRow.length,
    volume: curlCol.volume,
    curl: curlCol.curl,
    curlFreq: curlCol.curlFreq,
    // 短发时卷曲更容易被截掉，起点按长度提前，保证短行也能看出卷度。
    curlStart: Math.round(Math.max(0, Math.min(90, curlCol.curlStart * (0.35 + 0.65 * Math.min(1.4, l))))),
    frizz: curlCol.frizz,
    clump: curlCol.clump,
    hold: lengthRow.hold,
    density: lengthRow.density,
    width: 100 + curlCol.widthBoost,
    gloss: Math.max(10, Math.min(90, 46 + curlCol.glossDelta)),
    part: curlCol.part
  }
}

function buildMatrix() {
  const out = []
  for (const len of HAIR_LENGTHS) {
    for (const curl of CURL_TYPES) {
      out.push({
        id: `mx-${len.id}-${curl.id}`,
        name: `${len.label}·${curl.name}`,
        cut: 'silk',
        row: len.id, col: curl.id, length: len.length, curl: curl.curl,
        summary: `${len.length}% 长度 · ${curl.summary}`,
        note: `${len.note}；${curl.note}`,
        changes: hairMatrixChanges(len, curl)
      })
    }
  }
  return out
}

export const HAIR_TEMPLATES = buildMatrix()

export function findHairTemplate(idOrName) {
  return HAIR_TEMPLATES.find(item => item.id === idOrName) || HAIR_TEMPLATES.find(item => item.name === idOrName) || null
}

export function hairTemplateCatalog() {
  return HAIR_TEMPLATES.map(({ id, name, cut, summary, note, changes }) => ({ id, name, cut, summary, note, changes: { ...changes } }))
}

export function curlTypeCatalog() {
  return CURL_TYPES.map(({ id, name, summary, changes }) => ({ id, name, summary, changes: { ...changes } }))
}

export function findCurlType(idOrName) {
  return CURL_TYPES.find(item => item.id === idOrName) || CURL_TYPES.find(item => item.name === idOrName) || null
}

/** 给工作台矩阵界面用：行、列、格子的中文标签与说明。 */
export function hairMatrixCatalog() {
  return {
    rows: HAIR_LENGTHS.map(({ id, label, short, length, note }) => ({ id, label, short, length, note })),
    cols: CURL_TYPES.map(({ id, name, short, summary, note }) => ({ id, name, short, summary, note })),
    templates: HAIR_TEMPLATES.map(t => ({ id: t.id, name: t.name, row: t.row, col: t.col, summary: t.summary, note: t.note }))
  }
}

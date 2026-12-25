// 细节塑形 · 自由微调人偶的头颈、胸、腰腹、臀胯、腿、脸与手臂。
// 全部由编辑器原生控制项目录（proportion.* / contour.* / face.* / breasts.* / glutes.*）驱动：
// 每一条滑块改的都是真实体型数据，会随当前身高模板、服装拟合一起生效，可撤销。
// 约定：成对部位（左/右胸、左/右臀）默认左右联动，数值以左侧为准。

const P = (id, zh, en, min, max, step = 1, unit = '%', def = 0) => ({ ids: [id], zh, en, min, max, step, unit, def })
// 成对部位：左右两侧同时写入同一个值。
function pair(part, name, zh, en, min, max, step, unit, def) {
  return { ids: [`${part}.left.${name}`, `${part}.right.${name}`], zh, en, min, max, step, unit, def }
}

export const SCULPT_GROUPS = [
  {
    id: 'head', zh: '头颈肩', en: 'Head & shoulders',
    items: [
      P('proportion.head', '头部大小', 'Head size', -12, 35, 1, '%'),
      P('proportion.headWidth', '头部宽度', 'Head width', -15, 20, 1, '%'),
      P('proportion.headZ', '头部前后位置', 'Head forward', -45, 45, 1, 'mm'),
      P('proportion.neck', '颈部宽度', 'Neck width', -32, 20, 1, '%'),
      P('proportion.shoulder', '肩宽', 'Shoulder width', -22, 18, 1, '%'),
      P('proportion.shoulderY', '肩部高度', 'Shoulder height', -60, 30, 1, 'mm'),
      P('contour.slope', '肩线斜度', 'Shoulder slope', -14, 14, 0.01, 'mm'),
      P('contour.cap', '肩峰高度', 'Shoulder cap height', -14, 14, 0.01, 'mm'),
      P('proportion.underarm', '腋下饱满度', 'Underarm fullness', -8, 16, 1, 'mm'),
      P('proportion.chestSide', '上肋外扩', 'Upper rib flare', -8, 24, 1, 'mm'),
      P('contour.backBlend', '肩背过渡', 'Back & shoulder blend', 0, 100, 1, '%'),
      P('contour.bladeRelief', '肩胛骨起伏', 'Shoulder blade relief', -7, 7, 0.01, 'mm')
    ]
  },
  {
    id: 'bust', zh: '胸部', en: 'Bust',
    items: [
      pair('breasts', 'size', '胸部大小', 'Bust size', -30, 45, 1, '%', 0),
      pair('breasts', 'projection', '胸部挺度', 'Bust projection', -12, 20, 0.1, 'mm', 0),
      pair('breasts', 'width', '胸部宽度', 'Bust width', -25, 25, 1, '%', 0),
      pair('breasts', 'roundness', '圆润度', 'Roundness', -100, 100, 1, '%', 20),
      pair('breasts', 'upper', '上部饱满度', 'Upper fullness', -100, 100, 1, '%', 13),
      pair('breasts', 'lower', '下部饱满度', 'Lower fullness', -100, 100, 1, '%', -18),
      pair('breasts', 'lift', '挺拔度', 'Lift', -15, 20, 0.1, 'mm', 9),
      pair('breasts', 'spacing', '胸部间距', 'Spacing', -22, 22, 0.1, 'mm', 0),
      pair('breasts', 'gravity', '自然下垂', 'Gravity', -100, 100, 1, '%', 0)
    ]
  },
  {
    id: 'torso', zh: '腰腹', en: 'Waist & torso',
    items: [
      P('proportion.chest', '胸廓宽度', 'Rib width', -24, 28, 1, '%'),
      P('proportion.ribDepth', '胸廓厚度', 'Rib depth', -25, 30, 1, '%'),
      P('proportion.ribZ', '胸廓前后位置', 'Chest forward', -40, 40, 1, 'mm'),
      P('proportion.waist', '腰线宽度', 'Waist width', -30, 30, 1, '%'),
      P('proportion.waistDepth', '腰部厚度', 'Waist depth', -25, 30, 1, '%'),
      P('proportion.waistZ', '腰部前后位置', 'Waist forward', -36, 36, 1, 'mm'),
      P('contour.ribSweep', '下肋收束', 'Lower rib taper', -6, 6, 0.01, 'mm'),
      P('contour.lumbarFill', '后腰饱满度', 'Lumbar fullness', -6, 6, 0.01, 'mm'),
      P('contour.spineRelief', '脊柱沟深度', 'Spinal groove', -4, 4, 0.01, 'mm'),
      P('contour.rearArm', '后臂饱满度', 'Rear arm fullness', -7, 7, 0.01, 'mm')
    ]
  },
  {
    id: 'hips', zh: '臀胯', en: 'Hips & glutes',
    items: [
      P('proportion.hip', '胯部宽度', 'Hip width', -22, 32, 1, '%'),
      P('proportion.seatDepth', '胯部厚度', 'Hip depth', -20, 30, 1, '%'),
      P('proportion.seatZ', '胯部前后位置', 'Hips forward', -40, 40, 1, 'mm'),
      P('proportion.pelvisY', '骨盆高度', 'Pelvis height', -55, 65, 1, 'mm'),
      pair('glutes', 'size', '臀部大小', 'Glute size', -30, 40, 1, '%', 0),
      pair('glutes', 'projection', '臀部翘度', 'Glute projection', -16, 25, 0.1, 'mm', 5.5),
      pair('glutes', 'roundness', '臀部圆润度', 'Glute roundness', -100, 100, 1, '%', 71),
      pair('glutes', 'width', '臀部宽度', 'Glute width', -14, 14, 0.1, 'mm', 0),
      pair('glutes', 'high', '高胯曲线', 'High hip', -12, 12, 0.1, 'mm', -4),
      pair('glutes', 'dip', '臀侧凹陷', 'Hip dip', -12, 12, 0.1, 'mm', 3),
      pair('glutes', 'lift', '臀部提升', 'Glute lift', -15, 18, 0.1, 'mm', 10),
      pair('glutes', 'spread', '饱满位置', 'Fullness position', -100, 100, 1, '%', 68),
      pair('glutes', 'upper', '上部饱满度', 'Upper fullness', -100, 100, 1, '%', -30),
      pair('glutes', 'lower', '下部饱满度', 'Lower fullness', -100, 100, 1, '%', -21),
      pair('glutes', 'fold', '臀褶清晰度', 'Fold definition', -100, 100, 1, '%', -36),
      pair('glutes', 'gravity', '自然下垂', 'Gravity', -100, 100, 1, '%', 0)
    ]
  },
  {
    id: 'legs', zh: '腿部', en: 'Legs',
    items: [
      P('proportion.thigh', '大腿宽度', 'Thigh width', -22, 30, 1, '%'),
      P('proportion.legDepth', '大腿厚度', 'Thigh depth', -22, 30, 1, '%'),
      P('proportion.knee', '膝盖宽度', 'Knee width', -25, 25, 1, '%'),
      P('proportion.kneeY', '膝盖高度', 'Knee height', -50, 55, 1, 'mm'),
      P('proportion.calf', '小腿宽度', 'Calf width', -30, 30, 1, '%'),
      P('proportion.shinDepth', '小腿厚度', 'Shin depth', -25, 30, 1, '%'),
      P('proportion.ankle', '脚踝宽度', 'Ankle width', -25, 30, 1, '%'),
      P('proportion.ankleCuff', '脚踝下缘宽度', 'Lower ankle width', -20, 22, 0.5, '%'),
      P('proportion.foot', '脚部大小', 'Foot size', -22, 20, 1, '%'),
      P('proportion.kneeZ', '膝盖前后位置', 'Knees forward', -40, 40, 1, 'mm'),
      P('proportion.ankleZ', '脚踝前后位置', 'Ankles forward', -30, 30, 1, 'mm'),
      P('contour.rise', '腿长（裆高）', 'Inseam height', -16, 16, 0.01, 'mm')
    ]
  },
  {
    id: 'face', zh: '脸型五官', en: 'Face & features',
    items: [
      P('face.faceWidth', '脸宽', 'Face width', -100, 100, 1, ''),
      P('face.forehead', '额头高度', 'Forehead height', -100, 100, 1, ''),
      P('face.temples', '太阳穴宽度', 'Temple width', -100, 100, 1, ''),
      P('face.skullDepth', '颅骨深度', 'Cranial depth', -100, 100, 1, ''),
      P('face.cheekbone', '颧骨突出度', 'Cheekbone prominence', -100, 100, 1, ''),
      P('face.cheekHeight', '颧骨高度', 'Cheekbone height', -100, 100, 1, ''),
      P('face.cheekVolume', '面颊饱满度', 'Cheek fullness', -100, 100, 1, ''),
      P('face.jawWidth', '下颌宽度', 'Jaw width', -100, 100, 1, ''),
      P('face.jawHeight', '下颌角', 'Jaw angle', -100, 100, 1, ''),
      P('face.chinLength', '下巴长度', 'Chin length', -100, 100, 1, ''),
      P('face.chinDepth', '下巴前突', 'Chin projection', -100, 100, 1, ''),
      P('face.chinWidth', '下巴宽度', 'Chin width', -100, 100, 1, ''),
      P('face.eyeSize', '眼睛大小', 'Eye size', -100, 100, 1, ''),
      P('face.eyeSpace', '眼距', 'Eye spacing', -100, 100, 1, ''),
      P('face.noseWidth', '鼻翼宽度', 'Nostril width', -100, 100, 1, ''),
      P('face.noseLength', '鼻子长度', 'Nose length', -100, 100, 1, ''),
      P('face.upperLip', '上唇饱满度', 'Upper lip fullness', -100, 100, 1, ''),
      P('face.lowerLip', '下唇饱满度', 'Lower lip fullness', -100, 100, 1, ''),
      P('face.earSize', '耳朵大小', 'Ear size', -100, 100, 1, '')
    ]
  },
  {
    id: 'arms', zh: '手臂', en: 'Arms',
    items: [
      P('proportion.arm', '手臂长度', 'Arm length', -20, 25, 1, '%'),
      P('proportion.upper', '上臂宽度', 'Upper arm width', -30, 30, 1, '%'),
      P('proportion.lower', '前臂宽度', 'Forearm width', -30, 30, 1, '%'),
      P('proportion.hand', '手部大小', 'Hand size', -26, 20, 1, '%'),
      P('contour.upperArmLength', '上臂长度', 'Upper arm length', -20, 20, 0.01, 'mm'),
      P('contour.forearmLength', '前臂长度', 'Forearm length', -20, 20, 0.01, 'mm')
    ]
  }
]

const LABELS = {
  zh: {
    toggleTip: '展开或收起细节塑形面板（滑块实时预览）',
    catsLabel: '塑形部位', listLabel: '塑形调节项',
    resetGroup: '本组恢复', resetAll: '全部恢复', done: '收起',
    resetTip: '恢复默认值', linked: '左右联动：两侧一起调整',
    live: '实时预览中…', applied: '已应用', applying: '正在应用…',
    failed: '应用失败：', noReady: '编辑器尚未就绪，请稍候…',
    resetDone: '已恢复默认值', itemReset: '已恢复该项默认值', empty: '本组暂无调节项'
  },
  en: {
    toggleTip: 'Expand or collapse Detail sculpt (sliders preview live)',
    catsLabel: 'Sculpt areas', listLabel: 'Sculpt sliders',
    resetGroup: 'Reset group', resetAll: 'Reset all', done: 'Collapse',
    resetTip: 'Reset to default', linked: 'Linked L/R: both sides move together',
    live: 'Live preview…', applied: 'Applied', applying: 'Applying…',
    failed: 'Apply failed: ', noReady: 'Editor is not ready yet…',
    resetDone: 'Defaults restored', itemReset: 'Default restored', empty: 'Nothing to adjust in this group'
  }
}

const ALL_IDS = [...new Set(SCULPT_GROUPS.flatMap(g => g.items.flatMap(i => i.ids)))]
const OPEN_KEY = 'humanoit.studio.sculpt.open'

export function initSculpt(opts) {
  const { getLang, getBridge, toast, onChanged } = opts
  const $ = sel => document.querySelector(sel)
  const panel = $('#sculpt-panel')
  const toggle = $('#sculpt-toggle')
  const bodyEl = $('#sculpt-body')
  const catsEl = $('#sculpt-cats')
  const listEl = $('#sculpt-list')
  const statusEl = $('#sculpt-status')
  const resetAllBtn = $('#sculpt-reset-all')
  const resetGroupBtn = $('#sculpt-reset-group')
  const doneBtn = $('#sculpt-done')
  if (!panel || !bodyEl) return null

  const state = { open: false, group: SCULPT_GROUPS[0].id, values: {}, busy: false, status: '', statusKey: '', statusDetail: '', dragging: false }
  const lang = () => (getLang() === 'en' ? 'en' : 'zh')
  const L = () => LABELS[lang()]
  const fmt = (item, v) => {
    const n = Number(v)
    const s = Math.abs(n) < 1e-9 ? '0' : (n > 0 ? '+' : '') + (Math.round(n * 100) / 100).toString()
    return s + (item.unit || '')
  }
  function statusText() {
    const lx = L()
    if (!state.statusKey) return ''
    if (state.statusKey === 'failed') return lx.failed + (state.statusDetail || '')
    return lx[state.statusKey] || ''
  }
  function setStatus(key, detail) {
    state.statusKey = key || ''
    state.statusDetail = detail || ''
    state.status = statusText()
    if (statusEl) statusEl.textContent = state.status
  }
  function current(item) {
    let v = state.values[item.ids[0]]
    if (v == null) v = item.def
    return Number(v)
  }
  function changesFor(item, value) { return item.ids.map(id => ({ id, value })) }
  function markValues(item, value) { for (const id of item.ids) state.values[id] = value }

  // ---------- 拖动即预览：input → 'drag'（不结束编辑、不记撤销）；change → 'end'（收尾并记一次撤销） ----------
  const live = { item: null, value: null }   // 尚未发送的最新拖动值（连续拖动合并中间帧）
  let endReq = null                          // 待发送的收尾 { item, value }
  const jobs = []                            // 离散操作（重置等），按顺序排队
  let running = false

  async function pump() {
    if (running) return
    running = true
    state.busy = true
    try {
      for (;;) {
        if (endReq) {
          const { item, value } = endReq
          endReq = null
          const b = getBridge()
          if (!b || typeof b.setControls !== 'function') { setStatus('noReady'); toast(L().noReady, 'error'); break }
          try {
            await b.setControls(changesFor(item, value), { phase: 'end' })
            setStatus('applied')
          } catch (err) {
            const msg = String(err?.message || err)
            setStatus('failed', msg); toast(L().failed + msg, 'error')
          }
          if (!state.dragging) {
            await refresh()
            try { await onChanged?.() } catch {}
          }
          continue
        }
        if (live.value != null) {
          const item = live.item, value = live.value
          live.value = null
          const b = getBridge()
          if (b && typeof b.setControls === 'function') {
            if (state.statusKey !== 'live') setStatus('live')
            try { await b.setControls(changesFor(item, value), { phase: 'drag' }) }
            catch (err) { setStatus('failed', String(err?.message || err)) }
          }
          continue
        }
        if (jobs.length) {
          const job = jobs.shift()
          try { await runJob(job) } finally { job.resolve?.() }
          continue
        }
        break
      }
    } finally {
      running = false
      state.busy = false
    }
  }

  function enqueueLive(item, value) {
    markValues(item, value)
    live.item = item; live.value = value
    if (state.statusKey !== 'live') setStatus('live')
    pump()
  }

  function finishGesture(item, value) {
    state.dragging = false
    markValues(item, value)
    live.value = null
    endReq = { item, value }
    pump()
  }

  async function runJob(job) {
    const b = getBridge()
    if (!b || typeof b.setControls !== 'function') { toast(L().noReady, 'error'); return }
    const { changes, statusKey, toastKey } = job
    for (const c of changes) state.values[c.id] = c.value
    setStatus('applying')
    try {
      await b.setControls(changes)
      setStatus(statusKey || 'applied')
      if (toastKey) toast(L()[toastKey])
    } catch (err) {
      const msg = String(err?.message || err)
      setStatus('failed', msg); toast(L().failed + msg, 'error')
    }
    await refresh()
    try { await onChanged?.() } catch {}
  }

  function paintCats() {
    const l = lang()
    catsEl.innerHTML = ''
    catsEl.setAttribute('aria-label', L().catsLabel)
    for (const g of SCULPT_GROUPS) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'sculpt-chip' + (state.group === g.id ? ' on' : '')
      b.dataset.group = g.id
      b.setAttribute('role', 'tab')
      b.setAttribute('aria-selected', state.group === g.id ? 'true' : 'false')
      b.title = `${g[l]} · ${g.items.length}`
      const nm = document.createElement('span'); nm.textContent = g[l]
      const ct = document.createElement('i'); ct.textContent = String(g.items.length)
      b.append(nm, ct)
      b.addEventListener('click', () => {
        if (state.group === g.id) return
        state.group = g.id
        paintCats(); paintList()
        listEl.scrollTop = 0
      })
      catsEl.append(b)
    }
  }

  function paintList() {
    const l = lang()
    const g = SCULPT_GROUPS.find(x => x.id === state.group) || SCULPT_GROUPS[0]
    listEl.innerHTML = ''
    listEl.setAttribute('aria-label', L().listLabel)
    if (!g.items.length) { const p = document.createElement('p'); p.className = 'sculpt-empty'; p.textContent = L().empty; listEl.append(p); return }
    for (const item of g.items) {
      const v = current(item)
      const row = document.createElement('div')
      row.className = 'sculpt-row'
      row.dataset.id = item.ids[0]
      const name = document.createElement('span')
      name.className = 'sculpt-name'
      name.textContent = item[l]
      name.title = item[l] + (item.ids.length > 1 ? ' · ' + L().linked : '')
      if (item.ids.length > 1) {
        const tag = document.createElement('em'); tag.className = 'sculpt-tag'; tag.textContent = '⇄'; tag.title = L().linked
        name.append(tag)
      }
      const range = document.createElement('input')
      range.type = 'range'; range.className = 'sculpt-range'
      range.min = String(item.min); range.max = String(item.max); range.step = String(item.step); range.value = String(v)
      range.setAttribute('aria-label', item[l])
      const out = document.createElement('output')
      out.className = 'sculpt-val'; out.textContent = fmt(item, v)
      const reset = document.createElement('button')
      reset.type = 'button'; reset.className = 'sculpt-reset'; reset.textContent = '↺'; reset.title = L().resetTip
      reset.setAttribute('aria-label', L().resetTip + ' ' + item[l])
      range.addEventListener('pointerdown', () => { state.dragging = true })
      range.addEventListener('keydown', () => { state.dragging = true })
      range.addEventListener('input', () => {
        const nv = Number(range.value)
        out.textContent = fmt(item, nv)
        enqueueLive(item, nv)
      })
      range.addEventListener('change', () => {
        const nv = Number(range.value)
        out.textContent = fmt(item, nv)
        finishGesture(item, nv)
      })
      reset.addEventListener('click', () => { applyItem(item, item.def) })
      row.append(name, range, out, reset)
      listEl.append(row)
    }
  }

  function render() {
    if (state.dragging) return
    paintCats(); paintList()
  }

  async function refresh() {
    if (state.dragging) return
    const b = getBridge()
    if (!b || typeof b.controls !== 'function') return
    try {
      const got = b.controls(ALL_IDS) || {}
      for (const k of Object.keys(got)) if (typeof got[k] === 'number') state.values[k] = got[k]
    } catch (err) { setStatus('failed', String(err?.message || err)) }
    render()
  }

  function applyChanges(changes, meta = {}) {
    return new Promise(resolve => {
      jobs.push({ changes, statusKey: meta.statusKey || 'applied', toastKey: meta.toastKey || '', resolve })
      pump()
    })
  }

  function applyItem(item, value) {
    const v = Math.min(item.max, Math.max(item.min, Number(value) || 0))
    return applyChanges(item.ids.map(id => ({ id, value: v })), { statusKey: 'applied', toastKey: 'itemReset' })
  }

  function resetGroup() {
    const g = SCULPT_GROUPS.find(x => x.id === state.group) || SCULPT_GROUPS[0]
    const changes = g.items.flatMap(item => item.ids.map(id => ({ id, value: item.def })))
    return applyChanges(changes, { statusKey: 'resetDone', toastKey: 'resetDone' })
  }

  function resetAll() {
    const changes = SCULPT_GROUPS.flatMap(g => g.items.flatMap(item => item.ids.map(id => ({ id, value: item.def }))))
    return applyChanges(changes, { statusKey: 'resetDone', toastKey: 'resetDone' })
  }

  function setOpen(v, opts = {}) {
    state.open = !!v
    panel.classList.toggle('open', state.open)
    bodyEl.hidden = !state.open
    toggle?.setAttribute('aria-expanded', state.open ? 'true' : 'false')
    try { localStorage.setItem(OPEN_KEY, state.open ? '1' : '0') } catch {}
    if (state.open) {
      render()
      refresh()
      if (opts.focus) toggle?.focus({ preventScroll: true })
    }
  }
  function open() { setOpen(true) }
  function close() { setOpen(false) }

  function relocalize() {
    state.status = statusText()
    if (statusEl) statusEl.textContent = state.status
    if (state.open) { paintCats(); paintList() }
  }

  toggle?.addEventListener('click', () => setOpen(!state.open))
  doneBtn?.addEventListener('click', () => setOpen(false, { focus: true }))
  resetAllBtn?.addEventListener('click', resetAll)
  resetGroupBtn?.addEventListener('click', resetGroup)
  // 指针/按键结束即解除拖动保护，避免“只按下未改动”把列表锁住
  const releaseDrag = () => { state.dragging = false }
  window.addEventListener('pointerup', releaseDrag)
  window.addEventListener('pointercancel', releaseDrag)
  window.addEventListener('keyup', releaseDrag)

  // 恢复上次展开状态；首次使用默认收起，只在预览区左上角留一枚小胶囊。
  try { if (localStorage.getItem(OPEN_KEY) === '1') setOpen(true) } catch {}

  return {
    open, close, refresh, relocalize, resetAll, resetGroup, applyItem, applyChanges,
    get state() { return state },
    groups: SCULPT_GROUPS, allIds: ALL_IDS
  }
}

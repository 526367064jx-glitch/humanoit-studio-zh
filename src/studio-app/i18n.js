// 人偶工坊 · 运行时界面汉化层
// 将编辑器 iframe 内所有可见英文（文本节点、title/placeholder/aria-label 等）
// 翻译为简体中文。基于变异观察器，动态生成的节点（打开面板、切换标签、弹窗）
// 也会自动翻译。语言切换时重载 iframe 即可回到英文原版。

const ATTRS = ['title', 'placeholder', 'aria-label', 'alt']
const SKIP = 'script,style,noscript,svg,code,pre,textarea'
const CJK = /[\u3400-\u9fff]/

export function buildMap(ZH) {
  const map = new Map()
  for (const [key, value] of Object.entries(ZH || {})) {
    const k = String(key).toLowerCase().replace(/\s+/g, ' ').trim()
    if (k && typeof value === 'string' && value) map.set(k, value)
  }
  return map
}

const UNITS = {cm: '厘米', mm: '毫米', kg: '千克', px: '像素', '%': '%', '°': '°'}

export function makeTranslator(map, missing) {
  let deep = false

  // 带数字单位的短语：168.49 cm → 168.49 厘米
  function convertUnits(text) {
    let touched = false
    const out = text.replace(/(\d+(?:[.,]\d+)?)\s*(cm|mm|kg|px)\b/g, (all, num, unit) => { touched = true; return num + ' ' + UNITS[unit] })
    return touched ? out : null
  }

  // 控件提示的固定模板：X 通过名字翻译（词典或逐词），模板本身转为中文
  function byPattern(text) {
    const name = (raw) => {
      const value = raw.trim()
      const direct = lookup(value)
      if (direct) return direct
      const words = wordByWord(value)
      if (words) return words
      return value
    }
    let m
    if (/^Reset to starting point$/i.test(text)) return '恢复初始状态'
    if ((m = text.match(/^Reset to last save\s*[·:]\s*(.+)$/i))) return '恢复到最后保存 · ' + m[1]
    if (/^Reset all$/i.test(text)) return '全部重置'
    if ((m = text.match(/^Double-click\s*·\s*Reset (.+?) to starting point\s*·\s*(.+)$/i))) return `双击 · 重置「${name(m[1])}」至初始值 · ${m[2]}`
    if ((m = text.match(/^Reset (.+?) to starting point\s*·\s*(.+)$/i))) return `重置「${name(m[1])}」至初始值 · ${m[2]}`
    if ((m = text.match(/^Restore (.+?) to starting point$/i))) return `将「${name(m[1])}」恢复至初始值`
    if ((m = text.match(/^Decrease (.+)$/i))) return `减小「${name(m[1])}」`
    if ((m = text.match(/^Increase (.+)$/i))) return `增大「${name(m[1])}」`
    if ((m = text.match(/^(.+?) value$/i))) return `${name(m[1])}：数值`
    if ((m = text.match(/^Reset (.+)$/i))) return `重置「${name(m[1])}」`
    if ((m = text.match(/^Apply\s+(.+)$/i))) return `应用「${name(m[1])}」`
    if ((m = text.match(/^With sculpt\s+(.+)$/i))) return `含塑形 ${m[1]}`
    if ((m = text.match(/^Mode (\d+)$/i))) return `模式 ${m[1]}`
    // 带实时数字的模板文案
    if ((m = text.match(/^(\d+) outfits?$/i))) return `${m[1]} 套套装`
    if ((m = text.match(/^Clear keys \((\d+)\)$/i))) return `清除关键帧（${m[1]}）`
    if ((m = text.match(/^Estimated landmarks\s*·\s*(\d+)$/i))) return `预估标志点 · ${m[1]}`
    if ((m = text.match(/^Measured\s*·\s*(\d+)$/i))) return `已测量 · ${m[1]}`
    if ((m = text.match(/^Unavailable\s*·\s*(\d+)$/i))) return `不可用 · ${m[1]}`
    if ((m = text.match(/^Ready\s*·\s*(\d+)\s*fps$/i))) return `就绪 · ${m[1]} 帧/秒`
    if ((m = text.match(/^Sole samples\s*(\d+)\s*\/\s*(\d+)\s*·\s*Finger contacts\s*(\d+)$/i))) return `足底采样 ${m[1]} / ${m[2]} · 手指接触 ${m[3]}`
    // 含实时数值的测量/动态文案（数字单位可能是 cm/mm 或已转换的 厘米/毫米）
    if ((m = text.match(/^These values follow the current pose\. The optional target is interpolated at ([\d.]+)\s*(?:cm|厘米) from AIST[’']s 1997[–-]98 adult female sample\.$/i))) return `这些数值随当前姿势变化。可选目标值按 AIST 1997–98 成年女性样本在 ${m[1]} 厘米处插值。`
    if ((m = text.match(/^Show ([\d.]+)\s*(?:cm|厘米) survey targets$/i))) return `显示 ${m[1]} 厘米人群测量目标`
    if ((m = text.match(/^Peak indentation ([\d.]+)\s*(?:mm|毫米)(\s*·\s*4× local detail)?$/i))) return `峰值凹陷 ${m[1]} 毫米` + (m[2] ? ' · 4× 局部细节' : '')
    if ((m = text.match(/^Peak stretch[\s\u3000]+(.+)$/i))) return `峰值拉伸 ${m[1]}`
    if ((m = text.match(/^Damage[\s\u3000]+(.+)$/i))) return `损伤 ${m[1]}`
    if ((m = text.match(/^Contact[\s\u3000]+(.+)$/i))) return `接触 ${m[1]}`
    if ((m = text.match(/^4× local detail$/i))) return '4× 局部细节'
    if ((m = text.match(/^(.+?)\s*[（(]([^()（）]*(?:⌘|⇧|Ctrl|Esc|Tab|Shift|Alt)[^()（）]*)[)）]$/))) {
      const hit = lookup(m[1])
      if (hit) return `${hit}（${m[2]}）`
    }
    return null
  }

  function lookup(text) {
    const key = text.toLowerCase().replace(/\s+/g, ' ')
    let hit = map.get(key)
    if (hit) return hit
    const m = text.match(/^(.*?)([:.…!?]+)$/)
    if (m) {
      hit = map.get(m[1].toLowerCase().trim())
      if (hit) return hit + m[2]
    }
    return null
  }
  function wordByWord(text) {
    const parts = text.replace(/\s+/g, ' ').trim().split(' ')
    if (parts.length > 7) return null
    let unknown = 0
    const out = []
    for (const part of parts) {
      const m = part.match(/^([^A-Za-z0-9]*)([A-Za-z0-9][A-Za-z0-9'’./-]*)([^A-Za-z0-9]*)$/)
      if (!m) { out.push(part); continue }
      const [, pre, core, post] = m
      // 保留单位与版本号等短 token
      if (/^(\d|px$|cm$|mm$|kb$|mb$|%$)/i.test(core)) { out.push(part); continue }
      const hit = map.get(core.toLowerCase())
      if (hit) out.push(pre + hit + post)
      else { unknown++; out.push(part) }
    }
    if (unknown >= parts.length || unknown > Math.max(0, Math.floor(parts.length * 0.2))) return null
    return out.join(' ')
  }
  function noteMissing(trimmed) {
    if (/[A-Za-z]{3}/.test(trimmed)) missing.add(trimmed)
  }
  function translateText(text) {
    const trimmed = text.trim()
    if (!trimmed || trimmed.length > 400) return null
    if (CJK.test(trimmed)) return null
    if (!/[A-Za-z]{2}/.test(trimmed)) return null
    if (trimmed.includes('\n')) {
      let changed = false
      const lines = text.split('\n').map((line) => {
        if (!line.trim()) return line
        const next = translateText(line)
        if (next !== null && next !== line) { changed = true; return next }
        return line
      })
      if (!changed) { noteMissing(trimmed); return null }
      return lines.join('\n')
    }
    if (deep) { noteMissing(trimmed); return null }
    deep = true
    try {
      let hit = lookup(trimmed) || byPattern(trimmed) || wordByWord(trimmed)
      if (!hit) {
        const parts = trimmed.split(' · ')
        if (parts.length > 1) {
          const mapped = parts.map((p) => lookup(p) || byPattern(p) || wordByWord(p))
          if (mapped.every((v) => v)) hit = mapped.join(' · ')
        }
      }
      if (!hit) hit = convertUnits(trimmed)
      if (!hit) { noteMissing(trimmed); return null }
      const start = text.indexOf(trimmed)
      return text.slice(0, start) + hit + text.slice(start + trimmed.length)
    } finally { deep = false }
  }
  function translateNode(node) {
    if (!node) return
    if (node.nodeType === 3) {
      const parent = node.parentElement
      if (parent && parent.closest(SKIP)) return
      const next = translateText(node.nodeValue || '')
      if (next !== null && next !== node.nodeValue) node.nodeValue = next
      return
    }
    if (node.nodeType !== 1) return
    const el = node
    if (el.closest(SKIP)) return
    for (const attr of ATTRS) {
      if (!el.hasAttribute(attr)) continue
      const raw = el.getAttribute(attr)
      const next = translateText(raw)
      if (next !== null && next !== raw) el.setAttribute(attr, next)
    }
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type || '')) {
      const raw = el.value
      const next = translateText(raw)
      if (next !== null && next !== raw) el.value = next
    }
    if (el.shadowRoot) translateNode(el.shadowRoot)
    for (let child = el.firstChild; child; child = child.nextSibling) translateNode(child)
  }
  return { translateNode, translateText }
}

// 编辑器里有些面板每隔约 100ms 用 `el.textContent = 'Peak stretch　'+值` 重写同一节点，
// 若只靠 MutationObserver 异步翻译，界面会在英文/中文之间闪烁。这里接管 iframe 内
// Node.prototype.textContent 的 setter，在写入时同步翻译（写入 CSS/SVG 等节点时跳过）。
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE'])
function patchTextContentSetter(win, translateText) {
  if (win.__i18nPatched) return
  win.__i18nPatched = true
  const nd = Object.getOwnPropertyDescriptor(win.Node.prototype, 'textContent')
  if (!nd || !nd.set) return
  const skippable = (target) => {
    if (target.nodeType === 1) return target.namespaceURI !== 'http://www.w3.org/1999/xhtml' || SKIP_TAGS.has(target.tagName)
    if (target.nodeType === 3) {
      const p = target.parentElement
      return !p || p.namespaceURI !== 'http://www.w3.org/1999/xhtml' || SKIP_TAGS.has(p.tagName)
    }
    return true
  }
  Object.defineProperty(win.Node.prototype, 'textContent', {
    configurable: true,
    enumerable: nd.enumerable,
    get: nd.get,
    set(value) {
      if (typeof value === 'string' && value.length <= 400) {
        try {
          if (!skippable(this) && !CJK.test(value)) {
            const t = translateText(value)
            if (t !== null) value = t
          }
        } catch {}
      }
      nd.set.call(this, value)
    }
  })
}

export function attachTranslator(iframe, map) {
  if (!iframe) return () => {}
  let teardown = null
  const boot = () => {
    try { if (teardown) teardown() } catch {}
    teardown = null
    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if (!doc || !win) return
    const missing = win.__i18nMissing || (win.__i18nMissing = new Set())
    const { translateNode, translateText } = makeTranslator(map, missing)
    patchTextContentSetter(win, translateText)
    translateNode(doc.documentElement)
    if (doc.title) {
      const next = makeTranslator(map, missing).translateText(doc.title)
      if (next) doc.title = next
    }
    // 注意：用 setTimeout 而不是 iframe 的 requestAnimationFrame 做批量翻译。
    // WebGL 编辑器长时间占用渲染帧时，挂在其 rAF 上的回调可能被饿死，导致
    // 切换标签后新渲染出来的面板停留在英文。
    let timer = 0
    let stopped = false
    const observer = new MutationObserver(() => {
      win.__i18nMuts = (win.__i18nMuts || 0) + 1
      if (timer || stopped) return
      timer = setTimeout(() => {
        timer = 0
        if (stopped) return
        win.__i18nPasses = (win.__i18nPasses || 0) + 1
        try { translateNode(doc.documentElement) } catch (error) { console.warn('i18n pass failed', error) }
      }, 30)
    })
    observer.observe(doc.documentElement, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    })
    teardown = () => { stopped = true; if (timer) clearTimeout(timer); timer = 0; observer.disconnect() }
    win.__i18nObserved = (win.__i18nObserved || 0) + 1
  }
  iframe.addEventListener('load', boot)
  if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete' && iframe.src) boot()
  return () => { try { teardown && teardown() } catch {} }
}

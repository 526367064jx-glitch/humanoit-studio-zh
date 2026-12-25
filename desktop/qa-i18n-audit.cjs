// 全界面汉化巡检：遍历编辑器 12 个一级模式 × 全部二级子标签，收集未译词与残留英文。
// 用法：node desktop/qa-i18n-audit.cjs   （BASE 默认 http://127.0.0.1:5848）
const path = require('path'); const fs = require('fs')
const repo = path.resolve(__dirname, '..')
const {chromium} = require(path.join(repo, 'node_modules/playwright-core'))
const BASE = process.env.BASE || 'http://127.0.0.1:5848'
const OUT = process.env.OUT || path.join(__dirname, '.qa-shots')
const sleep = ms => new Promise(r => setTimeout(r, ms))
const BRAND = /^(Humanoit|Nano|Banana|Studio|AI|API|WebM|PNG|JPG|JPEG|MP4|GLB|USDZ|OBJ|FBX|VRM|SVG|JSON|OK|ID|URL|KB|MB|px|cm|mm|kg|fps|FPS|XL|XXL|S|M|L|PBR|HDR|RGB|RGBA|sRGB|UV|POV|GPU|WebGL|GL|PNG|Click|Alt|Shift|Ctrl|Meta|Esc|Tab|Wheel|Drag|Hold|Blur|Gaussian|Smart|Paste|Copy|Enter|Delete|Backspace|Space|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/

;(async () => {
  const browser = await chromium.launch({channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
  const page = await (await browser.newContext({viewport: {width: 1600, height: 1000}})).newPage()
  page.on('pageerror', e => console.log('[pageerror]', e.message))
  await page.goto(BASE + '/studio.html', {waitUntil: 'domcontentloaded'})
  await page.waitForFunction(() => window.__studio && window.__studio.state.ready === true, null, {timeout: 180000})
  await sleep(1500)
  const frame = page.frames().find(f => f !== page.mainFrame())
  const readState = () => frame.evaluate(() => {
    const vis = el => { const b = el.getBoundingClientRect(); return b.width > 2 && b.height > 2 && getComputedStyle(el).visibility !== 'hidden' }
    // 只看编辑器右侧/左侧面板与工具条，不含画布
    const scopes = [...document.querySelectorAll('.panel, aside, .sidebar, .library, .inspector, .properties, .toolbar, .topbar, header, .subtabs, .choose, dialog[open], .popover, .menu')].filter(vis)
    const txt = scopes.map(e => e.innerText || '').join(' ')
    const words = [...new Set((txt.match(/[A-Za-z][A-Za-z'’-]{2,}/g) || []))]
    // 逐文本节点收集含英文的可见片段，便于定位未译句子
    const snippets = new Set()
    for (const sc of scopes) {
      const walker = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT)
      let n
      while ((n = walker.nextNode())) {
        const raw = n.nodeValue || ''
        if (!/[A-Za-z]{2,}/.test(raw)) continue
        const el = n.parentElement
        if (!el || !vis(el)) continue
        if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue
        const s = raw.replace(/\s+/g, ' ').trim()
        if (s) snippets.add(s)
      }
    }
    return {missing: [...(window.__i18nMissing || [])], words, snippets: [...snippets]}
  })
  const allMissing = new Set(), allWords = new Set(), allSnippets = new Map(), visited = []
  const absorb = (s, label) => { s.missing.forEach(x => allMissing.add(x)); s.words.forEach(x => allWords.add(x)); for (const sn of (s.snippets || [])) if (!allSnippets.has(sn)) allSnippets.set(sn, label) }
  // 等这一轮点击引发的 DOM 渲染在 iframe 里至少完成一次汉化 pass，再采样（避免 WebGL 抖动时读到尚未翻译的面板）
  const passes = () => frame.evaluate(() => window.__i18nPasses || 0)
  const clickAndSettle = async (fn, arg) => {
    const p0 = await passes()
    await frame.evaluate(fn, arg)
    try { await frame.waitForFunction(p => (window.__i18nPasses || 0) > p, p0, { timeout: 15000 }) } catch {}
    await sleep(180)
  }
  const modes = await frame.evaluate(() => [...document.querySelectorAll('.library-entry.mode')].map(e => e.innerText.trim()))
  for (let m = 0; m < modes.length; m++) {
    await clickAndSettle(i => document.querySelectorAll('.library-entry.mode')[i].click(), m)
    let s = await readState(); absorb(s, modes[m]); visited.push(modes[m])
    const subs = await frame.evaluate(() => {
      const g = [...document.querySelectorAll('.subtabs')].find(e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 })
      return g ? [...g.children].map(c => c.innerText.trim()) : []
    })
    for (let k = 0; k < subs.length; k++) {
      await clickAndSettle(({m, k}) => {
        const modesNow = document.querySelectorAll('.library-entry.mode'); if (modesNow[m]) modesNow[m].click()
        const g = [...document.querySelectorAll('.subtabs')].find(e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 })
        g?.children[k]?.click()
      }, {m, k})
      s = await readState(); absorb(s, modes[m] + '/' + subs[k]); visited.push(modes[m] + '/' + subs[k])
    }
  }
  const words = [...allWords].filter(w => !BRAND.test(w)).sort()
  const missing = [...allMissing].sort()
  // 过滤掉仅由品牌/技术词/颜色十六进制组成的片段，剩下的才是真正需翻译的英文
  const TOK = /^(?:Humanoit|Nano|Banana|Studio|AI|API|WebM|PNG|JPG|JPEG|MP4|GLB|USDZ|OBJ|FBX|VRM|SVG|JSON|OK|ID|URL|KB|MB|MiB|px|cm|mm|kg|fps|FPS|XL|XXL|S|M|L|PBR|HDR|RGB|RGBA|sRGB|UV|POV|GPU|WebGL|GL|DirectX|OpenGL|CSV|PCA|PIP|MCP|MetaHuman|Epic|ARKit|Sora|DIP|L|R|LOD|LODs|USD|KTX2|HDR|EXR|USDZ|FBX|glTF|Draco|Basis|KTX|TIFF|RAW|WebP|AVIF|GIF|ZIP|7z)[’']?s?$/i
  const residual = [...allSnippets.entries()].filter(([s]) => {
    if (/^#[0-9a-f]{3,8}$/i.test(s)) return false
    const w = s.match(/[A-Za-z][A-Za-z'’-]{2,}/g) || []
    return w.some(x => !TOK.test(x))
  }).map(([s, where]) => ({ text: s.slice(0, 220), where }))
  const report = {visited: visited.length, visitedList: visited, missingCount: missing.length, missing, residueCount: words.length, residue: words, residualCount: residual.length, residual}
  fs.writeFileSync(path.join(OUT, 'i18n-audit.json'), JSON.stringify(report, null, 1))
  console.log('访问面板数', visited.length)
  console.log('missing', missing.length, JSON.stringify(missing))
  console.log('residue', words.length, JSON.stringify(words))
  console.log('residual', residual.length)
  for (const r of residual) console.log('  [' + r.where + '] ' + r.text)
  await browser.close()
})().catch(e => { console.error(e); process.exit(2) })

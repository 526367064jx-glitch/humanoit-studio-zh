// 人偶工坊 · 桌面版本地服务端
// 纯 Node 运行：复用原编辑器全部 Vite 插件中间件（角色数据、AI 网关、设置、项目、语音等），
// 并托管工作台静态资源（dist 构建产物 + public 公共资源）。
// 用法：node desktop/server.mjs   （环境变量 PORT 可指定端口，默认 0 = 自动分配）
import http from 'node:http'
import {createReadStream, existsSync, statSync} from 'node:fs'
import {stat, readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

import {epicLocal} from '../services/epic-local.mjs'
import {packageService} from '../services/package-service.mjs'
import {apiKeys} from '../services/api-keys.mjs'
import {aiAssistant} from '../deploy/ai-assistant.mjs'
import {wizardService} from '../services/wizard.mjs'
import {projects} from '../services/projects.mjs'
import {localMotion} from '../services/motion-local.mjs'
import {hairService} from '../services/hair-studio.mjs'
import {clothService} from '../services/cloth-bake.mjs'
import {lipService} from '../services/lips.mjs'
import {voiceService} from '../services/speech.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(here, '..')
const distRoot = path.resolve(process.env.HUMANOIT_DIST || path.join(appRoot, 'dist'))
const publicRoot = path.resolve(process.env.HUMANOIT_PUBLIC || path.join(appRoot, 'public'))

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.bmp': 'image/bmp', '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream', '.zip': 'application/zip', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.webvtt': 'text/vtt', '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream',
  '.ktx2': 'image/ktx2', '.basis': 'application/octet-stream', '.py': 'text/plain; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
}

function sendText(res, status, text) {
  if (res.headersSent || res.writableEnded) return
  res.statusCode = status
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(text)
}

// ── 迷你 connect：只实现本项目插件用到的 use(route?, fn) 与中间件链 ──
function createApp() {
  const stack = []
  function use(route, fn) {
    if (typeof route === 'function') { fn = route; route = '/' }
    route = String(route || '/').replace(/\/+$/, '') || '/'
    stack.push({route, fn})
  }
  function handle(req, res, fallback) {
    let index = 0
    const next = (err) => {
      if (err) {
        console.error('[中间件异常]', err?.stack || err)
        sendText(res, 500, '服务内部错误，请查看日志。')
        return
      }
      while (index < stack.length) {
        const layer = stack[index++]
        const r = layer.route
        const url = req.url || '/'
        const matched = r === '/' || url === r || url.startsWith(r + '/') || url.startsWith(r + '?')
        if (!matched) continue
        const saved = req.url
        if (r !== '/') {
          let rest = url.slice(r.length)
          if (rest === '' || rest.startsWith('?')) rest = '/' + rest
          req.url = rest
        }
        let called = false
        const done = (e) => {
          if (called) return
          called = true
          req.url = saved
          if (e) next(e)
          else next()
        }
        try {
          const out = layer.fn(req, res, done)
          if (out && typeof out.then === 'function') out.then(undefined, (e) => done(e))
        } catch (e) { done(e) }
        return
      }
      fallback(req, res)
    }
    next()
  }
  return {use, handle}
}

// ── 静态资源：dist 优先，public 兜底；支持 Range ──
async function serveStatic(req, res) {
  let pathname
  try { pathname = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname) }
  catch { return sendText(res, 400, '请求路径无效') }
  if (pathname.includes('\0')) return sendText(res, 400, '请求路径无效')
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendText(res, 405, '仅支持 GET')
  if (pathname === '/') {
    res.statusCode = 302
    res.setHeader('Location', '/studio.html')
    res.end()
    return
  }
  let file = null
  const rel = pathname.replace(/^\/+/, '')
  // 浏览器下载盾会用尾斜杠规避 .bin/.zip 拦截：静态文件同样回退到去斜杠的真实路径
  const candidates = [rel]
  if (rel.endsWith('/')) candidates.push(rel.replace(/\/+$/, ''))
  for (const root of [distRoot, publicRoot]) {
    for (const item of candidates) {
      const candidate = path.resolve(root, item)
      if (candidate === root || !candidate.startsWith(root + path.sep)) continue
      try {
        const st = await stat(candidate)
        if (st.isFile()) { file = {path: candidate, size: st.size, root}; break }
      } catch { /* 尝试下一个候选 */ }
    }
    if (file) break
  }
  if (!file) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end('<!doctype html><meta charset="utf-8"><title>未找到</title><body style="background:#14110e;color:#e9dcc8;font:14px system-ui;padding:40px">未找到该资源。<a style="color:#e7b46b" href="/studio.html">返回人偶工坊</a></body>')
    return
  }
  const ext = path.extname(file.path).toLowerCase()
  const type = MIME[ext] || 'application/octet-stream'
  res.setHeader('Content-Type', type)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  const immutable = ext === '.js' || ext === '.mjs' || ext === '.css' || ext === '.woff2' || ext === '.wasm' ? pathname.startsWith('/assets/') : false
  res.setHeader('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache')

  let start = 0
  let end = file.size - 1
  const range = req.headers.range
  if (range && file.size > 0) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = parseInt(m[1], 10); if (m[2]) end = Math.min(parseInt(m[2], 10), file.size - 1) }
      else { start = Math.max(0, file.size - parseInt(m[2], 10)); end = file.size - 1 }
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= file.size) {
        res.statusCode = 416
        res.setHeader('Content-Range', `bytes */${file.size}`)
        res.end()
        return
      }
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${file.size}`)
    }
  }
  res.setHeader('Content-Length', String(end - start + 1))
  if (req.method === 'HEAD' || file.size === 0) { res.end(); return }
  const stream = createReadStream(file.path, {start, end})
  stream.on('error', () => { if (!res.writableEnded) res.destroy() })
  stream.pipe(res)
}

async function main() {
  const app = createApp()
  const fakeServer = {
    middlewares: {use: (a, b) => app.use(a, b)},
    httpServer: undefined,
    config: undefined,
    trackBackgroundJob() {},
  }
  const plugins = [epicLocal, packageService, apiKeys, aiAssistant, wizardService, projects, localMotion, hairService, clothService, lipService, voiceService]
  for (const plugin of plugins) {
    try { plugin.configureServer?.(fakeServer) }
    catch (e) { console.error('[插件初始化失败]', plugin?.name, e?.stack || e) }
  }
  console.log('[人偶工坊] 中间件已挂载：', plugins.map(p => p.name).join('、'))

  const server = http.createServer((req, res) => {
    const url = req.url || '/'
    if (url === '/healthz' || url === '/api/studio/health') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify({ok: true, pid: process.pid, version: '1.0.0', time: Date.now()}))
      return
    }
    app.handle(req, res, (rq, rs) => { serveStatic(rq, rs).catch((e) => { console.error('[静态资源异常]', e); sendText(rs, 500, '资源读取失败') }) })
  })
  server.keepAliveTimeout = 65000
  server.requestTimeout = 0

  const wantedPort = Number(process.env.PORT || 0)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(Number.isFinite(wantedPort) ? wantedPort : 0, '127.0.0.1', resolve)
  })
  const port = server.address().port
  console.log(`[人偶工坊] 服务已启动 http://127.0.0.1:${port}/studio.html`)
  // 供壳程序读取的一行握手信息
  process.stdout.write('HUMANOIT_READY ' + JSON.stringify({port, pid: process.pid}) + '\n')

  // 桌面壳意外被结束（任务管理器强杀、崩溃）时，内置服务发现父进程消失后自行退出，避免遗留孤儿进程占用端口。
  const parentPid = Number(process.env.HUMANOIT_PARENT_PID || 0)
  if (Number.isFinite(parentPid) && parentPid > 0) {
    const watcher = setInterval(() => {
      try { process.kill(parentPid, 0) } catch {
        clearInterval(watcher)
        console.log('[人偶工坊] 桌面壳已退出，服务自动关闭')
        process.exit(0)
      }
    }, 2000)
    watcher.unref?.()
  }

  const stop = () => { try { server.close() } catch {} ; setTimeout(() => process.exit(0), 150).unref() }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

main().catch((e) => { console.error('[人偶工坊] 启动失败', e?.stack || e); process.exit(1) })

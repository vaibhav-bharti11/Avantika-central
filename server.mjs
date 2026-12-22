/**
 * The production server for Antideploy: one Node process that serves the built site and routes /api/*
 * to the same handlers Netlify would run. Nothing about the app changes in the port - the handlers are
 * the Web-standard request/response functions they already are, so the code path verified locally is
 * the code path that runs on the host.
 *
 *   node server.mjs            serves dist/ and /api/* on $PORT (default 3000)
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { pathToFileURL } from 'node:url'

const PORT = Number(process.env.PORT || 3000)
const ROOT = new URL('.', import.meta.url).pathname
const DIST = join(ROOT, 'dist')

/** /api/x -> netlify/functions/x.mjs, exactly as public/_redirects maps them. */
const ALIASES = {
  login: 'login', session: 'session', sheet: 'sheet', target: 'target', 'kpi-target': 'kpi-target',
  'founder-limit': 'founder-limit', 'marketing-spend': 'marketing-spend', leads: 'leads',
  'leads-central': 'leads-central', 'leads-pipeline': 'leads-pipeline', events: 'events',
  'hr-attendance': 'hr-attendance', 'hr-roster': 'hr-roster', 'hr-leaves': 'hr-leaves',
  payroll: 'payroll', 'service-reports': 'service-reports', 'brand-health': 'brand-health',
  'brand-reviews': 'brand-reviews', competitors: 'competitors', offers: 'offers',
  'marketing-snapshot': 'marketing-snapshot', 'central-status': 'central-status', 'central-range': 'central-range',
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.map': 'application/json; charset=utf-8',
}

const handlerCache = new Map()
async function load(name) {
  if (handlerCache.has(name)) return handlerCache.get(name)
  const mod = await import(pathToFileURL(join(ROOT, 'netlify', 'functions', `${name}.mjs`)).href)
  handlerCache.set(name, mod.default)
  return mod.default
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => { chunks.push(c); if (Buffer.concat(chunks).length > 2_000_000) reject(new Error('too large')) })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

async function serveApi(req, res, name, url) {
  const fn = await load(name)
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req)
  const request = new Request(url, { method: req.method, headers, body })
  const response = await fn(request)
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  const buf = Buffer.from(await response.arrayBuffer())
  res.end(buf)
}

async function serveStatic(req, res, pathname) {
  // A real file wins; anything else is the app, so a deep link still loads.
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const candidate = join(DIST, clean)
  let file = candidate
  try {
    const s = await stat(file)
    if (s.isDirectory()) file = join(file, 'index.html')
  } catch {
    file = join(DIST, 'index.html')
  }
  try {
    const data = await readFile(file)
    res.setHeader('content-type', TYPES[extname(file)] || 'application/octet-stream')
    res.setHeader('cache-control', file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
    res.end(data)
  } catch {
    res.statusCode = 404
    res.end('Not found')
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`)
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = ALIASES[url.pathname.slice(5).replace(/\/$/, '')]
      if (!name) { res.statusCode = 404; res.end(JSON.stringify({ error: 'no_such_route' })); return }
      await serveApi(req, res, name, url)
      return
    }
    await serveStatic(req, res, url.pathname)
  } catch (e) {
    // A handler that throws is a 502 for that one route, never a dead server.
    if (!res.headersSent) res.statusCode = 502
    res.end(JSON.stringify({ error: 'handler_failed', detail: String(e && e.message ? e.message : e) }))
  }
}).listen(PORT, () => {
  console.log(`avantika central on http://localhost:${PORT}`)
})

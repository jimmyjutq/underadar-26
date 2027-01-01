// Updates. The map itself (docs/) is replaced by one press of a button: only the files that changed are
// downloaded from the website, each one is checked, and the map reloads. When the app around it has to
// change too, the new installer is downloaded, checked and opened.
const { app, net, ipcMain, shell, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const fsp = fs.promises
const { createHash } = require('node:crypto')

const SHELL = 1 // one higher when main.js, preload.js, this file, the icon or Electron changes in a way the map needs
const own = k => (app.isPackaged ? undefined : process.env[k]) // only for tests
const SITE = own('UNDERADAR_SITE') || 'https://jimmyjutq.github.io/underadar-26/'
const API = own('UNDERADAR_API') || 'https://api.github.com/repos/jimmyjutq/underadar-26/releases/latest'
const RELEASES = own('UNDERADAR_RELEASES') || 'https://github.com/jimmyjutq/underadar-26/releases/download/'

const BUNDLED = path.join(__dirname, 'docs')
const store = () => path.join(app.getPath('userData'), 'map')
const note = () => path.join(store(), 'current.json')
const sha = b => createHash('sha256').update(b).digest('hex')
const newer = (a, b) => {
  const x = a.split('.').map(Number); const y = b.split('.').map(Number)
  for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

// the list of files of a version: nothing but plain names inside the folder, sizes and checksums
function readList (text) {
  const m = JSON.parse(text)
  if (!/^\d+(\.\d+){1,3}$/.test(m.version) || !Number.isInteger(m.shell) || !m.files?.['index.html']) throw new Error('bad list')
  let all = 0
  for (const [f, x] of Object.entries(m.files)) {
    if (!/^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/.test(f) || !Array.isArray(x) || !/^[0-9a-f]{64}$/.test(x[0]) || !(x[1] >= 0)) throw new Error('bad list')
    all += x[1]
  }
  if (all > 3e8) throw new Error('too large')
  return m
}

let root = BUNDLED
let version = '0'
let state = null // what current.json says, when a downloaded map is in use
let found = null
let busy = false

function start () {
  try { version = readList(fs.readFileSync(path.join(BUNDLED, 'files.json'), 'utf8')).version } catch {}
  try {
    const s = JSON.parse(fs.readFileSync(note(), 'utf8'))
    const dir = path.join(store(), path.basename(s.dir))
    const m = readList(fs.readFileSync(path.join(dir, 'files.json'), 'utf8'))
    // not when the app is as new, when the map did not start last time, or when a file is missing or damaged
    if (s.ok && m.shell <= SHELL && newer(m.version, version) && Object.entries(m.files).every(([f, x]) => sha(fs.readFileSync(path.join(dir, f))) === x[0])) {
      root = dir; version = m.version; state = s
    }
  } catch {}
  tidy()
}

// only the map in use stays on the disk
function tidy () {
  try {
    for (const f of fs.readdirSync(store())) {
      if (path.join(store(), f) !== root && !(state && f === 'current.json')) fs.rmSync(path.join(store(), f), { recursive: true, force: true })
    }
  } catch {}
}

async function get (url, size, step) {
  const r = await net.fetch(url, { cache: 'no-store' })
  if (!r.ok || !r.body) throw new Error('HTTP ' + r.status)
  const parts = []; let n = 0
  for await (const c of r.body) {
    n += c.length
    if (n > size) throw new Error('longer than expected')
    parts.push(c); step?.(c.length)
  }
  return Buffer.concat(parts)
}

async function check () {
  const m = readList((await get(SITE + 'files.json?t=' + Date.now(), 5e6)).toString('utf8'))
  found = null
  if (!newer(m.version, version)) return { version: null }
  if (m.shell <= SHELL) { found = { kind: 'map', m } } else {
    const j = JSON.parse((await get(API, 5e6)).toString('utf8'))
    const end = { darwin: '-mac.dmg', win32: '-windows.exe' }[process.platform] || own('UNDERADAR_END')
    const a = end && (j.assets || []).find(a => a.name.endsWith(end) && /^[\w.-]+$/.test(a.name) && a.browser_download_url.startsWith(RELEASES) && /^sha256:[0-9a-f]{64}$/.test(a.digest || ''))
    // the installers are ready a few minutes after the website
    if (!a || newer(m.version, String(j.tag_name).replace(/^v/, ''))) return { version: null }
    found = { kind: 'app', m, a }
  }
  return { version: m.version, kind: found.kind }
}

async function getMap (m, tell) {
  const dir = 'map-' + m.version + '-' + Date.now(); const to = path.join(store(), dir)
  const rest = []; let total = 0; let done = 0
  try {
    for (const [f, x] of Object.entries(m.files)) {
      const p = path.join(to, f); await fsp.mkdir(path.dirname(p), { recursive: true })
      const old = await fsp.readFile(path.join(root, f)).catch(() => null)
      if (old && sha(old) === x[0]) await fsp.writeFile(p, old); else { rest.push([f, x, p]); total += x[1] }
    }
    const work = async () => {
      for (let t; (t = rest.shift());) {
        const [f, x, p] = t
        const b = await get(SITE + f + '?h=' + x[0].slice(0, 12), x[1], n => { done += n; tell(done / total) })
        if (sha(b) !== x[0]) throw new Error('damaged: ' + f)
        await fsp.writeFile(p, b)
      }
    }
    await Promise.all([1, 2, 3, 4].map(work))
    await fsp.writeFile(path.join(to, 'files.json'), JSON.stringify(m))
  } catch (e) { rest.length = 0; await fsp.rm(to, { recursive: true, force: true }).catch(() => {}); throw e }
  state = { dir, ok: false }
  await save()
  root = to; version = m.version; found = null
  for (const w of BrowserWindow.getAllWindows()) w.webContents.reloadIgnoringCache()
}

async function save () {
  await fsp.writeFile(note() + '.new', JSON.stringify(state)); await fsp.rename(note() + '.new', note())
}

async function getApp (a, tell) {
  const to = path.join(app.getPath('downloads'), a.name); const part = to + '.part'; const h = createHash('sha256')
  const want = a.digest.slice(7)
  const same = await fsp.readFile(to).then(b => sha(b) === want, () => false)
  if (!same) {
    const out = await fsp.open(part, 'w')
    try {
      const r = await net.fetch(a.browser_download_url, { cache: 'no-store' })
      if (!r.ok || !r.body) throw new Error('HTTP ' + r.status)
      let n = 0
      for await (const c of r.body) { await out.writeFile(c); h.update(c); n += c.length; tell(n / a.size) }
      await out.close()
      if (h.digest('hex') !== want) throw new Error('damaged')
      await fsp.rename(part, to)
    } catch (e) { await out.close().catch(() => {}); await fsp.rm(part, { force: true }).catch(() => {}); throw e }
  }
  const err = await shell.openPath(to)
  if (err) throw new Error(err)
}

// only the map may ask
const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => {
  if (!e.senderFrame?.url.startsWith('underadar://app/')) throw new Error('no')
  return fn(e, ...a)
})
handle('update:check', () => check())
handle('update:install', async e => {
  if (busy || !found) return { error: busy ? 'busy' : 'nothing' }
  busy = true; let last = 0
  const tell = p => { const t = Date.now(); if (t - last > 80 || p >= 1) { last = t; if (!e.sender.isDestroyed()) e.sender.send('update:progress', Math.min(1, p)) } }
  try {
    const f = found
    if (f.kind === 'map') await getMap(f.m, tell); else await getApp(f.a, tell)
    return { done: f.kind }
  } catch (x) { console.error('update', x.message); return { error: 'failed' } } finally { busy = false }
})
// the map says that it has started; the first time after an update the answer is its version
handle('update:started', async () => {
  if (!state || state.ok) return null
  state.ok = true; await save(); tidy()
  return version
})

module.exports = { start, root: () => root, version: () => version, SHELL }

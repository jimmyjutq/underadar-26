// Underadar 26 as a desktop app. The page itself is in docs/, the same files as the website.
const { app, BrowserWindow, Menu, protocol, net, shell, screen } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')

const update = require('./update')

const HOME = 'underadar://app/index.html'
const zh = () => app.getLocale().toLowerCase().startsWith('zh')

// a scheme of its own: the page can load its data and keep its settings and DIY lines
protocol.registerSchemesAsPrivileged([
  { scheme: 'underadar', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

function serve (request) {
  const url = new URL(request.url)
  const ROOT = update.root() // the map that came with the app, or a newer one downloaded since
  const file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)))
  if (url.host !== 'app' || !file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 })
  return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('Not found', { status: 404 }))
}

// size and place of the main window are remembered
const stateFile = () => path.join(app.getPath('userData'), 'window.json')
function readState () {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'))
    const seen = screen.getAllDisplays().some(({ workArea: a }) =>
      s.x < a.x + a.width - 80 && s.x + s.width > a.x + 80 && s.y >= a.y - 10 && s.y < a.y + a.height - 80)
    return seen ? s : { width: s.width, height: s.height, max: s.max }
  } catch { return {} }
}

function open (url, main) {
  const s = main ? readState() : {}
  const win = new BrowserWindow({
    width: s.width || (main ? 1360 : 1000),
    height: s.height || (main ? 860 : 800),
    x: s.x,
    y: s.y,
    minWidth: 480,
    minHeight: 560,
    title: 'Underadar 26',
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  })
  if (s.max) win.maximize()
  win.once('ready-to-show', () => win.show())
  if (main) {
    win.on('close', () => {
      try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })) } catch {}
    })
  }
  win.loadURL(url)
  return win
}

app.on('web-contents-created', (_e, wc) => {
  // a station's history opens in its own window, Wikipedia and Baidu Baike in the browser
  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('underadar://app/')) open(url, false)
    else if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  wc.on('will-navigate', (e, url) => {
    if (url.startsWith('underadar://app/')) return
    e.preventDefault()
    if (url.startsWith('https://')) shell.openExternal(url)
  })
})

function menu () {
  const t = zh()
  const go = hash => () => {
    const w = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0]
    if (w) w.loadURL(HOME + hash); else open(HOME + hash, true)
  }
  const map = {
    label: t ? '地图' : 'Map',
    submenu: [
      { label: t ? '上海' : 'Shanghai', accelerator: 'CmdOrCtrl+1', click: go('#shanghai') },
      { label: t ? '新加坡' : 'Singapore', accelerator: 'CmdOrCtrl+2', click: go('#singapore') }
    ]
  }
  const view = {
    label: t ? '显示' : 'View',
    submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }]
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ role: 'fileMenu' }]),
    { role: 'editMenu' }, map, view, { role: 'windowMenu' }
  ]))
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0]
    if (w) { if (w.isMinimized()) w.restore(); w.focus() }
  })
  app.whenReady().then(() => {
    update.start()
    app.setAboutPanelOptions({ applicationName: 'Underadar 26', applicationVersion: update.version(), version: '' })
    protocol.handle('underadar', serve)
    menu()
    open(HOME, true)
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(HOME, true) })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}

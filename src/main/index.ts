import { app, BrowserWindow, shell, protocol, net } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerIpcHandlers } from './ipc'
import { initializeConfig, configResolver } from './config'
import { initializeImageGenerator } from './ai'
import { ProjectService } from './services/ProjectService'

// Keep a global reference of the window object to prevent garbage collection
let mainWindow: BrowserWindow | null = null

async function createWindow(): Promise<BrowserWindow> {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    show: false,
    autoHideMenuBar: true,
    title: 'VN Forge',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Show window when ready to prevent visual flash
  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Load the app
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    await mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    await mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Open DevTools in development
  if (is.dev) {
    mainWindow.webContents.openDevTools()
  }

  return mainWindow
}

// Register custom protocol for serving project assets
// Must be called before app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'asset',
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true,
      bypassCSP: true
    }
  }
])

// App initialization
app.whenReady().then(async () => {
  // Register the asset:// protocol handler to serve files from project directory
  protocol.handle('asset', (request) => {
    // asset://project/path/to/file -> project_path/path/to/file
    const url = new URL(request.url)
    const assetPath = decodeURIComponent(url.pathname)

    // Get the current project context
    const ctx = ProjectService.getContext()
    if (!ctx) {
      return new Response('No project open', { status: 404 })
    }

    // Resolve the full path
    const fullPath = join(ctx.projectPath, assetPath)

    // Security: Ensure the path is within the project directory
    if (!fullPath.startsWith(ctx.projectPath)) {
      return new Response('Access denied', { status: 403 })
    }

    // Serve the file using net.fetch with file:// URL
    return net.fetch(pathToFileURL(fullPath).toString())
  })

  // Set app user model id for Windows
  electronApp.setAppUserModelId('com.vnforge.app')

  // Watch for shortcut registration on development
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize configuration system
  await initializeConfig()

  // Initialize AI image generator with API key from config
  const geminiApiKey = await configResolver.get<string>('GEMINI_API_KEY')
  if (geminiApiKey) {
    console.log('[Main] Initializing Gemini image generator')
    initializeImageGenerator({
      provider: 'gemini',
      apiKey: geminiApiKey
    })
  } else {
    console.log('[Main] No GEMINI_API_KEY found, using mock image generator')
    initializeImageGenerator({
      provider: 'mock'
    })
  }

  // Register all IPC handlers
  registerIpcHandlers()

  // Create the main window
  await createWindow()

  // On macOS, re-create window when dock icon is clicked
  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow()
    }
  })
})

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Handle second instance (single instance lock)
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    // Focus the main window if a second instance is attempted
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore()
      }
      mainWindow.focus()
    }
  })
}

// Security: Prevent navigation to external URLs
app.on('web-contents-created', (_, contents) => {
  contents.on('will-navigate', (event, url) => {
    // Allow navigation only in development for HMR
    if (is.dev && url.startsWith(process.env['ELECTRON_RENDERER_URL'] ?? '')) {
      return
    }
    event.preventDefault()
  })
})

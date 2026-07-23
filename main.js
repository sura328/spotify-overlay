const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require("electron");
const path = require("path");
const config = require("./config");
const auth = require("./src/spotify-auth");
const spotify = require("./src/spotify-api");

let overlayWindow;
let pollTimer;

function createOverlayWindow() {
  const display = screen.getPrimaryDisplay();
  const { width } = display.workAreaSize;

  const winWidth = 320;
  const winHeight = 100;
  const margin = 20;

  overlayWindow = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    x: width - winWidth - margin,
    y: margin,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    movable: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Keep the overlay above fullscreen borderless windows/games where possible.
  overlayWindow.setAlwaysOnTop(true, "screen-saver");
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  overlayWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);

  const tick = async () => {
    try {
      const state = await spotify.getPlaybackState();
      if (!overlayWindow) return;

      if (!state || !state.item) {
        overlayWindow.webContents.send("now-playing", { active: false });
        return;
      }

      overlayWindow.webContents.send("now-playing", {
        active: true,
        isPlaying: state.is_playing,
        track: state.item.name,
        artist: state.item.artists.map((a) => a.name).join(", "),
        albumArt: state.item.album?.images?.[0]?.url || null,
        volumePercent: state.device?.volume_percent ?? null
      });
    } catch (err) {
      console.error("Polling error:", err.message);
    }
  };

  tick();
  pollTimer = setInterval(tick, config.POLL_INTERVAL_MS);
}

function registerHotkeys() {
  const keys = config.HOTKEYS;

  globalShortcut.register(keys.playPause, () => {
    spotify.togglePlayPause().catch((e) => console.error(e.message));
  });

  globalShortcut.register(keys.next, () => {
    spotify.next().catch((e) => console.error(e.message));
  });

  globalShortcut.register(keys.previous, () => {
    spotify.previous().catch((e) => console.error(e.message));
  });

  globalShortcut.register(keys.volumeUp, () => {
    spotify.adjustVolume(config.VOLUME_STEP_PERCENT).catch((e) => console.error(e.message));
  });

  globalShortcut.register(keys.volumeDown, () => {
    spotify.adjustVolume(-config.VOLUME_STEP_PERCENT).catch((e) => console.error(e.message));
  });

  globalShortcut.register(keys.quit, () => {
    app.quit();
  });
}

async function ensureLoggedInThenStart() {
  if (!overlayWindow) return;

  if (!auth.isLoggedIn()) {
    overlayWindow.webContents.send("auth-status", { loggedIn: false });
    return;
  }

  overlayWindow.webContents.send("auth-status", { loggedIn: true });
  startPolling();
}

app.whenReady().then(() => {
  createOverlayWindow();
  registerHotkeys();

  overlayWindow.webContents.once("did-finish-load", () => {
    ensureLoggedInThenStart();
  });

  ipcMain.handle("login", async () => {
    try {
      await auth.login();
      overlayWindow.webContents.send("auth-status", { loggedIn: true });
      startPolling();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.on("quit", () => {
    app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createOverlayWindow();
  });
});

app.on("window-all-closed", () => {
  if (pollTimer) clearInterval(pollTimer);
  globalShortcut.unregisterAll();
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

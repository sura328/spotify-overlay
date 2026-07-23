# Spotify overlay

A small always-on-top corner overlay showing the currently playing Spotify
track, controllable with global hotkeys (works even while a game has focus).

> This is an unofficial, personal project and isn't affiliated with or
> endorsed by Spotify. You'll need your own free Spotify Developer account
> and a Premium Spotify account (playback control requires Premium).


## 1. Create a Spotify app

1. Go to https://developer.spotify.com/dashboard and log in.
2. Click **Create app**.
3. Fill in a name/description (anything works).
4. Under **Redirect URIs**, add exactly:
   ```
   http://127.0.0.1:8888/callback
   ```
5. Save, then open the app and copy the **Client ID**.

Note: as of the Spotify API's February 2026 developer changes, apps in
"Development Mode" work for up to 5 authorized Spotify accounts (your own
account is one of them automatically) — plenty for personal use.

## 2. Configure the app

Copy the example config and add your Client ID:

cp config.example.js config.js


Then open `config.js` and paste your Client ID:

```js
CLIENT_ID: "paste-your-client-id-here",
```

`config.js` is gitignored, so your personal settings never get committed —
only `config.example.js` is tracked, as a template for anyone else cloning
the repo.

Change `HOTKEYS` in the same file if you want different key combos.

## 3. Install and run

You need [Node.js](https://nodejs.org) installed first. Then, from this
project folder:

```
npm install
npm start
```

The first time you run it, click **Log in with Spotify** in the overlay.
Your default browser will open Spotify's login/consent page. After you
approve, you'll see a "Spotify connected" message in the browser tab — you
can close it and return to the overlay.

Your login is cached locally (in Electron's app data folder), so you won't
need to log in again unless you revoke access or delete the token file.

## Hotkeys (default)

| Action       | Hotkey             |
|--------------|---------------------|
| Play/Pause   | Ctrl+Alt+Space      |
| Next track   | Ctrl+Alt+Right      |
| Previous     | Ctrl+Alt+Left       |
| Volume up    | Ctrl+Alt+Up         |
| Volume down  | Ctrl+Alt+Down       |
| Quit app     | Ctrl+Alt+Q          |

## Requirements & limitations

- **Spotify Premium is required** for playback control endpoints (play,
  pause, skip, volume) — free accounts can't be controlled via the API.
- **Spotify must have an active device.** The overlay controls whatever
  device Spotify considers "active" (desktop app, phone, etc.) — it doesn't
  launch playback from nothing.
- **Exclusive fullscreen games**: the overlay may not render on top of games
  running in true exclusive fullscreen mode, since that bypasses the desktop
  compositor. It works normally in borderless windowed or windowed mode.
- The overlay window is draggable — click and drag it to reposition; there's
  no resize handle by default.

## Project structure

```
spotify-overlay/
├── main.js              Electron main process, window + hotkeys + polling
├── preload.js            Secure IPC bridge to the renderer
├── config.js              Your Spotify Client ID, hotkeys, polling interval
├── src/
│   ├── spotify-auth.js    OAuth PKCE login, token refresh, local storage
│   └── spotify-api.js     Playback state + play/pause/skip/volume calls
└── renderer/
    ├── index.html          Overlay markup
    ├── style.css            Overlay styling
    └── renderer.js           Wires IPC updates to the UI
```

## Making a desktop icon

You have two options: a quick shortcut, or a real installer that creates a
desktop icon for you automatically. The installer route takes more setup but
gives you a proper `Spotify Overlay.exe` with its own icon, no terminal
window, no `npm start`.

### Quick option: a shortcut that runs the app directly

Create a file called `start.vbs` in this folder with:

```vbscript
Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
WshShell.Run "cmd /c npm start", 0, False
```

Right-click it → **Send to → Desktop (create shortcut)**, then right-click
the shortcut → **Properties → Change Icon** to pick any `.ico` you like.
Double-clicking it now launches the overlay with no console window.

This is fine for personal use, but it still needs Node installed and the
project folder to stay put.

### Proper option: build a real installer

**1. Add packaging support.** Install electron-builder and a helper for
setting environment variables cross-platform:

\`\`\`
npm install --save-dev electron-builder cross-env
\`\`\`

**2. Update `package.json`.** Add a `dist` script and a `build` config
block:

\`\`\`json
"scripts": {
  "start": "electron .",
  "dist": "cross-env CSC_IDENTITY_AUTO_DISCOVERY=false electron-builder"
},
"build": {
  "appId": "com.yourname.spotifyoverlay",
  "productName": "Spotify Overlay",
  "files": [
    "main.js",
    "preload.js",
    "config.js",
    "src/**/*",
    "renderer/**/*"
  ],
  "directories": {
    "output": "dist"
  },
  "win": {
    "target": "nsis",
    "icon": "build/icon.ico"
  },
  "nsis": {
    "createDesktopShortcut": true,
    "createStartMenuShortcut": true
  },
  "mac": {
    "target": "dmg",
    "icon": "build/icon.icns"
  },
  "linux": {
    "target": "AppImage",
    "icon": "build/icon.png"
  }
}
\`\`\`

The `cross-env CSC_IDENTITY_AUTO_DISCOVERY=false` part skips a code-signing
lookup you don't need for a personal build — without it, the build can fail
partway through with a `winCodeSign` extraction error. If you don't plan to
add a custom icon yet, delete the three `"icon": "build/..."` lines and
electron-builder will just use its own default icon.

**3. Add an icon.** Create a `build/` folder next to `main.js` and drop in:

- Windows → `build/icon.ico` (256x256)
- macOS → `build/icon.icns`
- Linux → `build/icon.png` (512x512)

If you only have a `.png`, convert it at icoconvert.com (PNG → ICO) or
cloudconvert.com (PNG → ICNS).

**4. Windows only — enable Developer Mode first.** Building the installer
needs permission to create symbolic links, which most Windows accounts don't
have by default. Go to **Settings → Privacy & Security → For developers**
and turn on **Developer Mode**, then close and reopen your terminal. Without
this, the build fails with `A required privilege is not held by the client`.

**5. Build it:**

\`\`\`
npm install
npm run dist
\`\`\`

This can take a couple minutes the first time, since it downloads platform
binaries. When it's done, look in the `dist/` folder for two things sitting
side by side: a `win-unpacked/` folder (an unpacked test copy, not what you
want) and `Spotify Overlay Setup 0.1.0.exe` (the actual installer — this is
the one to run).

**A OneDrive note:** if your project lives inside a OneDrive-synced folder,
the build can occasionally fail with an `Access is denied` error on a file
inside `dist/win-unpacked` — OneDrive syncing fights with electron-builder
rapidly writing/deleting files. If you hit this, change the output path in
`package.json` to somewhere OneDrive doesn't watch, e.g.:

\`\`\`json
"directories": {
  "output": "C:/temp/spotify-overlay-dist"
},
\`\`\`

Your source code is fine staying in OneDrive either way — it's only the
build's temporary churn that needs a plain local folder.

**6. Run the installer.** Double-click `Spotify Overlay Setup 0.1.0.exe`.
Thanks to the `nsis` config above, it installs the app and creates both a
desktop shortcut and a Start Menu entry automatically, using your icon. From
then on, launch it like any other installed app.

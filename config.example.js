// Fill in CLIENT_ID with the Client ID from your Spotify Developer Dashboard app.
// https://developer.spotify.com/dashboard
//
// In that app's settings, add this exact Redirect URI:
//   http://127.0.0.1:8888/callback
// (must match REDIRECT_URI below exactly, including the port)

module.exports = {
  CLIENT_ID: "",
  REDIRECT_URI: "http://127.0.0.1:8888/callback",
  CALLBACK_PORT: 8888,

  // Scopes needed to read playback state and control it
  SCOPES: [
    "user-read-playback-state",
    "user-modify-playback-state",
    "user-read-currently-playing"
  ].join(" "),

  // How often to poll Spotify for the current track (ms). Don't go below ~2000
  // or you risk hitting rate limits.
  POLL_INTERVAL_MS: 3000,

  // Global hotkeys (Electron accelerator format).
  // See: https://www.electronjs.org/docs/latest/api/accelerator
  HOTKEYS: {
    playPause: "Control+Alt+Space",
    next: "Control+Alt+Right",
    previous: "Control+Alt+Left",
    volumeUp: "Control+Alt+Up",
    volumeDown: "Control+Alt+Down",
    quit: "Control+Alt+Q"
  },

  VOLUME_STEP_PERCENT: 10
};

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("overlay", {
  onNowPlaying: (callback) => {
    ipcRenderer.on("now-playing", (_event, data) => callback(data));
  },
  onAuthStatus: (callback) => {
    ipcRenderer.on("auth-status", (_event, data) => callback(data));
  },
  login: () => ipcRenderer.invoke("login"),
  quit: () => ipcRenderer.send("quit")
});

const loginView = document.getElementById("login-view");
const playerView = document.getElementById("player-view");
const idleView = document.getElementById("idle-view");

const artEl = document.getElementById("art");
const trackEl = document.getElementById("track");
const artistEl = document.getElementById("artist");
const dotEl = document.getElementById("playing-dot");
const loginBtn = document.getElementById("login-btn");

function showOnly(view) {
  [loginView, playerView, idleView].forEach((v) => v.classList.add("hidden"));
  view.classList.remove("hidden");
}

loginBtn.addEventListener("click", () => {
  loginBtn.disabled = true;
  loginBtn.textContent = "Waiting for browser login...";
  window.overlay.login().then((result) => {
    if (!result.ok) {
      loginBtn.disabled = false;
      loginBtn.textContent = "Log in with Spotify";
      console.error(result.error);
    }
  });
});

window.overlay.onAuthStatus(({ loggedIn }) => {
  if (!loggedIn) {
    showOnly(loginView);
  }
});

window.overlay.onNowPlaying((data) => {
  if (!data.active) {
    showOnly(idleView);
    return;
  }

  showOnly(playerView);
  trackEl.textContent = data.track;
  artistEl.textContent = data.artist;
  artEl.src = data.albumArt || "";
  dotEl.classList.toggle("paused", !data.isPlaying);
});

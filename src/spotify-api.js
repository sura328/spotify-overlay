const { getValidAccessToken } = require("./spotify-auth");

const BASE = "https://api.spotify.com/v1";

async function request(method, endpoint, { body, expectEmpty } = {}) {
  const token = await getValidAccessToken();

  const res = await fetch(`${BASE}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });

  // Spotify returns 204 with no body for most playback control calls,
  // and 202/200 with no useful body in some cases.
  if (res.status === 204 || expectEmpty) {
    return null;
  }

  if (res.status === 404) {
    // Usually "no active device" — treat as no playback state.
    return null;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Spotify API error ${res.status} on ${method} ${endpoint}: ${text}`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function getPlaybackState() {
  return request("GET", "/me/player");
}

async function play() {
  return request("PUT", "/me/player/play", { expectEmpty: true });
}

async function pause() {
  return request("PUT", "/me/player/pause", { expectEmpty: true });
}

async function next() {
  return request("POST", "/me/player/next", { expectEmpty: true });
}

async function previous() {
  return request("POST", "/me/player/previous", { expectEmpty: true });
}

async function setVolumePercent(percent) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return request("PUT", `/me/player/volume?volume_percent=${clamped}`, { expectEmpty: true });
}

async function adjustVolume(deltaPercent) {
  const state = await getPlaybackState();
  const current = state?.device?.volume_percent ?? 50;
  await setVolumePercent(current + deltaPercent);
}

async function togglePlayPause() {
  const state = await getPlaybackState();
  if (state?.is_playing) {
    await pause();
  } else {
    await play();
  }
}

module.exports = {
  getPlaybackState,
  play,
  pause,
  next,
  previous,
  setVolumePercent,
  adjustVolume,
  togglePlayPause
};

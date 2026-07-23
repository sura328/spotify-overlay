const crypto = require("crypto");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { shell, app } = require("electron");
const config = require("../config");

const TOKEN_FILE = path.join(app.getPath("userData"), "tokens.json");

function base64url(buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function generateCodeVerifier() {
  return base64url(crypto.randomBytes(64));
}

function generateCodeChallenge(verifier) {
  const hash = crypto.createHash("sha256").update(verifier).digest();
  return base64url(hash);
}

function saveTokens(tokens) {
  const withExpiry = {
    ...tokens,
    obtained_at: Date.now()
  };
  fs.writeFileSync(TOKEN_FILE, JSON.stringify(withExpiry, null, 2));
  return withExpiry;
}

function loadTokens() {
  if (!fs.existsSync(TOKEN_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(TOKEN_FILE, "utf-8"));
  } catch {
    return null;
  }
}

function isExpired(tokens) {
  if (!tokens) return true;
  const expiresAt = tokens.obtained_at + tokens.expires_in * 1000;
  // treat as expired 60s early to be safe
  return Date.now() > expiresAt - 60000;
}

// Opens the system browser to Spotify's authorize page and spins up a
// temporary local server to catch the redirect with the auth code.
function login() {
  return new Promise((resolve, reject) => {
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    const state = base64url(crypto.randomBytes(16));

    const authUrl = new URL("https://accounts.spotify.com/authorize");
    authUrl.searchParams.set("client_id", config.CLIENT_ID);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("redirect_uri", config.REDIRECT_URI);
    authUrl.searchParams.set("code_challenge_method", "S256");
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("scope", config.SCOPES);
    authUrl.searchParams.set("state", state);

    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, config.REDIRECT_URI);
        if (reqUrl.pathname !== "/callback") {
          res.writeHead(404);
          res.end();
          return;
        }

        const returnedState = reqUrl.searchParams.get("state");
        const code = reqUrl.searchParams.get("code");
        const error = reqUrl.searchParams.get("error");

        if (error) {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end("<h2>Login failed. You can close this tab.</h2>");
          server.close();
          reject(new Error(`Spotify auth error: ${error}`));
          return;
        }

        if (returnedState !== state) {
          res.writeHead(400, { "Content-Type": "text/html" });
          res.end("<h2>State mismatch. You can close this tab.</h2>");
          server.close();
          reject(new Error("State mismatch during Spotify auth"));
          return;
        }

        const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: config.REDIRECT_URI,
            client_id: config.CLIENT_ID,
            code_verifier: codeVerifier
          })
        });

        const tokenData = await tokenRes.json();

        if (!tokenRes.ok) {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end("<h2>Token exchange failed. You can close this tab.</h2>");
          server.close();
          reject(new Error(`Token exchange failed: ${JSON.stringify(tokenData)}`));
          return;
        }

        const saved = saveTokens(tokenData);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<h2>Spotify connected. You can close this tab and return to the overlay.</h2>");
        server.close();
        resolve(saved);
      } catch (err) {
        try {
          res.writeHead(500);
          res.end("Internal error during auth.");
        } catch {
          /* response may already be closed */
        }
        server.close();
        reject(err);
      }
    });

    server.listen(config.CALLBACK_PORT, "127.0.0.1", () => {
      shell.openExternal(authUrl.toString());
    });

    server.on("error", reject);
  });
}

async function refreshAccessToken(tokens) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
      client_id: config.CLIENT_ID
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Failed to refresh token: ${JSON.stringify(data)}`);
  }

  // Spotify may not return a new refresh_token every time; keep the old one if absent.
  return saveTokens({
    ...tokens,
    ...data,
    refresh_token: data.refresh_token || tokens.refresh_token
  });
}

// Returns a valid access token, refreshing or triggering login as needed.
async function getValidAccessToken() {
  let tokens = loadTokens();

  if (!tokens) {
    tokens = await login();
  } else if (isExpired(tokens)) {
    tokens = await refreshAccessToken(tokens);
  }

  return tokens.access_token;
}

function isLoggedIn() {
  return !!loadTokens();
}

function logout() {
  if (fs.existsSync(TOKEN_FILE)) fs.unlinkSync(TOKEN_FILE);
}

module.exports = {
  login,
  getValidAccessToken,
  isLoggedIn,
  logout
};

type TokenResponse = { access_token: string; expires_in: number };
type CachedToken = { value: string; expiresAt: number };

let cachedToken: CachedToken | null = null;
let pendingToken: Promise<string> | null = null;

function getConfig() {
  const clientId = process.env.QF_CLIENT_ID;
  const clientSecret = process.env.QF_CLIENT_SECRET;
  const environment = process.env.QF_ENV;
  const scope = process.env.QF_CONTENT_SCOPE || "content.quran.read";
  if (!clientId || !clientSecret || !environment) {
    throw new Error("Mushaf reader is not configured yet. Add QF_CLIENT_ID, QF_CLIENT_SECRET and QF_ENV to the server environment.");
  }
  if (environment !== "production" && environment !== "prelive") {
    throw new Error("QF_ENV must be production or prelive.");
  }
  return {
    clientId,
    clientSecret,
    scope,
    authBase: environment === "production" ? "https://oauth2.quran.foundation" : "https://prelive-oauth2.quran.foundation",
    apiBase: environment === "production" ? "https://apis.quran.foundation/content/api/v4" : "https://apis-prelive.quran.foundation/content/api/v4",
  };
}

async function getAccessToken(force = false): Promise<string> {
  const config = getConfig();
  if (!force && cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.value;
  if (!force && pendingToken) return pendingToken;

  pendingToken = (async () => {
    const basic = Buffer.from(config.clientId + ":" + config.clientSecret).toString("base64");
    const response = await fetch(config.authBase + "/oauth2/token", {
      method: "POST",
      headers: { Authorization: "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", scope: config.scope }),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(response.status === 401 || response.status === 403
        ? "Qur'an content access was denied. Check the Quran Foundation credentials, environment and approved content scope."
        : "Could not authenticate with the Quran Foundation service.");
    }
    const token = await response.json() as TokenResponse;
    if (!token.access_token || !Number.isFinite(token.expires_in)) throw new Error("Quran Foundation returned an invalid access token.");
    cachedToken = { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 };
    return token.access_token;
  })();

  try {
    return await pendingToken;
  } finally {
    pendingToken = null;
  }
}

export async function fetchQuranContent(path: string, params?: URLSearchParams) {
  const config = getConfig();
  const suffix = params?.toString() ? "?" + params.toString() : "";
  const url = config.apiBase + path + suffix;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken(attempt === 1);
    const response = await fetch(url, {
      headers: { "x-auth-token": token, "x-client-id": config.clientId, Accept: "application/json" },
      cache: "no-store",
    });
    if (response.status === 401 && attempt === 0) {
      cachedToken = null;
      continue;
    }
    if (response.status === 429) throw new Error("Qur'an service is receiving too many requests. Please wait a moment and try again.");
    if (!response.ok) throw new Error(response.status === 403
      ? "Qur'an content access is not enabled for these credentials."
      : "The Mushaf content could not be loaded right now.");
    return response.json();
  }
  throw new Error("Your Qur'an content session expired. Please try again.");
}

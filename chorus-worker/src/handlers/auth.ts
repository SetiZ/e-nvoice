import type { Env } from '../types.ts';

let inMemoryToken: { token: string; expiresAt: number } | null = null;

const KV_TOKEN_KEY = 'chorus_piste_access_token_v2';
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

function toBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

/**
 * Build the `cpro-account` header value (`base64(login:password)`) required by Chorus Pro APIs.
 */
export function getCproAccountHeader(env: Env): string {
  if (env.CHORUS_TECH_LOGIN && env.CHORUS_TECH_PASSWORD) {
    return toBase64Utf8(`${env.CHORUS_TECH_LOGIN}:${env.CHORUS_TECH_PASSWORD}`);
  }
  if (env.CHORUS_CPRO_ACCOUNT) {
    return env.CHORUS_CPRO_ACCOUNT.includes(':')
      ? toBase64Utf8(env.CHORUS_CPRO_ACCOUNT)
      : env.CHORUS_CPRO_ACCOUNT;
  }
  throw new Error(
    'Chorus Pro technical account credentials missing: configure CHORUS_TECH_LOGIN and CHORUS_TECH_PASSWORD (or CHORUS_CPRO_ACCOUNT) in Wrangler secrets.'
  );
}

export function hasChorusCredentials(env: Env): boolean {
  const hasOAuth = Boolean(env.CHORUS_CLIENT_ID && env.CHORUS_CLIENT_SECRET);
  const hasCproAccount = Boolean(
    (env.CHORUS_TECH_LOGIN && env.CHORUS_TECH_PASSWORD) || env.CHORUS_CPRO_ACCOUNT
  );
  return hasOAuth && hasCproAccount;
}

export async function getChorusAccessToken(env: Env): Promise<string> {
  const now = Date.now();

  // 1. Check in-memory cache with expiry margin
  if (inMemoryToken && inMemoryToken.expiresAt > now + TOKEN_EXPIRY_MARGIN_MS) {
    return inMemoryToken.token;
  }

  // 2. Check KV cache if available (enforce the same expiry margin)
  if (env.TOKEN_KV) {
    try {
      const cachedRaw = await env.TOKEN_KV.get(KV_TOKEN_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { token?: string; expiresAt?: number };
        if (parsed.token && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now + TOKEN_EXPIRY_MARGIN_MS) {
          inMemoryToken = { token: parsed.token, expiresAt: parsed.expiresAt };
          return parsed.token;
        }
      }
    } catch (e) {
      console.warn('KV read failed:', e);
    }
  }

  // 3. Check credentials presence
  const clientId = env.CHORUS_CLIENT_ID;
  const clientSecret = env.CHORUS_CLIENT_SECRET;
  const tokenUrl = env.CHORUS_TOKEN_URL || 'https://sandbox-oauth.piste.gouv.fr/api/oauth/token';

  if (!clientId || !clientSecret) {
    throw new Error('CHORUS_CLIENT_ID and CHORUS_CLIENT_SECRET secrets must be configured in Wrangler.');
  }

  // 4. Request OAuth2 token from PISTE
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'openid'
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Failed to authenticate with Chorus Pro PISTE (${res.status}): ${errorBody}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  const token = data.access_token;
  const expiresIn = data.expires_in ?? 3600;
  const expiresAt = now + expiresIn * 1000;

  // Cache in-memory
  inMemoryToken = { token, expiresAt };

  // Cache in KV if available (expiration slightly shorter than token lifetime)
  if (env.TOKEN_KV) {
    try {
      await env.TOKEN_KV.put(
        KV_TOKEN_KEY,
        JSON.stringify({ token, expiresAt }),
        { expirationTtl: Math.max(expiresIn - 120, 60) }
      );
    } catch (e) {
      console.warn('KV write failed:', e);
    }
  }

  return token;
}

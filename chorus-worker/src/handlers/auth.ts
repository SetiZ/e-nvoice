import type { Env } from '../types.ts';

let inMemoryToken: { token: string; expiresAt: number } | null = null;

export async function getChorusAccessToken(env: Env): Promise<string> {
  const now = Date.now();

  // 1. Check in-memory cache
  if (inMemoryToken && inMemoryToken.expiresAt > now + 60_000) {
    return inMemoryToken.token;
  }

  // 2. Check KV cache if available
  if (env.TOKEN_KV) {
    try {
      const cached = await env.TOKEN_KV.get('chorus_piste_access_token');
      if (cached) {
        return cached;
      }
    } catch (e) {
      console.warn('KV read failed:', e);
    }
  }

  // 3. Check credentials presence
  const clientId = env.CHORUS_CLIENT_ID;
  const clientSecret = env.CHORUS_CLIENT_SECRET;
  const tokenUrl = env.CHORUS_TOKEN_URL || 'https://sandbox-api.piste.gouv.fr/oauth/token';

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

  // Cache in-memory
  inMemoryToken = {
    token,
    expiresAt: now + expiresIn * 1000
  };

  // Cache in KV if available (expiration slightly shorter than token lifetime)
  if (env.TOKEN_KV) {
    try {
      await env.TOKEN_KV.put('chorus_piste_access_token', token, {
        expirationTtl: Math.max(expiresIn - 120, 60)
      });
    } catch (e) {
      console.warn('KV write failed:', e);
    }
  }

  return token;
}

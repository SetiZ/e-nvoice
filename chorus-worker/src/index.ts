import type { Env, SubmitPayload } from './types.ts';
import { handleSubmit } from './handlers/submit.ts';
import { handleStatus } from './handlers/status.ts';
import { handleServices } from './handlers/services.ts';

function createCorsHeaders(origin: string | null, env: Env): HeadersInit {
  const allowedOrigin = env.CORS_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allowedOrigin === '*' ? (origin || '*') : allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Worker-Key',
    'Access-Control-Max-Age': '86400'
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function authorizeCaller(request: Request, env: Env): { ok: true } | { ok: false; status: number; error: string } {
  const expectedKey = env.WORKER_API_KEY;
  if (!expectedKey) {
    return {
      ok: false,
      status: 500,
      error: 'Worker authentication is not configured (set WORKER_API_KEY secret via Wrangler).'
    };
  }

  const authHeader = request.headers.get('Authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const headerKey = request.headers.get('X-Worker-Key')?.trim() || null;
  const providedKey = bearerToken || headerKey;

  if (!providedKey || !timingSafeEqual(providedKey, expectedKey)) {
    return {
      ok: false,
      status: 401,
      error: 'Unauthorized: missing or invalid Worker API key.'
    };
  }

  return { ok: true };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const corsHeaders = createCorsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      // Public health check
      if (pathname === '/api/health' || pathname === '/') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            service: 'e-nvoice Chorus Pro proxy',
            environment: env.ENVIRONMENT || 'sandbox',
            timestamp: new Date().toISOString()
          }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/json'
            }
          }
        );
      }

      // Require caller authentication on all /api/chorus/* routes
      if (pathname.startsWith('/api/chorus/')) {
        const auth = authorizeCaller(request, env);
        if (!auth.ok) {
          return new Response(
            JSON.stringify({
              success: false,
              status: 'ERROR',
              message: auth.error,
              timestamp: new Date().toISOString()
            }),
            {
              status: auth.status,
              headers: {
                ...corsHeaders,
                'Content-Type': 'application/json'
              }
            }
          );
        }
      }

      // Submit Invoice
      if (pathname === '/api/chorus/submit' && request.method === 'POST') {
        const payload = (await request.json()) as SubmitPayload;
        const result = await handleSubmit(payload, env);
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          }
        });
      }

      // Check Status
      if (pathname.startsWith('/api/chorus/status/') && request.method === 'GET') {
        const flowId = decodeURIComponent(pathname.replace('/api/chorus/status/', ''));
        const result = await handleStatus(flowId, env);
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          }
        });
      }

      // Lookup Chorus Pro services by SIRET
      if (pathname.startsWith('/api/chorus/services/') && request.method === 'GET') {
        const siret = decodeURIComponent(pathname.replace('/api/chorus/services/', '')).replace(/\s+/g, '');
        const isMock = url.searchParams.get('mock') === 'true';
        const result = await handleServices(siret, env, { isMock });
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          }
        });
      }

      return new Response(JSON.stringify({ error: 'Endpoint not found' }), {
        status: 404,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return new Response(
        JSON.stringify({
          success: false,
          status: 'ERROR',
          message,
          timestamp: new Date().toISOString()
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          }
        }
      );
    }
  }
};

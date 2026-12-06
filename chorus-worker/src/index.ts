import type { Env, SubmitPayload } from './types.ts';
import { handleSubmit } from './handlers/submit.ts';
import { handleStatus } from './handlers/status.ts';
import { handleServices } from './handlers/services.ts';

function createCorsHeaders(origin: string | null, env: Env): HeadersInit {
  const allowedOrigin = env.CORS_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allowedOrigin === '*' ? (origin || '*') : allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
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
      // Health check
      if (pathname === '/api/health' || pathname === '/') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            service: 'e-nvoice Chorus Pro proxy',
            environment: env.ENVIRONMENT || 'production',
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
        const result = await handleServices(siret, env);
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

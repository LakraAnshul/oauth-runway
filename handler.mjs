import { investigate, parseInput } from './research.mjs';

export function createHandler(assets) {
  return async (request, env = {}) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/research' && request.method === 'POST') {
      let provider;
      try {
        const reader = request.body?.getReader();
        const decoder = new TextDecoder();
        let body = '', size = 0;
        if (!reader) throw new Error('Enter an app name or website.');
        for (;;) {
          const {done,value} = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 1200) { await reader.cancel(); throw new Error('Enter an app name or website under 150 characters.'); }
          body += decoder.decode(value,{stream:true});
        }
        provider = parseInput(JSON.parse(body+decoder.decode()).app);
      } catch (err) {
        return Response.json({error:err instanceof SyntaxError ? 'Enter an app name or website.' : err.message},{status:400});
      }
      const stream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          const send = event => {
            try { controller.enqueue(encoder.encode(JSON.stringify(event)+'\n')); } catch {}
          };
          try {
            const guide = await investigate(provider, progress=>send({progress}),env);
            send({guide});
          } catch {
            send({error:'The research agent could not finish this run. Try again or enter the provider’s documentation URL.'});
          } finally {
            try { controller.close(); } catch {}
          }
        }
      });
      return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Accel-Buffering':'no'}});
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed',{status:405});
    const asset = assets[pathname];
    if (!asset) return new Response('Page not found',{status:404});
    return new Response(request.method==='HEAD' ? null : asset[1],{headers:{
      'Content-Type':asset[0],
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    }});
  };
}


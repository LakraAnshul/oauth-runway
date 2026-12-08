import { createServer } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { lookup } from 'node:dns';
import { Readable } from 'node:stream';
import { createHandler } from './handler.mjs';
import { assets } from './assets.mjs';
import { outsidePublicV4 } from './research.mjs';

const handle = createHandler(assets);
const port = Number(process.env.PORT || 4173);

function readPublicDocument(url) {
  return new Promise((resolve,reject) => {
    const req = httpsRequest(url, {
      headers:{'User-Agent':'OAuth-Runway/1.0',Accept:'text/html, application/xml;q=0.9, text/plain;q=0.8, */*;q=0.5'},
      lookup(host,options,callback) {
        lookup(host,{all:true,family:4},(error,addresses) => {
          if (error || !addresses.length || addresses.some(a=>outsidePublicV4(a.address))) {
            callback(error || new Error('Public documentation host required.'));
            return;
          }
          if (options.all) callback(null,[addresses[0]]);
          else callback(null,addresses[0].address,4);
        });
      },
      timeout:5500
    }, response => {
      if (response.statusCode >= 300 && response.statusCode < 400) {
        response.resume();
        resolve({redirect:response.headers.location});
        return;
      }
      if (response.statusCode !== 200) { response.resume(); resolve({text:''}); return; }
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 1_100_000) { response.destroy(); resolve({text:Buffer.concat(chunks).toString('utf8')}); }
        else chunks.push(chunk);
      });
      response.on('end',()=>resolve({text:Buffer.concat(chunks).toString('utf8')}));
      response.on('error',reject);
    });
    req.on('timeout',()=>req.destroy(new Error('Documentation request timed out.')));
    req.on('error',reject);
    req.end();
  });
}

createServer(async (incoming,outgoing) => {
  try {
    const withBody = !['GET','HEAD'].includes(incoming.method);
    const request = new Request(new URL(incoming.url,'http://localhost:'+port), {
      method:incoming.method, headers:incoming.headers,
      ...(withBody ? {body:Readable.toWeb(incoming),duplex:'half'} : {})
    });
    const response = await handle(request,{BRAVE_SEARCH_API_KEY:process.env.BRAVE_SEARCH_API_KEY,readPublicDocument});
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end('Server error');
  }
}).listen(port,'127.0.0.1',()=>console.log('OAuth Runway at http://localhost:'+port));


const userAgent = 'OAuth-Runway/1.0 (public developer documentation research)';
const maxBytes = 1_100_000;
const headers = { 'User-Agent': userAgent, Accept:'text/html, application/xml;q=0.9, text/plain;q=0.8, */*;q=0.5' };
const oauth = /\boauth\b|oauth2|authorization code|redirect uri|redirect url/i;
const docPath = /oauth|authenticat|authoriz|app-review|app-verif|marketplace|app-registration|integration-directory|distribution/i;
const untrusted = /(^|\.)(reddit\.com|stackoverflow\.com|medium\.com|youtube\.com|githubusercontent\.com|github\.io|gitbook\.io|notion\.site)$/i;
const blockedSuffix = /\.(?:localhost|local|internal|test|invalid|example|onion|arpa|home|lan)$/i;
const decode = text => text.replace(/&#(x[0-9a-f]+|\d+);|&(amp|quot|apos|lt|gt|nbsp|rsquo|ndash|mdash);/gi, (full, number, name) => {
  const named = {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',rsquo:'’',ndash:'–',mdash:'—'};
  if (name) return named[name.toLowerCase()];
  const value = number[0].toLowerCase() === 'x' ? parseInt(number.slice(1),16) : Number(number);
  return value <= 0x10ffff ? String.fromCodePoint(value) : full;
});
const plain = text => decode(text.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
const unique = values => [...new Set(values)];

function publicUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(url.hostname) || blockedSuffix.test(url.hostname)) return null;
    url.hash = '';
    url.search = '';
    return url;
  } catch { return null; }
}

export function parseInput(input) {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw || raw.length > 150 || /[\u0000-\u001f]/.test(raw)) throw new Error('Enter an app name or a public HTTPS website.');
  if (raw.includes('/') || /^[^\s]+\.[a-z]{2,}(?::\d+)?$/i.test(raw)) {
    const url = publicUrl(raw.includes('://') ? raw : 'https://' + raw);
    if (!url) throw new Error('Enter a public HTTPS website, without a port or account details.');
    return { name:url.hostname.replace(/^www\./,''), url, domain:url.hostname.replace(/^www\./,'') };
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\s.'’&+_-]{0,69}$/u.test(raw)) throw new Error('Enter the provider name or its public website.');
  return { name:raw, url:null, domain:'' };
}

async function read(url, options = {}) {
  const response = await fetch(url, {headers, redirect:'manual', signal:AbortSignal.timeout(5500), ...options});
  if (response.status >= 300 && response.status < 400) return { redirect:response.headers.get('location') };
  if (!response.ok || !response.body) return { text:'' };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let result = '', size = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); break; }
    result += decoder.decode(value,{stream:true});
  }
  return {text:result + decoder.decode()};
}

export function outsidePublicV4(value) {
  const p = value.split('.').map(Number);
  return p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)
    || [0,10,127].includes(p[0]) || p[0] >= 224 || (p[0] === 169 && p[1] === 254)
    || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && [0,168].includes(p[1]))
    || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 198 && [18,19].includes(p[1]));
}

async function wireDns(host,type) {
  const labels = host.split('.');
  if (labels.some(label=>!label.length || label.length>63)) throw new Error('Invalid host labels');
  const question = labels.flatMap(label => [label.length, ...Array.from(label,c=>c.charCodeAt(0))]);
  const message = [0,0,1,0,0,1,0,0,0,0,0,0,...question,0,0,type,0,1];
  const query = btoa(String.fromCharCode(...message)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const response = await fetch('https://dns.adguard-dns.com/dns-query?dns='+query, {
    headers:{Accept:'application/dns-message'},redirect:'error',signal:AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error('DNS response unavailable');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (bytes[3] & 15) return [];
  let position = 12;
  function skipName() {
    while (bytes[position] > 0 && bytes[position] < 64) position += bytes[position] + 1;
    position += (bytes[position] & 192) === 192 ? 2 : 1;
  }
  for (let i=0;i<view.getUint16(4);i++) { skipName(); position+=4; }
  const answers = [];
  for (let i=0;i<view.getUint16(6);i++){
    skipName();
    const answerType = view.getUint16(position);
    const size = view.getUint16(position+8);
    position += 10;
    if (position+size>bytes.length) throw new Error('Incomplete DNS response');
    if (answerType===1 && size===4) answers.push({type:1,data:bytes.slice(position,position+4).join('.')});
    if (answerType===28 && size===16) {
      const parts = Array.from({length:8},(_,n)=>view.getUint16(position+2*n).toString(16));
      answers.push({type:28,data:parts.join(':')});
    }
    position += size;
  }
  return answers;
}

async function checkDns(host) {
  const requests = [1,28].map(async type => {
    try { return await wireDns(host,type); }
    catch {
      const result = await read('https://dns.google/resolve?name='+host+'&type='+type,{headers:{accept:'application/dns-json'}});
      if (!result.text) throw new Error('DNS response unavailable');
      return JSON.parse(result.text).Answer || [];
    }
  });
  const addresses = (await Promise.all(requests)).flat().filter(a => a.type === 1 || a.type === 28);
  return addresses.length && addresses.every(a => a.type === 1 ? !outsidePublicV4(a.data) : /^[23][0-9a-f]{3}:/i.test(a.data));
}

function documentReader(transport) {
  const dns = new Map();
  return async function fetchDocument(value, redirects = 2) {
    try {
      const url = publicUrl(value);
      if (!url) return null;
      if (!transport) {
        if (!dns.has(url.hostname)) dns.set(url.hostname, checkDns(url.hostname));
        if (!await dns.get(url.hostname)) return null;
      }
      const result = await (transport || read)(url.href);
      if (result.redirect && redirects) return fetchDocument(new URL(result.redirect,url), redirects - 1);
      return result.text ? {url:url.href, html:result.text} : null;
    } catch { return null; }
  };
}

function htmlLinks(html, base) {
  const result = [];
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      let url = new URL(decode(match[1]),base);
      if (url.searchParams.has('uddg')) url = new URL(url.searchParams.get('uddg'));
      if (url.pathname === '/url' && url.searchParams.get('q')?.startsWith('https:')) url = new URL(url.searchParams.get('q'));
      const clean = publicUrl(url.href);
      if (clean) result.push({url:clean.href,title:plain(match[2])});
    } catch { /* Skip malformed links. */ }
  }
  return result;
}

async function search(name, domain, apiKey) {
  const query = (domain ? 'site:' + domain.replace(/^(docs|developers?|api|support|help)\./,'') : name) + ' OAuth developer documentation';
  const endpoints = [
    'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query),
    'https://www.bing.com/search?format=rss&q=' + encodeURIComponent(query),
    'https://www.google.com/search?gbv=1&num=8&q=' + encodeURIComponent(query)
  ];
  const requests = endpoints.map(async endpoint => {
    const {text = ''} = await read(endpoint);
    const rss = Array.from(text.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/gi), m => ({title:plain(m[1]),url:decode(m[2])}));
    return [...rss, ...htmlLinks(text,endpoint)];
  });
  if (apiKey) requests.unshift((async () => {
    const {text} = await read('https://api.search.brave.com/res/v1/web/search?count=8&q=' + encodeURIComponent(query),{headers:{Accept:'application/json','X-Subscription-Token':apiKey}});
    return (JSON.parse(text || '{}').web?.results || []).map(x => ({title:plain(x.title), url:x.url}));
  })());
  return (await Promise.allSettled(requests)).flatMap(x => x.status === 'fulfilled' ? x.value : []);
}

function brandMatches(url, title, provider) {
  if (provider.domain) {
    const root = provider.domain.replace(/^(docs|developer|developers|api|support|help)\./,'');
    return url.hostname === root || url.hostname.endsWith('.' + root);
  }
  const brand = provider.name.toLowerCase().replace(/[^a-z0-9]/g,'');
  return brand.length >= 2 && url.hostname.split('.').slice(0,-1).some(part => part.replace(/-/g,'') === brand)
    && (title.toLowerCase().includes(provider.name.toLowerCase()) || /^(docs|developers?|api|support)\./.test(url.hostname) || oauth.test(title));
}

function sitemapUrls(doc) {
  if (!doc) return [];
  return Array.from(doc.html.matchAll(/<loc>([^<]+)<\/loc>/gi), m => publicUrl(decode(m[1].trim()))?.href).filter(Boolean);
}

function docContent(doc) {
  const html = doc.html.replace(/<(script|style|nav|footer|header|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  const title = plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '') || new URL(doc.url).hostname;
  if (/^(page not found|not found|404|just a moment|access denied)|\bpage not found\b/i.test(title)) return null;
  const blocks = Array.from(html.matchAll(/<(h[1-4]|p|li|tr|dt|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi), m => plain(m[2])).filter(s => s.length > 20 && s.length < 1300);
  const mentions = blocks.filter(s=>oauth.test(s)).length;
  const launchPage = /integration-directory|marketplace|distribution|publishing/i.test(new URL(doc.url).pathname);
  if (!oauth.test(title) && mentions < (launchPage ? 1 : 2)) return null;
  const sentences = unique(blocks.flatMap(block => block.split(/(?<=[.!?])\s+(?=[A-Z])/)).filter(s=>s.length >= 35 && s.length <= 300));
  const evidence = [];
  const checks = [
    ['Registration', /(?:create|register|set up|configure|navigate|go to).{0,75}(?:oauth|application|developer settings|integration|client|connection)|(?:developer settings|oauth settings|api settings).{0,75}(?:create|register|new)/i],
    ['Callback and scopes', /redirect (?:uri|url)|callback (?:uri|url)|scope[s]? (?:parameter|define|control|determine|request)/i],
    ['Testing and access', /test (?:user|account|workspace|application|environment)|sandbox|only (?:available|accessible) to|private (?:app|integration)|install.{0,35}workspace/i],
    ['Review and distribution', /(?:review process|review team|verification process|marketplace|app directory|integration directory|production approval|app approval|administrator approval|owner approval|admin approval|commercial distribution|external distribution|public distribution|public listing)|(?:submit|submission).{0,60}(?:for (?:review|approval)|to the directory|to.{0,20}marketplace)|(?:make|publish|distribute|share).{0,55}(?:public|other workspaces|external users)|must be (?:approved|reviewed|verified)/i]
  ];
  for (const [label,rule] of checks) {
    const candidates = sentences.filter(s=>rule.test(s) && (label!=='Review and distribution' || !/base url|form submission|query param|http method/i.test(s)));
    const relevance = sentence => {
      if (label === 'Registration') return 7*Number(/^(?:step \d+\W+)?(?:create|register|go to|navigate)/i.test(sentence)) + 4*Number(/\b(?:settings|dashboard|console|register|new)\b/i.test(sentence)) + Number(oauth.test(sentence));
      if (label === 'Callback and scopes') return 5*Number(/(?:add|set|configure|specif|register|match).{0,50}(?:redirect|callback|scope)/i.test(sentence)) + Number(oauth.test(sentence));
      if (label === 'Review and distribution') return 3*Number(/submit|must|requir|only|review process|approval/i.test(sentence));
      return Number(oauth.test(sentence));
    };
    candidates.sort((a,b)=>relevance(b)-relevance(a));
    if (candidates[0]) evidence.push({label,text:candidates[0]});
  }
  const timeline = sentences.find(s=>/\b(?:\d+|one|two|three|four|five|six|several)\b.{0,24}\b(?:days|weeks|months)\b/i.test(s)
    && /\b(review|approval|verification)\b/i.test(s) && !/token|expire|retry|cache/i.test(s));
  if (timeline) evidence.push({label:'Provider timing mention',text:timeline});
  return evidence.length ? { title, url:doc.url, evidence, related:htmlLinks(html,doc.url).filter(link=>docPath.test(new URL(link.url).pathname)) } : null;
}

const knownPaths = ['/developers/oauth-2-0-authentication','/docs/oauth','/developer/oauth','/docs/oauth2','/oauth','/docs/authentication','/developers/oauth'];

export async function investigate(provider, update, env={}) {
  const fetchDocument = documentReader(env.readPublicDocument);
  update('Looking for the provider’s public developer documentation.');
  const queryWork = search(provider.name,provider.domain,env.BRAVE_SEARCH_API_KEY);
  const asciiBrand = provider.name.toLowerCase().replace(/[^a-z0-9-]/g,'');
  const guessed = !provider.domain && asciiBrand.length >= 2;
  const roots = provider.domain ? [provider.domain.replace(/^(docs|developers?|api|support|help)\./,'')] :
    guessed ? ['com','app','io','dev'].map(tld=>asciiBrand+'.'+tld) : [];
  const rootJobs = roots.map(async domain => {
    const [map, home] = await Promise.all([fetchDocument('https://' + domain + '/sitemap.xml'),fetchDocument('https://' + domain)]);
    if (!home && !map) return [];
    const mapUrls = sitemapUrls(map);
    const secondary = mapUrls.filter(url=>/sitemap[-_\/]?(docs|developers?|api|pages)|\/sitemap.*\.xml$/i.test(url)).slice(0,2);
    const additional = await Promise.all(secondary.map(url=>fetchDocument(url)));
    return [...mapUrls,...additional.flatMap(sitemapUrls)].filter(url=>docPath.test(new URL(url).pathname)).map(url=>({url,title:'Provider sitemap'}))
      .concat(home ? htmlLinks(home.html,home.url).filter(link=>docPath.test(new URL(link.url).pathname)) : []);
  });
  const [searchResults, ...sites] = await Promise.all([queryWork, ...rootJobs]);
  const prioritized = [...(provider.url?.pathname !== '/' && provider.url ? [{url:provider.url.href,title:'Submitted page'}] : []),
    ...searchResults, ...sites.flat()];
  const urls = prioritized.filter(link => {
    const url = publicUrl(link.url);
    return url && !untrusted.test(url.hostname) && (brandMatches(url,link.title,provider) || roots.includes(url.hostname.replace(/^www\./,'')))
      && (docPath.test(url.pathname) || oauth.test(link.title) || link.title === 'Submitted page');
  }).map(link=>publicUrl(link.url).href);
  const providerRoots = roots.slice(0,provider.domain ? 1 : 4);
  const direct = knownPaths.flatMap(path => providerRoots.map(domain=>'https://'+domain+path));
  const routeRank = url => /\/(?:changelog|blog|security|legal)\//i.test(url) ? 0 : /\/(?:docs|developers?|guides|api)\//i.test(url) ? 3 : 1;
  const targeted = unique(urls).sort((a,b)=>(b===provider.url?.href)-(a===provider.url?.href) || routeRank(b)-routeRank(a)).slice(0,8);
  update(targeted.length ? 'Found ' + targeted.length + ' candidate pages. Checking registration and review language.' : 'Checking provider documentation paths and sitemaps.');
  const docs = [];
  async function check(batch) {
    const pages = await Promise.all(batch.map(url=>fetchDocument(url)));
    for (const page of pages) {
      if (!page || docs.some(d=>d.url===page.url)) continue;
      const host = new URL(page.url).hostname.replace(/^www\./,'');
      if (!brandMatches(new URL(page.url), 'OAuth', provider) && !roots.includes(host)) continue;
      const content = docContent(page);
      if (content) docs.push(content);
    }
  }
  await check(targeted);
  if (!docs.length) await check(unique(direct).filter(url=>!targeted.includes(url)).slice(0,16));
  const related = unique(docs.flatMap(d=>d.related).filter(l=>brandMatches(new URL(l.url),l.title,provider) && /public|publish|marketplace|directory|register|start|create/i.test(l.url)).map(l=>l.url));
  if (docs.length && related.length) await check(related.filter(url=>!targeted.includes(url) && !docs.some(d=>d.url===url)).slice(0,4));
  if (docs.length && !docs.some(d=>d.evidence.some(e=>e.label==='Review and distribution'))) {
    const origin = new URL(docs[0].url).origin;
    const launchDocs = ['/developers/integration-directory','/docs/publishing'].map(path=>origin+path);
    await check(launchDocs.filter(url=>!targeted.includes(url) && !related.includes(url)));
  }
  docs.sort((a,b)=>routeRank(b.url)-routeRank(a.url) || b.evidence.length-a.evidence.length);
  update(docs.length ? 'Extracting evidence from ' + docs.length + ' provider page' + (docs.length===1 ? '.' : 's.') : 'No provider OAuth instructions confirmed. Preparing the next step.');
  return buildGuide(provider,docs.slice(0,4));
}

function buildGuide(provider, docs) {
  const primary = docs[0];
  const source = docs.flatMap((doc,index)=>doc.evidence.map(e=>({...e, source:index})));
  const get = label=>source.find(e=>e.label===label);
  const registration = source.filter(e=>e.label==='Registration').sort((a,b)=>
    Number(/\b(?:new|register|settings|console)\b/i.test(b.text))-Number(/\b(?:new|register|settings|console)\b/i.test(a.text)))[0];
  const callback = source.find(e=>e.label==='Callback and scopes' && e.text!==registration?.text);
  const test = get('Testing and access');
  const review = get('Review and distribution');
  const timing = get('Provider timing mention');
  const root = provider.domain.replace(/^(docs|developers?|api|support|help)\./,'');
  const name = provider.url ? root : provider.name;
  const now = new Date().toISOString().slice(0,10);
  if (!primary) {
    return {id:'live', name,domain:provider.domain,category:'Live research',level:'Needs verification',tone:'amber', time:'Unknown',wait:'Unknown',managed:null,
      summary:'The research run did not confirm a provider OAuth registration guide. A product’s own sign-in page alone does not establish a developer OAuth API.',
      next:'Open the provider’s developer documentation and look for third-party OAuth client registration. If you find the docs page, paste its exact URL for another run.',
      evidence:'Checked public search and candidate documentation pages. Sources can be missing, blocked, or account-gated. OAuth support, setup effort and review requirements remain open.', date:now,sources:[],paths:[],
      steps:[{title:'Confirm third-party OAuth support',detail:'Look for documentation that describes registering a client ID and connecting a customer account. Ask provider support whether this is available for external developers.',owner:'You'}],
      blockers:[['Documentation is missing or behind sign-in','Ask the provider about client registration, OAuth grant type, allowed scopes, test accounts, external distribution and any review queue.']],
      packet:'Provider support request covering OAuth client registration, test and production access, scope availability, and review expectations.'};
  }
  const getStep = (title,e,fallback,owner='You') => ({title,detail:e?.text || fallback,source:e?.source,owner});
  return {id:'live', name,domain:new URL(primary.url).hostname,category:'Live research',level:review ? 'Distribution guidance found' : 'Setup docs found',tone:'amber',
    time:'Estimate after first test',wait:timing ? 'Timing mentioned in docs' : 'Provider wait unverified',managed:null,
    summary:'The agent found provider OAuth documentation and extracted the setup and launch evidence below. Confirm that the instructions apply to the customer account type you plan to support.',
    next:registration ? 'Open the registration source and follow the provider’s instructions to create a test client.' : 'Open the provider OAuth docs and locate the client registration screen before estimating the launch.',
    console:registration ? docs[registration.source].url : primary.url,consoleLabel:'Open provider instructions',
    evidence:'The agent retrieved and read public provider pages during this run. Evidence excerpts are machine-selected. Signed-in registration, consent, and approval were not tested.',date:now,
    sources:docs.map(d=>({title:d.title,url:d.url})), snippets:source,
    paths:[{name:'First connection',wait:'Time depends on account access and callback readiness',detail:test?.text || 'Confirm the provider’s sandbox or pilot account options.'},
      {name:'External launch',wait:timing?.text || 'Review timing remains unverified',detail:review ? review.text+' Check whether this applies to direct installs, directory listing, or both.' : 'Confirm whether public distribution requires provider review or customer administrator approval.'}],
    steps:[
      getStep('Register a test client',registration,'Find the provider registration console from the OAuth docs and confirm your account is eligible.'),
      getStep('Configure the callback and minimum scopes',callback && {...callback,text:callback.text.replace(/[.!?]?$/,'.')+' Compare each requested permission to the action your agent needs.'},'Use the exact callback from your auth configuration and request permissions for one action.','Agent can draft'),
      {title:'Test one real action',detail:'Connect a test user with sample data. Confirm the connection is active and the intended API call succeeds under the minimum permissions.',owner:'You'},
      getStep('Confirm the external launch gate',review,'Ask provider support whether an external client needs production review, and whether customers can install it without an administrator.','Agent can draft')
    ],
    blockers:[['Registration requires a signed-in account','Use a developer or test account that can own the client. Confirm eligibility with the provider before setting a launch date.'],
      ['Production timing is unclear',timing?.text || 'Ask the provider which review applies to your audience and scopes, what evidence they require, and the current queue estimate.',timing?.source]],
    packet:'Draft a list of agent actions and scopes, a test account plan, and questions about production eligibility and review. Keep secrets in your integration’s credential store.'
  };
}



import { guides, composio } from '/guides.mjs';

const main = document.querySelector('main');
const saved = new Map();
let activeRun;
const e = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function external(url) {
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : ''; }
  catch { return ''; }
}
const link = (url,label,style='subtle-link') => external(url)
  ? '<a class="'+e(style)+'" href="'+e(external(url))+'" target="_blank" rel="noopener noreferrer">'+e(label)+' ↗</a>' : '';
const badge = g => '<span class="badge '+e(g.tone)+'">'+e(g.level)+'</span>';
const mark = g => '<span class="app-icon '+e(g.id)+'" aria-hidden="true">'+e(({github:'◈',slack:'#',gmail:'M'})[g.id] || g.name[0].toUpperCase())+'</span>';
const card = g => '<a class="card" href="#guide/'+g.id+'"><div class="card-head">'+mark(g)+badge(g)+'</div><div><h3>'+e(g.name)+'</h3><span class="category">'+e(g.category)+'</span></div><p>'+e(g.summary)+'</p><div class="card-info"><div><span>Hands-on</span> '+e(g.time)+'</div><div><span>Review</span> '+e(g.wait)+'</div></div><span class="card-open">Open guide →</span></a>';
const nodes = [['＋','Register client'],['↔','Connect user'],['↗','Test and launch']];
const home = () => '<section class="hero"><div class="hero-copy"><h1>Get your OAuth<br>app <span>launch-ready.</span></h1><p>Find the setup steps, approval gates, and first test for the apps your agent needs to connect.</p></div>'+
  '<div class="flight" aria-label="Register client, connect user, test and launch"><div class="flight-line" aria-hidden="true">'+nodes.map(([icon,label])=>'<div class="flight-node"><b>'+icon+'</b><span>'+label+'</span></div>').join('')+'</div></div></section>'+
  '<section class="research" id="research"><div><h2>Research an app</h2><p>The agent checks public docs and builds a guide you can share.</p></div>'+
  '<form class="search-form"><label class="skip" for="app-query">App name or website</label><input id="app-query" name="app" placeholder="App name or website, e.g. Linear" maxlength="150" required><button class="primary" type="submit">Generate guide <span aria-hidden="true">→</span></button></form><div id="run-state" class="run-state" role="status" aria-live="polite"></div></section>'+
  '<section class="library" id="library"><div class="section-head"><div><h2>Guide library</h2><p>Three provider launch paths, checked against official documentation.</p></div><span class="eyebrow">3 GUIDES</span></div><div class="cards">'+guides.map(card).join('')+'</div></section>'+
  '<details class="primer"><summary>How does a provider OAuth app fit into my integration?</summary><p>The OAuth app is the client registration your integration uses to ask a provider for access. The auth configuration holds the client and requested scopes. Each user then consents and gets their own connection. Managed OAuth can use a client Composio already operates. Use your own client when you need your own consent branding, scopes, or quota. '+link(composio.managed,'Check managed options')+'</p></details>';

function sourceLink(g,index) {
  const s = Number.isInteger(index) && g.sources[index];
  return s ? ' '+link(s.url,'Source '+(index+1)) : '';
}
function guidePage(g) {
  const metrics = [['Hands-on setup',g.time],['Approval wait',g.wait],['Evidence',g.id==='live'?'Live research · '+g.date:'Provider docs · Dec 2026']];
  const steps = g.steps.map((s,i)=>'<li><input type="checkbox" id="step-'+i+'" data-step="'+i+'" aria-labelledby="step-title-'+i+'"><div><h3 id="step-title-'+i+'">'+e(s.title)+'</h3><span class="badge">'+e(s.owner)+'</span><p>'+e(s.detail)+sourceLink(g,s.source)+'</p></div></li>').join('');
  const paths = g.paths.length ? '<section class="detail-section"><h2>Choose your launch path</h2><div class="path-tabs" aria-label="Launch path">'+g.paths.map((p,i)=>'<button class="secondary" type="button" data-path="'+i+'" aria-pressed="'+(i===0)+'">'+e(p.name)+'</button>').join('')+'</div><div class="path-content" id="path-content" aria-live="polite"></div></section>' : '';
  const blockers = g.blockers.map(([a,b,index])=>'<details class="blocker"><summary>'+e(a)+'</summary><p>'+e(b)+sourceLink(g,index)+'</p></details>').join('');
  const citations = g.sources.length ? '<ol class="citations">'+g.sources.map(s=>'<li>'+link(s.url,s.title)+'</li>').join('')+'</ol>' : '';
  const snippets = g.snippets?.length ? '<details class="primer snippets"><summary>Extracted source passages</summary>'+g.snippets.map(s=>'<blockquote><b>'+e(s.label)+'</b><br>'+e(s.text)+sourceLink(g,s.source)+'</blockquote>').join('')+'</details>' : '';
  const managed = g.managed === true
    ? '<section class="detail-section"><h2>Use managed OAuth</h2><p>Composio already operates a client for this toolkit. If the default scopes and consent branding fit, start there and test your action. Users must reconnect when you migrate them to a different OAuth client.</p><div class="aside-links">'+link(composio.managed,'Managed OAuth directory')+link(composio.custom,'Bring your own client')+link(composio.migrate,'Plan a migration')+'</div></section>'
    : '<section class="detail-section"><h2>Check managed OAuth</h2><p>Managed support for this app is unverified in this guide. Check the directory before registering your own client.</p><div class="aside-links">'+link(composio.managed,'Managed OAuth directory')+'</div></section>';
  return '<a class="back" href="#library">← Guide library</a><article><div class="guide-head"><div><div class="guide-emblem">'+mark(g)+badge(g)+'</div><h1>'+e(g.name)+' OAuth guide</h1><p>'+e(g.summary)+'</p></div><div><div class="guide-actions"><button class="primary" id="copy-guide" type="button">Copy guide link</button><button class="secondary" id="download-guide" type="button">Download Markdown</button></div><div class="share-note" id="share-note" role="status"></div></div></div>'+
    '<div class="metrics">'+metrics.map(([a,b])=>'<div class="metric"><span class="eyebrow">'+e(a)+'</span><strong>'+e(b)+'</strong></div>').join('')+'</div>'+
    '<div class="guide-layout"><div class="guide-body"><section class="detail-section next"><h2>Start here</h2><p>'+e(g.next)+'</p>'+link(g.console,g.consoleLabel || 'Open developer console','secondary')+'</section>'+paths+
    '<section class="detail-section"><h2>Setup checklist</h2><p>'+ (g.id==='live'?'Treat the source passages as a starting point for your account.':'Hands-on estimates assume account access and an existing callback. Budget review and prep time separately.') +'</p><ol class="steps">'+steps+'</ol></section>'+
    '<section class="detail-section"><h2>If you get blocked</h2>'+blockers+'</section></div><aside class="guide-aside">'+managed+
    '<section class="detail-section"><h2>Agent handoff</h2><p>'+e(g.packet)+'</p><p style="margin-top:8px">You sign in, own credentials, authorize accounts, and submit any review.</p></section>'+
    '<section class="detail-section"><h2>Evidence and sources</h2><p>'+e(g.evidence)+'</p>'+citations+snippets+'</section></aside></div></article>';
}

function encode(guide) {
  const bytes = new TextEncoder().encode(JSON.stringify(guide));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function decodeSnapshot(encoded) {
  if (encoded.length > 28000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const binary = atob(encoded.replaceAll('-','+').replaceAll('_','/'));
    const g = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));
    if (g.id !== 'live' || typeof g.name !== 'string' || !g.name.length || ![g.steps,g.paths,g.sources,g.blockers].every(Array.isArray)) return null;
    if (!g.steps.every(v=>v && typeof v==='object') || !g.paths.every(v=>v && typeof v==='object') || !g.sources.every(v=>v && typeof v==='object')
      || !g.blockers.every(Array.isArray) || (g.snippets && (!Array.isArray(g.snippets) || !g.snippets.every(v=>v && typeof v==='object')))) return null;
    return g;
  } catch { return null; }
}
function markdown(g) {
  const cite = index => Number.isInteger(index) && g.sources[index] ? ' [Source '+(index+1)+']('+g.sources[index].url+')' : '';
  return ['# '+g.name+' OAuth guide','',g.summary,'','- Difficulty — '+g.level,'- Hands-on setup — '+g.time,'- Approval wait — '+g.wait,
    '- Evidence date — '+(g.date || '2026-12-08'),'','## Start here','',g.next,g.console ? '[Provider instructions]('+g.console+')':'',
    ... (g.paths.length ? ['', '## Launch paths','',...g.paths.map(p=>'- **'+p.name+'** — '+p.wait+'. '+p.detail)] : []),
    '', '## Setup checklist','',...g.steps.map(s=>'- [ ] **'+s.title+'** ('+s.owner+') — '+s.detail+cite(s.source)),
    '', '## If you get blocked','',...g.blockers.map(([a,b,i])=>'- **'+a+'** — '+b+cite(i)),
    '', '## Agent handoff','',g.packet,'You sign in, own credentials, authorize accounts, and submit any review.',
    '', '## Managed OAuth','',g.managed?'Composio operates a managed client. Test it if the default scopes and branding fit. A move to a different client requires reconnection.':'Managed OAuth remains unverified for this app.',
    '[Composio managed OAuth directory]('+composio.managed+')','','## Evidence and sources','',g.evidence,'',
    ...g.sources.map((s,i)=>(i+1)+'. ['+s.title+']('+s.url+')'),''].join('\n');
}
function setupGuide(g,key) {
  main.innerHTML = guidePage(g);
  const selectPath = i => {
    const path = g.paths[i];
    document.querySelector('#path-content').innerHTML = '<strong>'+e(path.wait)+'</strong><p>'+e(path.detail)+'</p>';
    for (const button of main.querySelectorAll('[data-path]')) button.setAttribute('aria-pressed',String(Number(button.dataset.path)===i));
  };
  if (g.paths.length) {
    selectPath(0);
    for (const button of main.querySelectorAll('[data-path]')) button.onclick = () => selectPath(Number(button.dataset.path));
  }
  let checklist = {};
  const storageKey = 'runway-checks/'+key;
  try { checklist = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
  for (const checkbox of main.querySelectorAll('[data-step]')) {
    checkbox.checked = Boolean(checklist[checkbox.dataset.step]);
    checkbox.onchange = () => {
      checklist[checkbox.dataset.step] = checkbox.checked;
      try { localStorage.setItem(storageKey, JSON.stringify(checklist)); } catch {}
    };
  }
  document.querySelector('#copy-guide').onclick = async () => {
    const note = document.querySelector('#share-note');
    try { await navigator.clipboard.writeText(location.href); note.textContent = 'Guide link copied.'; }
    catch {
      const field = document.createElement('input');
      field.value = location.href;
      field.setAttribute('aria-label','Shareable guide URL');
      note.replaceChildren(field);
      field.focus();
      field.select();
    }
  };
  document.querySelector('#download-guide').onclick = () => {
    const blob = new Blob([markdown(g)],{type:'text/markdown;charset=utf-8'});
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = (g.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)||'provider')+'-oauth-guide.md';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  };
}
async function run(form) {
  const input = form.elements.app.value.trim();
  const known = guides.find(g=>[g.id,g.name.toLowerCase(),g.domain].includes(input.toLowerCase().replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,'')));
  if (known) { location.hash = 'guide/'+known.id; return; }
  const state = document.getElementById('run-state');
  state.innerHTML = '<strong></strong><ol class="run-log"></ol>';
  state.querySelector('strong').textContent = 'Researching '+input;
  const log = state.querySelector('ol');
  const submit = form.querySelector('button');
  submit.disabled = true;
  const controller = new AbortController();
  activeRun = controller;
  const add = text => { const li = document.createElement('li'); li.textContent = text; log.append(li); };
  try {
    const response = await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({app:input}),signal:controller.signal});
    if (!response.ok) throw new Error((await response.json()).error);
    let pending = '';
    let guide;
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.progress) add(event.progress);
        if (event.error) throw new Error(event.error);
        if (event.guide) guide = event.guide;
      }
    }
    if (!guide) throw new Error('The research connection ended early. Try again or enter a documentation URL.');
    const snapshot = encode(guide);
    saved.set(snapshot,guide);
    state.querySelector('strong').textContent = 'Your guide is ready';
    const open = document.createElement('a');
    open.className = 'subtle-link';
    open.href = '#research-result/'+snapshot;
    open.textContent = 'Open '+guide.name+' guide →';
    state.append(open);
    open.focus();
  } catch (error) {
    if (!controller.signal.aborted) add(error.message || 'Research is unavailable. Try again or enter a documentation URL.');
  } finally {
    submit.disabled = false;
    if (activeRun === controller) activeRun = undefined;
  }
}
let current = '';
function route() {
  const hash = location.hash.slice(1);
  const [part,key] = hash.split('/');
  const guide = part==='guide' ? guides.find(g=>g.id===key) : part==='research-result' ? saved.get(key) || decodeSnapshot(key || '') : null;
  if (guide) {
    activeRun?.abort();
    setupGuide(guide, guide.id==='live' ? key.slice(-48) : guide.id);
    current = 'guide';
    window.scrollTo(0,0);
    document.title = guide.name+' OAuth Guide · OAuth Runway';
    return;
  }
  if (current!=='home') {
    main.innerHTML = home();
    const form = main.querySelector('form');
    form.onsubmit = event => { event.preventDefault(); run(form); };
    current = 'home';
  }
  document.title = 'OAuth Runway · Launch guides';
  if (part==='research' || part==='library') document.getElementById(part).scrollIntoView();
  if (part==='research') document.getElementById('app-query').focus({preventScroll:true});
  if (!part) window.scrollTo(0,0);
  if (part==='research-result' || part==='guide') {
    document.getElementById('run-state').textContent = 'The guide link is incomplete. Open a library guide or research the app again.';
  }
}
window.addEventListener('hashchange',route);
route();


import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { assets } from './assets.mjs';

const source = await readFile(new URL('research.mjs',import.meta.url),'utf8');
const handler = await readFile(new URL('handler.mjs',import.meta.url),'utf8');
const script = source.replace(/^export /gm,'')+'\n'+handler.replace(/^import .*?\n/,'').replace(/^export /gm,'')+
  '\nconst assets = '+JSON.stringify(assets)+';\nexport default { fetch: createHandler(assets) };\n';

await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js',script);
const manifest = await readFile('.openai/hosting.json','utf8');
await writeFile('dist/.openai/hosting.json',manifest);


import { readFile } from 'node:fs/promises';
const files = {'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/app.mjs':['app.mjs','text/javascript'],'/guides.mjs':['guides.mjs','text/javascript']};
export const assets = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([url,[file,mime]]) =>
  [url,[mime+'; charset=utf-8',await readFile(new URL(file,import.meta.url),'utf8')]]
)));


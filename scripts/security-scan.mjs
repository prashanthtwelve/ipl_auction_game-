import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:20_000_000});
const patterns=[/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/i, /\b(?:sk_live|pk_live|ghp_|gho_|ghu_|ghs_|github_pat_|xox[baprs]-|AKIA|AIza)[A-Za-z0-9_\-]{12,}/, /(?:password|api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*["']?[A-Za-z0-9_\-]{20,}["']?/i];
const textExt=new Set(['.js','.mjs','.cjs','.json','.html','.css','.md','.yaml','.yml','.txt','.env','.example','.svg']);
const hits=[];
function scan(label,body){if(patterns.some(re=>re.test(body)))hits.push(label);}
const paths=git('ls-files','--cached','--others','--exclude-standard').split(/\r?\n/).filter(Boolean);
for(const path of paths){if(path.includes('node_modules/')||!textExt.has(extname(path)))continue;try{scan(path,readFileSync(path,'utf8'));}catch{}}
function walk(dir){if(!existsSync(dir))return;for(const ent of readdirSync(dir,{withFileTypes:true})){const path=join(dir,ent.name);if(ent.isDirectory())walk(path);else if(textExt.has(extname(path)))scan(path,readFileSync(path,'utf8'));}}
walk('client/dist');
const objects=git('rev-list','--objects','--all').split(/\r?\n/).filter(Boolean);
let blobs=0;
for(const item of objects){const [oid,...rest]=item.split(' ');if(git('cat-file','-t',oid).trim()!=='blob')continue;blobs++;const path=rest.join(' ');if(!textExt.has(extname(path)))continue;scan(`history:${path}`,execFileSync('git',['cat-file','blob',oid],{encoding:'utf8',maxBuffer:20_000_000}));}
console.log(`Scanned ${paths.length} working-tree paths and ${blobs} historical blobs; findings: ${hits.length}.`);
for(const path of [...new Set(hits)])console.log(`Review: ${path}`);
if(hits.length)process.exitCode=1;

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, cp, mkdtemp, rm, writeFile, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {inflateSync} from 'node:zlib';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {buildGuide} from '../scripts/build-skill.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const dir=join(root,'skills','open-portals');
const read = name=>readFile(join(dir,name),'utf8');

test('agents receive the same guide from a single file or the skill references',async()=>{
  assert.equal(await readFile(join(root,'kit/AGENT.md'),'utf8'),buildGuide());
  const skill=await read('SKILL.md');
  const front=skill.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || '';
  assert.match(front,/^name: open-portals$/m);
  const desc=front.match(/^description: (.+)$/m)?.[1] || '';
  assert.ok(desc.length>40 && desc.length<1025);
  assert.match(await read('agents/openai.yaml'),/\$open-portals\b/);
  const refs=[...skill.matchAll(/\]\((references\/[^)]+)\)/g)];
  assert.ok(refs.length>0);
  for(const [,path] of refs){
    assert.ok(resolve(dir,path).startsWith(dir+sep));
    await access(join(dir,path));
  }
});

test('the single-file guide works with the GitHub checkout and includes the same standalone starter',async t=>{
  const guide=buildGuide();
  const sample=JSON.parse(guide.match(/```json\n([\s\S]*?)\n```/)?.[1]||'null');
  assert.deepEqual(sample,JSON.parse(await read('assets/first-light.json')));
  const skill=guide.match(/^SKILL="([^"]+)"$/m)?.[1];
  assert.equal(skill,'skills/open-portals');
  const project=await mkdtemp(join(tmpdir(),'open-portals-guide-'));
  t.after(()=>rm(project,{recursive:true,force:true}));
  const file=join(project,'warp.json');
  const commands=[...guide.matchAll(/^node "\$SKILL\/scripts\/world\.mjs" (\w+) warp\.json$/gm)].map(m=>m[1]);
  assert.deepEqual(commands,['new','check','review','oasis']);
  for(const cmd of commands){
    const r=spawnSync(process.execPath,[join(skill,'scripts/world.mjs'),cmd,file],{cwd:root,encoding:'utf8',timeout:12000});
    assert.equal(r.status,0,r.stderr);
    if(cmd==='oasis'){
      const link=new URL(r.stdout.trim());
      assert.equal(link.origin+link.pathname,'https://the-oasis-ai.vercel.app/kit/studio/');
      assert.deepEqual(JSON.parse(inflateSync(Buffer.from(link.hash.slice(7),'base64url'))),sample);
    }
  }
});

test('a project can use a copy of the skill alone, even from a directory with spaces',async t=>{
  const project=await mkdtemp(join(tmpdir(),'open portals île-'));
  t.after(()=>rm(project,{recursive:true,force:true}));
  const location=join(project,'.agents','skills','open-portals');
  await cp(dir,location,{recursive:true});
  const run=(...args)=>spawnSync(process.execPath,[join(location,'scripts/world.mjs'),...args],{cwd:project,encoding:'utf8',timeout:12000});
  const success=(...args)=>{const r=run(...args); assert.equal(r.status,0,r.stderr); return r.stdout.trim()};
  const file=join(project,'warp.json');
  success('new');
  const original=JSON.parse(await readFile(file,'utf8'));
  assert.notEqual(run('new').status,0);
  assert.deepEqual(JSON.parse(await readFile(file,'utf8')),original);
  const data={...original, name:'Écume de nuit', entry:'https://example.org/private/'};
  await writeFile(file,JSON.stringify(data));
  success('check');success('review');
  const url=new URL(success('oasis'));
  assert.equal(url.origin+url.pathname,'https://the-oasis-ai.vercel.app/kit/studio/');
  const scene=JSON.parse(inflateSync(Buffer.from(url.hash.slice(7),'base64url')));
  assert.equal(scene.name,data.name); assert.deepEqual(scene.portal,data.portal);
  assert.equal(scene.entry,url.origin+url.pathname);
  assert.equal(new URL(success('demo')).origin,url.origin);
  const first=data.portal.forms[0];
  first.at=[0,1.3,0];
  await writeFile(file,JSON.stringify(data));
  for (const cmd of ['check','review','oasis']) assert.equal(run(cmd).status,1);
  delete data.portal;
  await writeFile(file,JSON.stringify(data));
  const tag=success('oasis');
  assert.match(tag,/open-portal\.js/);
  assert.doesNotMatch(tag,/private/);
  assert.ok((await read('SKILL.md')).includes(tag));
});

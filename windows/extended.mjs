// Called by sync.ps1 while holding sync.lock. Node 24, no third-party imports.
import {createHash, randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {readFileSync as read, writeFileSync as write, readdirSync, lstatSync, mkdirSync,
  renameSync, copyFileSync, rmSync, unlinkSync, existsSync} from 'node:fs'
import {join, dirname, basename, resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {strict as assert} from 'node:assert'

const source = 'yuliagrozovenko/frontend-design-playbook'
const vercel = 'vercel-labs/agent-skills'
const anchor = '52c11a7ba01fa9cbe22f29dbec2a79aeebd26caa'
const initialVercel = '18e8440f8e9eebe072fe1617bf19af957e942a97'
const paths = {'web-design-guidelines':'web-design-guidelines','vercel-react-best-practices':'react-best-practices'}
const names = Object.keys(paths)
const scripts = ['windows/sync.ps1','windows/extended.mjs']
const tools = ['windows/check.mjs','windows/project.mjs','windows/PROJECT.md',
  'ui-check/audit.mjs','ui-check/demo.html','ui-check/scenario.mjs','examples/DESIGN.md']
const packages = {'@playwright/test':'1.66.1','@axe-core/playwright':'4.14.1','lighthouse':'13.9.1',
  'impeccable':'4.13.22','@google/design.md':'0.5.0','react-doctor':'0.9.23',
  'fallow':'4.1.0','@evilmartians/design-lint':'0.2.0','oxlint':'1.99.0',
  'tailwindcss':'4.3.5','@tailwindcss/node':'4.3.5'}
const utf8 = new TextDecoder('utf-8',{fatal:true})
const hash = data => createHash('sha256').update(data).digest('hex')
const gitBlob = data => createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
const uid = () => randomUUID().replaceAll('-','')
function id(s) { assert.match(s,/^[a-f0-9]{32}$/); return s }
function sha(s) { assert.match(s,/^[a-f0-9]{40}$/); return s }
function plain(p) {
  const stat = lstatSync(p,{throwIfNoEntry:false})
  if (stat) assert(!stat.isSymbolicLink() && (stat.isFile() || stat.isDirectory()),'Unexpected link or device: '+p)
  return stat
}
function mkdir(p) { if (!plain(p)) mkdirSync(p); return p }
function json(p) { return plain(p) && JSON.parse(read(p,'utf8')) }
function atomic(p,bytes) {
  plain(p)
  const tmp = p+'.'+uid()+'.tmp'
  write(tmp,bytes,{flag:'wx',flush:true})
  renameSync(tmp,p)
}
function digest(p) { return plain(p) ? hash(read(p)) : null }
function tree(dir,normalize=false,runtime=false) {
  if (!plain(dir)) return null
  const lines = []
  function scan(base,rel) {
    for (const f of readdirSync(base).sort()) {
      const file = join(base,f)
      if(runtime && !rel && f==='node_modules'){
        // npm ci and npm audit signatures verify the entire installation once.
        // Re-check the locked dependency tree and the actual entry points on each run.
        plain(file)
        const old=runtime==='v1'
        for(const entry of ['.package-lock.json',...Object.keys(packages).slice(0,old?5:undefined).map(p=>p+'/package.json'),
          '@playwright/test/index.js','@axe-core/playwright/dist/index.js','lighthouse/cli/index.js',
          'impeccable/cli/bin/cli.js','@google/design.md/dist/index.js',...old?[]:['playwright/cli.js','playwright/index.mjs',
          'react-doctor/bin/react-doctor.js','fallow/bin/fallow','oxlint/bin/oxlint',
          '@evilmartians/design-lint/src/preset/index.js','@evilmartians/design-lint/src/oxlint.js',
          'tailwindcss/index.css','@tailwindcss/node/dist/index.js',
          '@impeccable/cli-windows-'+process.arch+'/bin/impeccable.exe',
          '@fallow-cli/win32-'+process.arch+'-msvc/fallow.exe',
          '@oxlint/binding-win32-'+process.arch+'-msvc/oxlint.win32-'+process.arch+'-msvc.node']]){
          const target=join(file,entry)
          assert(plain(target)?.isFile(),'Missing tool file: '+entry)
          lines.push([f+'/'+entry,hash(read(target))])
        }
      } else if (plain(file).isDirectory()) scan(file,rel+f+'/')
      else lines.push([rel+f,hash(normalize ? utf8.decode(read(file)).replaceAll('\r\n','\n') : read(file))])
    }
  }
  scan(dir,'')
  return hash(JSON.stringify(lines))
}
function removeOwned(parent,child) {
  const path = join(parent,id(child))
  assert.equal(dirname(path),parent)
  plain(parent)
  if (plain(path)) rmSync(path,{recursive:true,maxRetries:3})
}
async function request(url,limit=8_000_000) {
  const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{'user-agent':'frontend-design-playbook-v2'}})
  assert.equal(response.status,200,'HTTP '+response.status+' for '+url)
  let length=0
  const chunks=[]
  for await (const chunk of response.body) {
    length+=chunk.length
    assert(length<=limit,'Oversize download: '+url)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
const api = async (repo,path) => JSON.parse(utf8.decode(await request('https://api.github.com/repos/'+repo+'/'+path)))
export function trusted(head) {
  const v=head.commit.verification
  return head.author?.id===251302129 && head.author?.login==='yuliagrozovenko' &&
    head.committer?.id===19864447 && head.committer?.login==='web-flow' &&
    head.parents.length===2 && v?.verified===true && v.reason==='valid' &&
    v.payload?.startsWith('tree '+sha(head.commit.tree.sha)+'\n')
}
async function changes(repo,base,first,refresh=false) {
  const head=await api(repo,'commits/main')
  const commit=sha(head.sha)
  if (commit===base && !refresh) return
  if (commit!==base && (commit!==first || base)) {
    const parent=sha(base||first)
    const result=await api(repo,'compare/'+parent+'...'+commit+'?per_page=1')
    assert(result.status==='ahead' && result.merge_base_commit.sha===parent,'History diverged: '+repo)
  }
  const key=sha(head.commit.tree.sha)
  const data=await api(repo,'git/trees/'+key+'?recursive=1')
  assert(data.truncated===false && data.sha===key,'Incomplete Git tree')
  return {head,commit,entries:data.tree}
}
async function blob(repo,release,entry) {
  assert(entry?.type==='blob' && entry.mode==='100644' && entry.size>0 && entry.size<=524288,'Invalid Git object')
  const bytes=await request('https://raw.githubusercontent.com/'+repo+'/'+release.commit+'/'+entry.path,524288)
  assert.equal(gitBlob(bytes),sha(entry.sha),'Git blob mismatch: '+entry.path)
  utf8.decode(bytes)
  return bytes
}
export function skillPath(name,rel) {
  const ok=name===names[0] ? /^(SKILL\.md|references\/command\.md)$/ :
    /^(SKILL\.md|REFERENCE\.md|README\.md|metadata\.json|rules\/[a-zA-Z0-9_-]{1,100}\.md)$/
  assert(names.includes(name) && ok.test(rel) && !/\/(con|nul|aux|prn|com\d|lpt\d)\./i.test(rel),'Unexpected Vercel file: '+rel)
}
export function verifySkill(dir,name) {
  const s=utf8.decode(read(join(dir,'SKILL.md'))).replaceAll('\r\n','\n')
  assert(s.startsWith('---\nname: '+name+'\ndescription: ') && s.includes('\n---\n'),'Unexpected Vercel frontmatter')
  const front=s.split('\n---\n')[0]
  assert(!/^([^\s-][^:\n]*):/gm.test(front.replace(/^(name|description|license|metadata):/gm,' ')),'Unsupported metadata')
  if (name===names[0]) {
    const expected=s.match(/SHA-256:\s*\x60([a-f0-9]{64})\x60/)?.[1]
    assert.equal(hash(read(join(dir,'references/command.md'))),expected,'Guidelines checksum mismatch')
  } else {
    assert(plain(join(dir,'REFERENCE.md')) && json(join(dir,'metadata.json')) && readdirSync(join(dir,'rules')).length,'Incomplete rules')
  }
}
async function vercelUpdate(last,dir,old) {
  const remote=await changes(vercel,last?.vercel,initialVercel)
  const map={}, hashes={}
  for (const name of names) {
    const dest=mkdir(join(dir,name))
    const prefix='skills/'+paths[name]+'/'
    const key=remote ? sha(remote.entries.find(e=>e.path===prefix.slice(0,-1) && e.type==='tree')?.sha) : last.trees[name]
    map[name]=key
    if (key===last?.trees[name]) {
      copyTree(join(old,name),dest)
    } else {
      const files=remote.entries.filter(e=>e.path.startsWith(prefix) && e.type!=='tree')
      assert(files.length>0 && files.length<=200 && files.reduce((a,f)=>a+f.size,0)<=2_000_000,'Vercel bundle size')
      const queue=[],seen=new Set()
      for (const file of files) {
        const rel=file.path.slice(prefix.length)
        skillPath(name,rel)
        assert(!seen.has(rel.toLowerCase()),'Duplicate Vercel file')
        seen.add(rel.toLowerCase())
        const target=join(dest,rel)
        mkdir(dirname(target))
        queue.push(async()=>{
          const bytes=await blob(vercel,remote,file)
          const text=utf8.decode(bytes)
          assert(!/[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/.test(text),'Unexpected control characters')
          write(target,bytes,{flag:'wx'})
        })
      }
      const workers=await Promise.allSettled(Array.from({length:4},async()=>{
        while(queue.length) {
          try { await queue.shift()() } catch(error) { queue.length=0; throw error }
        }
      }))
      const failed=workers.find(w=>w.status==='rejected')
      if(failed) throw failed.reason
    }
    verifySkill(dest,name)
    hashes[name]=tree(dest)
  }
  return {vercel:remote?.commit||last.vercel,trees:map,hashes}
}
function copyTree(from,to) {
  mkdir(to)
  for(const entry of readdirSync(from)){
    const src=join(from,entry),dest=join(to,entry)
    if(plain(src).isDirectory()) copyTree(src,dest)
    else copyFileSync(src,dest)
  }
}

function run(dir,file,args,env={},expected=0) {
  const clean={}
  for (const [k,v] of Object.entries(process.env)) {
    if (/^(path|pathext|systemroot|windir|comspec|userprofile|localappdata|appdata|temp|tmp|programfiles(\(x86\))?|programdata|systemdrive|home|processor_architecture|number_of_processors)$/i.test(k)) clean[k]=v
  }
  const p=spawnSync(file,args,{cwd:dir,shell:false,windowsHide:true,encoding:'utf8',timeout:240000,
    env:{...clean,NODE_USE_SYSTEM_CA:'1',DO_NOT_TRACK:'1',
      ...(process.env.PLAYWRIGHT_BROWSERS_PATH?{PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH}:{}),...env}})
  if(p.error) throw p.error
  if(p.status!==expected) throw Error(basename(file)+' '+basename(args[0])+' failed ('+p.status+'): '+(p.stderr||p.stdout).slice(-600))
  return p.stdout.trim()
}
export function nextVersion(base,candidate,published,now=Date.now()) {
  const parse=v=>{assert.match(v,/^\d{1,8}\.\d{1,8}\.\d{1,8}$/);return v.split('.').map(Number)}
  const a=parse(base), b=parse(candidate)
  assert(Number.isFinite(Date.parse(published)),'Missing release date')
  const delta=b.map((v,i)=>v-a[i]).find(Boolean)
  return delta>0 && now-Date.parse(published)>=86400000 ? candidate : base
}
async function npmVersions(current) {
  const result={}
  for(const name of Object.keys(packages)){
    const url='https://registry.npmjs.org/'+name.replace('/','%2f')
    const info=JSON.parse(utf8.decode(await request(url+'/latest')))
    const base=current?.[name]||packages[name]
    assert(info.name===name && !info.deprecated,'Bad release for '+name)
    if(info.version===base) result[name]=base
    else {
      const metadata=JSON.parse(utf8.decode(await request(url,48_000_000)))
      result[name]=nextVersion(base,info.version,metadata.time[info.version])
    }
  }
  return result
}
export function checkLock(lock,versions) {
  assert.equal(lock.lockfileVersion,3)
  assert.deepEqual(lock.packages[''].dependencies,versions)
  for(const [name,v] of Object.entries(versions)) assert.equal(lock.packages['node_modules/'+name].version,v)
  for(const [name,p] of Object.entries(lock.packages)){
    if(!name) continue
    assert(!p.link && /^https:\/\/registry\.npmjs\.org\/[a-zA-Z0-9._@+%/-]+\.tgz$/.test(p.resolved) &&
      /^sha512-[A-Za-z0-9+/]{86}==$/.test(p.integrity),'Untrusted package: '+name)
  }
}
function installTools(dir,versions,cache) {
  const cli=join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js')
  const npm=(...args)=>run(dir,process.execPath,[cli,...args,'--ignore-scripts','--no-fund','--no-update-notifier',
    '--engine-strict','--registry=https://registry.npmjs.org/','--fetch-retries=1','--cache='+cache,
    '--userconfig='+join(cache,'empty-user.ini'),'--globalconfig='+join(cache,'empty-global.ini')])
  const ver=npm('--version')
  assert(Number(ver.split('.')[0])>=11,'Use npm 11 with Node 24')
  write(join(dir,'package.json'),JSON.stringify({name:'frontend-checks',private:true,dependencies:versions}))
  npm('install','--package-lock-only','--no-audit','--min-release-age=1')
  checkLock(json(join(dir,'package-lock.json')),versions)
  npm('ci','--no-audit')
  const signed=npm('audit','signatures')
  assert(/verified registry signatures/.test(signed),'npm could not verify registry signatures')
  console.log(signed.split('\n').filter(l=>l.includes('verified registry signatures')).join(' '))
  for(const [name,v] of Object.entries(versions)) assert.equal(json(join(dir,'node_modules',name,'package.json')).version,v)
}
async function prepareBrowsers(dir,install=true) {
  const pw=await import(pathToFileURL(join(dir,'node_modules/playwright/index.mjs')))
  const missing=['firefox','webkit'].filter(s=>!existsSync(pw[s].executablePath()))
  if(missing.length && install)run(dir,process.execPath,['node_modules/playwright/cli.js','install',...missing],
    {PLAYWRIGHT_SKIP_BROWSER_GC:'1'})
  for(const name of missing)assert(existsSync(pw[name].executablePath()),'Missing '+name+' browser. Run Update.')
}
function smokeProject(dir) {
  const key=uid(), example=owned(tmpdir(),key)
  try{
    const src=mkdir(join(example,'src'))
    write(join(example,'package.json'),JSON.stringify({name:'test-ui',private:true,dependencies:{react:'^19.0.0',tailwindcss:'^4.3.5'}}))
    write(join(src,'index.tsx'),'export function Test(){return <div className="text-[13px] text-misspelled" onClick={()=>0}>Details</div>}')
    write(join(src,'theme.css'),'@import "tailwindcss"; @theme { --color-ink: #0e2929; } .ghost{color:var(--color-ink)}')
    const plan=JSON.parse(run(dir,process.execPath,['check.mjs','plan',example]))
    const report=JSON.parse(run(dir,process.execPath,['check.mjs','project',example],{},1))
    for(const id of ['react-doctor','design-lint','fallow','impeccable']){
      assert(plan.checks.includes(id) && report.results.some(r=>r.tool===id),'Missing project check: '+id)
    }
    assert(report.results.some(r=>r.tool==='design-lint'&&r.count>0),'Design lint missed the test fixture')
  }finally{removeOwned(tmpdir(),key)}
}
export function smoke(dir) {
  for(const mode of ['demo','bad']) {
    const out=run(dir,process.execPath,['check.mjs',mode],{},mode==='bad'?1:0)
    const result=JSON.parse(out.split('\n').at(-1))
    assert(result.screens===10 && !result.broken && result.findings===(mode==='bad'?10:0),'Browser regression: '+mode)
  }
  JSON.parse(run(dir,process.execPath,['check.mjs','detect','demo.html'],{},0))
  const design=JSON.parse(run(dir,process.execPath,['check.mjs','design','DESIGN.md']))
  assert(design.summary && !design.summary.errors,'DESIGN.md failed')
  const cross=run(dir,process.execPath,['check.mjs','html','demo.html','#q'],{UI_BROWSERS:'firefox,webkit'})
  assert.equal(JSON.parse(cross.split('\n').at(-1)).screens,10)
  smokeProject(dir)
  // Host a test page on loopback in a separate process while spawnSync waits.
  const probe=`
    const server=require('node:http').createServer((req,res)=>{
      res.setHeader('content-type','text/html');res.end('<!doctype html><title>Probe</title><h1>Local page</h1>')
    }).listen(0,'127.0.0.1',()=>{
      const target='http://127.0.0.1:'+server.address().port+'/'
      require('node:child_process').spawn(process.execPath,['check.mjs','perf',target],
        {windowsHide:true,stdio:'inherit'}).once('close',code=>{server.close();process.exitCode=code??2})
    })`
  const perf=JSON.parse(run(dir,process.execPath,['-e',probe],{UI_RUNS:'1'}).split('\n').at(-1))
  assert(perf.runs===1 && Number.isFinite(perf.LCP_ms),'Lighthouse smoke test failed')
  console.log('Passed: Chrome, Firefox, WebKit, axe, design, stack checks and Lighthouse.')
}
function testRunner(dir) {
  const ps=join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
  const out=run(dir,ps,['-NoProfile','-NonInteractive','-ExecutionPolicy','RemoteSigned','-File','sync.ps1','-Action','Probe'])
  assert.equal(out,'frontend-playbook-full-v1')
  assert.equal(run(dir,process.execPath,['extended.mjs','Probe']),'frontend-playbook-full-v1')
}
async function codeUpdate(last,dir,old) {
  // An older manager may already have copied the new scripts at this HEAD,
  // using its own shorter allowlist. Re-fetch the tree for the second pass.
  const migration=last && !last.manifest['windows/project.mjs']
  const remote=await changes(source,last?.code,anchor,migration)
  const manifest={}
  let commit=last?.code
  if(remote){
    for(const path of [...scripts,...tools]){
      const f=remote.entries.find(e=>e.path===path)
      assert(f?.mode==='100644' && f.type==='blob','Missing required file: '+path)
      manifest[path]=sha(f.sha)
    }
    const changed=Object.keys(manifest).some(path=>last?.manifest[path]!==manifest[path])
    if (changed && !trusted(remote.head)) {
      if(!last || migration) throw Error('Installation requires a verified owner merge on main')
      console.log('Unapproved code change deferred. Waiting for verified owner merge.')
      Object.assign(manifest,last.manifest)
    } else commit=remote.commit
  }else Object.assign(manifest,last.manifest)
  for(const path of [...scripts,...tools]){
    const target=join(dir,basename(path))
    if(last?.manifest[path]===manifest[path]) copyFileSync(join(old,basename(path)),target)
    else write(target,await blob(source,remote,remote.entries.find(e=>e.path===path)))
    assert.equal(gitBlob(read(target)),manifest[path])
  }
  const runner=digest(join(dir,'sync.ps1')),manager=digest(join(dir,'extended.mjs'))
  if(!last || runner!==last.runner || manager!==last.manager) testRunner(dir)
  return {code:commit,manifest,runner,manager}
}

// The entry point is stable. An atomic state switch selects a complete, tested directory.
const shim = [
  "import {readFileSync} from 'node:fs'",
  "const state=JSON.parse(readFileSync(new URL('../frontend-design-playbook/full.json',import.meta.url)))",
  "const id=state.current.qa.id",
  "if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid QA version')",
  "await import(new URL('./versions/'+id+'/check.mjs',import.meta.url))",''
].join('\n')
const legacy='96c52dd35001e2df20ac8c0c553b7cb5b01ff27998b85b4cb95ce242e4f37509'

export function layout(home) {
  plain(home)
  const root=mkdir(join(home,'frontend-design-playbook'))
  const qa=mkdir(join(home,'frontend-quality'))
  return {root,qa,skills:mkdir(join(home,'skills')),releases:mkdir(join(root,'releases')),
    versions:mkdir(join(qa,'versions')),entry:join(qa,'check.mjs'),state:join(root,'full.json'),
    txn:join(root,'full-pending.json'),jobs:mkdir(join(root,'jobs'))}
}
function verify(ctx,record,live=false) {
  const dir=join(ctx.releases,id(record.id))
  plain(dir)
  const old=!record.manifest['windows/project.mjs'] && !record.qa.versions['react-doctor']
  for(const path of [...scripts,...tools]){
    if(old && ['windows/project.mjs','windows/PROJECT.md'].includes(path))continue
    const f=join(dir,basename(path))
    assert(plain(f) && gitBlob(read(f))===record.manifest[path],'Modified release file: '+path)
  }
  assert.equal(digest(join(dir,'extended.mjs')),record.manager)
  assert.equal(digest(join(dir,'sync.ps1')),record.runner)
  for(const name of names) {
    assert.equal(tree(join(dir,name)),record.hashes[name],'Invalid snapshot: '+name)
    if(live) assert.equal(tree(join(ctx.skills,name)),record.hashes[name],'Local changes: '+name)
  }
  if(live) {
    assert.equal(digest(ctx.entry),hash(shim),'Local changes to check.mjs')
    assert.equal(digest(join(ctx.root,'sync.ps1')),record.runner,'Runner activation incomplete')
  }
  const runtime=join(ctx.versions,id(record.qa.id))
  assert.equal(tree(runtime,false,old?'v1':true),record.qa.hash,'QA files changed locally')
}

export function recover(ctx) {
  const op=json(ctx.txn)
  if(!op) return
  const job=join(ctx.jobs,id(op.job))
  plain(job)
  if(json(ctx.state)?.current?.id!==op.next){
    for(const name of names){
      const live=join(ctx.skills,name), saved=join(job,'old-'+name)
      if(!plain(saved) && op.before[name]!==null) continue
      if(plain(live)){
        assert.equal(tree(live),op.after[name],'Recovery stopped: '+name)
        renameSync(live,join(job,'rejected-'+name))
      }
      if(plain(saved)) renameSync(saved,live)
    }
    if(op.entry!==hash(shim) && digest(ctx.entry)===hash(shim)){
      if(op.entry===null) unlinkSync(ctx.entry)
      else {
        const previous=join(ctx.root,'before-full-check.mjs.bak')
        assert.equal(digest(previous),op.entry)
        atomic(ctx.entry,read(previous))
      }
    }
    for(const name of names) assert.equal(tree(join(ctx.skills,name)),op.before[name])
  }
  unlinkSync(ctx.txn)
  removeOwned(ctx.jobs,op.job)
}

// Never remove a skill directory. Move unchanged managed trees to a private job first.
export function activate(ctx,current,last,paused=false) {
  const dir=join(ctx.releases,id(current.id))
  const entry=digest(ctx.entry)
  assert(last ? entry===hash(shim) : [null,legacy,hash(shim)].includes(entry),'Custom check.mjs kept. Reconcile before installation.')
  const op={job:uid(),next:current.id,before:{},after:current.hashes,entry}
  const job=mkdir(join(ctx.jobs,op.job))
  try{
    for(const name of names) {
      const live=join(ctx.skills,name), next=join(dir,name)
      const before=op.before[name]=tree(live)
      if(last) assert.equal(before,last.hashes[name],'Local changes: '+name)
      else if(before) assert.equal(tree(live,true),tree(next,true),'Custom Vercel skill kept: '+name)
      if(before!==current.hashes[name]) {
        copyTree(next,join(job,name))
        assert.equal(tree(join(job,name)),current.hashes[name])
      }
    }
    if(entry===legacy){
      const saved=join(ctx.root,'before-full-check.mjs.bak')
      if(!plain(saved)) write(saved,read(ctx.entry),{flag:'wx'})
      assert.equal(digest(saved),entry)
    }
    atomic(ctx.txn,JSON.stringify(op))
    for(const name of names) {
      const live=join(ctx.skills,name)
      assert.equal(tree(live),op.before[name],'Local edit during update')
      if(op.before[name]!==current.hashes[name]){
        if(op.before[name]) renameSync(live,join(job,'old-'+name))
        renameSync(join(job,name),live)
      }
      assert.equal(tree(live),current.hashes[name])
    }
    assert.equal(digest(ctx.entry),entry)
    if(entry!==hash(shim)) atomic(ctx.entry,shim)
    atomic(ctx.state,JSON.stringify({current,previous:last,paused}))
  } finally {
    if(plain(ctx.txn)) recover(ctx)
    else removeOwned(ctx.jobs,op.job)
  }
}
function cleanup(ctx) {
  const {current,previous}=json(ctx.state)
  const saved=join(ctx.root,'preserved')
  const keep=[current,previous].filter(Boolean)
  if(plain(saved))for(const f of readdirSync(saved)){
    if(/^[a-f0-9]{32}\.json$/.test(f))keep.push(json(join(saved,f)))
  }
  for(const [parent,ids] of [[ctx.releases,keep.map(r=>id(r.id))],[ctx.versions,keep.map(r=>id(r.qa.id))]]){
    for(const folder of readdirSync(parent)){
      if(!/^[a-f0-9]{32}$/.test(folder) || ids.includes(folder)) continue
      const dir=join(parent,folder)
      plain(dir)
      if(digest(join(dir,'.managed'))===hash('frontend-full-v1')) removeOwned(parent,folder)
    }
  }
}
function owned(parent,key) {
  const dir=join(parent,id(key))
  mkdirSync(dir)
  write(join(dir,'.managed'),'frontend-full-v1',{flag:'wx'})
  return dir
}

function status(state) {
  const x=state.current
  console.log('Code '+x.code+'; Vercel '+x.vercel+'; paused='+state.paused+'; previous='+Boolean(state.previous))
  console.log('QA '+Object.entries(x.qa.versions).map(([k,v])=>k+'@'+v).join(' '))
}
export async function maintain(ctx,action,provider=codeUpdate) {
  if(action!=='Status') recover(ctx)
  const state=json(ctx.state)
  const last=state?.current
  if(!last) assert.equal(action,'Install','Install -Full first')
  if(action==='RollbackFull'){
    assert(state.previous,'No previous full release')
    verify(ctx,state.previous)
    const runner=digest(join(ctx.root,'sync.ps1'))
    assert(runner && [last.runner,last.fromRunner].includes(runner),'Local changes to sync.ps1')
    // The operator may need rollback precisely because the active payload is broken.
    // Keep its bytes for diagnosis, even after a later ResumeFull and cleanup.
    try { verify(ctx,last) } catch {
      const saved=mkdir(join(ctx.root,'preserved'))
      atomic(join(saved,id(last.id)+'.json'),JSON.stringify(last))
      console.log('Damaged active release retained under its original id: '+last.id)
    }
    activate(ctx,{...state.previous,fromRunner:runner},last,true)
    status(json(ctx.state))
    return
  }
  if(last) verify(ctx,last,true)
  if(action==='Status') {
    assert(!plain(ctx.txn),'Recovery needed')
    if(last.qa.versions['@playwright/test'] && last.qa.versions['react-doctor'])
      await prepareBrowsers(join(ctx.versions,id(last.qa.id)),false)
    status(state);return
  }
  if(state?.paused && action!=='ResumeFull') { status(state);return }
  const key=uid(), dir=owned(ctx.releases,key)
  const old=last && join(ctx.releases,id(last.id))
  try {
    const code=await provider(last,dir,old)
    const v=await vercelUpdate(last,dir,old)
    const versions=await npmVersions(last?.qa.versions)
    const refresh=!last || tools.some(f=>code.manifest[f]!==last.manifest[f]) ||
      Object.keys(packages).some(p=>versions[p]!==last.qa.versions[p])
    const replace=refresh || names.some(n=>last.hashes[n]!==v.hashes[n]) ||
      code.manager!==last.manager || code.runner!==last.runner
    if(!replace){
      await prepareBrowsers(join(ctx.versions,id(last.qa.id)))
      if(state.paused || code.code!==last.code || v.vercel!==last.vercel){
        state.current={...last,...code,...v}
        state.paused=false
        atomic(ctx.state,JSON.stringify(state))
      }
      console.log('Up to date.')
      status(state)
      return
    }
    let qa=last?.qa
    if(refresh){
      const runtime=owned(ctx.versions,key)
      for(const path of tools) copyFileSync(join(dir,basename(path)),join(runtime,basename(path)))
      installTools(runtime,versions,mkdir(join(ctx.root,'npm-cache')))
      await prepareBrowsers(runtime)
      smoke(runtime)
      qa={versions,id:key,hash:tree(runtime,false,true)}
    }
    const current={id:key,...code,...v,qa,fromRunner:last?.runner??digest(join(ctx.root,'sync.ps1'))}
    verify(ctx,current)
    if(last) verify(ctx,last,true)
    activate(ctx,current,last)
    console.log('Installed full release '+key)
    status(json(ctx.state))
  } finally {
    if(!plain(ctx.txn)){
      if(plain(ctx.state)) cleanup(ctx)
      else { removeOwned(ctx.releases,key); removeOwned(ctx.versions,key) }
    }
  }
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [, ,action,home]=process.argv
    if(action==='Probe') console.log('frontend-playbook-full-v1')
    else{
      assert(['Install','Update','Status','RollbackFull','ResumeFull'].includes(action))
      assert(Number(process.versions.node.split('.')[0])>=24,'Use Node 24 or newer')
      assert(home && resolve(home)===home && process.platform==='win32','Expected absolute Windows profile path')
      await maintain(layout(home),action)
    }
  }catch(e){console.log('ERROR: '+e.message.replace(/[\n\r]+/g,' ').slice(0,800));process.exitCode=1}
}

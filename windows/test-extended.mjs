// Offline, temporary profile only. Run with node --test windows/test-extended.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,mkdirSync,rmSync,readFileSync as read,writeFileSync as write,renameSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {trusted,skillPath,verifySkill,nextVersion,checkLock,layout,activate,recover,maintain} from './extended.mjs'

const names=['web-design-guidelines','vercel-react-best-practices']
const hash=b=>createHash('sha256').update(b).digest('hex')
const tree=text=>hash(JSON.stringify([['SKILL.md',hash(text)]]))
const blob=data=>createHash('sha1').update('blob '+data.length+'\0'+data).digest('hex')
function setup(t){
  const home=mkdtempSync(join(tmpdir(),'playbook-full-test-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const ctx=layout(home)
  write(join(ctx.root,'sync.ps1'),'runner')
  return ctx
}
function snapshot(ctx,version){
  const id=String(version).repeat(32), dir=join(ctx.releases,id)
  mkdirSync(dir)
  const hashes={}
  for(const name of names){
    mkdirSync(join(dir,name))
    const text=name+version
    write(join(dir,name,'SKILL.md'),text)
    hashes[name]=tree(text)
  }
  mkdirSync(join(ctx.versions,id))
  const manifest={}
  for(const key of ['windows/sync.ps1','windows/extended.mjs','windows/check.mjs','ui-check/audit.mjs',
    'ui-check/demo.html','ui-check/scenario.mjs','examples/DESIGN.md','windows/project.mjs','windows/PROJECT.md']){
    const data=key.endsWith('sync.ps1')?'runner':key
    write(join(dir,key.split('/')[1]),data)
    manifest[key]=blob(data)
  }
  return {id,hashes,manifest,manager:hash('windows/extended.mjs'),runner:hash('runner'),
    code:'a'.repeat(40),vercel:'b'.repeat(40),qa:{id,hash:hash('[]'),versions:{}}}
}
test('Only verified GitHub owner merges with the expected tree',()=>{
  const key='1'.repeat(40)
  const good={author:{id:251302129,login:'yuliagrozovenko'},committer:{id:19864447,login:'web-flow'},parents:[{},{}],
    commit:{tree:{sha:key},verification:{verified:true,reason:'valid',payload:'tree '+key+'\n'}}}
  assert.equal(trusted(good),true)
  for(const override of [{author:{id:2}},{parents:[{}]},{committer:{}},
    {commit:{...good.commit,verification:{verified:false}}},{commit:{...good.commit,tree:{sha:'2'.repeat(40)}}}]){
    assert(!trusted({...good,...override}))
  }
})
test('Stable npm releases only, one day delay, no downgrades',()=>{
  const now=Date.parse('2026-01-03T00:00:00Z')
  assert.equal(nextVersion('1.9.9','1.10.0','2026-01-02',now),'1.10.0')
  assert.equal(nextVersion('1.9.9','2.0.0','2026-01-03',now),'1.9.9')
  assert.equal(nextVersion('1.9.9','1.9.8','2026-01-01',now),'1.9.9')
  assert.throws(()=>nextVersion('1.9.9','2.0.0-beta.1','2026-01-01',now))
})
test('Lock rejects links, missing integrity and other hosts',()=>{
  const versions={pkg:'1.0.0'}
  const good={version:'1.0.0',resolved:'https://registry.npmjs.org/pkg/-/pkg-1.0.0.tgz',integrity:'sha512-'+'a'.repeat(86)+'=='}
  const scan=change=>checkLock({lockfileVersion:3,packages:{'':{dependencies:versions},'node_modules/pkg':{...good,...change}}},versions)
  scan({})
  for(const item of [{link:true},{integrity:''},{version:'1.0.1'},{resolved:'https://example.com/a.tgz'},{resolved:'file:../path'}]) assert.throws(()=>scan(item))
})
test('Reject paths outside two Vercel skill layouts and bad guideline snapshots',t=>{
  for(const path of ['agents/openai.yaml','bin/tool.ps1','rules/../a.md','rules/con.md','rules/file.cmd']) assert.throws(()=>skillPath(names[1],path))
  const {root}=setup(t)
  const md='---\nname: '+names[0]+'\ndescription: test\n---\nSHA-256: \x60'+hash('ok')+'\x60'
  mkdirSync(join(root,'references'))
  write(join(root,'SKILL.md'),md)
  write(join(root,'references/command.md'),'ok')
  verifySkill(root,names[0])
  write(join(root,'references/command.md'),'changed')
  assert.throws(()=>verifySkill(root,names[0]),/checksum/)
})
test('First install preserves an unfamiliar local entry or skill',t=>{
  const ctx=setup(t), v=snapshot(ctx,1)
  write(ctx.entry,'custom')
  assert.throws(()=>activate(ctx,v),/Custom check/)
  renameSync(ctx.entry,ctx.entry+'.saved')
  const skill=join(ctx.skills,names[1])
  mkdirSync(skill)
  write(join(skill,'SKILL.md'),'custom')
  assert.throws(()=>activate(ctx,v),/Custom Vercel/)
  assert.equal(read(join(skill,'SKILL.md'),'utf8'),'custom')
  assert(!existsSync(ctx.state))
})
test('Reconcile CRLF, switch release, roll back and stay paused without network',async t=>{
  const ctx=setup(t), a=snapshot(ctx,1),b=snapshot(ctx,2)
  const name=names[0],file=join(ctx.skills,name,'SKILL.md')
  mkdirSync(join(ctx.skills,name))
  write(file,name+'1\r\n')
  write(join(ctx.releases,a.id,name,'SKILL.md'),name+'1\n')
  a.hashes[name]=tree(name+'1\n')
  activate(ctx,a)
  activate(ctx,b,a)
  assert.equal(read(file,'utf8'),name+'2')
  await maintain(ctx,'RollbackFull')
  await maintain(ctx,'Update')
  assert.equal(read(file,'utf8'),name+'1\n')
  assert.equal(JSON.parse(read(ctx.state)).paused,true)
})
test('Changed skill or tool blocks overwrite, previous release remains live',async t=>{
  const ctx=setup(t),a=snapshot(ctx,1),b=snapshot(ctx,2)
  activate(ctx,a)
  const file=join(ctx.skills,names[1],'SKILL.md')
  write(file,'edited')
  assert.throws(()=>activate(ctx,b,a),/Local changes/)
  assert.equal(read(file,'utf8'),'edited')
  write(file,names[1]+'1')
  write(join(ctx.versions,a.id,'extra'),'edited')
  await assert.rejects(maintain(ctx,'Update'),/QA files/)
  assert.equal(JSON.parse(read(ctx.state)).current.id,a.id)
})
test('Rollback verifies the target and can leave a damaged active release',async t=>{
  const ctx=setup(t),a=snapshot(ctx,1),b=snapshot(ctx,2)
  activate(ctx,a)
  activate(ctx,b,a)
  const file=join(ctx.versions,b.id,'local.txt')
  write(file,'keep me')
  write(join(ctx.releases,b.id,'extended.mjs'),'damaged')
  await assert.rejects(maintain(ctx,'Status'),/Modified release/)
  await maintain(ctx,'RollbackFull')
  const restored=JSON.parse(read(ctx.state))
  assert.equal(restored.current.id,a.id)
  assert(restored.paused)
  assert.equal(JSON.parse(read(join(ctx.root,'preserved',b.id+'.json'))).qa.id,b.id)
  assert.equal(read(file,'utf8'),'keep me')
  await maintain(ctx,'Status')
  await assert.rejects(maintain(ctx,'RollbackFull'),/Modified release/)
  assert.equal(JSON.parse(read(ctx.state)).current.id,a.id)
})
test('Rollback protects local changes and rejects an invalid QA target',async t=>{
  const ctx=setup(t),a=snapshot(ctx,1),b=snapshot(ctx,2)
  activate(ctx,a)
  activate(ctx,b,a)
  const file=join(ctx.skills,names[0],'SKILL.md')
  write(file,'local')
  await assert.rejects(maintain(ctx,'RollbackFull'),/Local changes/)
  assert.equal(read(file,'utf8'),'local')
  write(file,names[0]+'2')
  write(join(ctx.versions,a.qa.id,'changed'),'invalid')
  await assert.rejects(maintain(ctx,'RollbackFull'),/QA files/)
  assert.equal(JSON.parse(read(ctx.state)).current.id,b.id)
})
test('A legacy manager can leave a shorter manifest at the same commit',async t=>{
  const ctx=setup(t),a=snapshot(ctx,1)
  delete a.manifest['windows/project.mjs']
  delete a.manifest['windows/PROJECT.md']
  activate(ctx,a)
  let called=false
  await assert.rejects(maintain(ctx,'Update',async last=>{
    assert.equal(last.id,a.id)
    called=true
    throw Error('Capture old state')
  }),/Capture old state/)
  assert(called)
  const next=JSON.parse(read(ctx.state))
  next.current.qa.versions['react-doctor']='0.9.23'
  write(ctx.state,JSON.stringify(next))
  await assert.rejects(maintain(ctx,'Status'),/Modified release/)
})
test('Interrupted skill switch restores the original folder; completed switch is kept',t=>{
  const ctx=setup(t),a=snapshot(ctx,1),b=snapshot(ctx,2)
  activate(ctx,a)
  const key='3'.repeat(32),job=join(ctx.jobs,key),name=names[0],live=join(ctx.skills,name)
  mkdirSync(job)
  renameSync(live,join(job,'old-'+name))
  mkdirSync(live)
  write(join(live,'SKILL.md'),name+'2')
  write(ctx.txn,JSON.stringify({job:key,next:b.id,before:a.hashes,after:b.hashes,entry:hash(read(ctx.entry))}))
  recover(ctx)
  assert.equal(read(join(live,'SKILL.md'),'utf8'),name+'1')
  activate(ctx,b,a)
  mkdirSync(job)
  write(ctx.txn,JSON.stringify({job:key,next:b.id}))
  recover(ctx)
  assert.equal(read(join(live,'SKILL.md'),'utf8'),name+'2')
  assert(!existsSync(ctx.txn))
})

// From a checkout after npm ci in ui-check: node --test ui-check/test-audit.mjs
// Set UI_TEST_CROSS=1 to also require the installed Firefox and WebKit engines.
import {test,after} from 'node:test'
import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {copyFile,readFile,writeFile,mkdir,mkdtemp,readdir,rm} from 'node:fs/promises'

const here=dirname(fileURLToPath(import.meta.url))
const parent=join(here,'test-results')
await mkdir(parent,{recursive:true})
const work=await mkdtemp(join(parent,'audit-'))
const windows=join(here,'../windows')
for(const file of await readdir(windows)) {
  if(file.endsWith('.mjs')&&!file.startsWith('test-'))await copyFile(join(windows,file),join(work,file))
}
for(const file of ['audit.mjs','scenario.mjs','demo.html'])await copyFile(join(here,file),join(work,file))
const original=await readFile(join(work,'demo.html'),'utf8')
const server=createServer((req,res)=>{
  if(req.url==='/deals'){res.writeHead(302,{Location:'/other'});return res.end()}
  if(req.url==='/fault'){res.writeHead(503);return res.end()}
  if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
  let html=original
  if(req.url==='/duplicates')html=html.replace('</main>','</main><main></main>')
  if(req.url==='/changed')html=html.replace('Северный порт','Северный склад')
  if(req.url==='/warnings')html=html.replace('<h1>','<h3>').replace('</h1>','</h3>')
    .replace('</script>',"console.error('test-only-message'); fetch('/fault')</script>")
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
  res.end(html)
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const addr='http://127.0.0.1:'+server.address().port
after(async()=>{
  server.closeAllConnections()
  server.close()
  if(dirname(work)===parent)await rm(work,{recursive:true,force:true,maxRetries:3})
})
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^UI_/i.test(k)))
Object.assign(env,{TEMP:work,TMP:work,TMPDIR:work})
async function run(path,vars={},expected=0,selector='#q'){
  const demo=['demo','bad'].includes(path)
  const args=demo?[path]:path==='demo.html'?['html',path,selector]:['ui',addr+path,selector]
  const child=spawn(process.execPath,['check.mjs',...args],{cwd:work,env:{...env,...vars},windowsHide:true})
  let output='',errors=''
  child.stdout.on('data',d=>output+=d)
  child.stderr.on('data',d=>errors+=d)
  const code=await new Promise((ok,fail)=>{child.on('close',ok);child.on('error',fail)})
  assert.equal(code,expected,errors+'\n'+output)
  if (code===2 && !output.includes('"results":')) return {errors}
  const status=JSON.parse(output.trim().split('\n').at(-1))
  const report=JSON.parse(await readFile(status.results,'utf8'))
  return {status,report}
}

test('standalone HTML produces no spurious browser errors',async()=>{
  const {status,report}=await run('demo.html')
  assert.equal(status.screens,5)
  assert.deepEqual(report.events,[])
})
test('wrong same-origin route and duplicate selectors cannot pass',async()=>{
  for(const path of ['/deals','/duplicates']){
    const {status}=await run(path,{},2,'main')
    assert.equal(status.broken,5)
    assert.equal(status.screens,0)
  }
})
test('a trusted scenario may add valid states, but required ones cannot be omitted',async()=>{
  await writeFile(join(work,'project.mjs'),[
    'export const requiredStates=["empty"]',
    'export async function prepare(page){await page.addInitScript(()=>window.testSynthetic=true)}',
    'export async function inspectStates(page,capture){',
    'await page.locator("#q").fill("нет совпадения")',
    'await page.getByText("Ничего не найдено").waitFor()',
    'await page.evaluate(()=>{if(window.testSynthetic)history.replaceState(null,"","/example?empty#results")})',
    'await capture("empty",{url:"/example?empty#results",ready:"[role=status]"})',
    '}'
  ].join('\n'))
  const extra=await run('/example',{UI_SCENARIO:'project.mjs'})
  assert.equal(extra.status.screens,10)
  const missing=await run('/example',{UI_STATES:'saved'},2)
  assert.equal(missing.status.broken,5)
})
test('console, HTTP and best-practice findings are separate from violations',async()=>{
  const {status,report}=await run('/warnings')
  assert.equal(status.findings,0)
  assert(report.events.some(e=>e.kind==='HTTP'&&e.status===503))
  assert(report.events.some(e=>e.kind==='console.error'))
  assert(!JSON.stringify(report.events).includes('test-only-message'))
  assert(report.results.every(row=>row.advice.some(v=>v.id==='page-has-heading-one')))
})
test('explicit new baseline, exact replay, visual and semantic change, immutable files',async()=>{
  const folder='candidate'
  const first=await run('/example',{UI_RECORD:folder})
  assert.equal(first.status.screens,5)
  const manifest=join(work,folder,'manifest.json')
  const before=await readFile(manifest,'utf8')
  const refusal=await run('/example',{UI_RECORD:folder},2)
  assert.match(refusal.errors,/UI_RECORD/)
  await run('/example',{UI_BASELINE:folder})
  const changed=await run('/changed',{UI_BASELINE:folder},1)
  assert.equal(changed.status.regressions,5)
  assert(changed.report.results.every(row=>row.diff.includes('png')&&row.diff.includes('aria')))
  assert.equal(await readFile(manifest,'utf8'),before)
})
test('example scans ignore scenario and baseline environment variables',async()=>{
  for(const mode of ['demo','bad']){
    const {status}=await run(mode,{UI_SCENARIO:'missing-file.mjs',UI_BROWSERS:'wrong',UI_BASELINE:'missing'},mode==='bad'?1:0)
    assert.equal(status.screens,10)
    assert.equal(status.findings,mode==='bad'?10:0)
  }
})
test('cross-browser matrix', {skip:process.env.UI_TEST_CROSS!=='1'},async()=>{
  const {status,report}=await run('/example',{UI_BROWSERS:'chrome,firefox,webkit'})
  assert.equal(status.screens,15)
  assert.equal(new Set(report.results.map(x=>x.browser)).size,3)
})

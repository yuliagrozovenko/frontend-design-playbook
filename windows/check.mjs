// Local command for the Codex frontend playbook. Runs without project dependencies.
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,readFile,readdir,stat} from 'node:fs/promises'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=dirname(fileURLToPath(import.meta.url))
const bin=join(root,'node_modules')
const audit=join(root,'audit.mjs')
const [mode,source,selector,...other]=process.argv.slice(2)
const usage=[
 'node check.mjs guide | plan <project> | project <project>',
 'node check.mjs ui <http://localhost:port/path> <unique-visible-CSS-selector>',
 'node check.mjs html <standalone-file.html> <unique-visible-CSS-selector>',
 'node check.mjs perf <http://localhost:port/path>',
 'node check.mjs detect <source-file-or-directory>',
 'node check.mjs design <DESIGN.md>',
 'node check.mjs demo | bad',
 'UI options: UI_BROWSERS=chrome,firefox,webkit, UI_SCENARIO=<trusted .mjs>, UI_STATES=empty,failed',
 'Snapshots: UI_RECORD=<new folder> or UI_BASELINE=<accepted folder>',
 'Perf: UI_RUNS=3, UI_BUDGET=JSON with optional performance (0-1 minimum), LCP_ms, TBT_ms and CLS maxima'
].join('\n')
const env={...process.env,DO_NOT_TRACK:'1',IMPECCABLE_OFFLINE:'1',IMPECCABLE_NO_UPDATE_CHECK:'1'}
delete env.UI_READY
delete env.UI_BROWSER
function localUrl(raw){
 const u=new URL(raw)
 if(!['http:','https:'].includes(u.protocol)||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password)
  throw new Error('Expected HTTP(S) on loopback without credentials')
 return u
}
function call(file,args,dir,extra={}){
 return new Promise((ok,fail)=>{
  const child=spawn(process.execPath,[file,...args],{cwd:dir,env:{...env,...extra},stdio:['ignore','inherit','inherit'],windowsHide:true})
  child.once('error',fail)
  child.once('close',(code,signal)=>signal?fail(Error('Interrupted: '+signal)):ok(code))
 })
}
async function run(){
 if(!mode||mode==='--help'){console.log(usage);return 0}
 if(mode==='guide'&&!source){console.log(await readFile(join(root,'PROJECT.md'),'utf8'));return 0}
 if(['plan','project'].includes(mode))return (await import('./project.mjs')).runProject(process.argv.slice(2))
 if(['detect','design'].includes(mode)){
  if(!source||selector||other.length)throw Error(usage)
  const target=resolve(source)
  if(!existsSync(target))throw Error('Missing local file or directory')
  if(mode==='detect'){
   env.IMPECCABLE_NO_ENGINE_CONSOLIDATION='1'
   if(process.platform==='win32'){
    env.IMPECCABLE_BIN=join(bin,'@impeccable','cli-windows-'+process.arch,'bin','impeccable.exe')
    if(!existsSync(env.IMPECCABLE_BIN))throw Error('Missing local Impeccable binary')
   }
  }
  return mode==='detect'
   ?call(join(bin,'impeccable','cli','bin','cli.js'),['detect','--json',target],process.cwd())
   :call(join(bin,'@google','design.md','dist','index.js'),['lint','--format','json',target],process.cwd())
 }
 const example=['demo','bad'].includes(mode)
 if(other.length||(!['perf','ui','html'].includes(mode)&&!example)||(example&&source)||(mode==='perf'&&(!source||selector))||(['ui','html'].includes(mode)&&(!source||!selector?.trim())))throw Error(usage)
 const loc=['ui','perf'].includes(mode)?localUrl(source):null
 const dir=await mkdtemp(join(tmpdir(),'codex-ui-'))
 console.log('Work dir: '+dir)
 if(mode==='perf')return performanceRuns(loc,dir)
 let server
 try{
  let arg=example?'--'+mode:loc?.href
  if(mode==='html'){
   const page=resolve(source)
   if(!/\.html?$/i.test(page)||!(await stat(page)).isFile())throw Error('Expected a standalone HTML file')
   const body=await readFile(page)
   // Serve exactly one file, never directory contents.
   server=createServer((req,res)=>{
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(404);res.end();return}
    // Chrome asks for a default icon even when the file contains no icon link.
    if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}
    if(req.url!=='/'){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(body)
   })
   await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
   arg='http://127.0.0.1:'+server.address().port+'/'
  }
  const options={UI_BROWSER:'chrome',UI_READY:selector||''}
  // Resolve the caller's paths before using an isolated working directory.
  for(const key of ['UI_SCENARIO','UI_RECORD','UI_BASELINE']){
   if(!example && env[key]) options[key]=resolve(env[key])
  }
  const code=await call(audit,[arg],dir,options)
  const reports=join(dir,'reports')
  if(code===2&&!existsSync(reports))return 2
  const children=await readdir(reports)
  if(children.length!==1)throw Error('Missing or ambiguous report')
  const folder=join(reports,children[0])
  const result=JSON.parse(await readFile(join(folder,'results.json'),'utf8'))
  const manual=result.results.reduce((n,r)=>n+r.manual.length,0)
  const advice=result.results.reduce((n,r)=>n+r.advice.length,0)
  const regressions=result.results.filter(r=>r.diff.length).length
  console.log(JSON.stringify({report:join(folder,'report.md'),results:join(folder,'results.json'),screens:result.results.length,findings:result.failed,incomplete:manual,broken:result.broken,advice,events:result.events.length,regressions}))
  if(result.broken||!complete(result,example)||code!==(result.failed?1:0))return 2
  return code
 }finally{if(server?.listening){server.closeAllConnections();server.close()}}
}
function complete(result,example){
 const expected=(example?'chrome':env.UI_BROWSERS||'chrome').split(',').map(s=>s.trim())
 const actual=new Set(result.results.map(r=>[r.browser,r.profile,r.state].join('/')))
 if(actual.size!==result.results.length || (example && actual.size!==10))return false
 const states=new Set(['initial',...result.requiredStates,...(example?['empty']:[])])
 for(const browser of expected)for(const profile of ['320','390','768','1440','390-reduce']){
  for(const state of states)if(!actual.has([browser,profile,state].join('/')))return false
 }
 return true
}

async function performanceRuns(loc,dir){
 const runs=Number(env.UI_RUNS??3)
 if(!Number.isInteger(runs)||runs<1||runs>9)throw Error('UI_RUNS must be an integer from 1 to 9')
 const keys=['performance','LCP_ms','CLS','TBT_ms']
 const budget=JSON.parse(env.UI_BUDGET??'{}')
 if(!budget||Array.isArray(budget)||typeof budget!=='object'||
    Object.entries(budget).some(([k,v])=>!keys.includes(k)||!Number.isFinite(v)||v<0||(k==='performance'&&v>1)))throw Error('Invalid UI_BUDGET')
 const samples=[]
 for(let i=0;i<runs;i++){
  const dest=join(dir,i?'lighthouse-'+(i+1)+'.json':'lighthouse.json')
  const code=await call(join(bin,'lighthouse','cli','index.js'),[loc.href,'--only-categories=performance','--output=json','--output-path='+dest,'--quiet','--no-enable-error-reporting','--chrome-flags=--headless --disable-background-networking --no-first-run'],dir)
  if(code)throw Error('Lighthouse failed, code '+code)
  const doc=JSON.parse(await readFile(dest,'utf8'))
  const final=new URL(doc.finalDisplayedUrl||doc.finalUrl)
  const sample={report:dest,performance:doc.categories?.performance?.score,LCP_ms:doc.audits?.['largest-contentful-paint']?.numericValue,CLS:doc.audits?.['cumulative-layout-shift']?.numericValue,TBT_ms:doc.audits?.['total-blocking-time']?.numericValue,warnings:doc.runWarnings||[]}
  if(doc.runtimeError||final.href!==loc.href||keys.some(k=>!Number.isFinite(sample[k])))
    throw Error('Check Lighthouse run, status or unexpected redirect: '+dest)
  samples.push(sample)
 }
 const median={}
 for(const key of keys){
  const sorted=samples.map(s=>s[key]).sort((a,b)=>a-b)
  median[key]=(sorted[Math.floor((runs-1)/2)]+sorted[Math.floor(runs/2)])/2
 }
 const exceeded=Object.keys(budget).filter(k=>k==='performance'?median[k]<budget[k]:median[k]>budget[k])
 console.log(JSON.stringify({report:samples[0].report,...median,runs,samples,warnings:[...new Set(samples.flatMap(s=>s.warnings))],budget,exceeded}))
 return exceeded.length?1:0
}

try{process.exitCode=await run()}catch(error){console.error(error.message);process.exitCode=2}

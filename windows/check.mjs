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
 'node check.mjs ui <http://localhost:port/path> <unique-visible-CSS-selector>',
 'node check.mjs html <standalone-file.html> <unique-visible-CSS-selector>',
 'node check.mjs perf <http://localhost:port/path>',
 'node check.mjs detect <source-file-or-directory>',
 'node check.mjs design <DESIGN.md>',
 'node check.mjs demo | bad'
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
 if(['detect','design'].includes(mode)){
  if(!source||selector||other.length)throw Error(usage)
  const target=resolve(source)
  if(!existsSync(target))throw Error('Missing local file or directory')
  return mode==='detect'
   ?call(join(bin,'impeccable','cli','bin','cli.js'),['detect','--json',target],process.cwd())
   :call(join(bin,'@google','design.md','dist','index.js'),['lint','--format','json',target],process.cwd())
 }
 const example=['demo','bad'].includes(mode)
 if(other.length||(!['perf','ui','html'].includes(mode)&&!example)||(example&&source)||(mode==='perf'&&(!source||selector))||(['ui','html'].includes(mode)&&(!source||!selector?.trim())))throw Error(usage)
 const loc=['ui','perf'].includes(mode)?localUrl(source):null
 const dir=await mkdtemp(join(tmpdir(),'codex-ui-'))
 console.log('Work dir: '+dir)
 if(mode==='perf'){
  const dest=join(dir,'lighthouse.json')
  const code=await call(join(bin,'lighthouse','cli','index.js'),[loc.href,'--only-categories=performance','--output=json','--output-path='+dest,'--quiet','--no-enable-error-reporting','--chrome-flags=--headless --disable-background-networking --no-first-run'],dir)
  if(code)throw Error('Lighthouse failed, code '+code)
  const doc=JSON.parse(await readFile(dest,'utf8'))
  const final=new URL(doc.finalDisplayedUrl||doc.finalUrl)
  if(doc.runtimeError||final.origin!==loc.origin||final.pathname.replace(/\/$/,'')!==loc.pathname.replace(/\/$/,'')||doc.categories?.performance?.score==null)
    throw Error('Check Lighthouse run, status or unexpected redirect: '+dest)
  console.log(JSON.stringify({report:dest,performance:doc.categories.performance.score,LCP_ms:doc.audits['largest-contentful-paint']?.numericValue,CLS:doc.audits['cumulative-layout-shift']?.numericValue,TBT_ms:doc.audits['total-blocking-time']?.numericValue,warnings:doc.runWarnings}))
  return 0
 }
 let server
 try{
  let arg=example?'--'+mode:loc?.href
  if(mode==='html'){
   const page=resolve(source)
   if(!/\.html?$/i.test(page)||!(await stat(page)).isFile())throw Error('Expected a standalone HTML file')
   const body=await readFile(page)
   // Serve exactly one file, never directory contents.
   server=createServer((req,res)=>{
    if(req.url!=='/'||req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(body)
   })
   await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
   arg='http://127.0.0.1:'+server.address().port+'/'
  }
  const code=await call(audit,[arg],dir,{UI_BROWSER:'chrome',UI_READY:selector||''})
  const reports=join(dir,'reports')
  const children=await readdir(reports)
  if(children.length!==1)throw Error('Missing or ambiguous report')
  const folder=join(reports,children[0])
  const result=JSON.parse(await readFile(join(folder,'results.json'),'utf8'))
  const manual=result.results.reduce((n,r)=>n+r.manual.length,0)
  console.log(JSON.stringify({report:join(folder,'report.md'),results:join(folder,'results.json'),screens:result.results.length,findings:result.failed,incomplete:manual,broken:result.broken}))
  if(result.broken||result.results.length!==(example?10:5)||code!==(result.failed?1:0))return 2
  return code
 }finally{if(server?.listening){server.closeAllConnections();server.close()}}
}
try{process.exitCode=await run()}catch(error){console.error(error.message);process.exitCode=2}

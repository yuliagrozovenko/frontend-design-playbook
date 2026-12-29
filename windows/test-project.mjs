// Local fixtures only. No package install, browser or network. Run node --test windows/test-project.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, lstatSync, realpathSync, rmSync} from 'node:fs'
import {join, dirname, basename} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {analyzeProject} from './project.mjs'

function fixture(t,manifest,files){
  const base=realpathSync(tmpdir())
  const home=mkdtempSync(join(base,'project-test-'))
  t.after(()=>{
    assert.equal(dirname(home),base)
    assert.match(basename(home),/^project-test-[a-zA-Z0-9]{6}$/)
    assert.ok(lstatSync(home).isDirectory())
    rmSync(home,{recursive:true,maxRetries:3})
  })
  const dir=join(home,'UI образец')
  function add(name,text=''){
    const path=join(dir,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,text)
  }
  mkdirSync(dir)
  if(manifest)add('package.json',JSON.stringify(manifest))
  for(const [name,text] of Object.entries(files)) add(name,text)
  return {dir,home,add}
}

const deps={react:'^19.0.0',next:'16',tailwindcss:'^4.3',motion:'12',storybook:'10',eslint:'9'}
const theme='@theme inline { --color-ink: var(--ink); --color-paper: #eee; }'
const source={'src/deals.tsx':'export const Deals=()=> <div/>','app.css':theme}

test('React, Next.js, CRM, motion and existing project scripts',t=>{
  const data={private:true,dependencies:deps,scripts:{lint:'eslint --fix .',postinstall:'untrusted',typecheck:'tsc',build:'next build'}}
  const {dir}=fixture(t,data,source)
  const report=analyzeProject(['plan',dir])
  assert.equal(report.errors,0)
  assert.equal(report.type,'crm')
  assert.equal(report.colors,2)
  assert.equal(report.files,2)
  assert.ok(report.stack.includes('Next.js') && report.stack.includes('Storybook') && report.stack.includes('ESLint'))
  assert.ok(report.skills.includes('interface-motion') && report.skills.includes('vercel-react-best-practices'))
  assert.deepEqual(report.scripts,['typecheck','lint','build'])
  assert.deepEqual(report.checks,['react-doctor','fallow','design-lint','impeccable'])
  assert.deepEqual(report.results,[])
  assert.doesNotMatch(JSON.stringify(report),/--fix|untrusted/)
  assert.equal(analyzeProject(['plan',dir,'--type','site']).type,'site')
})

test('Vue, HTML and incompatible tokens do not run React or Design Lint',t=>{
  const {dir,add}=fixture(t,{dependencies:{tailwindcss:'^3.2'}},{'landing.html':'<main/>','page.vue':'<template/>','main.css':theme})
  let report=analyzeProject(['plan',dir])
  assert.equal(report.type,'site')
  assert.ok(report.stack.includes('Vue'))
  assert.deepEqual(report.checks,['fallow','impeccable'])
  add('package.json',JSON.stringify({dependencies:deps}))
  add('app.tsx','export const App=()=>null')
  add('main.css','/* '+theme+' */ :root { --color-ink: #000 }')
  report=analyzeProject(['plan',dir])
  assert.equal(report.colors,0)
  assert.ok(!report.checks.includes('design-lint'))
})

test('standalone HTML works without a package or installed dependencies',t=>{
  const {dir}=fixture(t,null,{'index.html':'<main>Home</main>'})
  const report=analyzeProject(['plan',dir])
  assert.equal(report.type,'site')
  assert.deepEqual(report.checks,['impeccable'])
})

test('plain backend sources do not trigger UI tools',t=>{
  const {dir}=fixture(t,{dependencies:{typescript:'6'}},{'server.ts':'export const port=3000'})
  assert.deepEqual(analyzeProject(['plan',dir]).checks,[])
  assert.equal(analyzeProject(['project',dir]).errors,1)
})

test('skip nested packages, generated output, tests, configs and hidden files',t=>{
  const {dir,add}=fixture(t,null,{'packages/a/package.json':'{}','packages/a/view.tsx':'',
    'node_modules/lib.css':theme,'dist/a.tsx':'','.next/a.js':'','a.spec.jsx':'','vite.config.ts':'','.env':'local'})
  const report=analyzeProject(['project',dir])
  assert.equal(report.excludedPackages,1)
  assert.equal(report.files,0)
  assert.equal(report.errors,1)
  assert.deepEqual(report.results,[])
  add('oversize.css','x'.repeat(1_500_001))
  const partial=analyzeProject(['plan',dir])
  assert.equal(partial.partial,true)
  assert.equal(partial.errors,1)
})

test('malformed inputs and unknown options fail before any tools run',t=>{
  const {dir}=fixture(t,null,{'package.json':'no JSON'})
  for(const argv of [['plan',dir],['plan'],['plan','//other/package'],['project',dir,'--type','bad'],['project',dir,'--fix'],['plan',join(dir,'package.json')]]){
    const result=analyzeProject(argv)
    assert.equal(result.errors,1)
    assert.deepEqual(result.results,[])
  }
})

// Local stand-ins exercise child process arguments, exit codes, privacy and cleanup.
test('project uses an isolated source snapshot and returns findings without claiming partial success',async t=>{
  const {home,dir}=fixture(t,{dependencies:deps,scripts:{build:'throw'},private:true},
    {...source,'app.css':'@plugin "untrusted"; '+theme,'.env':'private','vite.config.js':'throw Error("unexpected config")'})
  const module=join(home,'project.mjs')
  copyFileSync(new URL('./project.mjs',import.meta.url),module)
  const api=await import(pathToFileURL(module).href)
  const before=readFileSync(join(dir,'package.json'),'utf8')
  let report=api.analyzeProject(['project',dir])
  assert.equal(report.errors,4)
  assert.ok(report.results.every(r=>r.error==='not-installed'))
  function fake(file,code){
    const target=join(home,'node_modules',file)
    mkdirSync(dirname(target),{recursive:true})
    writeFileSync(target,[
      'const fs=require("node:fs"), assert=require("node:assert/strict")',
      'assert.equal(process.env.DO_NOT_TRACK,"1")',
      'assert.ok(!fs.existsSync(".env") && !fs.existsSync("vite.config.js"))',
      'assert.ok(fs.existsSync("src/deals.tsx") && !JSON.parse(fs.readFileSync("package.json")).scripts)',
      'fs.writeFileSync("local-artifact","temporary")',
      code
    ].join('\n'))
  }
  fake('react-doctor/bin/react-doctor.js',[
    'assert.ok(process.argv.includes("--no-score") && process.argv.includes("--no-supply-chain"))',
    'console.log(JSON.stringify({ok:true,reactDetected:true,projects:[{complete:true,scannedFileCount:1}],diagnostics:[]}))'
  ].join('\n'))
  fake('fallow/bin/fallow','console.log("broken report")')
  fake('oxlint/bin/oxlint',[
    'const theme=fs.readFileSync("../tokens.css","utf8")',
    'assert.ok(theme.includes("--color-ink:") && !theme.includes("@plugin") && !theme.includes("untrusted"))',
    'console.log(JSON.stringify({number_of_files:1,diagnostics:[{filename:"src/deals.tsx",code:"design(example)",message:"private"}]}))',
    'process.exitCode=1'
  ].join('\n'))
  fake('impeccable/cli/bin/cli.js',[
    'assert.ok(process.env.IMPECCABLE_BIN && process.env.IMPECCABLE_OFFLINE==="1")',
    'console.log(JSON.stringify([{file:process.cwd()+"/app.css",antipattern:"sample",line:1}]))',
    'process.exitCode=2'
  ].join('\n'))
  report=api.analyzeProject(['project',dir])
  assert.equal(report.findings,2)
  assert.equal(report.errors,1)
  assert.equal(report.results.find(r=>r.tool==='fallow').error,'invalid-report')
  assert.equal(report.results.find(r=>r.tool==='impeccable').items[0].file,'app.css')
  assert.doesNotMatch(JSON.stringify(report),/untrusted|private|codex-project-/)
  assert.equal(readFileSync(join(dir,'package.json'),'utf8'),before)
  assert.equal(existsSync(join(dir,'local-artifact')),false)
  assert.equal(existsSync(join(dir,'oxlint.config.ts')),false)
})

// UI-only routing and static checks. A project may supply data but never the CLI, plugin, or config.
import {spawnSync} from 'node:child_process'
import {lstatSync, readFileSync, readdirSync, realpathSync, mkdirSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs'
import {resolve, join, relative, dirname, basename, isAbsolute, parse, sep} from 'node:path'
import {homedir, tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'

const runtime=dirname(fileURLToPath(import.meta.url))
const bin=join(runtime,'node_modules')
const tools={
  'react-doctor':['react-doctor/bin/react-doctor.js','.','--scope','full','--no-cache','--no-score','--no-supply-chain','--blocking','none','--json'],
  'fallow':['fallow/bin/fallow','health','--css','--format','json','--code-config','deny','--no-cache',
    '--only-rules','css-token-drift,css-duplicate-block,css-selector-complexity,css-dead-surface,css-broken-reference'],
  'design-lint':['oxlint/bin/oxlint','-f','json','-c','../oxlint.config.ts','.'],
  'impeccable':['impeccable/cli/bin/cli.js','detect','--json','.']
}
const skip=/^(node_modules|dist|build|out|coverage|vendor|target|test-results|playwright-report|reports|storybook-static|bower_components|fixtures|__snapshots__|__tests__|__mocks__)$/i
const source=/\.(?:[cm]?[jt]sx?|html?|vue|svelte|astro|css|scss|less|mdx)$/i
const ignore=/(^|[.-])(?:config|setup|spec|test|stories|min|bundle|generated|secret[s]?|credential[s]?)(?:[.-]|$)|\.d\.[cm]?ts$/i
const safe=p=>lstatSync(p,{throwIfNoEntry:false})
function inventory(dir) {
  const pkg=join(dir,'package.json'), meta=safe(pkg)
  if(meta && (!meta.isFile() || meta.size>2_000_000)) throw Error('Unsupported package.json')
  let manifest={}
  if(meta){
    try{manifest=JSON.parse(readFileSync(pkg,'utf8').replace(/^\uFEFF/,''))}catch{throw Error('Invalid package.json')}
  }
  if(!manifest || typeof manifest!=='object' || Array.isArray(manifest)) throw Error('Invalid package.json')
  const files=[], tokens=new Set(), hints=[]
  let bytes=0, excluded=0, motion=false, visited=0, partial=false
  const queue=['']
  while(queue.length && !partial){
    const rel=queue.shift()
    for(const entry of readdirSync(join(dir,rel),{withFileTypes:true})){
      if(++visited>40000){partial=true;break}
      const name=entry.name, file=join(rel,name)
      if(name.startsWith('.') || skip.test(name) || entry.isSymbolicLink()) continue
      if(entry.isDirectory()){
        if(safe(join(dir,file,'package.json'))){excluded++;continue}
        queue.push(file)
      }else if(entry.isFile() && source.test(name) && !ignore.test(name)){
        const size=safe(join(dir,file)).size
        if(files.length>=3000 || size>1_500_000 || bytes+size>32_000_000){partial=true;break}
        files.push(file)
        bytes+=size
        if(!motion && /\.(?:[jt]sx|html?|vue|svelte|astro|scss|less)$/i.test(file)){
          motion=/\b(?:animate-|transition-|motion(?:\.|-safe:|-reduce:)|@keyframes)|\b(?:animation|transition)\s*:/.test(readFileSync(join(dir,file),'utf8'))
        }
        if(/\.css$/i.test(file)){
          const text=readFileSync(join(dir,file),'utf8').replace(/\/\*[\s\S]*?\*\//g,'')
          motion ||= /@keyframes\b|\b(?:animation|transition)\s*:/.test(text)
          for(const block of text.matchAll(/@theme\b[^{};]*\{([^{}]*)\}/g)){
            for(const m of block[1].matchAll(/(?:^|;)\s*--color-([a-z0-9_-]{1,128})\s*:/ig)) tokens.add(m[1])
          }
        }
      }
    }
  }
  if(partial) hints.push('Достигнут лимит исходников. Выберите отдельный пакет или экран.')
  if(excluded) hints.push('Вложенные пакеты пропущены. Повторите проверку по каталогу каждого нужного пакета.')
  return {files,tokens:[...tokens],manifest,hints,motion,partial,excluded}
}

function resolvePlan(dir,forced,scan){
  const {files,tokens,manifest:p,hints}=scan
  const deps={...p.devDependencies,...p.peerDependencies,...p.dependencies}
  const uses=(...keys)=>keys.some(k=>Object.hasOwn(deps,k))
  const any=re=>files.some(f=>re.test(f))
  const jsx=any(/\.[jt]sx$/i), css=any(/\.css$/i)
  const react=uses('react','react-dom','next','@vitejs/plugin-react','@vitejs/plugin-react-swc','@astrojs/react')
  const vue=uses('vue','nuxt')||any(/\.vue$/i)
  const tw=['tailwindcss','@tailwindcss/vite','@tailwindcss/postcss','@tailwindcss/node','@tailwindcss/cli'].find(key=>typeof deps[key]==='string')
  const tw4=!!tw && /^(?:workspace:)?[~^= ]*4(?:\.|$)/.test(deps[tw])
  const storybook=uses('storybook','@storybook/react','@storybook/vue3','@storybook/react-vite')||!!safe(join(dir,'.storybook'))
  const stack=[]
  for(const [name,on] of Object.entries({
    React:react,'Next.js':uses('next'),Vue:vue,Nuxt:uses('nuxt'),Svelte:uses('svelte')||any(/\.svelte$/i),
    Astro:uses('astro')||any(/\.astro$/i),Angular:uses('@angular/core'),HTML:any(/\.html?$/i),
    TypeScript:any(/\.[cm]?tsx?$/i)||uses('typescript'),Vite:uses('vite'),CSS:css,
    'Tailwind v4':tw4,Tailwind:tw&&!tw4,Storybook:storybook,Playwright:uses('playwright','@playwright/test'),
    'shadcn/ui':!!safe(join(dir,'components.json')),ESLint:uses('eslint'),Biome:uses('@biomejs/biome'),Oxlint:uses('oxlint')
  })) if(on) stack.push(name)
  const labels=[basename(dir),typeof p.name==='string'?p.name:'',...files].join('\n')
  const crm=/(?:^|[^a-z])(crm|deals?|leads?|pipeline|contacts?|customers?|sales)(?:[^a-z]|$)|сделк|лиды/imu.test(labels)
    || uses('ra-core','react-admin','@refinedev/core')
  const site=/(?:^|[^a-z])(landing|portfolio|blog|homepage|marketing|hero|storefront|pricing)(?:[^a-z]|$)|лендинг/imu.test(labels)
  const type=forced || (crm&&!site?'crm':!crm&&(site||uses('astro')||(!react&&!vue&&any(/\.html?$/i)&&!jsx))?'site':'app')
  const motion=scan.motion||uses('framer-motion','motion','gsap','@react-spring/web')
  const skills=['interface-direction','frontend-review-loop','web-design-guidelines']
  if(react)skills.push('vercel-react-best-practices')
  if(motion)skills.push('interface-motion')
  const scripts=['typecheck','type-check','check:types','types','tsc','lint','lint:css','build','test','test:unit','test:e2e','test:ui','test:visual','e2e','storybook','build-storybook']
    .filter(key=>typeof p.scripts?.[key]==='string')
  const checks=[]
  if(react && any(/\.[cm]?[jt]sx?$/i))checks.push('react-doctor')
  if(css)checks.push('fallow')
  if(tw4&&tokens.length&&jsx) checks.push('design-lint')
  const hasUI=react || vue || uses('svelte','astro','@angular/core') || any(/\.(?:[jt]sx|html?|vue|svelte|astro|css|scss|less|mdx)$/i)
  if(files.length && hasUI)checks.push('impeccable')
  if(files.length && !hasUI)hints.push('Не удалось подтвердить наличие интерфейса. Для отдельного исходника используйте detect.')
  if(!files.length) hints.push('Подходящие исходники не найдены. Проверьте путь к пакету.')
  if(jsx&&!react) hints.push('Найден JSX, но React не подтверждён зависимостями пакета.')
  if(tw&&!checks.includes('design-lint')) hints.push('Для Design Lint basic нужны Tailwind v4, JSX/TSX и цветовые токены --color-* в @theme исходного CSS.')
  if(checks.includes('design-lint'))hints.push('Design Lint basic проверяет имена токенов на движке набора QA. Отличия плагинов и CSS проекта сверяйте по сборке.')
  if(uses('typescript','eslint','@biomejs/biome','oxlint') || scripts.length)
    hints.push('Прочитайте проектные скрипты, включая pre/post. По задаче выполните штатные проверки типов, линтер, тесты и сборку без автоисправления.')
  if(storybook)hints.push('Откройте истории компонентов и проверьте состояния до создания нового варианта.')
  if(uses('next'))hints.push('Проверьте границы клиентского кода и тяжёлые импорты конкретного маршрута. Сверьте next analyze --help с версией проекта.')
  if(vue)hints.push('Проверьте шаблоны через штатную проверку типов Vue и примеры установленной версии компонентов.')
  if(react)hints.push('Проверьте зависимости хуков, порядок ответов API, ключи списков и причины рендеров в профиле React.')
  if(motion)hints.push('Сравните мгновенный и анимированный переходы. Проверьте прерывание и повтор при reduced motion.')
  const acceptance={
    crm:'Сохранить выбор, фильтр и фокус. Сверить ID записи, частичный отказ, число операций и результат повторного чтения.',
    site:'Сравнить две композиции по цели, доказательству и действию. Сверить заявку или содержимое файла, скорость и вид без тяжёлого медиа.',
    app:'Выделить главную операцию и проверить загрузку, пустую выдачу, отказ, повтор и конечное состояние.'
  }
  return {type,typeSource:forced?'explicit':'heuristic',stack,skills,scripts,checks,files:files.length,colors:tokens.length,
    partial:scan.partial,excludedPackages:scan.excluded,hints,acceptance:[acceptance[type],
      'Подтвердить URL и единственный ориентир экрана. Сравнить принятый снимок и ARIA, проверить клавиатуру, ошибку и повтор на тестовых данных.',
      'Проверить 320, 390, 768 и 1440 px, длинную кириллицу, сокращённое движение, Chrome, Firefox и WebKit. Отдельно разобрать неполные результаты axe.']}
}

function within(dir,file){
  const rel=relative(dir,file)
  return rel!=='..' && !rel.startsWith('..'+sep) && !isAbsolute(rel)
}

function writeSnapshot(dir,scan,stage){
  mkdirSync(stage)
  for(const name of scan.files){
    const from=join(dir,name), target=join(stage,name)
    if(!within(dir,realpathSync(from)) || !safe(from)?.isFile())throw Error('Source changed')
    mkdirSync(dirname(target),{recursive:true})
    writeFileSync(target,readFileSync(from),{flag:'wx'})
  }
  const p=scan.manifest, deps={...p.devDependencies,...p.peerDependencies,...p.dependencies}
  const dependencies={}
  for(const key of ['react','react-dom','next','tailwindcss','vue','nuxt','svelte','astro','vite','typescript']){
    const version=deps[key]
    if(typeof version==='string' && /^[~^]?\d[\w.*+-]{0,80}$/.test(version))dependencies[key]=version
  }
  const data={name:'frontend-source-snapshot',private:true,type:'module',dependencies}
  writeFileSync(join(stage,'package.json'),JSON.stringify(data),{flag:'wx'})
}

// The Tailwind compiler sees a synthetic theme, never @plugin, @config or project imports.
const slash=s=>s.replaceAll('\\','/')
function designConfig(temp,tokens){
  const lib=join(bin,'@evilmartians/design-lint/src')
  const tokenFile=join(temp,'tokens.css')
  const css='@import '+JSON.stringify(slash(join(bin,'tailwindcss/index.css')))+';\n@theme {\n'+
    tokens.map(name=>'  --color-'+name+': #000000;').join('\n')+'\n}\n'
  writeFileSync(tokenFile,css)
  const policy={tokenFiles:[slash(tokenFile)],preset:'basic',base:slash(runtime)}
  const config=[
    'import {designLint} from '+JSON.stringify(pathToFileURL(join(lib,'preset/index.js')).href),
    'const config=await designLint('+JSON.stringify(policy)+')',
    'config.jsPlugins='+JSON.stringify([slash(join(lib,'oxlint.js'))]),
    'export default config'
  ]
  writeFileSync(join(temp,'oxlint.config.ts'),config.join('\n'))
}

function environment(temp){
  const env={}
  for(const name of ['PATH','SystemRoot','ComSpec','PATHEXT','WINDIR','SystemDrive']){
    if(process.env[name])env[name]=process.env[name]
  }
  // Pin the executable. Otherwise the npm launcher may download one on first use.
  const os=process.platform==='win32'?'windows':process.platform
  const exe=os==='windows'?'impeccable.exe':'impeccable'
  return {...env,CI:'true',DO_NOT_TRACK:'1',NO_COLOR:'1',NO_UPDATE_NOTIFIER:'1',NODE_DISABLE_COMPILE_CACHE:'1',
    HOME:temp,USERPROFILE:temp,APPDATA:temp,LOCALAPPDATA:temp,TEMP:temp,TMP:temp,TMPDIR:temp,
    REACT_DOCTOR_NO_TELEMETRY:'1',REACT_DOCTOR_NO_CACHE:'1',npm_config_offline:'true',
    IMPECCABLE_OFFLINE:'1',IMPECCABLE_NO_UPDATE_CHECK:'1',IMPECCABLE_NO_ENGINE_CONSOLIDATION:'1',
    IMPECCABLE_BIN:join(bin,'@impeccable/cli-'+os+'-'+process.arch,'bin',exe)}
}

function normalize(tool,doc,status,stage){
  const issues=({'react-doctor':doc?.diagnostics,'fallow':doc?.findings,'design-lint':doc?.diagnostics,'impeccable':doc})[tool]
  if(!Array.isArray(issues))throw Error('Invalid JSON report')
  // Impeccable uses 2 for findings and Oxlint 1. Never silently accept a failed/empty run.
  let incomplete=status!==0 && !(issues.length && ((tool==='impeccable'&&status===2)||(tool==='design-lint'&&status===1)))
  if(tool==='react-doctor')incomplete ||= !doc.ok || !doc.reactDetected || !doc.projects?.length ||
    doc.projects.some(p=>!p.complete || !p.scannedFileCount || p.skippedChecks?.length)
  if(tool==='design-lint')incomplete ||= !doc.number_of_files
  if(tool==='fallow')incomplete ||= !doc.css_analytics?.summary?.files_analyzed ||
    doc.workspace_diagnostics?.some(d=>d.degrades_analysis && !['hotspots-skipped','node-modules-missing'].includes(d.kind))
  const items=issues.slice(0,50).map(i=>{
    const loc=i.location||i.labels?.[0]?.span||i
    const path=i.filename||i.filePath||loc.path||i.file
    const file=path && within(stage,resolve(stage,path))?slash(relative(stage,resolve(stage,path))):undefined
    const rule=i.rule||i.code||i.antipattern||tool
    const detail=i.details?.sub_kind
    return {rule,detail,file,line:loc.line,column:loc.column,severity:i.severity}
  })
  const confidence=doc.styling_health?.confidence
  return {tool,count:issues.length,items,confidence,...(incomplete?{error:'incomplete',status}:{})}
}

function check(tool,stage,scan){
  const [cli,...args]=tools[tool], program=join(bin,cli), temp=dirname(stage)
  if(!safe(program)?.isFile())return {tool,count:0,error:'not-installed'}
  if(tool==='design-lint')designConfig(temp,scan.tokens)
  const child=spawnSync(process.execPath,[program,...args],{
    cwd:stage,shell:false,windowsHide:true,env:environment(temp),encoding:'utf8',timeout:90_000,maxBuffer:16*1024*1024
  })
  if(child.error)return {tool,count:0,error:child.error.code||'spawn'}
  try{return normalize(tool,JSON.parse(child.stdout),child.status,stage)}
  catch{return {tool,count:0,error:'invalid-report',status:child.status}}
}

function runChecks(report,dir,scan){
  const base=realpathSync(tmpdir())
  if(within(dir,base))throw Error('Choose a project directory outside the temporary workspace')
  const tmp=mkdtempSync(join(base,'codex-project-')), stage=join(tmp,'project')
  try{
    writeSnapshot(dir,scan,stage)
    for(const tool of report.checks){
      let result
      try{result=check(tool,stage,scan)}catch{result={tool,count:0,error:'setup'}}
      report.results.push(result)
      report.findings+=result.count
      if(result.error)report.errors++
    }
  }finally{
    if(dirname(tmp)!==base||!/^codex-project-[a-zA-Z0-9]{6}$/.test(basename(tmp))||!safe(tmp)?.isDirectory())throw Error('Temporary directory changed')
    rmSync(tmp,{recursive:true,force:true,maxRetries:3})
  }
}

export function analyzeProject([mode,path,...args]){
  const report={mode,checks:[],results:[],findings:0,errors:0}
  try{
    if(!['plan','project'].includes(mode)||!path||path.startsWith('--')||
      (args.length && !(args.length===2 && args[0]==='--type' && ['crm','site','app'].includes(args[1]))))
      throw Error('Expected plan|project <package-directory> [--type crm|site|app]')
    if(/^[\\/]{2}/.test(path))throw Error('Use a local project directory')
    const dir=realpathSync(resolve(path))
    if(!safe(dir).isDirectory()||dir===parse(dir).root||dir===homedir())throw Error('Expected a package directory')
    const scan=inventory(dir)
    Object.assign(report,resolvePlan(dir,args[1],scan))
    if(report.partial)report.errors++
    if(mode==='project'){
      if(report.checks.length)runChecks(report,dir,scan)
      else report.errors++
    }
  }catch(error){
    report.errors++
    report.error=error.code||error.message
  }
  return report
}

export function runProject(argv){
  const report=analyzeProject(argv)
  console.log(JSON.stringify(report))
  return report.errors?2:report.findings?1:0
}

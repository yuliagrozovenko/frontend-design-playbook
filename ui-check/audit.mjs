// Playwright + axe. Restricted to local, synthetic data. No implicit baseline update.
import {chromium, firefox, webkit, expect} from '@playwright/test'
import {AxeBuilder} from '@axe-core/playwright'
import {mkdir, writeFile, readFile, lstat, copyFile} from 'node:fs/promises'
import {constants} from 'node:fs'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'

const profiles = [[320,740,'no-preference'],[390,844,'no-preference'],[768,1024,'no-preference'],[1440,960,'no-preference'],[390,844,'reduce']]
const wcag = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']
const engines = {chrome:chromium, chromium, firefox, webkit, msedge:chromium}
const slug = value => typeof value==='string' && /^[a-zA-Z0-9_-]{1,60}$/.test(value)
const hash = data => createHash('sha256').update(data).digest('hex')
const split = value => value ? value.split(',').map(s=>s.trim()) : []
const compact = ({id,impact,help,helpUrl,nodes}) => ({id,impact,help,helpUrl,
  nodes:nodes.map(({target,failureSummary})=>({target,failureSummary}))})
const summaryFor = rows => rows.map(x=>x.id).join(', ') || 'нет'
const keyOf = ([width,,motion]) => width + (motion==='reduce' ? '-reduce' : '')

async function snapshots(config,target){
  const {UI_RECORD:record,UI_BASELINE:base}=config
  const files = {}
  const schema = 'frontend-snapshots/1'
  if (record && base) throw Error('UI_RECORD и UI_BASELINE несовместимы.')
  if (record && await lstat(record).catch(e=>{if(e.code!=='ENOENT')throw e})) {
    throw Error('UI_RECORD требует новый каталог. Файлы не изменены.')
  }
  const reference = base && JSON.parse(await readFile(join(base,'manifest.json'),'utf8'))
  if (base && (reference?.schema!==schema || !reference.files || !Object.keys(reference.files).length)) {
    throw Error('Некорректный набор эталонов.')
  }
  return {
    async capture(page,id,browser){
      if(Object.hasOwn(files,id))throw Error('Повтор идентификатора снимка '+id)
      const png=await page.screenshot({path:join(target,id+'.png'),fullPage:true,animations:base||record?'disabled':'allow'})
      const aria=await page.locator('body').ariaSnapshot()
      await writeFile(join(target,id+'.aria.txt'),aria)
      files[id]={browser,png:hash(png),aria:hash(aria)}
      if(!base) return []
      const expected=reference.files[id]
      if (!expected || expected.browser!==browser) throw Error('Нет подходящего эталона для '+id+' и версии браузера.')
      const diff=[]
      for (const [type,ext] of [['png','.png'],['aria','.aria.txt']]){
        const filename=join(base,id+ext)
        if(hash(await readFile(filename))!==expected[type])throw Error('Повреждён эталон '+id+ext)
        if(files[id][type]!==expected[type]){
          diff.push(type)
          await copyFile(filename,join(target,id+'.expected'+ext))
        }
      }
      return diff
    },
    async finish(ok){
      if(base && Object.keys(reference.files).some(key=>!Object.hasOwn(files,key))) {
        throw Error('Пропущено состояние из эталонного набора.')
      }
      if(!record || !ok) return
      await mkdir(record) // Exclusive, including the directory itself. Never replace an accepted file.
      for(const id of Object.keys(files))for(const ext of ['.png','.aria.txt']) {
        await copyFile(join(target,id+ext),join(record,id+ext),constants.COPYFILE_EXCL)
      }
      await writeFile(join(record,'manifest.json'),JSON.stringify({schema,files},null,2),{flag:'wx'})
      console.log('Кандидаты для ручного ревью сохранены в '+record)
    }
  }
}

async function audit(){
  const arg=process.argv[2]
  const demo=['--demo','--bad'].includes(arg)
  const cfg=demo ? {} : process.env
  if(!demo && (!arg||!cfg.UI_READY?.trim())) throw Error('Укажите уникальный UI_READY и локальный URL.')
  const url=new URL(demo?'http://localhost/demo':arg)
  if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password){
    throw Error('Укажите локальный адрес HTTP(S) без учётных данных.')
  }
  const browsers=split(cfg.UI_BROWSERS || process.env.UI_BROWSER || 'chromium')
  if(new Set(browsers).size!==browsers.length||browsers.some(k=>!Object.hasOwn(engines,k))){
    throw Error('UI_BROWSERS — список без повторов из chrome, chromium, firefox, webkit, msedge.')
  }
  const scenario=demo ? {} : await import(cfg.UI_SCENARIO ? pathToFileURL(resolve(cfg.UI_SCENARIO)).href : './scenario.mjs')
  if(!demo && (typeof scenario.inspectStates!=='function'||!Array.isArray(scenario.requiredStates??[]))){
    throw Error('Сценарий должен экспортировать inspectStates и при необходимости массив requiredStates.')
  }
  const requiredStates=[...new Set(['initial',...(demo?['empty']:scenario.requiredStates??[]),...split(cfg.UI_STATES)])]
  if(requiredStates.some(x=>!slug(x))) throw Error('Допустимы только имена состояний из букв ASCII, цифр, _ и - до 60 символов.')
  const mode=demo?arg.slice(2):'site'
  const target='reports/'+mode+'-'+new Date().toISOString().replaceAll(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)
  const snapshot=await snapshots(cfg,target)
  await mkdir(target,{recursive:true})
  const lines=['# Проверка интерфейса','','Режим — '+mode,'',
    'Проверьте движение и клавиатуру вручную. Список incomplete требует разбора. Снимки и дерево ARIA могут содержать тестовые данные.']
  const results=[],events=[],failures=[]
  let failed=0
  function problem(key,error){
    const reason=error.name==='TimeoutError'?'Истекло время ожидания. Проверьте маршрут и уникальный элемент.':error.message.split('\n')[0].slice(0,240)
    console.error(key+' · '+reason)
    lines.push('','## Не пройден сценарий '+key,'',reason)
    failures.push({key,reason})
  }
  for(const name of browsers){
    let browser
    try{
      const channel=['chrome','msedge'].includes(name)?name:undefined
      browser=await engines[name].launch({channel})
      const version=name+' '+browser.version()
      console.log(version+' · '+target)
      lines.push('','Браузер — '+version)
      for(const profile of profiles){
        const [width,height,reducedMotion]=profile
        const key=(browsers.length>1?name+'-':'')+keyOf(profile)
        const context=await browser.newContext({viewport:{width,height},reducedMotion,locale:'ru-RU',serviceWorkers:'block'})
        try{
          const page=await context.newPage()
          page.setDefaultTimeout(12000)
          const errors=[],seen=new Set()
          let last='initial'
          const start=events.length
          function note(kind,resource,status){
            // Deliberately omit the request URL, payload and console message.
            events.push({key,after:last,kind,resource,status})
          }
          page.on('pageerror',()=>errors.push('pageerror'))
          page.on('console',m=>{if(['warning','error'].includes(m.type()))note('console.'+m.type())})
          page.on('requestfailed',r=>note('requestfailed',r.resourceType()))
          page.on('response',r=>{if(r.status()>=400)note('HTTP',r.request().resourceType(),r.status())})
          if(demo){
            let html=await readFile(new URL('./demo.html',import.meta.url),'utf8')
            if(arg==='--bad') html=html.replace('for="q"','').replace('color:#405355','color:#cecece')
              .replace('width:min(92%,860px)','min-width:500px;width:min(92%,860px)').replace('<h1>','<h3>').replace('</h1>','</h3>')
            await page.route(url.href,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:html}))
          }else if(scenario.prepare) await scenario.prepare(page)
          const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:30000})
          if(!response?.ok()) throw Error('HTTP '+response?.status())
          async function capture(state,{url:route,ready}={}){
            if(!slug(state)) throw Error('Некорректное имя состояния.')
            const id=key+'-'+state
            if(seen.has(state.toLowerCase()))throw Error('Повтор состояния '+id)
            const expected=new URL(route??url.href,url)
            const checkUrl=()=>{
              if(expected.origin!==url.origin || page.url()!==expected.href) throw Error('Открыт другой маршрут. Проверьте конечный URL, параметры и тестовый вход.')
            }
            checkUrl()
            if(route && !ready) throw Error('Для смены маршрута нужен уникальный селектор ready.')
            const checkReady=async()=>{
              if(!ready)return
              const node=page.locator(ready)
              await node.waitFor({state:'visible'})
              if(await node.count()!==1)throw Error('Селектор должен указывать на единственный элемент.')
            }
            await checkReady()
            await page.waitForFunction(()=>document.fonts.status==='loaded')
            checkUrl()
            const overflow=await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth))
            const diff=await snapshot.capture(page,id,version)
            const report=await new AxeBuilder({page}).withTags([...wcag,'best-practice']).analyze()
            const blocking=rule=>rule.tags.some(tag=>wcag.includes(tag))
            const issues=report.violations.filter(blocking).map(compact)
            const advice=report.violations.filter(r=>!blocking(r)).map(compact)
            const manual=report.incomplete.map(compact)
            checkUrl()
            await checkReady()
            checkUrl()
            const entry={id,browser:name,profile:keyOf(profile),state,width,height,reducedMotion,overflow,issues,advice,manual,diff,errors:errors.splice(0)}
            results.push(entry)
            seen.add(state.toLowerCase())
            last=state
            if(overflow||issues.length||entry.errors.length||diff.length)failed++
            const summary=id+' · выход за границы '+overflow+' px · нарушений axe '+issues.length+' · ошибок JS '+entry.errors.length
            console.log(summary)
            lines.push('','## '+id,'','[Снимок]('+id+'.png) · [ARIA]('+id+'.aria.txt)','',summary)
            if(entry.errors.length)lines.push('Ошибки страницы — '+entry.errors.join(', '))
            if(overflow)lines.push('Проверьте размеры, сетку и переносы. Не скрывайте проблему через overflow.')
            for(const rule of issues){
              lines.push('','### ['+rule.id+']('+rule.helpUrl+') · '+rule.impact,'',rule.help)
              for(const node of rule.nodes)lines.push('- '+JSON.stringify(node.target)+' — '+node.failureSummary?.replaceAll('\n',' '))
            }
            for(const type of diff)lines.push('[Отличие от эталона '+type+']('+id+'.expected.'+(type==='png'?'png':'aria.txt')+')')
            lines.push('','Рекомендации axe — '+summaryFor(advice)+'.','Разобрать вручную (incomplete) — '+summaryFor(manual)+'. Подробности в results.json.')
          }
          await capture('initial',{ready:demo?'#q':cfg.UI_READY})
          if(demo){
            await page.locator('#q').fill('нет совпадения')
            await expect(page.getByRole('status')).toHaveText('Ничего не найдено')
            await expect(page.locator('li:visible')).toHaveCount(0)
            await capture('empty')
            await page.locator('#q').fill('')
            await expect(page.locator('li:visible')).toHaveCount(2)
          }else await scenario.inspectStates(page,capture)
          for(const required of requiredStates){
            if(!results.some(row=>row.browser===name && row.profile===keyOf(profile) && row.state===required)) throw Error('Пропущено обязательное состояние '+required)
          }
          if(errors.length)throw Error('Ошибки JS после последнего снимка.')
          if(events.length>start)lines.push('','Консоль и сеть, '+key+' — '+(events.length-start)+' событий для ручной проверки в results.json.')
        }catch(e){problem(key,e)}
        finally{await context.close()}
      }
    }catch(e){problem(name,e)}
    finally{await browser?.close()}
  }
  try{await snapshot.finish(failed===0 && failures.length===0)}
  catch(e){problem('Сравнение',e)}
  const broken=failures.length
  const summary='Снимков — '+results.length+'. Проверок с замечаниями — '+failed+'. Сбоев сценария — '+broken+'.'
  console.log(summary)
  lines.push('',summary)
  await writeFile(target+'/results.json',JSON.stringify({failed,broken,results,events,failures,browsers,requiredStates},null,2))
  await writeFile(target+'/report.md',lines.join('\n')+'\n')
  return broken?2:failed?1:0
}

try{process.exitCode=await audit()}catch(e){console.error(e.message);process.exitCode=2}

import { chromium, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { inspectStates } from './scenario.mjs'

const arg = process.argv[2]
const demo = ['--demo', '--bad'].includes(arg)
if (!demo && (!arg || !process.env.UI_READY)) {
  console.error('Укажите CSS-селектор UI_READY и локальный URL. Для примера выполните npm run demo.')
  process.exit(2)
}
const url = new URL(demo ? 'http://localhost/demo' : arg)
if (!['http:', 'https:'].includes(url.protocol) || !['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password) {
  throw Error('Укажите локальный адрес HTTP(S) без учётных данных.')
}
const mode = demo ? arg.slice(2) : 'site'
const target = 'reports/' + mode + '-' + new Date().toISOString().replaceAll(/[:.]/g,'-')
await mkdir(target, {recursive:true})
const lines = ['# Проверка интерфейса', '', 'Режим — ' + mode, '',
  'Снимки сделаны в Chromium при обычном движении и с включённым сокращением движения. Проверьте анимации и клавиатуру вручную. Список incomplete требует разбора.']
const results = []
let failed = 0, broken = 0
const browser = await chromium.launch({channel: process.env.UI_BROWSER || undefined})
console.log('Chromium ' + browser.version() + ' · ' + target)
lines.push('', 'Версия браузера — ' + browser.version())
const checks = [[320,740,'no-preference'],[390,844,'no-preference'],[768,1024,'no-preference'],[1440,960,'no-preference'],[390,844,'reduce']]
try {
  for (const [width, height, reducedMotion] of checks) {
    const key = width + (reducedMotion === 'reduce' ? '-reduce' : '')
    const context = await browser.newContext({viewport:{width,height}, reducedMotion, locale:'ru-RU',serviceWorkers:'block'})
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', e => errors.push(e.name))
    try {
      if (demo) {
        let html = await readFile(new URL('./demo.html',import.meta.url), 'utf8')
        if (arg === '--bad') html = html.replace('for="q"','').replace('color:#405355','color:#cecece')
          .replace('width:min(92%,860px)','min-width:500px;width:min(92%,860px)').replace('<h1>', '<h3>').replace('</h1>', '</h3>')
        await page.route(url.href, route => route.fulfill({contentType:'text/html; charset=utf-8',body:html}))
      }
      const res = await page.goto(url.href, {waitUntil:'domcontentloaded',timeout:30000})
      if (!res?.ok()) throw Error('HTTP ' + res?.status())
      await page.locator(demo ? '#q' : process.env.UI_READY).first().waitFor({state:'visible'})
      const capture = async name => {
        if (!/^[\w-]+$/.test(name)) throw Error('Некорректное имя состояния')
        if (new URL(page.url()).origin !== url.origin) throw Error('Переход на другой origin')
        const id = key + '-' + name
        if (results.some(item=>item.id===id)) throw Error('Повтор состояния ' + id)
        await page.evaluate(() => document.fonts.ready.then(() => true))
        const overflow = await page.evaluate(()=>Math.max(0, document.documentElement.scrollWidth-document.documentElement.clientWidth))
        await page.screenshot({path:target+'/'+id+'.png',fullPage:true})
        const report = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
        const reduce = ({id,impact,help,helpUrl,nodes}) => ({id,impact,help,helpUrl,nodes:nodes.map(({target,failureSummary})=>({target,failureSummary}))})
        const issues = report.violations.map(reduce)
        const manual = report.incomplete.map(reduce)
        const entry = {id,width,height,reducedMotion,overflow,issues,manual,errors:errors.splice(0)}
        results.push(entry)
        if (overflow || issues.length || entry.errors.length) failed++
        const summary = id + ' · выход за границы ' + overflow + ' px · правил axe с нарушениями ' + issues.length + ' · ошибок JS ' + entry.errors.length
        console.log(summary)
        lines.push('', '## ' + id, '', '[Снимок](' + id + '.png)', '', summary)
        if (entry.errors.length) lines.push('Ошибки страницы — ' + entry.errors.join(', '))
        if (overflow) lines.push('Проверьте минимальные размеры, сетку, длинные значения и локальную прокрутку. Не маскируйте выход за границы у всей страницы.')
        for (const rule of issues) {
          lines.push('', '### [' + rule.id + '](' + rule.helpUrl + ') · ' + rule.impact, '', rule.help)
          for (const node of rule.nodes) lines.push('- ' + JSON.stringify(node.target) + ' — ' + node.failureSummary?.replaceAll('\n', ' '))
        }
        lines.push('', 'Разобрать вручную (incomplete) — ' + (manual.map(x=>x.id).join(', ') || 'нет пометок') + '. Подробности в results.json.')
      }
      await capture('initial')
      if (demo) {
        await page.locator('#q').fill('нет совпадения')
        await expect(page.getByRole('status')).toHaveText('Ничего не найдено')
        await expect(page.locator('li:visible')).toHaveCount(0)
        await capture('empty')
        await page.locator('#q').fill('')
        await expect(page.locator('li:visible')).toHaveCount(2)
      } else {
        await inspectStates(page,capture)
      }
      if (errors.length) throw Error('Ошибки после последнего снимка — ' + errors.join(', '))
    } catch (e) {
      broken++
      console.error(key + ' · ' + e.message)
      lines.push('', '## Не пройден сценарий ' + key, '', e.message)
    } finally { await context.close() }
  }
} finally {
  await browser.close()
  const summary = 'Снимков — ' + results.length + '. Проверок с замечаниями — ' + failed + '. Сбоев сценария — ' + broken + '.'
  console.log(summary)
  lines.push('',summary)
  await writeFile(target+'/results.json', JSON.stringify({failed,broken,results},null,2))
  await writeFile(target+'/report.md',lines.join('\n')+'\n')
}
process.exitCode = broken ? 2 : failed ? 1 : 0

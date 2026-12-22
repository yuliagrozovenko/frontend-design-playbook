import {test, expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test('Сделки · после сохранения строка у нижнего края остаётся видимой',async({page})=>{
  const html=await readFile(new URL('../demos/deals.html',import.meta.url),'utf8')
  for(const width of [320,390,768,1360]){
    await page.setViewportSize({width,height:550})
    await page.goto('about:blank')
    await page.setContent(html)
    const row=page.locator('#d3')
    await row.focus()
    await row.evaluate(el=>scrollBy(0,el.getBoundingClientRect().bottom-innerHeight+3))
    await expect(row).toBeInViewport({ratio:1})
    await page.keyboard.press('Enter')
    await page.locator('#step').fill('Проверить поставку')
    await page.keyboard.press('Escape')
    await expect(page.locator('#resume')).toBeFocused()
    await expect(page.locator('#resume')).toBeInViewport({ratio:1})
    await expect(page.locator('#drop')).toBeInViewport({ratio:1})
    await page.keyboard.press('Enter')
    await page.locator('#save').click()
    await expect(page.locator('#feedback')).toContainText('сохранены')
    await expect(row).toBeFocused()
    await expect(row).toBeInViewport({ratio:1})
  }
})

// Синтетически меняем только размер текста. Масштаб браузера и реальные устройства проверяются отдельно.
for(const [name,breaks] of [['poster',[400,700,850]],['deals',[410,850]],['approval',[560]]]){
  test(name+' · точки перестроения и крупный шрифт',async({page})=>{
    const html=await readFile(new URL('../demos/'+name+'.html',import.meta.url),'utf8')
    await page.setContent(html)
    const widths=[320,390,...breaks.flatMap(b=>[b-1,b,b+1]),1024,1440]
    for(const width of widths){
      await page.setViewportSize({width,height:820})
      for(const scale of [1,1.5]){
        const result=await page.evaluate(multiplier=>{
          const nodes=[...document.querySelectorAll('body *:not(svg,svg *)')]
          nodes.forEach(el=>el.style.removeProperty('font-size'))
          const sizes=nodes.map(el=>parseFloat(getComputedStyle(el).fontSize))
          if(multiplier!==1) nodes.forEach((el,i)=>el.style.fontSize=sizes[i]*multiplier+'px')
          const cropped=[...document.querySelectorAll('button,label,h1,tbody th,tbody td,legend,header small,footer small,.tick')]
            .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1)
            .map(el=>el.textContent.trim().slice(0,40))
          const wrappedTicks=[...document.querySelectorAll('.tick')]
            .filter(el=>el.clientHeight>parseFloat(getComputedStyle(el).lineHeight)+1)
            .map(el=>el.textContent)
          return {extra:document.documentElement.scrollWidth-innerWidth,cropped,wrappedTicks}
        },scale)
        expect.soft(result,name+' '+width+'px × '+scale).toEqual({extra:0,cropped:[],wrappedTicks:[]})
      }
    }
  })
}

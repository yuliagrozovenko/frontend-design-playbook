import {test, expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

const html=await readFile(new URL('../demos/approval.html',import.meta.url),'utf8')

test('Север · выключение движения в середине перехода сохраняет выбранное время',async({page})=>{
  await page.setContent(html)
  const marker=page.locator('.marker')
  // Остановим именно CSS-переход между делениями, без задержки по настенным часам.
  const position=()=>marker.evaluate(el=>{
    const track=el.parentElement.getBoundingClientRect()
    return Math.round(100*(el.getBoundingClientRect().left-track.left)/track.width)
  })
  expect(await position()).toBe(60)
  await page.locator('#before').evaluate(button=>{
    button.click()
    const transition=document.querySelector('.marker').getAnimations()[0]
    transition.pause()
    transition.currentTime=transition.effect.getTiming().duration/2
  })
  const middle=await position()
  expect(middle).toBeGreaterThan(20)
  expect(middle).toBeLessThan(60)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect.poll(position).toBe(20)
  expect(await marker.evaluate(el=>el.getAnimations().length)).toBe(0)
  await expect(marker).toHaveText('11:00')
  await page.locator('#after').press('Enter')
  expect(await position()).toBe(60)
  await expect(marker).toHaveText('15:00')
  await expect(page.locator('#record')).toHaveText('11:00')

  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.locator('#still').check()
  await page.locator('#before').press('Enter')
  expect(await position()).toBe(20)
  await expect(page.locator('#before')).toBeFocused()
})

test('Север · повторный ввод во время записи и сброс до ответа',async({page})=>{
  await page.clock.install({time:new Date('2026-12-22T08:00:00Z')})
  await page.setContent(html)
  await page.clock.pauseAt(new Date('2026-12-22T08:01:00Z'))
  const status=page.getByRole('status')
  const record=page.locator('#record')
  const approve=page.locator('#approve')
  await approve.press('Enter')
  await expect(approve).toBeDisabled()
  await expect(page.locator('#reject')).toBeDisabled()
  await expect(record).toHaveText('11:00')
  await page.clock.fastForward(500)
  // Клавиатура может активировать кнопку с aria-disabled. Проверяем сам обработчик.
  await page.keyboard.press('Enter')
  await page.locator('#reject').press('Space')
  await expect(status).toContainText('Сохраняем')
  await page.clock.fastForward(400)
  await expect(record).toHaveText('15:00')
  await page.locator('#reset').click()
  await page.clock.fastForward(1000)
  await expect(record).toHaveText('11:00')

  await approve.press('Enter')
  await page.clock.fastForward(500)
  await page.locator('#reset').click()
  await page.locator('#reject').press('Enter')
  await page.clock.fastForward(1000)
  await expect(status).toContainText('отклонён')
  await expect(record).toHaveText('11:00')
})

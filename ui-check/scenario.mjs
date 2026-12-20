// Настройте под приложение. Вызывается после первой проверки на каждой ширине.
// Делайте только безопасные действия на тестовых данных. Имена снимков — латиницей.
export async function inspectStates(page, capture) {
  // Пример на Playwright, если в приложении есть поиск с подписью «Поиск»
  // await page.getByRole('searchbox', { name: 'Поиск' }).fill('Нет совпадения')
  // await page.getByText('Ничего не найдено').waitFor()
  // await capture('empty')
}

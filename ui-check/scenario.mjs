// Для проекта укажите UI_SCENARIO как явный путь к своей проверенной копии этого файла.
// Используйте тестовые данные. Файл исполняется с правами текущего пользователя.
// Каждое обязательное состояние должно быть снято на всех ширинах и во всех браузерах.
export const requiredStates = [] // например ['empty']

export async function prepare(page) {
  // При необходимости до открытия страницы настройте ответы API.
  // await page.route('**/api/deals', route=>route.fulfill({json:[]}))
}

export async function inspectStates(page,capture) {
  // Пример проверки результата поиска. После действия дождитесь известных данных.
  // await page.getByRole('searchbox',{name:'Поиск'}).fill('Нет совпадения')
  // await page.getByText('Ничего не найдено').waitFor()
  // await capture('empty')
  // Для изменившегося URL укажите полный ожидаемый путь с параметрами и уникальный элемент.
  // await page.getByRole('link',{name:'Открыть архив'}).click()
  // await page.waitForURL('**/archive')
  // await capture('archive',{url:'/archive',ready:'#archive-list'})
}

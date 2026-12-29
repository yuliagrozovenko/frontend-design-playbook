# Подключение инструментов по выбору

[Полная установка v2 для Windows](windows/README.md#полная-установка-для-windows) включает изолированные инструменты. Посмотрите [их состав и ограничения](windows/PROJECT.md), прежде чем добавлять зависимости в приложение. Ниже приведены варианты подключения по отдельности.

Примеры в PowerShell. Если npm доступен как npm, можно убрать .cmd. Выбирайте команды по одной. Проверьте происхождение зависимостей и diff проекта. Для существующего pnpm или yarn используйте менеджер проекта.

## Автообновление в Windows

Для автоматического обновления всех трёх навыков из `main` используйте [установщик для текущего пользователя](windows/README.md). Для дополнительных навыков Vercel, самообновления установщика и изолированной среды с Playwright, axe, Lighthouse, Impeccable и DESIGN.md выберите [полную установку](windows/README.md#полная-установка-для-windows). Там же приведены команды проверки, отката и отключения расписания. Для отдельного проекта можно ограничиться [ручным подключением](QUICKSTART.md#подключить-к-одному-проекту).

## Движение и действия ИИ

Для [локального примера](demos/approval.html) откройте HTML. Для Codex скопируйте [.agents/skills/interface-motion](.agents/skills/interface-motion) целиком по [инструкции](QUICKSTART.md). Этот навык не устанавливает внешние пакеты и не настраивает MCP. Если нужен конкретный инструмент, в [таблице выбора](.agents/skills/interface-motion/references/tools.md#где-читать-инструкции-для-агента) есть ссылки на инструкции affectUI, Motion AI Kit и Remotion.

## Установить только дизайнерский навык

Необязательный шаг из корня проекта в отдельной ветке. Зафиксированная версия Impeccable, без автоматических хуков. Прочитайте изменения и откройте новый сеанс Codex. В чате вызовите $impeccable init, затем для существующего интерфейса $impeccable document. Не перезаписывайте принятые правила.

```powershell
npx.cmd impeccable@4.13.16 install --providers=codex --scope=project --no-hooks
```

## Добавить ревью от Vercel

Сначала список, затем один выбранный навык с привязкой к проверенному коммиту. Пример для PowerShell и Node 24. Команда с --list только показывает доступные навыки. Список доступных навыков в закреплённых версиях Vercel, shadcn/ui и Taste Skill проверен через --list в отдельном каталоге. Установка в рабочие проекты не выполнялась.

```powershell
npx.cmd skills@1.11.0 add vercel-labs/agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97 --list
npx.cmd skills@1.11.0 add vercel-labs/agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97 -a codex -s web-design-guidelines
```

## Для React-проекта с shadcn/ui

Добавьте навык к уже настроенному проекту с components.json. Проверьте перечень навыков перед установкой. Команда не добавляет сами компоненты. Не нужна, если в проекте иная библиотека.

```powershell
npx.cmd skills@1.11.0 add shadcn-ui/ui@b37b8de86abf8da35698ac8a0249118959330ed6 -a codex -s shadcn
```

## Для сайта с выраженной арт-дирекцией

Taste Skill — альтернативный основной навык вместо Impeccable. Укажите длину, референсы и язык. Проверьте сценарий на узком экране. Если добавляете Motion AI Kit, учитывайте, что он также настраивает внешний MCP.

```powershell
npx.cmd skills@1.11.0 add Leonxlnx/taste-skill@bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb -a codex -s design-taste-frontend
```

## Проверить правила и исходники

Первая команда нужна только для документа в формате Google Labs. Во второй замените src на папку интерфейса. Для Impeccable код завершения 2 означает замечания, 1 — ошибку сканирования. Проверьте исключения вручную.

```powershell
npx.cmd -p "@google/design.md@0.5.0" designmd lint DESIGN.md
npx.cmd impeccable@4.13.16 detect --json src/
```

## Запустить браузерный пример из архива

Откройте PowerShell в корневом каталоге репозитория. Для примера нужен локальный Chrome. [Быстрый старт](QUICKSTART.md) содержит альтернативный запуск с Chromium из Playwright. Команда demo:bad намеренно возвращает код 1. Результаты остаются в ui-check/reports.

```powershell
Set-Location ui-check
npm.cmd ci --ignore-scripts
$env:UI_BROWSER='chrome'
npm.cmd test
npm.cmd run demo
npm.cmd run demo:bad
```

## Проверить свой локальный экран

Запускайте из подготовленной папки ui-check. Замените адрес и селектор уникальным видимым элементом именно целевой страницы. Пример рассчитан на тестовый стенд без реальных данных и на новую сессию браузера. Добавьте действия в scenario.mjs.

```powershell
$env:UI_BROWSER='chrome'
$env:UI_READY='[data-testid="deals-list"]'
npm.cmd run audit:ui -- http://localhost:3000/deals
```

## Добавить замер скорости при необходимости

Для проекта на npm с запущенной локальной продакшен-сборкой и установленным Chrome. Первая строка изменяет зависимости. Команда делает три прогона и сохраняет локальный отчёт. Для порогов сборки нужны assert, для CRM за логином — отдельная настройка входа. На тестовой странице Lighthouse CI не запускался.

```powershell
npm.cmd install -D @lhci/cli
npx.cmd lhci autorun --collect.url=http://localhost:3000/ --collect.numberOfRuns=3 --upload.target=filesystem --upload.outputDir=./reports/lhci
```

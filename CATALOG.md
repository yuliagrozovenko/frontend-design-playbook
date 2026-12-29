# Сравнение инструментов

Доступен [обновлённый каталог v2 из 78 позиций](docs/catalog-v2.md). Ниже сохранён исходный подробный разбор. В [руководстве по v2](docs/v2.md) указано, какие проверки автоматизированы.

Подборка на 19 декабря 2026 года. Рекомендации основаны на открытых исходниках и документации. Сводка экспериментов приведена в [журнале проверки](docs/validation.md). Для проекта выбирайте инструменты по задачам и проверяйте версии.

**Дополнение от 22 декабря.** В [разборе 14 репозиториев](.agents/skills/interface-motion/references/tools.md) можно отдельно выбрать компоненты для действий ИИ, средства анимации, редактор сцены или инструмент для видео и экспорта. Motion уже входит в основной каталог. [Пример согласования в CRM](demos/approval.html) обходится средствами браузера.

## Impeccable

Основной выбор для доработки UI. Связывает описание продукта, план, критику UX, технический аудит и правки.

Начните с одного экрана. В Codex вызовите $impeccable init, для существующего стиля — document. Затем shape, реализация, critique, audit, harden и polish по необходимости. detect выдаёт машинные замечания по коду.

Apache-2.0. Правила эвристические. Сохраните фирменные исключения. Внешний каталог направлений и проверку обновлений можно отключить через IMPECCABLE_OFFLINE=1. Хуки на старте необязательны.

[github.com/pbakaus/impeccable/blob/46fe6de8d5e75961bf8c950f2b6126ca9044c7a6/README.md](https://github.com/pbakaus/impeccable/blob/46fe6de8d5e75961bf8c950f2b6126ca9044c7a6/README.md) · [impeccable.style/docs](https://impeccable.style/docs)

## Interface Design

Альтернатива для сложных панелей управления. Учит различать плотность, уровни поверхностей и визуальную иерархию.

Выберите вместо основного дизайнера для прикладной CRM, если ценнее всего согласованность форм и панелей. Переносите принятые паттерны в общий документ.

MIT. Отдельная память .interface-design/system.md может расходиться с DESIGN.md. Часть команд ориентирована на Claude Code. Сценарий промосайта вне его фокуса.

[github.com/Dammyjay93/interface-design/blob/2f9be3206855bcb2d1d0af262c8bae25cba6658d/.claude/skills/interface-design/SKILL.md](https://github.com/Dammyjay93/interface-design/blob/2f9be3206855bcb2d1d0af262c8bae25cba6658d/.claude/skills/interface-design/SKILL.md) · [github.com/Dammyjay93/interface-design](https://github.com/Dammyjay93/interface-design)

## UI UX Pro Max

Подбирает стили, шрифты, цветовые пары, паттерны, рекомендации UX и примеры реализации из локальных таблиц.

Применяйте до разработки. Запросите 2–3 направления, сверьте их с задачами и кириллицей. Сохраните только выбранные правила. Для вопросов о формах попробуйте узкий поиск по домену ux.

MIT. Для поиска нужен Python 3. В нашем тесте выдал структуру промосайта для экрана продаж. Сгенерированный MASTER.md не должен стать второй версией правил.

[github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/0e3b53b6ee21e4c5e7c2b8a0a2daf55238f98eb2/README.md](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/0e3b53b6ee21e4c5e7c2b8a0a2daf55238f98eb2/README.md)

## Taste Skill

Арт-дирекция для выразительного публичного сайта. Есть выбор композиции, работа с референсами и локальная проверка в браузере.

Подходит для портфолио, бренда и презентации продукта. Явно задайте длину страницы. Для скрипта выбора направления используйте обезличенное описание на английском или немецком, русский укажите языком интерфейса.

MIT. В проверенной версии для сайтов по умолчанию задано не менее восьми секций, если не запросить меньше. Это лишнее для короткого оффера. Скриптам нужен Node 22+.

[github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/SKILL.md](https://github.com/Leonxlnx/taste-skill/blob/bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb/skills/taste-skill/SKILL.md) · [github.com/Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)

## Anthropic Frontend Design

Краткие указания по визуальному характеру, композиции, типографике и анимации.

Лёгкая альтернатива, когда нужен один сильный концепт и есть человек, который отберёт удачное направление.

Apache-2.0 для этого навыка. Нет автоматического браузерного аудита. Частично пересекается с Impeccable, который развивает этот подход.

[github.com/anthropics/skills/blob/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design/SKILL.md](https://github.com/anthropics/skills/blob/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design/SKILL.md)

## OpenAI Build Web Apps

Два полезных сценария в одном проекте. Сначала визуальное направление, затем проверка реально отрисованной страницы.

Для редизайна изучите frontend-app-builder. Для поиска конкретного дефекта — frontend-testing-debugging. Дайте собственный макет и критерий готовности.

Создание концептов ориентировано на доступность генерации изображений, проверка — на браузер. Не стоит подключать генерацию ради мелкой правки. Доступность плагина зависит от среды.

[github.com/openai/plugins/blob/9eb71b6f05d57134d5f7ec35875f9e6bf0338eb4/plugins/build-web-apps/skills/frontend-app-builder/SKILL.md](https://github.com/openai/plugins/blob/9eb71b6f05d57134d5f7ec35875f9e6bf0338eb4/plugins/build-web-apps/skills/frontend-app-builder/SKILL.md) · [github.com/openai/plugins/blob/9eb71b6f05d57134d5f7ec35875f9e6bf0338eb4/plugins/build-web-apps/skills/frontend-testing-debugging/SKILL.md](https://github.com/openai/plugins/blob/9eb71b6f05d57134d5f7ec35875f9e6bf0338eb4/plugins/build-web-apps/skills/frontend-testing-debugging/SKILL.md) · [learn.chatgpt.com/docs/use-cases/frontend-designs](https://learn.chatgpt.com/docs/use-cases/frontend-designs)

## Codex · AGENTS.md и skills

AGENTS.md хранит постоянные договорённости. SKILL.md описывает повторяемую задачу с примерами и проверками.

Разместите общий минимум в корне репозитория, узкие правила рядом с кодом. Проектный навык храните в .agents/skills/имя/SKILL.md. В архиве готовый вариант для ревью.

Учитывайте вложенные инструкции, AGENTS.override.md и уже установленные навыки с тем же именем. Большое число похожих инструкций затрудняет выбор.

[learn.chatgpt.com/docs/agent-configuration/agents-md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [learn.chatgpt.com/docs/build-skills](https://learn.chatgpt.com/docs/build-skills) · [developers.openai.com/api/docs/guides/frontend-prompt](https://developers.openai.com/api/docs/guides/frontend-prompt)

## Vercel Skills CLI

Выборочная установка совместимых навыков из GitHub для Codex и других агентов.

Сначала перечислите навыки через --list. Выберите имя из поля name с -s, агента через -a codex. Для команды фиксируйте полный SHA репозитория после @.

Установщик запускает сторонний код. Изучите файлы, скрипты, разрешения и изменения в git. Для проекта не нужен глобальный флаг.

[github.com/vercel-labs/skills/blob/97dc068369c333513f644050f39315cb745d73d4/docs/commands.md](https://github.com/vercel-labs/skills/blob/97dc068369c333513f644050f39315cb745d73d4/docs/commands.md)

## Google Labs DESIGN.md

Описывает цвета, типографику, компоненты и обоснование решений в одном файле. CLI валидирует схему, ссылки токенов, отдельные пары контраста и сравнивает версии.

Полезен при нескольких исполнителях и параллельных задачах. Пример в архиве проверен линтером. Сопоставьте значения переменным темы в коде.

Apache-2.0, формат alpha. Произвольный DESIGN.md другого инструмента может не соответствовать схеме. Линтер не видит отрисованную страницу.

[github.com/google-labs-code/design.md/blob/326ec860e51fce0241ce4d750df0fe880a374759/README.md](https://github.com/google-labs-code/design.md/blob/326ec860e51fce0241ce4d750df0fe880a374759/README.md)

## Figma MCP

Даёт агенту контекст выбранных макетов, компонентов и визуальных материалов из Figma.

Если дизайнер уже поддерживает макет, передайте конкретный фрейм, состояния и переменные. Сопоставьте с компонентами проекта, сравните скриншоты на тех же ширинах.

Доступы и лимиты зависят от аккаунта и плана. Не нужен при отсутствии актуального макета. Статичный экран сам по себе не задаёт поведение.

[developers.figma.com/docs/figma-mcp-server/](https://developers.figma.com/docs/figma-mcp-server/) · [developers.openai.com/blog/building-frontend-uis-with-codex-and-figma](https://developers.openai.com/blog/building-frontend-uis-with-codex-and-figma)

## Stitch Skills

Связывает проект в Google Stitch с агентом. Есть извлечение DESIGN.md из фронтенда и перенос решений между экранами.

Вариант для команды, которая уже проектирует в Stitch и хочет быстрее перенести макет в код.

Для интеграций нужен доступ к соответствующему сервису. Не ведите отдельно несогласованные .stitch/DESIGN.md и корневой DESIGN.md.

[github.com/google-labs-code/stitch-skills/blob/10b1e077b1f59054af29a3bce87988741f4784e3/README.md](https://github.com/google-labs-code/stitch-skills/blob/10b1e077b1f59054af29a3bce87988741f4784e3/README.md)

## Context7

Доставляет агенту документацию и примеры по библиотекам.

Полезен при незнакомом API и миграциях. Сначала определите версию из lock-файла. При наличии локальных инструкций к установленному пакету начните с них.

Внешнему сервису не передавайте клиентские данные и закрытый код. Сверяйте с официальным API нужной версии. Визуальный результат он не проверяет.

[github.com/upstash/context7](https://github.com/upstash/context7)

## shadcn/ui + skill

Гибкая база для React, когда важны собственный внешний вид и контроль исходников компонентов. Навык видит конфигурацию проекта.

Подключайте в проекте с components.json. Агент получает выбранную основу компонентов, пути, иконки и примеры через CLI. Сначала ищет существующий элемент, затем добавляет недостающий. MCP полезен для нескольких реестров.

MIT у основного проекта. Поддержка добавленного кода лежит на команде. Сторонние реестры проверяйте отдельно. Не подключайте одновременно несколько наборов диалогов.

[github.com/shadcn-ui/ui/blob/b37b8de86abf8da35698ac8a0249118959330ed6/skills/shadcn/SKILL.md](https://github.com/shadcn-ui/ui/blob/b37b8de86abf8da35698ac8a0249118959330ed6/skills/shadcn/SKILL.md) · [ui.shadcn.com/docs/skills](https://ui.shadcn.com/docs/skills) · [ui.shadcn.com/docs/mcp](https://ui.shadcn.com/docs/mcp)

## Atomic CRM

Быстрый старт для продаж с контактами, сделками на доске и задачами. Уже есть AGENTS.md и прикладные сценарии.

Откройте демонстрацию. Примерьте импорт клиента, переход по этапам, права и отчётность к своим процессам. Если совпадают, берите проект за основу.

MIT. В основе React, shadcn-admin-kit и Supabase. Для локального Supabase нужен Docker. При другом бэкенде сначала оцените замену данных и авторизации.

[github.com/marmelab/atomic-crm/blob/06572fa83cfc4b341a8d8830c7a4fcb6bf0a1f52/README.md](https://github.com/marmelab/atomic-crm/blob/06572fa83cfc4b341a8d8830c7a4fcb6bf0a1f52/README.md) · [github.com/marmelab/atomic-crm/blob/06572fa83cfc4b341a8d8830c7a4fcb6bf0a1f52/AGENTS.md](https://github.com/marmelab/atomic-crm/blob/06572fa83cfc4b341a8d8830c7a4fcb6bf0a1f52/AGENTS.md) · [marmelab.com/atomic-crm-demo](https://marmelab.com/atomic-crm-demo) · [github.com/marmelab/atomic-crm/blob/main/LICENSE.md](https://github.com/marmelab/atomic-crm/blob/main/LICENSE.md)

## shadcn-admin-kit

Админка с собственным API. Собирает стандартные списки, фильтры, формы, редактирование и авторизацию поверх ra-core.

Опишите адаптеры данных и авторизации, подключите только нужные экраны. Агенту доступен реестр @shadcn-admin-kit. Хорошо подходит, если бизнес-процесс укладывается в ресурсы.

MIT. При нестандартной навигации и сложных рабочих областях сначала реализуйте один нетипичный экран. Сочетать с Refine на тех же сущностях обычно избыточно.

[github.com/marmelab/shadcn-admin-kit](https://github.com/marmelab/shadcn-admin-kit) · [github.com/marmelab/shadcn-admin-kit/blob/6b9f02ac0edd14448c8446b0fbcc717bab831ce1/AGENTS.md](https://github.com/marmelab/shadcn-admin-kit/blob/6b9f02ac0edd14448c8446b0fbcc717bab831ce1/AGENTS.md) · [marmelab.com/shadcn-admin-kit/docs/mcp/](https://marmelab.com/shadcn-admin-kit/docs/mcp/)

## Refine Core

Логика приложений с данными, когда интерфейс, навигацию и компоновку хочется контролировать отдельно.

Выбирайте для нескольких источников данных и нестандартных процессов. Пилот — список с серверной фильтрацией, доступом по ролям и редактированием.

Ядро MIT. Придётся собрать визуальную часть и адаптеры. Разделяйте возможности открытого фреймворка и платных предложений.

[github.com/refinedev/refine](https://github.com/refinedev/refine)

## Twenty

Полноценная CRM и полезный референс для взаимосвязанных сущностей, представлений, боковых панелей и полей.

Изучите, как из текущего контекста перейти к компании и назад к сделке. Подходит для оценки готового продукта.

В лицензии есть AGPLv3, коммерческие условия и исключения для отдельных пакетов. Перед переносом кода в закрытую CRM проверьте условия именно выбранных файлов.

[github.com/twentyhq/twenty](https://github.com/twentyhq/twenty) · [github.com/twentyhq/twenty/blob/main/LICENSE](https://github.com/twentyhq/twenty/blob/main/LICENSE)

## TanStack Table + Intent

Логика таблиц без навязанной разметки. Контроль строк, сортировки, фильтров и колонок.

Используйте для фирменной таблицы. Если установленный пакет содержит skills, дайте агенту инструкции именно этой версии. Виртуализацию подключайте после замера на репрезентативном объёме данных.

MIT. Доступность, табуляция, вёрстка, видимость колонок и мобильная подача остаются за командой. Проверяйте версию API, особенно при переходе v8 → v9.

[github.com/TanStack/table](https://github.com/TanStack/table) · [tanstack.com/table/latest/docs/agent-skills](https://tanstack.com/table/latest/docs/agent-skills)

## AG Grid + AG Skills

Готовая интерактивная сетка для интенсивной работы с данными. Есть инструкции для разработки и обновления.

До выбора выпишите нужные операции. Сопоставьте их по одной с Community и Enterprise. Испытайте навигацию с клавиатуры и обработку реального объёма данных.

Community под MIT. Встроенный экспорт Excel, сводные таблицы, группировка строк и Server-Side Row Model относятся к Enterprise. Не всякое серверное получение данных требует Enterprise.

[github.com/ag-grid/skills/blob/902c92f4bbde602d0396e203d1e23ad58a5d220d/README.md](https://github.com/ag-grid/skills/blob/902c92f4bbde602d0396e203d1e23ad58a5d220d/README.md) · [www.ag-grid.com/react-data-grid/community-vs-enterprise/](https://www.ag-grid.com/react-data-grid/community-vs-enterprise/) · [www.ag-grid.com/react-data-grid/skills/](https://www.ag-grid.com/react-data-grid/skills/)

## React Aria

Низкоуровневые компоненты для сложных полей, дат, коллекций, доступного взаимодействия и локализации.

Если нужен свой дизайн и сложное клавиатурное поведение, проверьте календарь с русской локалью и диапазоном дат. Есть официальная интеграция для ИИ.

Apache-2.0. Стили, предсказуемая композиция и поведение всего потока остаются у продукта. Не меняйте уже работающий набор полей без конкретного основания.

[react-aria.adobe.com/ai](https://react-aria.adobe.com/ai) · [react-aria.adobe.com/quality](https://react-aria.adobe.com/quality)

## Mantine

Готовый набор визуальных React-компонентов, хуков и форм с согласованным оформлением.

Подходит небольшой команде, которая хочет быстро собрать админку и контролировать тему без ведения исходников каждого элемента.

Сильнее заданный визуальный язык. Большое число локальных переопределений увеличит стоимость поддержки. Для существующего Mantine-проекта сохраняйте его базу.

[mantine.dev/](https://mantine.dev/) · [github.com/mantinedev/mantine](https://github.com/mantinedev/mantine)

## Ant Design

Зрелый набор для корпоративных React-систем с таблицами, фильтрами, формами и навигацией.

Приоритет — много стандартных бизнес-экранов, высокая плотность и одинаковое поведение. Сравните с Mantine на самом сложном экране.

Заметное базовое оформление. Оцените трудозатраты на уникальный фирменный стиль, токены и мобильную компоновку до массового внедрения.

[ant.design/docs/react/introduce/](https://ant.design/docs/react/introduce/) · [github.com/ant-design/ant-design](https://github.com/ant-design/ant-design)

## Nuxt UI + skill

Готовый маршрут для Vue и Nuxt. Шаблоны дашборда и сайта, инструкции по композиции компонентов, тематизации и формам.

В проекте на Vue сохраните его стек. Возьмите актуальный навык для вашей версии, соберите таблицу, форму, диалог и проверьте мобильную адаптацию.

Шаблон задаёт исходную структуру. Всё равно нужны состояния данных, интеграция с API и приёмка. React-ориентированные skills здесь лишние.

[github.com/nuxt/ui/blob/v4/skills/nuxt-ui/SKILL.md](https://github.com/nuxt/ui/blob/v4/skills/nuxt-ui/SKILL.md) · [ui.nuxt.com/templates](https://ui.nuxt.com/templates)

## Storybook + skills

Живой каталог ваших компонентов и состояний. Особенно полезен ИИ, когда в CRM много похожих элементов.

Для карточки сделки заведите истории загрузки, длинного названия, просрочки и запрета правок. При поддержке установленной версией подключите поиск документации, создание историй и их проверку.

Настройка окупается на повторяемых компонентах. Для одного лендинга часто лишняя. Skills и MCP во многом дублируют доступ. Команда миграции меняет AGENTS.md.

[storybook.js.org/docs/ai/connect](https://storybook.js.org/docs/ai/connect) · [storybook.js.org/docs/ai/skills](https://storybook.js.org/docs/ai/skills)

## CSS-переменные и токены

Общий словарь для кода и ИИ. Смысловые имена поверхности, текста, акцента, ошибки и фокуса сохраняют единство экранов.

Начните с CSS-переменных и привязки темы компонентов. В Tailwind v4 используйте @theme для нужных утилит. Если платформ несколько, оцените формат DTCG.

Дублирование значений в теме, макете и Markdown без проверки расхождений породит три несовместимые версии. Выберите источник значений и способ синхронизации.

[ui.shadcn.com/docs/theming](https://ui.shadcn.com/docs/theming) · [tailwindcss.com/docs/theme](https://tailwindcss.com/docs/theme) · [www.designtokens.org/](https://www.designtokens.org/)

## Astro

Удобная основа для контентного сайта, портфолио, каталога и промостраницы. Доставляет HTML и подключает интерактивность точечно.

Соберите смысловой первый экран, кейсы и форму. Для интерактивного блока ниже первого экрана уместен client:visible. Проверьте вес JS и доступность содержания до загрузки виджета.

Множество тесно связанных интерактивных панелей требует отдельного решения по состоянию. Для существующего Next.js, Nuxt или другого стека миграция ради эффектов не нужна.

[docs.astro.build/en/concepts/islands/](https://docs.astro.build/en/concepts/islands/) · [docs.astro.build/en/guides/build-with-ai/](https://docs.astro.build/en/guides/build-with-ai/)

## CSS и Web Animations

Базовый выбор для смены состояния кнопки, появления панели, подсветки строки и простой последовательности.

Начните с 120–180 мс для управляющего элемента или 180–260 мс для панели. Проверьте на устройстве. По возможности меняйте transform и opacity. Отключайте необязательное перемещение при reduced motion.

Диапазоны — отправная точка автора. Не скрывайте основной контент в ожидании JS. Проверяйте стоимость сложной тени, фильтра и множества слоёв в профилировщике.

[web.dev/articles/animations-guide](https://web.dev/articles/animations-guide) · [developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

## Motion + Motion AI Kit

Связывает переходы между состояниями, перестановку элементов, жесты и выход из DOM. AI Kit добавляет поиск в документации.

Для React при необходимости настройте MotionConfig reducedMotion="user". Для фонового видео, параллакса и собственной логики используйте useReducedMotion или CSS отдельно.

Motion под MIT. AI Kit подключает внешний MCP. Документация доступна бесплатно, MotionScore и исходники платных примеров требуют Motion+. Не запускайте одновременно два движка на одном свойстве.

[github.com/motiondivision/ai-kit/blob/293de53a125d2f1626a5a315fe33d99b0b5349a6/README.md](https://github.com/motiondivision/ai-kit/blob/293de53a125d2f1626a5a315fe33d99b0b5349a6/README.md) · [motion.dev/docs/react-accessibility](https://motion.dev/docs/react-accessibility) · [motion.dev/docs/ai-kit-install](https://motion.dev/docs/ai-kit-install) · [github.com/motiondivision/motion/blob/main/LICENSE.md](https://github.com/motiondivision/motion/blob/main/LICENSE.md)

## GSAP + ScrollTrigger

Подходит для срежиссированных сцен, синхронизации нескольких объектов и сложного скролла.

Берите для одного выразительного эпизода с ясным назначением. На телефоне и при reduced motion оставьте читаемую статичную последовательность. Проверяйте прокрутку и очистку эффектов при смене страницы.

Собственная Standard License с условиями для конкурирующих визуальных конструкторов. Обычные коммерческие сайты разрешены в рамках лицензии. Для наведения и стандартных переходов решение тяжеловесно.

[gsap.com/docs/v3/Plugins/ScrollTrigger/](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) · [gsap.com/community/standard-license/](https://gsap.com/community/standard-license/)

## Magic UI

Подборка готовых эффектов и компонентов для демонстрации продукта. В репозитории есть навык для агента.

Выберите один эффект по смыслу. Дайте ИИ проверить исходник, зависимости и план установки до добавления. Сведите цвета, радиусы и шрифты к теме.

Публичный репозиторий MIT, платные материалы проверяйте отдельно. Набор эффектов не заменяет арт-дирекцию. Проверьте нагрузку GPU и запасное статичное состояние.

[github.com/magicuidesign/magicui/blob/6d7d530e4f9db5418b737d4b02a6ef6c868123b6/skills/magic-ui/SKILL.md](https://github.com/magicuidesign/magicui/blob/6d7d530e4f9db5418b737d4b02a6ef6c868123b6/skills/magic-ui/SKILL.md) · [github.com/magicuidesign/magicui](https://github.com/magicuidesign/magicui)

## React Bits

Подборка выразительных текстовых, фоновых и интерактивных эффектов.

Используйте как библиотеку визуальных приёмов для первого экрана, если конкретный эффект помогает понять продукт. Замерьте работу на слабом устройстве.

MIT с дополнительным Commons Clause. Для продажи наборов компонентов и шаблонов изучите ограничения распространения. У отдельных эффектов есть тяжёлые зависимости.

[github.com/DavidHDev/react-bits](https://github.com/DavidHDev/react-bits) · [github.com/DavidHDev/react-bits/blob/main/LICENSE.md](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md)

## Vercel Web Design Guidelines

Второе мнение о коде. Агент по перечню правил находит проблемы форм, клавиатуры, фокуса, типографики и взаимодействия в формате файл и строка.

Попросите проверить только изменённые компоненты и указать, какие замечания подтверждены в браузере. В проверенном SKILL.md правила поставляются локально.

Это ревью моделью. Проверка не гарантирует обнаружение обрезки, неверного порядка слоёв и сломанного API. Полезно вместе с браузерными тестами.

[github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines/SKILL.md](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines/SKILL.md) · [github.com/vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines)

## Vercel React Best Practices

Объясняет агенту, где искать последовательные запросы, лишние загрузки, рендеры и увеличение бандла в React и Next.js.

При задержке откройте профиль и сеть, затем запросите правку одного подтверждённого узкого места. Сравните до и после.

Рекомендации отдельных правил зависят от фреймворка и версии. Массовое добавление мемоизации без измерений не гарантирует ускорения.

[github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices/SKILL.md](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices/SKILL.md)

## React Doctor

Статические проверки React-кода, состояния, эффектов, архитектуры, доступности и потенциальных потерь скорости.

Запустите локально для приложений React. Приоритизируйте проблемы в изменённых файлах и проверьте спорные советы на пользовательском сценарии.

Оценка относится к коду. Успешный прогон не проверяет визуальный баланс и работу API. Проверьте телеметрию и флаги текущей версии.

[github.com/millionco/react-doctor/blob/6477745de287cea9bae6aecf6d8847d280ba5ee3/README.md](https://github.com/millionco/react-doctor/blob/6477745de287cea9bae6aecf6d8847d280ba5ee3/README.md) · [react.doctor/docs](https://react.doctor/docs)

## Web Quality Skills

Рекомендации ИИ по Lighthouse, Core Web Vitals, производительности, доступности и SEO.

После измерений передайте web-quality-audit отчёт, укажите маршрут и тип устройства. Сохраните соседний каталог performance/references, на него ссылаются другие инструкции.

Набор Addy Osmani под MIT. Он сам не запускает полноценный браузерный аудит. Для внутренней CRM не оптимизируйте закрытые страницы под SEO.

[github.com/addyosmani/web-quality-skills/blob/afa8da942115f2961fdbfa80807ea0b232ff6c00/README.md](https://github.com/addyosmani/web-quality-skills/blob/afa8da942115f2961fdbfa80807ea0b232ff6c00/README.md)

## Playwright Test

Воспроизводит действия человека в браузере. Сравнивает скриншоты с утверждёнными эталонами, проверяет текст, фокус и состояния.

Стабилизируйте данные и окружение. Проверьте путь до результата, затем узкие состояния. Эталон утверждает человек. В комплекте сохраняются PNG, полноценное сравнение добавляется через toHaveScreenshot.

Фиксируйте ОС, браузер и шрифты. При сравнении снимков анимации по умолчанию останавливаются. Проверьте движение отдельно. Состояние авторизации храните вне git.

[playwright.dev/docs/test-snapshots](https://playwright.dev/docs/test-snapshots) · [playwright.dev/docs/api/class-pageassertions](https://playwright.dev/docs/api/class-pageassertions) · [playwright.dev/docs/auth](https://playwright.dev/docs/auth)

## axe-core + Playwright

Проверяет доступность после отрисовки. Возвращает код правила, селектор, объяснение и ссылку на исправление.

Запускайте после показа страницы, открытия диалога, ошибки формы, фильтрации. Разберите отдельно violations и incomplete. Проверьте клавиатуру и скринридер вручную.

Нулевая выдача не доказывает соответствие WCAG. В тесте часть правил ограничена тегами WCAG A/AA. Мы вручную заметили неверный уровень заголовка.

[playwright.dev/docs/accessibility-testing](https://playwright.dev/docs/accessibility-testing) · [github.com/dequelabs/axe-core/blob/develop/doc/API.md](https://github.com/dequelabs/axe-core/blob/develop/doc/API.md) · [www.w3.org/TR/WCAG22/](https://www.w3.org/TR/WCAG22/)

## Playwright CLI, MCP и Test Agents

Три способа помочь ИИ пройти сценарий. CLI подходит для коротких действий, MCP для исследования с длительным состоянием, Test Agents для плана и генерации тестов.

Если в среде уже есть браузер, начните с него. Для поддерживаемой версии Playwright команда npx playwright init-agents --loop=codex создаёт настройки агентов. Проверьте изменения.

Не подключайте все три механизма одновременно без причины. При ремонте тестов агенту нельзя убирать проверки или принимать неверный эталон ради успешного запуска.

[github.com/microsoft/playwright-cli/blob/d699ce8a1bab86b75e25caf3c465b821b1ca24a1/README.md](https://github.com/microsoft/playwright-cli/blob/d699ce8a1bab86b75e25caf3c465b821b1ca24a1/README.md) · [github.com/microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) · [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)

## Lighthouse CI

Автоматизирует лабораторные замеры загрузки, доступности и других категорий. Можно сравнивать бюджеты сборок.

Трижды измерьте продакшен-сборку с одинаковыми данными и профилем. Сохраняйте отчёт локально, настройте assert. Для закрытых путей нужна тестовая авторизация через puppeteerScript и проверка целевой страницы.

Показатель Performance меняется от запуска к запуску. Навигационная проверка не измеряет полевой INP. Результат экрана авторизации ничего не говорит о скорости CRM.

[github.com/GoogleChrome/lighthouse-ci/blob/57e41e17dc19fb832a4e43c642cdfca0d30f3899/docs/configuration.md](https://github.com/GoogleChrome/lighthouse-ci/blob/57e41e17dc19fb832a4e43c642cdfca0d30f3899/docs/configuration.md) · [github.com/GoogleChrome/lighthouse-ci/blob/main/docs/getting-started.md](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/getting-started.md)

## Chrome DevTools MCP

Позволяет агенту смотреть сеть, консоль и трассировку проблемного взаимодействия в Chrome.

Воспроизведите медленный фильтр между performance_start_trace и performance_stop_trace. Используйте performance_analyze_insight. Для отдельного профиля рассмотрите --isolated --no-performance-crux --no-usage-statistics.

В проверенном справочнике lighthouse_audit исключает Performance. Подключайте только тестовый браузер с синтетическими данными. У сервера широкая видимость содержимого вкладок.

[github.com/ChromeDevTools/chrome-devtools-mcp/blob/a14ac44b81cbfbdd98be13913bcfa86859a15a2c/README.md](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/a14ac44b81cbfbdd98be13913bcfa86859a15a2c/README.md) · [github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md)

## web-vitals

Получает измерения загрузки, отклика и стабильности у реальных посетителей. Дополняет лабораторные отчёты.

Сравнивайте p75 по мобильным и настольным устройствам отдельно. Для CRM добавьте собственные события до появления результатов фильтра и до подтверждения сохранения.

Понадобятся сбор, хранение и достаточная выборка. Не включайте в метрики реальные имена, значения форм и чувствительные URL. INP не равен времени до бизнес-результата.

[github.com/GoogleChrome/web-vitals](https://github.com/GoogleChrome/web-vitals) · [web.dev/articles/vitals](https://web.dev/articles/vitals)

## Chromatic

Облачное визуальное ревью компонентов и снимков с согласованием изменений в команде.

При большой библиотеке Storybook сравните с локальными скриншотами Playwright. Рассчитайте стоимость с учётом состояний, ширин, браузеров и частоты сборок.

Есть бесплатная квота и платные тарифы. Данные уходят в облако, поэтому применяйте только к разрешённым искусственным примерам. Если достаточно локальной приёмки, пропустите.

[www.chromatic.com/pricing](https://www.chromatic.com/pricing) · [storybook.js.org/docs/writing-tests/visual-testing](https://storybook.js.org/docs/writing-tests/visual-testing)

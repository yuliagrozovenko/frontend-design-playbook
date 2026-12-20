---
name: Север
colors:
  surface: "#F6F7F5"
  foreground: "#142E2F"
  secondary: "#405355"
  primary: "#0B5C48"
  on-primary: "#FFFFFF"
  danger: "#9E2520"
  line: "#6B7878"
typography:
  title:
    fontFamily: system-ui
    fontSize: 1.75rem
  body:
    fontFamily: system-ui
    fontSize: 1rem
rounded:
  field: 6px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
components:
  validation-message:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.danger}"
  divider:
    backgroundColor: "{colors.line}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.field}"
  list:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
---

## Overview

Пример для менеджера продаж. Название компании и следующее действие читаются первыми. Предпочитаем строки с разделителями, у карточки должна быть собственная задача. В рабочих таблицах крупный заголовок можно уменьшить.

## Colors

Акцент выделяет действие. Ошибку объясняем текстом рядом с полем. Цвет статуса дублируем словом. При наведении сохраняем контраст. Фокус должен быть заметен поверх светлой и тёмной поверхности.

## Typography

Системный шрифт с кириллицей. Для сумм используем табличные цифры и выравнивание по правому краю. В узком окне разрешаем перенос названия и вывод суммы на следующей строке.

## Layout

Кратность отступов 4 px. Внутри фильтра 8 px, между строками и группами 16–24 px. Если таблице нужны две оси прокрутки, горизонтальная ограничена областью данных. Сохраняем доступ к заголовкам и первой колонке.

## Components

В карточке сделки одна основная кнопка сохранения. Во время запроса показываем занятость, блокируем повтор и оставляем введённый текст на месте. После закрытия возвращаем фокус. Для фильтра сохраняем высоту панели, число совпадений объявляем через status. Для открытия панели начните со 160 мс и проверьте на устройстве. В reduced motion уберите пространственный сдвиг.

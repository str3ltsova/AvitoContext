# Визуальные правила «Авито Контекст»

## Источник

UI-кит: [Figma — UI-кит КЧДС / Стрельцова](https://www.figma.com/design/aJRY5PZ9tjIQCv9tEAFNBn/%F0%9F%93%9D-UI-%D0%BA%D0%B8%D1%82-%D0%9A%D0%A7%D0%94%D0%A1---%D0%A1%D1%82%D1%80%D0%B5%D0%BB%D1%8C%D1%86%D0%BE%D0%B2%D0%B0?node-id=2418-8391&m=dev) — доступ на просмотр по ссылке.

Макеты: [чат с приглашением Авито Бота](https://www.figma.com/design/aJRY5PZ9tjIQCv9tEAFNBn/%F0%9F%93%9D-UI-%D0%BA%D0%B8%D1%82-%D0%9A%D0%A7%D0%94%D0%A1---%D0%A1%D1%82%D1%80%D0%B5%D0%BB%D1%8C%D1%86%D0%BE%D0%B2%D0%B0?node-id=2075-23669&m=dev), [пояснение подключения](https://www.figma.com/design/aJRY5PZ9tjIQCv9tEAFNBn/%F0%9F%93%9D-UI-%D0%BA%D0%B8%D1%82-%D0%9A%D0%A7%D0%94%D0%A1---%D0%A1%D1%82%D1%80%D0%B5%D0%BB%D1%8C%D1%86%D0%BE%D0%B2%D0%B0?node-id=2090-7771&m=dev), [список аренд](https://www.figma.com/design/aJRY5PZ9tjIQCv9tEAFNBn/%F0%9F%93%9D-UI-%D0%BA%D0%B8%D1%82-%D0%9A%D0%A7%D0%94%D0%A1---%D0%A1%D1%82%D1%80%D0%B5%D0%BB%D1%8C%D1%86%D0%BE%D0%B2%D0%B0?node-id=2075-21024&m=dev), [нижняя панель](https://www.figma.com/design/aJRY5PZ9tjIQCv9tEAFNBn/%F0%9F%93%9D-UI-%D0%BA%D0%B8%D1%82-%D0%9A%D0%A7%D0%94%D0%A1---%D0%A1%D1%82%D1%80%D0%B5%D0%BB%D1%8C%D1%86%D0%BE%D0%B2%D0%B0?node-id=2075-21025&m=dev).

Токены перенесены из коллекции переменных «AvitoContext / semantic» в блок `@theme` файла `app/globals.css` (Tailwind v4). В компонентах используются только классы этих токенов.

### Расхождения с UI-китом и почему они допустимы

- **Шрифт.** В `@theme` заведены отдельные `--font-body`, `--font-heading` и `--font-button` с семействами ABC RUS Schengen A Cyrillic Trial из UI-кита. Файл шрифта недоступен, поэтому браузер переходит на Arial и `sans-serif`; ширина строк может отличаться на несколько пикселей. Размеры, интерлиньяж, начертания и трекинг взяты из UI-кита.
- **Имена цветовых токенов.** `--color-on-primary` — это `text/on-accent` из UI-кита, `--color-ink` — `text/primary`, `--color-line` — `bg/surface`. Имена оставлены совместимыми с уже собранными экранами, значения совпадают с UI-китом.
- **Тени.** В UI-ките тени не вынесены в переменные. `--shadow-card` — локальная тень обзорных карточек; `--shadow-listing` повторяет `drop-shadow` карточки объявления из макета чата (`0 15px 7.25px rgba(0, 0, 0, 0.1)`).
- **Анимация.** Появление сообщений и кнопок не описано в UI-ките. `--animate-rise` и `--animate-fade` — локальные токены движения; при `prefers-reduced-motion: reduce` анимация отключается.
- **Экранный отступ.** В макете чата боковые поля равны 18 px, но в шкале `space/*` такого шага нет. Для него заведён отдельный токен `--spacing-gutter`, чтобы не писать `px-[18px]` в компонентах.

## Токены

### Цвета

| Токен | Значение | Стиль в UI-ките |
| --- | --- | --- |
| `--color-primary` | `#141414` | `action/primary/default` |
| `--color-primary-pressed` | `#525252` | `action/primary/pressed` |
| `--color-on-primary` | `#F2F1F0` | `text/on-accent` |
| `--color-brand` | `#335DE9` | `brand/default` |
| `--color-brand-pressed` | `#244AC7` | `brand/pressed` |
| `--color-secondary` | `#646D75` | `text/secondary` |
| `--color-text-support` | `#64717D` | `text/text-support` |
| `--color-secondary-action` | `#E7EFFF` | `action/secondary/default` |
| `--color-secondary-action-pressed` | `#B7CBFD` | `action/secondary/pressed` |
| `--color-surface` | `#F2F1F0` | `bg/surface` |
| `--color-canvas` | `#FFFFFF` | `bg/screen` |
| `--color-ink` | `#262626` | `text/primary` |
| `--color-disabled-text` | `#757575` | `text/disabled` |
| `--color-line` | `#F2F1F0` | `bg/surface` (разделитель) |
| `--color-success` | `#166536` | `text/success` |
| `--color-success-bg` | `#F2FFF6` | `bg/success` |
| `--color-warning` | `#FF8D1B` | `text/warning` |
| `--color-warning-bg` | `#FFF5EA` | `bg/warning` |
| `--color-danger` | `#E84B4B` | `text/error` |
| `--color-danger-bg` | `#FFF6F6` | `bg/error` |
| `--color-disabled-bg` | `#ECECEC` | `bg/disabled` |
| `--color-accent-green` | `#43BF00` | `accent/green` |
| `--color-accent-green-subtle` | `#EAFCCF` | `accent/green-subtle` |
| `--color-accent-red` | `#FF4053` | `accent/red` |
| `--color-accent-red-subtle` | `#FFEDEE` | `accent/red-subtle` |
| `--color-accent-purple` | `#965EEB` | `accent/purple` |
| `--color-accent-purple-subtle` | `#F3EDFE` | `accent/purple-subtle` |
| `--color-hero-cyan` | `#32BDF9` | локальный цвет градиента иллюстрации из Figma |
| `--color-hero-teal` | `#52FFD1` | локальный цвет градиента иллюстрации из Figma |
| `--color-hero-green` | `#52E402` | локальный цвет градиента иллюстрации из Figma |

### Типографика

| Токен | Значение | Стиль в UI-ките |
| --- | --- | --- |
| `--text-caption-small` | `8px / 12px` | `caption-s` |
| `--text-caption` | `12px / 16px` | `caption` |
| `--text-button-small` | `12px / 20px` | `button-s` |
| `--text-body` | `14px / 16px` | `body` |
| `--text-button` | `16px / 20px` | `button` |
| `--text-heading-small` | `16px / 24px` | `heading-s` |
| `--text-title` | `16px / 24px` | `heading-s` (алиас) |
| `--text-heading-large` | `28px / 32px` | `heading-l` |
| `--text-display` | `28px / 32px` | `heading-l` (алиас) |
| `--tracking-ui` | `-0.01em` | трекинг `-1` во всех стилях |
| `--font-body` | `ABC RUS Schengen A Cyrillic Trial`, Arial fallback | `type/family/body` |
| `--font-heading` | `ABC RUS Schengen A Cyrillic Trial Book`, Arial fallback | `type/family/heading` |
| `--font-button` | `ABC RUS Schengen A Cyrillic Trial Book`, Arial fallback | `type/family/button` |

### Отступы

| Токен | Значение | Стиль в UI-ките |
| --- | --- | --- |
| `--spacing-1` | `4px` | `space/4` |
| `--spacing-2` | `8px` | `space/8` |
| `--spacing-3` | `12px` | `space/12` |
| `--spacing-4` | `16px` | `space/16` |
| `--spacing-5` | `20px` | `space/20` |
| `--spacing-6` | `24px` | `space/24` |
| `--spacing-8` | `32px` | `space/32` |
| `--spacing-gutter` | `18px` | боковое поле экрана в макете чата, отдельной переменной в UI-ките нет |

### Радиусы и тени

| Токен | Значение | Стиль в UI-ките |
| --- | --- | --- |
| `--radius-control` | `12px` | `radius/12` |
| `--radius-card` | `12px` | `radius/12` |
| `--radius-sheet` | `16px` | `radius/16` |
| `--radius-button` | `16px` | `radius/16`, `radius/button` |
| `--radius-large` | `24px` | `radius/24` |
| `--radius-pill` | `100px` | `radius/100` |
| `--radius-hero-oval` | `51px` | локальная форма градиентного овала из Figma |
| `--shadow-hero-inset` | `inset 0 4px 13.6px rgb(255 255 255 / 0.3)` | локальная тень цветных элементов иллюстрации |
| `--shadow-card` | `0 4px 16px rgb(38 38 38 / 0.06)` | локальная, в UI-ките нет |
| `--shadow-listing` | `0 15px 7.25px rgb(0 0 0 / 0.1)` | `drop-shadow` карточки объявления |

## Правила

1. Собирать мобильную композицию из макета 402 × 874: шапка с системной строкой, карточка объявления, переписка, сообщение Авито Бота, основное действие и поле ввода.
2. Использовать чёрный `primary` для основного CTA, мягкий зелёный `accent-green-subtle` для сообщения бота, `secondary-action` для исходящих сообщений, `surface` для входящих.
3. Задавать цвета, размеры текста, радиусы и тени только токенами из `@theme`; в разметке — классы `bg-primary`, `text-body`, `rounded-sheet`, `shadow-listing`.
4. Брать отступы только из шкалы `4 / 8 / 12 / 16 / 20 / 24 / 32 px` и экранного `gutter` `18 px`; не вводить другие промежуточные значения.
5. Держать одну основную кнопку на экран. Второстепенное действие — текстовая кнопка или ссылка.
6. Делать интерактивные элементы только `button` или `a`; у кнопок без перехода должен быть видимый фокус и состояние нажатия.
7. На телефоне занимать доступную ширину без масштабирования изображения. На планшете и компьютере перестраивать содержимое в более широкую рабочую область: увеличивать ширину контентных секций, а обзор сделки и пояснение сервиса раскладывать по колонкам на широких экранах. Сохранять комфортную максимальную ширину строк и не допускать горизонтальной прокрутки.
8. Включать каждое состояние параметром адреса `?state=loading|empty|error|success`; в пустом состоянии и ошибке давать конкретное следующее действие.
9. Появление сообщений и кнопок анимировать последовательно; при `prefers-reduced-motion: reduce` отключать движение.
10. Использовать только вымышленные демонстрационные данные из макета; не подставлять реальные имена, телефоны и адреса.

## Ручная правка

Для демонстрации ручной правки отступ между сообщениями в переписке был увеличен с 12 до 16 px (`gap-3` → `gap-4`). Эту правку выполнил агент, хотя коммит оказался записан с учётной записью студента. Поэтому она не подтверждает требование задания о самостоятельном изменении студентом; студенту нужно внести свою отдельную ручную правку главного экрана и отдельный коммит. Изменение использует существующий шаг `space/16` и не меняет токены.

## Запреты

- Не писать в компонентах HEX/RGB-цвета, `text-[15px]`, `bg-[#...]`, `rounded-[...]`, `shadow-[...]` и другие произвольные значения цвета, размера текста, радиуса или тени.
- Не использовать стандартную палитру Tailwind (`bg-zinc-100`, `text-gray-500`) и стандартные `text-sm`, `rounded-lg`, `shadow-md`, если для категории уже заведён свой токен.
- Не добавлять новые цвета, радиусы и тени без обновления `@theme` и этой таблицы.
- Не использовать зелёный для ошибок и не делать основной CTA синим.
- Не использовать реальные персональные данные: имена, телефоны, email, номера документов и точные адреса. Демонстрационные данные из макета считаются вымышленными.
- Не делать интерактивный элемент из `div` с `onClick`; использовать `button` или `a`.
- Не менять стили готовых экранов без одновременного обновления этого документа или токенов.
- Не обрезать текст переписки без многоточия и не допускать горизонтальной прокрутки на 375, 768 и 1440 px.

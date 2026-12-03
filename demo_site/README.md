# VOID STUDIO — Экспериментальный демо-лендинг

Демо-сайт цифровой студии в стиле Awwwards: тёмный неон, генеративный canvas-фон, сплит-типографика, кастомный курсор, smooth scroll и параллакс. Собрано на чистом HTML/CSS/JS без фреймворков.

## Структура

```
demo_site/
├── index.html
├── css/
│   ├── style.css
│   ├── animations.css
│   └── responsive.css
├── js/
│   ├── main.js
│   ├── animations.js
│   ├── interactions.js
│   └── utils.js
├── assets/
│   └── svg/
│       └── favicon.svg
├── README.md
├── .gitignore
└── LICENSE
```

## Установка

1. Клонируйте репозиторий:
   ```bash
   git clone https://github.com/ff569/-.git
   cd demo_site
   ```
2. Откройте `index.html` в браузере или используйте любой локальный сервер (например, Live Server в VS Code).

## Деплой на GitHub Pages

1. Убедитесь, что файлы находятся в ветке `main`.
2. В настройках репозитория GitHub → **Settings → Pages**:
   - Build and deployment → Source: **Deploy from a branch**
   - Branch: **main**, folder: `/ (root)` (или `/demo_site`, если сайт в подпапке).
3. Нажмите **Save**. Сайт будет доступен по адресу репозитория.

## Кастомизация

### Цвета
Откройте `css/style.css` и измените переменные в `:root`:
- `--primary` — основной неон (циан)
- `--accent` — цвет CTA (розовый)
- `--bg` — фон сайта

### Шрифты
В `index.html` замените ссылку на Google Fonts и обновите переменные `--font-head`, `--font-body` в `css/style.css`.

### Тексты
Все тексты собраны в `index.html`. Редактируйте напрямую в HTML.

## Wow-эффекты

- Прелоадер с прогресс-баром
- Split-text анимация заголовка
- Scroll-reveal со stagger
- Параллакс (фоны и текст)
- Кастомный курсор + магнитные кнопки
- Генеративный canvas-фон (десктоп)
- Бегущая строка (marquee)
- Smooth scroll через Lenis

## Доступность и производительность

- `prefers-reduced-motion` отключает сложные анимации
- Passive слушатели событий, rAF
- Фокус-стили, ARIA-разметка, контраст WCAG AA
- На мобильном отключены тяжёлые эффекты (canvas, курсор)

## QA-чеклист

- [ ] Chrome, Safari, Firefox, Edge (десктоп + мобиль)
- [ ] iOS Safari (safe-area, тач-таргеты)
- [ ] Lighthouse ≥ 90 (Performance, Accessibility)
- [ ] Анимации отключаются при `prefers-reduced-motion`
- [ ] Все ссылки имеют ARIA-метки

## Идеи расширения

- Многостраничность (каждый проект — отдельная страница)
- CMS ( headless WordPress / Sanity / Strapi )
- Форма обратной связи (Formspree / Netlify Forms)
- Аналитика (Google Analytics / Yandex.Metrica / Plausible)
- Тёмная/светлая тема
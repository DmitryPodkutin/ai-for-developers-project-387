# AGENTS.md

Учебный проект Хекслета «Календарь звонков» — сервис бронирования времени (упрощённый Cal.com). Стек: Fastify + TypeScript (backend), Vite + React 19 + TypeScript + Mantine (frontend). Спецификация приложения — `docs/app-plan.md`.

Это продолжение первого проекта (`ai-for-developers-project-386`): приложение перенесено оттуда. Исходная спецификация: https://github.com/DmitryPodkutin/ai-for-developers-project-386/blob/main/docs/app-plan.md, решения первого проекта: https://github.com/DmitryPodkutin/ai-for-developers-project-386/tree/main/docs/adr (копии лежат в `docs/app-plan.md` и `docs/adr/`).

## Команды (mise)

- `mise run install` — установить зависимости backend и frontend.
- `mise daemons start|stop|status|logs` — dev-серверы: backend `:3000`, frontend `:5173`.
- `mise run dev:backend` / `mise run dev:frontend` — запуск вручную.
- `mise run build` — сборка обоих приложений.
- `mise run check` — **все проверки** (oxlint, tsc, vitest, Playwright e2e, jactionlint, typos). Обязательна перед завершением любой задачи; CI запускает ту же команду.

Отдельные проверки: `check:lint`, `check:types`, `check:test`, `check:e2e`, `check:repo`.
- `mise run e2e:browsers` — установить браузеры Playwright (нужен один раз, повторный запуск — no-op).

## Устройство

- `backend/` — Fastify-приложение; `src/app.ts` собирает инстанс (для тестов через `app.inject`), `src/server.ts` запускает сервер. Health: `GET /api/health`.
- `frontend/` — Vite + React + Mantine; `/api` проксируется на backend в dev-режиме.
- `e2e/` — Playwright e2e-тесты на настоящем приложении: `check:e2e` сначала собирает (`build`), затем Playwright webServer поднимает backend (`node backend/dist/server.js`, :3000) и frontend (`vite preview`, :4173). Подмены ответов API нет.
- `mise.toml` — версии инструментов, задачи, daemons. `hk.pkl` — git-хуки (pre-commit = `mise run check` + typos).
- Спецификация API будет в TypeSpec: контракт → OpenAPI → SDK для фронтенда (обязательная часть проекта).

## Порядок работы над фичей

Каждая фича проходит один и тот же цикл. Не пропускать шаги и не подменять их своим порядком.

1. **Разговор — `/grill-with-docs`.** Интервью по задаче: агент задаёт вопросы и спорит с ответами. Макеты страниц — в `../makets` (список экранов в `docs/app-plan.md`, раздел «Макеты»). Решения по другим функциям не принимать заранее, а записывать вопросами для следующей карты.
2. **Документы предметной области** появляются по ходу разговора: словарь в `GLOSSARY.md`, решения в `docs/adr/`. Проверить, что оба обновлены, до перехода к коду.
3. **Реализация — `/implement`.** Скилл берёт результат разговора, пишет код вместе с тестами (TDD), коммитит, затем запускает `code-review` и коммитит исправления поверх. Агент сам этот скилл вызвать не может (`disable-model-invocation`): после шага 2 остановиться и попросить пользователя запустить `/implement`. Отдельного шага под тесты нет, они пишутся вместе с кодом.
4. **Проверка:** `mise run check` зелёный локально и прогон GitHub Actions зелёный.

### Когда создаются Issues

Базовый цикл выше обходится без Issues: для небольшой задачи (например, главная страница) `/implement` берёт результат разговора напрямую. Issues в GitHub создают отдельные скиллы, и пользователь вызывает их сам (`disable-model-invocation`):

- **`/wayfinder`** — для работы, которая не помещается в одну сессию агента (например, бронирование). Создаёт карту (issue с меткой `wayfinder:map`) и дочерние тикеты-решения (`wayfinder:research|prototype|grilling|task`). Тикеты решаются по одному за сессию; их решения закрывают туман до реализации. Triage-метки (`ready-for-agent`) на них не ставятся.
- **`/to-tickets`** — режет готовый план или разговор на вертикальные тикеты (`gh issue create`, метка `ready-for-agent`, зависимости через native blocking). После этого `/implement <тикет>` берёт тикет из трекера.

Типичная последовательность для крупной фичи: `/wayfinder` (карта) → `/grill-with-docs` по тикетам-решениям → `/to-tickets` → `/implement` по каждому тикету. Агент сам Issues не создаёт, пока пользователь не вызвал нужный скилл. Перед первым `gh issue create` проверить репозиторий: `gh repo view --json nameWithOwner`.

Правила цикла:
- Не начинать писать код, пока пользователь не вызвал `/implement`; не придумывать собственный порядок работы.
- Названия в коде, тестах и документах берутся из `GLOSSARY.md`. Если нужного слова нет, добавить его в разговоре, а не вводить синоним.
- Коммитить только в рамках `/implement` или по явной просьбе пользователя.

## Правила

- **Коммиты — Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:` и т. д.); проверяется хуком commit-msg.
- **Коммит реализации ссылается на тикет**, который он закрывает: `feat: запись на свободный слот (#12)`. GitHub превращает номер в ссылку — по истории видно, какой коммит какую задачу делал.
- Никогда не добавлять атрибуции ИИ-ассистентов в коммиты и PR (`Co-Authored-By: ...`, `Generated with ...`).
- `.github/workflows/hexlet-check.yml` генерируется Хекслетом: не удалять, не переименовывать, не редактировать.
- Не коммитить: `node_modules/`, `dist/`, `backend/dist/`, `PLAN.md` (личный черновик).
- Сгенерированные файлы не править руками — только регенерировать (`mise run contract:generate`). Генерируемые пути: `contract/openapi/` (OpenAPI из TypeSpec) и `frontend/src/api/` (клиентский SDK). CI повторяет генерацию и падает при расхождении.

## Agent skills

### Issue tracker

Issues отслеживаются в GitHub Issues через `gh` CLI. Репозиторий-трекер: `DmitryPodkutin/ai-for-developers-project-387` (https://github.com/DmitryPodkutin/ai-for-developers-project-387/issues); issues первого проекта остались в `DmitryPodkutin/ai-for-developers-project-386`. См. `docs/agents/issue-tracker.md`.

### Triage labels

Стандартные triage-метки: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. См. `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` в корне + `docs/adr/`. См. `docs/agents/domain.md`.

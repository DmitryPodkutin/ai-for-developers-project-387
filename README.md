# Календарь звонков (продолжение)


[![hexlet-check](https://github.com/DmitryPodkutin/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/DmitryPodkutin/ai-for-developers-project-387/actions)

Интегрируйте работу агентов в GitHub проект

Приложение перенесено из первого проекта [ai-for-developers-project-386](https://github.com/DmitryPodkutin/ai-for-developers-project-386). Исходная спецификация: [docs/app-plan.md](https://github.com/DmitryPodkutin/ai-for-developers-project-386/blob/main/docs/app-plan.md), решения первого проекта: [docs/adr](https://github.com/DmitryPodkutin/ai-for-developers-project-386/tree/main/docs/adr).

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Стек

- Backend: Fastify + TypeScript (Node.js 26)
- Frontend: Vite + React 19 + TypeScript + Mantine
- Тесты: Vitest; линтеры: Oxlint + tsc; окружение: mise + hk

## Установка

Требуется [mise](https://mise.jdx.dev). Версии инструментов зафиксированы в `mise.toml`.

```bash
git clone https://github.com/DmitryPodkutin/ai-for-developers-project-387.git
cd ai-for-developers-project-387
mise install        # инструменты (node, hk, typos и т.д.)
mise run install    # зависимости backend и frontend
```

## Сценарий использования

1. Владелец создаёт тип встречи: название, описание, длительность. Например, «Звонок знакомства», «Познакомимся и обсудим ваши задачи», 30 минут.
2. Гость заходит без регистрации и выбирает тип встречи.
3. Гость открывает календарь на ближайшие 14 дней и видит только свободные слоты.
4. Гость записывается на свободный слот — длительность слота равна длительности выбранного типа встречи, одно и то же время нельзя занять дважды даже разными типами встреч.
5. Запись появляется в списке предстоящих встреч владельца.

## Использование

```bash
mise daemons start       # поднять backend (:3000) и frontend (:5173)
mise daemons stop        # остановить
# или вручную:
mise run dev:backend     # backend на http://localhost:3000
mise run dev:frontend    # frontend на http://localhost:5173

mise run check           # все проверки: линтеры, типы, тесты
```

Проверка здоровья бекенда: `curl http://localhost:3000/api/health` → `{"status":"ok"}`.

## Хранение данных

Данные (типы встреч и брони) хранятся **в памяти процесса** и сбрасываются при каждом перезапуске сервера — и локально, и в контейнере, и на Render. Это учебный проект без базы данных: перезапустили backend — календарь чистый, остались только стартовые типы встреч из seed-данных.

## Docker

В корне репозитория лежит `Dockerfile` (многоступенчатая сборка: фронтенд и бекенд собираются, бекенд раздаёт собранный фронтенд как статику). Приложение стартует в контейнере без внешних зависимостей и слушает порт из переменной окружения `PORT` (по умолчанию 3000):

```bash
docker build -t calendar-calls .
docker run --rm -p 8080:8080 -e PORT=8080 calendar-calls
# приложение на http://localhost:8080
```

## Деплой

Приложение опубликовано на Render (бесплатный тариф, Docker-образ из репозитория, запуск по `PORT`):

- Работающее приложение (развёрнуто в первом проекте): https://ai-for-developers-project-386-10h2.onrender.com

Бесплатный сервис Render засыпает после 15 минут без запросов, поэтому первый запрос после паузы отвечает дольше обычного.

### Управление деплоем через Render API

Render MCP (`https://mcp.render.com/mcp`) с opencode несовместим: его OAuth-сервер не поддерживает dynamic client registration, поэтому подключение падает. Вместо MCP используется REST API Render с API-ключом:

1. Создай ключ в Render: Account Settings → API Keys.
2. Сохрани его локально вне Git: `printf '%s' 'rnd_...' > ~/.render-api-key && chmod 600 ~/.render-api-key`.
3. Агент вызывает `curl https://api.render.com/v1/...` с заголовком `Authorization: Bearer $(cat ~/.render-api-key)` — так он создаёт сервисы, следит за сборкой и деплоем.


## Воркфлоу OpenCode-агента

Воркфлоу [`.github/workflows/opencode.yml`](.github/workflows/opencode.yml) позволяет вызвать агента OpenCode прямо из комментариев к issue.

### Как вызвать

Напиши комментарий к issue, начинающийся с `/oc`:

```
/oc Изучи docs/app-plan.md и ответь, какие экраны ещё не реализованы
```

Текст после `/oc` становится промптом агента. Ответ агента публикуется комментарием в том же issue.

### Права и ограничения

- Запускается только от имени **владельца репозитория** (фильтр `author_association == 'OWNER'` и совпадение логина комментатора с владельцем). Комментарии других пользователей игнорируются.
- Воркфлоу запускается на событие `issue_comment` (создание комментария) с таймаутом 15 минут.
- `permissions: {}` — у воркфлоу нет прав на уровне воркфлоу; секреты передаются только в конкретные шаги.
- Параллельные запуски по одному issue не отменяют друг друга (`concurrency` с `cancel-in-progress: false`).
- Агент по умолчанию работает в режиме чтения и анализа: коммитит и создаёт PR только по явной просьбе в промпте.

### Секреты

- `AGENT_GITHUB_TOKEN` — токен GitHub для агента и публикации ответа в issue (`gh issue comment`).
- `OPENCODE_API_KEY` — ключ API OpenCode для запуска агента.

### Модель

Агент запускается командой `opencode run --model veai/dedicated/veai-enterprise`.

## Авторевью pull request

Воркфлоу [`.github/workflows/pr-review.yml`](.github/workflows/pr-review.yml) на каждое событие `pull_request` (открытие, новые коммиты, переоткрытие) запускает независимого агента-ревьюера.

- Ревьюер получает критерии из [`REVIEW.md`](REVIEW.md) и промпт, читает описание PR (спецификацию, тикеты, согласование человеком), diff и результаты CI — только в режиме чтения.
- Права агента ограничены через `OPENCODE_CONFIG_CONTENT`: правки запрещены (`edit: deny`), в оболочке разрешены только команды чтения (`gh pr view/diff/checks`, `gh issue view`, `gh run view`, `gh api`, `git diff/log/show/status`). Составные команды с конвейерами ревьюеру не задаются — права проверяются по частям.
- Тайм-аут задания — 20 минут; `concurrency` с `cancel-in-progress: true` отменяет устаревшее ревью того же PR.
- Ревью запускается только для PR из веток этого репозитория от владельца: PR из fork секретов модели не получают.
- Ревью оставляет замечания комментарием в PR, но не правит код: между замечанием и правкой всегда есть команда человека (`/oc` в PR).

### Предел запусков агента на PR

Для каждого PR агент может быть запущен не более `MAX_RUNS` (3) раз — считаются и авторевью, и ответы на комментарии с `/oc` (общие в обсуждении и построчные в diff), а также отмены, таймауты и Re-run (`run_attempts`). Счётчик — история запусков Actions, которую токен агента переписать не может; считает его отдельный шаг с `GITHUB_TOKEN` и правом `actions: read` **до вызова модели**. Новый PR получает новый бюджет.

После исчерпания бюджета агент не вызывается, а в PR публикуется отчёт: причина `limit_exhausted`, последний head SHA и ссылка на логи со статусом «нужен человек». Другие причины остановки: `timeout`, `infra` (сбой подготовки инструмента или отсутствие ключа), `agent_failed`.

### Комментарии в PR

Общий комментарий в обсуждении и комментарий к строке в diff (`pull_request_review_comment`) обрабатывает `opencode.yml`: построчному комментарию агенту передаются файл, строка и окружающий diff. Правки по просьбе человека агент вносит в ту же ветку PR.

### Проверка работающей версии

[`check.yml`](.github/workflows/check.yml) на PR проверяет точный head SHA автора (не merge-коммит) и публикует артефакт `browser-check-<SHA>` с результатами и трассами Playwright. Человек перед мержем сверяет SHA артефакта с текущим head PR.

## Шаблон PR

В [`REVIEW.md`](REVIEW.md) записаны критерии ревью календаря. Шаблон [`.github/pull_request_template.md`](.github/pull_request_template.md) требует указать связи (обращение, спецификацию, тикеты, согласование), результаты проверок с SHA, оценку риска по последствиям ошибки и способ отката.

## Демонстрация

Запись asciinema — установка, проверки (`mise run check`), запуск dev-сервера и бронирование слота через API:

[![asciicast](https://asciinema.org/a/hlVtQaOoyyCkuR48.svg)](https://asciinema.org/a/hlVtQaOoyyCkuR48)

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.

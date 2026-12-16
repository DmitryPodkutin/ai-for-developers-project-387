# Changelog

## [1.4.0](https://github.com/DmitryPodkutin/ai-for-developers-project-387/compare/frontend-v1.3.0...frontend-v1.4.0) (2026-12-16)


### Features

* отмена гостьевой записи по Ссылке на Встречу ([#16](https://github.com/DmitryPodkutin/ai-for-developers-project-387/issues/16)) ([20b0b76](https://github.com/DmitryPodkutin/ai-for-developers-project-387/commit/20b0b763143722314a6e1fe09581b0bd9e588e31))

## [1.3.0](https://github.com/DmitryPodkutin/ai-for-developers-project-387/compare/frontend-v1.2.0...frontend-v1.3.0) (2026-12-16)


### Features

* тема разговора рядом с выбранным слотом ([#4](https://github.com/DmitryPodkutin/ai-for-developers-project-387/issues/4)) ([9ccbf5a](https://github.com/DmitryPodkutin/ai-for-developers-project-387/commit/9ccbf5a7a7f008cd9922c209d48148258e0fcfa4))
* тема разговора рядом с выбранным слотом ([#4](https://github.com/DmitryPodkutin/ai-for-developers-project-387/issues/4)) ([8295144](https://github.com/DmitryPodkutin/ai-for-developers-project-387/commit/8295144a9da442b8dce1c1dfb1e7aa4ad19d6834))

## [1.2.0](https://github.com/DmitryPodkutin/ai-for-developers-project-387/compare/frontend-v1.1.0...frontend-v1.2.0) (2026-12-16)


### Features

* перенос приложения «Календарь звонков» из первого проекта ([a2aceb1](https://github.com/DmitryPodkutin/ai-for-developers-project-387/commit/a2aceb131b2e1ca63ddde647e2302bc2fceda3f1))

## [1.1.0](https://github.com/DmitryPodkutin/ai-for-developers-project-386/compare/frontend-v1.0.0...frontend-v1.1.0) (2026-12-13)


### Features

* e2e-сценарий гостя, проверка генерации в CI и правила AGENTS.md ([1e16970](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/1e1697087508ab2e40158d32b08c1aec41238d4e))

## 1.0.0 (2026-12-13)


### Features

* бронирование звонков — контракт, API, UI и проверки ([4cf73dd](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/4cf73ddb5a98722be194c44161705ed44975ca5e))
* главная страница с роутингом, шапкой и заглушками /book и /events ([db3fdd2](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/db3fdd2a322ca1f7d012c16b3e3ad3d8dc9e160a))
* доработка презентации видов брони для гостя ([93fa792](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/93fa7923e2e0eae234dd36a086d1a0c5a24e4193))
* календарь свободных слотов на странице записи ([0f904c1](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/0f904c1a3805ef3367120c7650813ee1c2e6e1b4))
* каркас приложения с проверками (Fastify, Vite+React+Mantine, mise, hk, CI) ([55a2e22](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/55a2e22c9138b68f2fcd4f15459ac06f16dd9a8f))
* контракт — /api/health и 201 при создании типа встречи ([2e3b15f](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/2e3b15f7608363623c9182844642f0886a16aba6))
* контракт CRUD типов встреч (создание, изменение, удаление) ([7991c33](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/7991c33fcc541f0c72840ce3251378ac364cc4e7))
* контракт TypeSpec с генерацией OpenAPI и клиентского SDK ([60ab1b2](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/60ab1b25154b9a1ceeda4acba1a574a3eef50b5d))
* контракт бронирования — POST /api/event-types/{id}/bookings ([5fc771e](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/5fc771e1443d9e8ad0ed985fb4a53877585313f1))
* контракт доступности слотов по типу встречи ([d075d0d](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/d075d0d0d1922f2e4e58591e3c1a849dff1b820e))
* проверка ответов API против OpenAPI-схем контракта в тестах ([f844b55](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/f844b55f03cc6f3526fa13c34144973301807645))
* страница админки для управления типами встреч ([441e2d7](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/441e2d7f7352791b3df735666ac07f0b153278de))
* страница записи показывает типы встреч из API через сгенерированный SDK ([23d9896](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/23d98964619c8b4ee3d5c37ae523ba40df4a686b))
* страница предстоящих событий — список встреч владельца ([56020af](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/56020af9fe5af5b398b53f2fd2460b68360435e0))
* форма подтверждения и экран успеха брони на странице записи ([5aa9a3d](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/5aa9a3d241b6e946d0d560ba0f645cecf8751b8a))


### Bug Fixes

* шапка и заголовок главной не ломаются на узком экране ([6165c5d](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/6165c5d440097cfaabcc311c6f59cac2f0b35e6c))

# Changelog

## [0.3.0](https://github.com/DmitryPodkutin/ai-for-developers-project-387/compare/backend-v0.2.0...backend-v0.3.0) (2026-12-16)


### Features

* перенос приложения «Календарь звонков» из первого проекта ([a2aceb1](https://github.com/DmitryPodkutin/ai-for-developers-project-387/commit/a2aceb131b2e1ca63ddde647e2302bc2fceda3f1))

## [0.2.0](https://github.com/DmitryPodkutin/ai-for-developers-project-386/compare/backend-v0.1.0...backend-v0.2.0) (2026-12-13)


### Features

* CRUD типов встреч в бекенде по контракту ([a59a638](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/a59a63822d3abccdf6c6d4c0c75463fc3def042d))
* бронирование звонков — контракт, API, UI и проверки ([4cf73dd](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/4cf73ddb5a98722be194c44161705ed44975ca5e))
* бронирование слота — атомарное создание встречи с проверкой конфликтов ([9832809](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/98328094e209bce1ef3d1b727d37663210215f42))
* каркас приложения с проверками (Fastify, Vite+React+Mantine, mise, hk, CI) ([55a2e22](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/55a2e22c9138b68f2fcd4f15459ac06f16dd9a8f))
* контракт — /api/health и 201 при создании типа встречи ([2e3b15f](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/2e3b15f7608363623c9182844642f0886a16aba6))
* проверка ответов API против OpenAPI-схем контракта в тестах ([f844b55](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/f844b55f03cc6f3526fa13c34144973301807645))
* список предстоящих встреч — GET /api/meetings по контракту ([7c05b6b](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/7c05b6bc25f00124235623bd1de4846c3a54de01))
* эндпоинт доступности слотов по правилам окна записи ([9730aa5](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/9730aa56585b9772d622861c885addb963452a29))
* эндпоинт списка типов встреч по контракту ([87f5873](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/87f5873174f01311b4dc3be3237829964cdd342f))


### Bug Fixes

* валидация слота брони по правилам доступности без учёта занятости ([646632b](https://github.com/DmitryPodkutin/ai-for-developers-project-386/commit/646632bb6bdaa3c4160dbb00e212995f00d01386))

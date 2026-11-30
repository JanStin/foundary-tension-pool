# Пул Напряжения

Модуль для Foundry VTT 14. Реализованы два режима пула, сохранение мира, публичный чат и виджет. Версия 0.1.0; оставшиеся проверки — в [задачах](docs/tasks.md).

Мастер добавляет d6 в общий пул мира. Единица на любом кубике при проверке вызывает осложнение. Поддерживаются проверка после каждого добавления и проверка при заполнении пула. Полные правила приведены в [требованиях](docs/requirements.md).

## Разработка

Требуется Node.js 22.12 или новее.

```sh
npm ci
npm run typecheck
npm test
npm run build
```

В PowerShell с запрещёнными сценариями используйте `npm.cmd`. Команда `npm run dev` пересобирает модуль при изменениях. Доступны `test:watch`, `test:ui`, `test:coverage`.

После сборки скопируйте `module.json`, `scripts/` и `styles/` в каталог данных Foundry `Data/modules/foundary-tension-pool/`. Включите модуль и перезагрузите клиент. Активный мастер запускает пул из инструментов «Заметки журналов». До запуска виджет скрыт. Все E2E выполняет пользователь по [сценариям](docs/manual-testing.md).

## Документация

- [Требования и соответствие исходному ТЗ](docs/requirements.md)
- [Архитектура](docs/architecture.md)
- [Управление и права](docs/controls.md)
- [План работ](docs/tasks.md)
- [Открытые вопросы](docs/open-questions.md)
- [История подтверждённых изменений](CHANGELOG.md)

## Релиз

Версия **0.1.0**. [История изменений](CHANGELOG.md). Для установки в Foundry используйте манифест: https://github.com/JanStin/foundary-tension-pool/releases/latest/download/module.json

После проверки пользователем перенесите выполненные задачи в CHANGELOG. Согласуйте версии в package.json и module.json, обновите lock-файл. Тег `vX.Y.Z` запускает проверки и публикацию `module.zip` и `module.json`.

Формат манифеста основан на [официальной документации Foundry](https://foundryvtt.com/article/module-development/).


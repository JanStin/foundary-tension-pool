# Project: Foundry VTT Tension Module

## Goal
Модуль для Foundry VTT 14, который реализует механику «Пула Напряжения» (Tension Pool)
Репозиторий: https://github.com/JanStin/foundary-tension-pool (ветка `master`).

## Current state
- Что сделано — `CHANGELOG.md`, планы — `docs/tasks.md`.

## Requirements
Актуальные требования — docs/requirements.md. Статус реализации — docs/tasks.md.


## Tech stack
- Foundry VTT 14 (`ApplicationV2`), TypeScript, Vite (library build → `scripts/`)
- Без Handlebars: панели собираются из DOM-кода

## Project structure
- `module.json` — манифест (url/manifest/download на GitHub)
- `src/core/` — чистая логика без Foundry/DOM;
  `src/foundry/` — интеграция (хуки, хранилище, блокировка); `src/ui/` — окно, рендер, панели
- `scripts/` — собранный JS (артефакт сборки, в git не хранится)
- `styles/module.css`
- `tests/` — Vitest; `tests/mocks/foundry.ts` — моки Foundry API;
- `README.md` — описание для пользователей
- `docs/` — архитектура, управление, форматы файлов, планы
- `.github/workflows/` — CI (push/PR) и Release (тег `v*` → `module.zip` + `module.json`)

Подробная карта модулей — `docs/architecture.md`.

## Commands
- `npm run build` — сборка в `scripts/`; `npm run dev` — watch.
- `npm run test` / `test:watch` / `test:ui` / `test:coverage` — тесты.
- `npm run typecheck` — проверка типов.
- Релиз: поднять версию в `module.json`, `package.json`, `CHANGELOG.md` → тег `vX.Y.Z` → push тега.

## Docs
- `docs/architecture.md` — как устроено, риски
- `docs/controls.md` — управление, права игроков
- `docs/tasks.md` — планы на следующие версии
- `docs/open-questions.md` — открытые вопросы
- `CHANGELOG.md` — история версий

## Rules
- Не удалять существующие файлы без подтверждения.
- Предлагать изменения пошагово.
- Комментарии в коде — на русском.
- Использовать официальное API Foundry VTT.
- Флоу задач: задачи берутся из `docs/tasks.md`. Сделанное остаётся там с отметкой `[x]` (ждёт
  проверки) — в `CHANGELOG.md` не переносить, пока пользователь не подтвердит, что всё работает.
  Переносить в CHANGELOG — только после подтверждения.


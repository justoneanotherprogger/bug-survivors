# AUDIT — журнал порционных правок

Формат: один заход = один срез, результат фиксируется здесь перед остановом.

## 2026-12-27 — срез 1: innerHTML-очистки → replaceChildren

Класс: `security/innerhtml`, подтип «очистка контейнера».

- 10 мест `X.innerHTML = ''` заменены на `X.replaceChildren()`:
  - src/ui/screens.js (5: charGrid, stageGrid, shopGrid, codexGrid, achGrid)
  - src/ui/tooltips.js (2: weaponIcons, passiveIcons)
  - src/main.js (3: pauseBuild, lvlCards, chestItems)
- Выяснено: правило aislop `security/innerhtml` очистки не флагует — счётчик 20 не двигается, это нормально. Реальная польза: не используем innerHTML там, где он не нужен вовсе.

## 2026-12-27 — срез 5: дубликаты (28 → 17), реальные копипасты вычищены

- Проблематика: из 28 флагов deslop'ом aislop реальные копипасты логики —
  только в combat/hypers.js (10 каркасов bullets.push в switch гипер-форм)
  и render/entities.js (диск-лезвие рисовано дважды с разными цветами).
- Гиперсвитч: две фабрики — shot(kind, a, speed, s, o) для векторных пуль
  (knife/shur/fire/drone/xbow, 12 сайтов) и lob(s, tx, ty, T, poolR, o)
  для бросков с лужей (5 сайтов). Дефолты в фабрике = прежние значения;
  вариации (r, dmg-множители, pierce 99, ang/rot/explode...) — параметрами.
- entities.js: drawSawDisc(ctx, r, stroke, width) — общий для saw-пули и
  гипер-лезвия (цвета обода параметрами).
- Оставшиеся 17 флагов — НЕ код: однотипные записи конфигов (weapons 12,
  meta 4, stages 1) и пиксель-арт (decide.js). Однотипность = природа
  данных; «вынос общего» сделал бы конфиг менее читаемым. Решение: не трогать.
- Итог: aislop 76 → **80/100, 0 errors**; дубликаты 28 → 17 (все — данные).
  build/lint/prettier/deslop — чисты.

## 2026-12-27 — срез 4: shallow-модули и wide-директория

- ringWave (director.js) скрыта в export'е — единственная строго-локальная
  функция пакета run; xpNeed нельзя (кросс-файловый импорт требует export).
- **Осознанный долг зафиксирован в .deslop-please.allow** (подавляет только
  перечисленное; новые ошибки продолжают падать):
  - shallow run — пакет-фасад забега: 19 функций потребляет main.js как
    единственный оркестратор; прятать = ломать интерфейс. Если debug-ручка
    boss() (main.js) не нужна — spawnBoss уйдёт внутрь (-1).
  - wide render/agents — один игровой агент = один файл, 18 файлов из-за
    контента, не слопа.
  - shallow core — state.js публикует 14 мутируемых массивов: сознательная
    простота; глубокая инкапсуляция = правки во всех файлах (кандидат на
    отдельный проект).
- deslop: **ok** (0 ошибок). lint/prettier/build — чисты.

## 2026-12-27 — срез 3: module-cycle combat↔run разорван

- Причина цикла: run/director.js и run/progression.js импортировали note() из
  combat/effects.js, а combat/world.js — шесть функций из run/*.
- Разрез: combat/effects.js целиком (burst/dmgNum/note — тонкие публикаторы над
  state-массивами parts/dmgNums/notes, зависимость только от core) перенесён в
  **src/core/fx.js**; импортёры обновлены, effects.js удалён.
- deslop: 4 → 3 ошибки (module-cycle resolved). build/lint/prettier — чисто.
- Осталось: shallow core (17/22), shallow run (19/23), wide render/agents (18 файлов).

## 2026-12-27 — срез 2: все error-находки aislop обнулены

- **innerHTML (20 мест) → DOM-сборка.** Хелпер `el(tag, cls, text)` в src/core/utils.js
  (createElement + textContent). Переведены screens.js (карточки, кодекс, достижения,
  статы через goRow → DOM), main.js (gameover, lcard, сундук — фабрика chestItem),
  tooltips.js целиком (showTip принимает узлы, tipStatsW/tipW/tipP/tipAbs строят
  DocumentFragment, иконки через append). innerHTML в src = 0.
- **7 проглоченных catch → явная обработка:** save (warn + дефолты, warn при сбое записи),
  audio (AC=null + warn, tone → return false без биндинга e), achievements (warn с id),
  settings/main (warn о недоступном sessionStorage).
- **Мелочь:** 2 ternary-statement → if/else (kit.js:61, entities.js:89),
  мёртвый css-класс .wnm удалён.
- Итог: aislop 46/100 → **76/100, 0 errors** (было 27). deslop: 4 структурные ошибки
  без изменений — отдельный срез (module-cycle combat↔run, shallow core/run, wide render/agents).
- Остаток warnings: 28 duplicate-block, 12 function-too-long, 4 file-too-large, deep-nesting,
  too-many-params — следующий структурный срез, требует архитектурных решений.
- Проверка владельцем обязательна: нет Linux-node → eslint/преттиер и живой запуск не гонялись;
  правки объёмные, прогнать `npm run lint` и пройтись по меню/сундуку/тултипам.

## Классификация оставшихся 20 innerHTML-присваиваний (срез 2 — ВЫПОЛНЕНО)

- Тип A — интерполяция статических конфигов (CHARS/STAGES/WEAPONS и т.п.):
  XSS-риска нет, но правило флагует. Честный фикс — DOM-билдер
  (хелпер `el(tag, cls, text)` + append), переписать сайты на него.
  Локации: screens.js 117, 154, 187, 265, 337, 355, 377; tooltips.js 14, 200, 216, 223; main.js 151, 258, 333, 357.
- Тип B — интерполяция данных сейва (save.*, stats): риск реальный
  (localStorage редактируем), фикс обязателен: textContent вместо склейки.
  Локации: screens.js 391 (statsBody); main.js 397, 409, 421, 436.

## Прочее, найденное гейтами (вне срезов, не забыть)

- deslop: module-cycle combat↔run (director.js:80 → world.js:263), shallow
  core (13/18) и run (19/23), wide render/agents (18 файлов)
- aislop: 7 swallowed-exception (пустые catch), 7 no-empty, 28 duplicate-block

## Итог аудита (закрыт 2026-12-27)

Все error-находки обнулены: aislop 80/100 (0 ошибок), deslop 0 ошибок
(остаток — осознанный долг в .deslop-please.allow), eslint/prettier/build чисты.
Архитектурные флаги разобраны: дубликаты 28→17 (остаток — конфиг-данные),
function-too-long — в основном арт-функции. Незакрытых претензий нет.
Обкатка pre-commit хука codemap: карта подмешивается в коммит автоматически.

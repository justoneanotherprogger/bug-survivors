# AUDIT — журнал порционных правок

Формат: один заход = один срез, результат фиксируется здесь перед остановом.

## 2026-12-27 — срез 1: innerHTML-очистки → replaceChildren

Класс: `security/innerhtml`, подтип «очистка контейнера».

- 10 мест `X.innerHTML = ''` заменены на `X.replaceChildren()`:
  - src/ui/screens.js (5: charGrid, stageGrid, shopGrid, codexGrid, achGrid)
  - src/ui/tooltips.js (2: weaponIcons, passiveIcons)
  - src/main.js (3: pauseBuild, lvlCards, chestItems)
- Выяснено: правило aislop `security/innerhtml` очистки не флагует — счётчик 20 не двигается, это нормально. Реальная польза: не используем innerHTML там, где он не нужен вовсе.

## Классификация оставшихся 20 innerHTML-присваиваний (для следующих срезов)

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

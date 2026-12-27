import { $, el, fmt, fmtT } from '../core/utils.js';
import { S } from '../core/state.js';
import { save, saveGame } from '../core/save.js';
import { sfx } from '../core/audio.js';
import { CHARS } from '../data/chars.js';
import { STAGES } from '../data/stages.js';
import { WEAPONS } from '../data/weapons.js';
import { PASSIVES } from '../data/upgrades.js';
import { HYPERS } from '../data/hypers.js';
import { META } from '../data/meta.js';
import { ACH } from '../data/achievements.js';
import { pUnlocked, wUnlocked } from '../run/stats.js';
import { charArtURL, stageArtURL } from '../render/sprites.js';
import { toast } from './toast.js';

export const ui = {
  selChar: CHARS.find(c => c.id === save.lastChar) ? save.lastChar : CHARS[0].id,
  selStage: null,
  endless: false,
};

export function goRow(k, v) {
  const d = el('div', 'r');
  d.append(el('span', '', k), el('span', '', v));
  return d;
}

/* ================= SCREENS ================= */
export function hideAllScreens() {
  document.querySelectorAll('.screen,.modal').forEach(e => e.classList.add('hidden'));
}
export function openScreen(name) {
  S.appState = name;
  hideAllScreens();
  if (name === 'menu') {
    $('menu').classList.remove('hidden');
    $('menuCoins').textContent = fmt(save.coins);
    $('btnCodex').classList.toggle('hidden', !save.meta.codex);
  } else if (name === 'chars') {
    renderCharGrid();
    $('charSelect').classList.remove('hidden');
    $('charCoins').textContent = fmt(save.coins);
  } else if (name === 'stages') {
    renderStageGrid();
    $('stageSelect').classList.remove('hidden');
  } else if (name === 'shop') {
    renderShop();
    $('shop').classList.remove('hidden');
  } else if (name === 'ach') {
    renderAch();
    $('achScreen').classList.remove('hidden');
  } else if (name === 'codex') {
    renderCodex();
    $('codexScreen').classList.remove('hidden');
  } else if (name === 'stats') {
    renderStats();
    $('statsScreen').classList.remove('hidden');
  } else if (name === 'settings') {
    $('settingsScreen').classList.remove('hidden');
  }
  /* каждый экран открывается с верха (на display:none scrollTop не сбросить) */
  const scr = {
    menu: 'menu',
    chars: 'charSelect',
    stages: 'stageSelect',
    shop: 'shop',
    ach: 'achScreen',
    codex: 'codexScreen',
    stats: 'statsScreen',
    settings: 'settingsScreen',
  }[name];
  if (scr) $(scr).scrollTop = 0;
}
function charUnlocked(c) {
  if (save.chars[c.id]) return true;
  if (c.lockAch && save.ach[c.lockAch]) {
    save.chars[c.id] = true;
    return true;
  }
  return false;
}
function growTxt(c) {
  const g = c.grow;
  if (!g) return '';
  const M = {
    dmg: 'урон',
    cd: 'перезарядка',
    area: 'площадь',
    proj: 'скор. снарядов',
    dur: 'длительность',
    hp: 'макс. HP',
    mspd: 'скорость бега',
    magnet: 'радиус подбора',
    luck: 'удача',
    growth: 'опыт',
    all: 'все параметры',
  };
  const v = Math.round(g.per * 1000) / 10;
  return (g.s === 'cd' ? '−' + v + '%' : '+' + v + '%') + ' ' + M[g.s] + ' за ур.';
}
function renderCharGrid() {
  const g = $('charGrid');
  g.replaceChildren();
  for (const c of CHARS) {
    const un = charUnlocked(c);
    const d = document.createElement('div');
    d.className = 'card' + (un ? '' : ' lock') + (ui.selChar === c.id ? ' sel' : '');
    let foot;
    if (un) {
      foot = el('div', 'cost');
      foot.style.color = 'var(--mut)';
      foot.textContent =
        (c.cost ? 'куплен' : 'доступен') +
        ' · старт: ' +
        (c.weapon ? WEAPONS[c.weapon].icon + ' ' + WEAPONS[c.weapon].name : 'собирает сам') +
        (c.grow ? ' · рост: ' + growTxt(c) : '');
    } else if (c.lockAch) foot = el('div', 'lockd', '🔒 ' + c.lockTxt);
    else foot = el('div', 'cost', '◉ ' + c.cost + ' — купить');
    const img = el('img', 'faceImg');
    img.src = charArtURL(c.id);
    img.alt = c.face;
    d.append(img, el('div', 'nm', c.name), el('div', 'ds', c.d), foot);
    d.onclick = () => {
      sfx('click');
      if (un) {
        ui.selChar = c.id;
        save.lastChar = c.id;
        saveGame();
        renderCharGrid();
      } else if (c.cost && save.coins >= c.cost) {
        save.coins -= c.cost;
        save.chars[c.id] = true;
        ui.selChar = c.id;
        save.lastChar = c.id;
        saveGame();
        toast('АГЕНТ КУПЛЕН: ' + c.name, 'amb');
        renderCharGrid();
        $('charCoins').textContent = fmt(save.coins);
      } else if (c.cost) toast('НЕ ХВАТАЕТ МОНЕТ: нужно ◉' + c.cost, 'red');
    };
    g.appendChild(d);
  }
  $('charOk').disabled = !charUnlocked(CHARS.find(c => c.id === ui.selChar));
}
/* ♾ на карте открывается только победой на НЕЙ (winsBy), а не глобальным «поиграл куда-то» */
export const endlessUnlocked = id => (save.stats.winsBy[id] || 0) >= 1;
function renderStageGrid() {
  const ac = CHARS.find(c => c.id === ui.selChar) || CHARS[0];
  const info = $('stageAgentInfo');
  const face = el('img', 'miniFace');
  face.src = charArtURL(ac.id);
  face.alt = ac.face;
  info.replaceChildren(
    'агент: ',
    face,
    ' ',
    el('b', '', ac.name),
    ' · ' + (ac.weapon ? WEAPONS[ac.weapon].icon + ' ' + WEAPONS[ac.weapon].name : 'соберёт сам')
  );
  const g = $('stageGrid');
  g.replaceChildren();
  for (const s of STAGES) {
    let un = save.stages[s.id];
    if (!un && s.unlockAch && save.ach[s.unlockAch]) {
      un = true;
      save.stages[s.id] = true;
    }
    const d = document.createElement('div');
    d.className = 'card' + (un ? '' : ' lock') + (ui.selStage === s.id ? ' sel' : '');
    d.style.width = '290px';
    const best = save.stats.best[s.id] || 0;
    let foot;
    if (un) {
      foot = el('div', 'cost');
      foot.style.color = 'var(--mut)';
      foot.textContent =
        'рекорд: ' +
        fmtT(best) +
        (save.stats.winsBy[s.id] ? ' · ★ ПОБЕДА' : '') +
        (endlessUnlocked(s.id) ? ' · ♾' : '');
    } else {
      const a = ACH.find(x => x.id === s.unlockAch);
      foot = el('div', 'lockd', '🔒 откроется: «' + (a ? a.name : '') + '»');
    }
    const img = el('img', 'stageImg');
    img.src = stageArtURL(s.id);
    img.alt = s.name;
    img.style.borderColor = s.accent + '55';
    const nm = el('div', 'nm', s.name);
    nm.style.fontSize = '16px';
    d.append(img, nm);
    if (s.era) d.append(el('div', 'era', s.era));
    d.append(el('div', 'ds', s.desc), foot);
    d.onclick = () => {
      sfx('click');
      if (!un) {
        toast('СНАЧАЛА ОТКРОЙ КАРТУ', 'red');
        return;
      }
      /* клик = только выбор; старт — кнопкой «ИГРАТЬ» в шапке */
      ui.selStage = s.id;
      if (!endlessUnlocked(s.id)) ui.endless = false;
      renderStageGrid();
      $('stagePanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    g.appendChild(d);
  }
  updateStagePanel();
  saveGame();
}
function updateStagePanel() {
  const s = STAGES.find(x => x.id === ui.selStage);
  $('stageGo').disabled = !(s && save.stages[s.id]);
  const panel = $('stagePanel');
  if (!s) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  const eu = endlessUnlocked(s.id);
  $('endlessWrap').classList.toggle('hidden', !eu);
  $('endlessLock').classList.toggle('hidden', eu);
  $('endlessTgl').classList.toggle('on', ui.endless);
}
function renderShop() {
  const g = $('shopGrid');
  g.replaceChildren();
  $('shopCoins').textContent = fmt(save.coins);
  for (const m of META) {
    const lv = save.meta[m.id];
    const d = document.createElement('div');
    d.className = 'card';
    let prog;
    if (m.max === Infinity) {
      const curTxt =
        m.id === 'dinf'
          ? lv + '% урона'
          : m.id === 'cinf'
            ? lv + '% монет'
            : m.id === 'hpinf'
              ? '+' + lv + ' макс. HP'
              : lv + '% силы багов';
      prog = el('div', 'pips');
      const lvlNote = el('div');
      lvlNote.style.color = 'var(--mut)';
      lvlNote.style.fontSize = '11px';
      lvlNote.textContent = 'уровень ' + lv + ' · сейчас: +' + curTxt;
      prog.append(el('div', 'pip gold on'), lvlNote);
    } else {
      prog = el('div', 'pips');
      for (let i = 0; i < m.max; i++) prog.append(el('div', i < lv ? 'pip on' : 'pip'));
    }
    const maxed = lv >= m.max;
    const cost = maxed ? 0 : m.cost(lv);
    const face = el('div', 'face', m.icon);
    face.style.fontSize = '26px';
    const shopCost = el('div', 'shopCost cost');
    if (maxed) {
      const tag = el('span', '', m.max === Infinity ? '×∞' : 'МАКСИМУМ');
      tag.style.color = 'var(--grn2)';
      shopCost.append(tag);
    } else shopCost.textContent = '◉ ' + fmt(cost);
    d.append(face, el('div', 'nm', m.name), el('div', 'ds', m.d), prog, shopCost);
    if (!maxed) {
      d.onclick = () => {
        if (save.coins >= cost) {
          save.coins -= cost;
          save.meta[m.id]++;
          saveGame();
          sfx('coin');
          toast(m.name + ' → УР. ' + save.meta[m.id]);
          renderShop();
        } else toast('НЕ ХВАТАЕТ МОНЕТ', 'red');
      };
    } else d.classList.add('lock');
    g.appendChild(d);
  }
}
function renderCodex() {
  const g = $('codexGrid');
  g.replaceChildren();
  /* в кодекс попадает только УВИДЕННОЕ: оружие — если разблокировано в пуле
     или это стартовое оружие открытого агента; пассивки — если разблокированы.
     Скрытое не занимает место в сетке, итог — счётчиком в шапке */
  const wSeen = id =>
    wUnlocked(id) || CHARS.some(c => c.weapon === id && (save.chars[c.id] || !c.lockAch || save.ach[c.lockAch]));
  let shown = 0,
    total = 0;
  for (const id in WEAPONS) {
    total++;
    if (!wSeen(id)) continue;
    shown++;
    const def = WEAPONS[id];
    const d = document.createElement('div');
    d.className = 'card';
    if (def.evo) {
      const e = def.evo,
        h = HYPERS[id];
      const evo = el('div', 'lockd');
      evo.style.color = 'var(--amb)';
      evo.style.marginTop = '8px';
      evo.append(
        'эволюция: ' + e.icon + ' ' + e.name,
        el('br'),
        'мерж: оружие ур.8 + ' + PASSIVES[e.need].icon + ' ' + PASSIVES[e.need].name + ' (макс)'
      );
      const hyper = el('div', 'lockd');
      hyper.style.color = 'var(--vio)';
      hyper.style.marginTop = '6px';
      hyper.append(
        'гипер: ' + h.icon + ' ' + h.name,
        el('br'),
        'мерж: ' +
          e.name +
          ' + ' +
          WEAPONS[h.with].evo.name +
          ' — новая атака' +
          (h.host ? '' : ' (поглощается партнёром)')
      );
      d.append(evo, hyper);
    }
    d.prepend(el('div', 'face', def.icon));
    d.append(el('div', 'nm', def.name), el('div', 'ds', def.d));
    g.appendChild(d);
  }
  for (const id in PASSIVES) {
    total++;
    if (!pUnlocked(id)) continue;
    shown++;
    const p = PASSIVES[id];
    const d = document.createElement('div');
    d.className = 'card';
    const face = el('div', 'face', p.icon);
    face.style.fontSize = '22px';
    const nm = el('div', 'nm', p.name);
    nm.style.fontSize = '12px';
    const ds = el('div', 'ds', p.d);
    ds.style.minHeight = '30px';
    const cost = el('div', 'cost', 'макс. ур. ' + p.max);
    cost.style.color = 'var(--mut)';
    d.append(face, nm, ds, cost);
    g.appendChild(d);
  }
  $('codexProgress').textContent = 'увидено: ' + shown + ' / ' + total;
}
function renderAch() {
  const g = $('achGrid');
  g.replaceChildren();
  const done = ACH.filter(a => save.ach[a.id]).length;
  $('achProgress').textContent = 'открыто: ' + done + ' / ' + ACH.length;
  for (const a of ACH) {
    const d = document.createElement('div');
    d.className = 'card' + (save.ach[a.id] ? ' achDone' : ' lock');
    d.append(
      el('div', 'nm', (save.ach[a.id] ? '🏆 ' : '🔒 ') + a.name),
      el('div', 'ds', a.d),
      el('div', 'cost', '◉ +' + a.r)
    );
    g.appendChild(d);
  }
}
function renderStats() {
  const s = save.stats;
  $('statsBody').replaceChildren(
    goRow('УБИЙСТВ ВСЕГО', fmt(s.kills)),
    goRow('МОНЕТ ЗАРАБОТАНО', fmt(s.coins)),
    goRow('ОПЫТА ВСЕГО', fmt(s.xp)),
    goRow('БОССОВ УБИТО', s.bosses),
    goRow('ЗАБЕГОВ', s.runs),
    goRow('ПОБЕД', s.wins),
    goRow('СМЕРТЕЙ', s.deaths),
    goRow('ЭВОЛЮЦИЙ', s.evos),
    goRow('ЛУЧШИЙ УРОВЕНЬ', s.bestLvl),
    goRow('УБИЙСТВ ЗА ЗАБЕГ (рекорд)', fmt(s.bestKills)),
    goRow('РЕКОРД · ПРОДАКШЕН', fmtT(s.best.prod)),
    goRow('РЕКОРД · НОЧНОЙ БИЛД', fmtT(s.best.night)),
    goRow('РЕКОРД · ЛЕГАСИ-АД', fmtT(s.best.legacy)),
    goRow(
      'ЦЕПОЧКА ОТКРЫТИЙ',
      (function () {
        let n = 0;
        for (let i = 1; i <= 32; i++) if (save.ach['c' + i]) n++;
        return n;
      })() + ' / 32'
    )
  );
}

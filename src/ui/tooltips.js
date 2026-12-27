import { $, el } from '../core/utils.js';
import { P } from '../core/state.js';
import { WEAPONS } from '../data/weapons.js';
import { PASSIVES } from '../data/upgrades.js';
import { HYPERS } from '../data/hypers.js';
import { threat, rew } from '../run/stats.js';
import { wstats } from '../combat/weapons.js';

/* ===== ТУЛТИПЫ ЭКИПИРОВКИ (HUD + пауза): ховер/тап по иконке → название, статы, эффекты ===== */
let tipSticky = null;
function showTip(anchor, node, cls) {
  const t = $('wtip');
  t.className = cls || '';
  t.replaceChildren(node);
  t.classList.remove('hidden');
  const r = anchor.getBoundingClientRect(),
    tr = t.getBoundingClientRect();
  let x = r.right + 8,
    y = r.top - 4;
  if (x + tr.width > innerWidth - 8) x = Math.max(8, r.left - tr.width - 8);
  if (y + tr.height > innerHeight - 8) y = innerHeight - tr.height - 8;
  if (y < 8) y = 8;
  t.style.left = x + 'px';
  t.style.top = y + 'px';
}
export function hideTip() {
  tipSticky = null;
  $('wtip').classList.add('hidden');
}
function bindTip(el, fn, clsFn) {
  el.addEventListener('mouseenter', () => {
    if (!tipSticky) showTip(el, fn(), clsFn && clsFn());
  });
  el.addEventListener('mouseleave', () => {
    if (!tipSticky) $('wtip').classList.add('hidden');
  });
  el.addEventListener('click', e => {
    e.stopPropagation();
    if (tipSticky === el) hideTip();
    else {
      tipSticky = el;
      showTip(el, fn(), clsFn && clsFn());
    }
  }); /* тап на мобильном — закрепить/скрыть */
}
document.addEventListener('pointerdown', e => {
  if (tipSticky && !(e.target.closest && e.target.closest('.wIco'))) hideTip();
});
/* текущие статы оружия (wstats) → блок тултипа; «метка <b>значение</b>», разделитель « · » */
function statPart(label, val) {
  const f = new DocumentFragment();
  f.append(label + ' ', el('b', '', val));
  return f;
}
function tipStatsW(w) {
  const s = wstats(w);
  const parts = [
    statPart('УРОН', Math.round(s.dmg * 10) / 10),
    statPart('ОТКАТ', s.cd.toFixed(2) + 'с'),
    statPart('ПЛОЩАДЬ', '×' + Math.round(s.area * 100) / 100),
  ];
  if (s.count) parts.push(statPart('ШТ.', s.count));
  if (s.speed) parts.push(statPart('СКОР.', Math.round(s.speed)));
  if (s.dur) parts.push(statPart('ДЛИТ.', s.dur.toFixed(1) + 'с'));
  if (s.pierce !== undefined)
    parts.push(s.pierce >= 99 ? el('b', '', 'пробивает всё') : statPart('ПРОБИТИЕ', s.pierce));
  if (s.crit) parts.push(statPart('КРИТ', Math.round(s.crit * 100) + '%'));
  if (s.vamp) parts.push(el('b', '', '+' + s.vamp + ' HP за убийство'));
  if (s.chain) parts.push(el('b', '', 'цепная молния'));
  if (s.stun) parts.push(el('b', '', 'оглушение'));
  if (s.burn) parts.push(el('b', '', 'поджиг'));
  if (s.push) parts.push(el('b', '', 'выталкивает'));
  if (w.id === 'axe' && s.explode) parts.push(statPart('ВЗРЫВ', 'R' + Math.round(95 * s.area)));
  if (s.pull) parts.push(el('b', '', 'тянет врагов'));
  if (s.perm) parts.push(el('b', '', 'постоянная'));
  const wrap = el('div', 'tStat');
  parts.forEach((n, i) => {
    if (i) wrap.append(' · ');
    wrap.append(n);
  });
  return wrap;
}
function tipW(w) {
  const def = WEAPONS[w.id];
  let name,
    icon,
    tag,
    desc,
    extra = '';
  const mk = w.mk ? ' +' + w.mk + ' МОД' : '';
  if (w.hyper) {
    const h = HYPERS[w.id];
    name = h.name;
    icon = h.icon;
    tag = 'ГИПЕР-ФОРМА · УР. ' + w.lvl + mk;
    desc = h.d;
    extra = 'Слияние: ' + def.evo.name + ' + ' + WEAPONS[h.with].evo.name;
  } else if (w.ev) {
    name = def.evo.name;
    icon = def.evo.icon;
    tag = 'ЭВОЛЮЦИЯ · УР. ' + w.lvl + mk;
    desc = def.evo.d;
  } else {
    name = def.name;
    icon = def.icon;
    tag = 'ОРУЖИЕ · УР. ' + w.lvl + '/8' + mk;
    desc = def.d;
  }
  const frag = new DocumentFragment();
  frag.append(el('div', 'tName', icon + ' ' + name), el('div', 'tTag', tag), tipStatsW(w));
  frag.append(el('div', 'tSep'), el('div', 'tDesc', desc));
  if (extra) {
    const t = el('div', 'tTag', extra);
    t.style.marginTop = '5px';
    frag.append(t);
  }
  const note = el('div', 'tTag', 'значения уже включают пассивки, МОДы и мета-бонусы');
  note.style.marginTop = '5px';
  note.style.opacity = '.72';
  frag.append(note);
  return frag;
}
function passiveTotals(id, lvl) {
  /* итоговый эффект пассивки на её текущем уровне */
  switch (id) {
    case 'dmg':
      return ['+' + 10 * lvl + '% урона', '+10% урона'];
    case 'cd':
      return ['−' + 8 * lvl + '% перезарядки', '−8% перезарядки'];
    case 'area':
      return ['+' + 10 * lvl + '% площади атак', '+10% площади атак'];
    case 'proj':
      return ['+' + 10 * lvl + '% скорости снарядов', '+10% скорости снарядов'];
    case 'dur':
      return ['+' + 12 * lvl + '% длительности', '+12% длительности'];
    case 'amount':
      return ['+' + lvl + (lvl === 1 ? ' снаряд' : ' снаряда') + ' ко всему', '+1 снаряд ко всему'];
    case 'armor':
      return ['−' + lvl + ' урона от каждого удара', '−1 урона от удара'];
    case 'regen':
      return ['+' + Math.round(25 * lvl) / 100 + ' HP/сек', '+0.25 HP/сек'];
    case 'mspd':
      return ['+' + 7 * lvl + '% скорости бега', '+7% скорости бега'];
    case 'magnet':
      return ['+' + 25 * lvl + '% радиуса подбора', '+25% радиуса подбора'];
    case 'luck':
      return ['+' + 10 * lvl + '% шанса дропа', '+10% шанса дропа'];
    case 'growth':
      return ['+' + 8 * lvl + '% получаемого опыта', '+8% опыта'];
    default:
      return null; /* spag: живые множители считаются ниже */
  }
}
function tipP(p) {
  const def = PASSIVES[p.id];
  const frag = new DocumentFragment();
  frag.append(el('div', 'tName', def.icon + ' ' + def.name));
  frag.append(el('div', 'tTag', 'ПАССИВ · УР. ' + p.lvl + '/' + def.max));
  const t = passiveTotals(p.id, p.lvl);
  if (t) {
    const now = el('div', 'tStat');
    now.append('итог сейчас: ', el('b', '', t[0]));
    frag.append(now);
    if (p.lvl >= def.max) frag.append(el('div', 'tTag', 'максимальный уровень'));
    else {
      const next = el('div', 'tStat');
      next.append('след. ур.: ', el('b', '', t[1]));
      frag.append(next);
    }
  }
  frag.append(el('div', 'tSep'), el('div', 'tDesc', def.d));
  if (p.id === 'spag') {
    /* живые числа текущей угрозы (весь стак: ТЕХДОЛГ + спаг) */
    const th = threat();
    const live = el('div', 'tStat');
    live.append(
      'сейчас: спавн ',
      el('b', '', '×' + th.cnt.toFixed(2)),
      ' · HP ',
      el('b', '', '×' + th.hp.toFixed(2)),
      ' · скорость ',
      el('b', '', '×' + th.spd.toFixed(2)),
      ' · лут ',
      el('b', '', '×' + rew().toFixed(2))
    );
    frag.append(live);
  }
  return frag;
}
function tipAbs(id, kind) {
  const def = kind === 'p' ? PASSIVES[id] : WEAPONS[id];
  const frag = new DocumentFragment();
  frag.append(el('div', 'tName', def.icon + ' ' + def.name));
  frag.append(el('div', 'tTag', 'ПОГЛОЩЕНО ГИПЕР-СЛИЯНИЕМ'));
  frag.append(el('div', 'tSep'), el('div', 'tDesc', 'слот освобождён, МОДы перешли гипер-форме'));
  return frag;
}
/* общие фабрики иконок — один источник для HUD (buildIcons) и паузы (pauseGame) */
export function mkWIcon(w) {
  const d = document.createElement('div');
  d.className = 'wIco' + (w.hyper ? ' hyper' : w.ev ? ' evo' : '') + (w.lvl >= 8 ? ' max' : '');
  d.append(
    (w.hyper ? HYPERS[w.id].icon : w.ev ? WEAPONS[w.id].evo.icon : WEAPONS[w.id].icon),
    el('span', 'lv', w.lvl + (w.mk ? '+' + w.mk : ''))
  );
  bindTip(
    d,
    () => tipW(w),
    () => (w.hyper ? 'hyperTip' : w.ev ? 'evoTip' : '')
  );
  return d;
}
export function mkPIcon(p) {
  const d = document.createElement('div');
  d.className = 'wIco';
  d.append(PASSIVES[p.id].icon, el('span', 'lv', p.lvl));
  bindTip(d, () => tipP(p));
  return d;
}
export function mkAbsIcon(id, kind) {
  const d = document.createElement('div');
  d.className = 'wIco abs';
  d.append((kind === 'p' ? PASSIVES[id] : WEAPONS[id]).icon, el('span', 'lv', '✦'));
  bindTip(d, () => tipAbs(id, kind));
  return d;
}
export function buildIcons() {
  const wi = $('weaponIcons');
  wi.replaceChildren();
  for (const w of P.weapons) wi.appendChild(mkWIcon(w));
  const pi = $('passiveIcons');
  pi.replaceChildren();
  for (const p of P.passives) pi.appendChild(mkPIcon(p));
  for (const id in P.absorbed) pi.appendChild(mkAbsIcon(id, 'p'));
  for (const id in P.usedW) pi.appendChild(mkAbsIcon(id, 'w'));
}

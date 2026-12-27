let G = null,
  tour = false,
  sel = 1,
  seatN = 6,
  tourSeats,
  buy = 100,
  bomb = 0,
  freq = 'circle',
  skill = 3,
  speed = 3000,
  dealSpeed = defaultDealSpeed,
  paused = false,
  animating = false,
  auto = true;
let botTimer,
  animTimer,
  timeMark = 0,
  noticeTimer,
  ending = null;
let memories = {};
const dealSpeedKey = 'river.dealSpeed';
try {
  const saved = Number(localStorage.getItem(dealSpeedKey));
  if (dealSpeeds.includes(saved)) dealSpeed = saved;
} catch {}
try {
  memories = JSON.parse(localStorage.getItem('river.memory.2')) || {};
} catch {}
const glyphs = {
  chair:
    'M6 12V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v6M5 11a2 2 0 0 0-3 2v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3a2 2 0 0 0-4 0v1H6v-1a2 2 0 0 0-1-2M5 18v3m14-3v3',
  game: 'M3 5h12v16H3z M9 5V2l12 3-3 15-3-1M9 10l2 3-2 3-2-3z',
  cup: 'M6 3h12v6a6 6 0 1 1-12 0zM6 5H2v2q0 5 5 5M18 5h4v2q0 5-5 5M12 15v5M7 21h10',
  users: 'M9 12a4 4 0 1 1 0-8 4 4 0 1 1 0 8M2 21a7 6 0 0 1 14 0M16 4q6 4 0 8M18 15q4 1 4 6',
  right: 'M4 12h16m-6-6 6 6-6 6',
  left: 'M20 12H4m6-6-6 6 6 6',
  fast: 'M3 5v14l9-7zM12 5v14l9-7z',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l13-8z',
  history: 'M4 7a9 9 0 1 1-1 8M3 3v5h5m4-1v6l4 2',
  chart: 'M4 20v-6m8 6V4m8 16V9',
  full: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  look: 'M4 7c-5 5 1 10 8 10s13-5 8-10M8 13l4 4-4 4M12 3v5',
  close: 'M5 5l14 14m0-14L5 19',
  adjust: 'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M9 4v4m-4 2v4m9 2v4',
  down: 'M6 9l6 6 6-6',
  light: 'M5 13l4-8h6l4 8H5zM12 2v3m-2 11a2 2 0 0 0 4 0M7 18l-2 2m12-2 2 2',
  aim: 'M2 12h5m10 0h5M12 2v5m0 10v5M12 4a8 8 0 1 0 .01 0',
  tick: 'M5 12l5 5L20 6',
  bomb: 'M10 8a7 7 0 1 0 5 3l2-3-4-3zM15 6l2-2m3-2v2m1 3h2M6 14q0-2 2-3',
  download: 'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
  clock: 'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
  info: 'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.5',
  wallet: 'M21 7H4a2 2 0 0 1 0-4h13v4M2 5v13a2 2 0 0 0 2 2h17V7M21 11h-6v5h6',
  eye: 'M2 12q10-15 20 0-10 15-20 0M12 9a3 3 0 1 0 .01 0',
};
const icon = (id, size = 18) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  glyphs[id] +
  '"/></svg>';
const btn = (a, html, cl = '', title = '') =>
  '<button type="button" class="' +
  cl +
  '" data-a="' +
  a +
  '" ' +
  (title ? 'aria-label="' + title + '" title="' + title + '"' : '') +
  '>' +
  html +
  '</button>';
const ib = (a, i, title) => btn(a, icon(i), 'square', title);
const sp = '<i class="sp"></i>',
  fmt = (x) => money(x / G.unit),
  pname = (i) => G.cfg.seats[i]?.name || '—';
const codes = ['#24b68a', '#448dee', '#e7504d', '#a372ee', '#e1b454'];
function chip(i) {
  const c = codes[i];
  let ring = '';
  for (let j = 0; j < 8; j++)
    ring +=
      '<g transform="rotate(' +
      45 * j +
      ' 32 32)"><path d="M27 3h10v10H27z" fill="#faedd2"/><path d="M29 9h6" stroke="' +
      c +
      '" stroke-width="1.4"/></g>';
  return (
    '<svg class="coin" viewBox="0 0 64 68"><circle cx="32" cy="36" r="30" fill="' +
    c +
    '"/><circle cx="32" cy="36" r="30" fill="#03082580"/><circle cx="32" cy="32" r="30" fill="' +
    c +
    '" stroke="#ffffff55"/>' +
    ring +
    '<circle cx="32" cy="32" r="21.5" fill="#00000032" stroke="#fff4cc"/><circle cx="32" cy="32" r="18" stroke="#ffefc988" fill="none" stroke-dasharray="2 2"/><path fill="#fff1d2" d="M32 19C29 24 21 28 21 34c0 6 7 8 10 4l-3 6h8l-3-6c4 4 10 2 10-4 0-6-8-10-11-15"/></svg>'
  );
}
const brand =
  '<div class="brand"><svg viewBox="0 0 42 46" width="35" height="39" fill="currentColor"><path d="M21 1C18 8 2 16 2 26c0 10 12 13 17 6 0 6-3 9-6 12h16c-4-3-6-7-6-12 5 7 17 4 17-6C40 16 24 8 21 1"/><path d="M21 12v15m-5-9v8m10-8v8" stroke="#352519" fill="none" stroke-width="2.5"/></svg><span>RIVER <b>CLUB</b></span></div>';
const freqText = {
  circle: 'Раз в круг',
  twice: 'Дважды за круг',
  random: 'Случайно · 40%',
  always: 'Каждую раздачу',
};
const modeName = () => (bomb ? (bomb === 'mix' ? '3–4' : bomb) + ' ББ · ' + freqText[freq] : 'Выкл.');
function toast(s) {
  $('toast').innerHTML = s;
  $('toast').className = 'up';
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($('toast').className = ''), 3000);
}
function seg(items, val, key) {
  return (
    '<div class="seg">' +
    items.map(([v, s]) => btn(key + ':' + v, s, val === v ? 'on' : '')).join('') +
    '</div>'
  );
}
function header() {
  $('head').innerHTML =
    (playing
      ? btn('leave', icon('left') + '<span>Лобби</span>', 'glass') +
        '<div class="headTitle"><b>' +
        G.title +
        '</b><small>' +
        (G.cfg.tour ? 'Турнир' : 'Кэш') +
        ' · № ' +
        G.h.id +
        ' · ' +
        fmt(SB) +
        ' / ' +
        fmt(BB) +
        '</small></div>'
      : brand) +
    sp +
    (playing && G.cfg.tour ? btn('prizes', icon('clock') + '<span id="clock"></span>', 'glass clock') : '') +
    (playing
      ? ib('aim', 'aim', 'Вернуть вид по центру')
      : btn(
          'mood',
          icon('light') + '<span>Зал · ' + palette[mood].name + '</span>' + icon('down', 15),
          'glass roomPick',
          'Выбрать зал',
        )) +
    ib('settings', 'adjust', 'Настройки') +
    ib('full', 'full', 'Полный экран');
  setClock();
}
const lobbySeats = () => (tour ? (tourSeats ?? cups[sel][2]) : seatN);
const seatLabel = (n) => (n === 2 ? '2 места' : n + ' мест');
function lobby() {
  const n = lobbySeats();
  if (webgl && (n !== sceneCount || chosenSeat(n) !== sceneChair)) {
    populate(n);
    drawPieces();
  }
  header();
  const list = tour ? cups.map((_, i) => cupFor(i, tourSeats)) : cashTiers,
    t = list[sel];
  $('content').innerHTML =
    '<section id="lobby"><div class="wrap"><div class="tabs">' +
    btn('cash', icon('game', 22) + 'Кэш', tour ? '' : 'selected') +
    btn('tour', icon('cup', 22) + 'Турниры', tour ? 'selected' : '') +
    sp +
    (tour ? '<small>' + icon('clock') + ' Уровень · 10 минут</small>' : '') +
    '<div class="seats">' +
    icon('users') +
    '<span>Игроков</span><div class="seg" role="group" aria-label="Количество игроков">' +
    seatChoices
      .map((size) => {
        const label = size === 2 ? 'Вдвоём' : size + ' игроков';
        return `<button type="button" class="${size === n ? 'on' : ''}" data-a="seats:${size}" aria-pressed="${size === n}" aria-label="${label}" title="${label}">${size}</button>`;
      })
      .join('') +
    '</div></div></div>' +
    '<div class="tables">' +
    list
      .map((r, i) =>
        btn(
          'pick:' + i,
          chip(i) +
            '<div class="tier"><b>' +
            r[0] +
            '</b><small>' +
            (tour
              ? seatLabel(r[2]) + ' · ' + money(r[3]) + ' фишек'
              : 'Блайнды ' + money(r[3]) + ' / ' + money(r[4])) +
            '</small><strong>' +
            (tour ? 'Вход ' + money(r[1]) : money(r[1]) + ' – ' + money(r[2])) +
            '</strong></div>' +
            (i === sel ? '<i class="checked">' + icon('tick', 13) + '</i>' : ''),
          i === sel ? 'tierBtn picked' : 'tierBtn',
        ),
      )
      .join('') +
    '</div>' +
    '<div class="options">' +
    (tour
      ? btn(
          'prizes',
          icon('cup', 24) +
            '<span><small>Призовой фонд</small><b>' +
            money(t[1] * t[2]) +
            ' · ' +
            seatLabel(t[2]) +
            '</b></span>' +
            icon('info'),
          'prizeInfo',
        )
      : '<div class="buyin"><div><label for="stake">Вход за стол</label>' +
        sp +
        '<input id="stake" type="number" step="1" min="' +
        t[1] +
        '" max="' +
        t[2] +
        '" value="' +
        buy +
        '"><small id="bbVal"></small></div><input id="stakeSlide" aria-label="Вход за стол" type="range" min="' +
        t[1] +
        '" max="' +
        t[2] +
        '" value="' +
        buy +
        '"></div>') +
    btn(
      'bomb',
      icon('bomb', 23) +
        '<span><small>Бомб-пот</small><b>' +
        modeName() +
        '</b></span>' +
        sp +
        icon('down', 16),
      'option',
    ) +
    btn(
      'skill',
      icon('chart', 21) +
        '<span><small>Уровень ботов</small><b>' +
        levels[skill - 1] +
        '</b></span>' +
        sp +
        icon('down', 16),
      'option',
    ) +
    btn(
      'enter',
      (tour ? 'В турнир · ' + money(t[1]) : 'Сесть за стол') + icon('right', 22),
      'primary enter',
    ) +
    '</div></div></section>';
  $('hud').innerHTML =
    pickChairControls(n) + (webgl ? '' : '<div class="fallback">Упрощённый режим · WebGL 2 недоступен</div>');
  const scroller = document.querySelector('.tables'),
    pick = scroller.querySelector('.picked');
  if (pick.offsetLeft + pick.offsetWidth > scroller.clientWidth)
    scroller.scrollLeft = pick.offsetLeft - scroller.offsetLeft - 30;
  if (!tour) {
    function setBuy(value, slider) {
      buy = clamp(Math.round(+value || 0), t[1], t[2]);
      if (slider) $('stake').value = buy;
      $('stakeSlide').value = buy;
      $('bbVal').textContent = money(buy / t[4]) + ' ББ';
      progress($('stakeSlide'));
    }
    $('stakeSlide').oninput = (e) => setBuy(e.target.value, true);
    $('stake').oninput = (e) => setBuy(e.target.value, false);
    $('stake').onchange = (e) => setBuy(e.target.value, true);
    setBuy(buy, true);
  }
  resize();
}
function progress(el) {
  el.style.setProperty('--pos', ((el.value - el.min) / Math.max(1, el.max - el.min)) * 100 + '%');
}
function popup(title, body, wide = false) {
  clockStep();
  clearTimeout(botTimer);
  const d = $('dialog');
  d.className = wide ? 'wide' : '';
  d.innerHTML =
    '<div class="title"><h2>' + title + '</h2>' + sp + ib('close', 'close', 'Закрыть') + '</div>' + body;
  if (!d.open) d.showModal();
}
function choose(title, items, val, key, explain = '') {
  popup(
    title,
    '<div class="choices">' +
      items
        .map(([v, s, note]) =>
          btn(
            key + ':' + v,
            '<span><b>' +
              s +
              '</b>' +
              (note ? '<small>' + note + '</small>' : '') +
              '</span>' +
              sp +
              (v === val ? icon('tick') : ''),
            v === val ? 'chosen' : '',
          ),
        )
        .join('') +
      '</div>' +
      explain,
  );
}
function settings() {
  popup(
    'Настройки',
    '<h4>Скорость раздачи</h4>' +
      seg(
        dealSpeeds.map((x) => [x, money(x) + '×']),
        dealSpeed,
        'dealSpeed',
      ) +
      (reduced ? '<p>В системе включено уменьшение движения. Анимации сокращены.</p>' : '') +
      '<h4>Время на ход бота</h4>' +
      seg(
        [
          [5000, '5 с'],
          [3000, '3 с'],
          [1600, '1,6 с'],
          [750, '0,75 с'],
        ],
        speed,
        'speed',
      ) +
      '<h4>Интерьер</h4>' +
      seg(
        palette.map((r, i) => [i, r.name]),
        mood,
        'color',
      ) +
      '<h4>Графика</h4>' +
      seg(
        [
          [0.72, 'Экономная'],
          [1, 'Высокая'],
          [1.26, 'Ультра'],
        ],
        quality,
        'quality',
      ) +
      '<h4>Автораздача</h4>' +
      seg(
        [
          [0, 'Выкл.'],
          [1, 'Вкл.'],
        ],
        +auto,
        'auto',
      ) +
      '<p>Осмотритесь мышью, пальцем или стрелками ← →. Двойной щелчок или пробел вернёт вид к столу.</p><p>Игра на виртуальные фишки. В меню ходы ботов и турнирные часы приостановлены.</p>' +
      btn('wipe', 'Стереть память ботов', 'subtle') +
      btn('close', 'Готово', 'primary block'),
  );
  $('dialog').classList.add('settings');
  for (const button of $('dialog').querySelectorAll('.seg button')) {
    button.setAttribute('aria-pressed', button.classList.contains('on'));
  }
}
function bombMenu() {
  popup(
    'Бомб-пот',
    '<p>В начале бомб-пота взрывается бомба, а сукно до конца раздачи становится коричневым. Все участники вносят одинаковую обязательную ставку. Если фишек меньше, игрок ставит оставшийся стек. Обычных блайндов и торгов на префлопе нет, сразу открывается флоп.</p><h4>Взнос с игрока</h4>' +
      seg(
        [
          [0, 'Выкл.'],
          [3, '3 ББ'],
          [4, '4 ББ'],
          ['mix', '3–4 ББ'],
        ],
        bomb,
        'force',
      ) +
      (bomb === 'mix'
        ? '<p>Перед каждым бомб-потом игра случайно выбирает 3 или 4 ББ. Взнос одинаковый для всех.</p>'
        : '') +
      (bomb
        ? '<h4>Когда разыгрывать</h4><div class="choices">' +
          Object.entries(freqText)
            .map(([v, s]) =>
              btn('freq:' + v, s + sp + (freq === v ? icon('tick') : ''), v === freq ? 'chosen' : ''),
            )
            .join('') +
          '</div><p>При игре по кругам раздача выбирается случайно в каждом круге или полукруге.</p>'
        : '') +
      btn('close', 'Готово', 'primary block'),
  );
}
function prizes() {
  const t = playing ? cupFor(G.cfg.index, G.field) : cupFor(sel, lobbySeats());
  const level = playing ? G.level : 0;
  popup(
    t[0] + ' · турнир',
    '<p>' +
      seatLabel(t[2]) +
      ' · взнос ' +
      money(t[1]) +
      ' · стартовый стек ' +
      money(t[3]) +
      '. Турнир на выбывание без повторных входов.</p><h4>Выплаты из ' +
      money(t[2] * t[1]) +
      '</h4>' +
      t[5]
        .map(
          (v, i) =>
            '<div class="entry">' +
            (i + 1) +
            ' место' +
            sp +
            v +
            '% · <b>' +
            money((t[2] * t[1] * v) / 100) +
            '</b></div>',
        )
        .join('') +
      '<h4>Уровни по 10 минут</h4>' +
      Array.from({ length: 6 }, (_, i) => {
        const b = blindAt(t[4], level + i);
        return (
          '<div class="entry">Уровень ' + (level + i + 1) + sp + money(b / 2) + ' / ' + money(b) + '</div>'
        );
      }).join('') +
      '<p>Новые блайнды действуют с начала следующей раздачи. Если включён бомб-пот, его взнос тоже растёт.</p>',
  );
}
function resetTimers() {
  for (const v of [botTimer, animTimer]) clearTimeout(v);
}
function clockStep() {
  const now = performance.now();
  if (playing && G?.cfg.tour && !ending && !paused && !$('dialog').open && timeMark)
    G.activeTime += now - timeMark;
  timeMark = now;
}
function setClock() {
  if (!$('clock')) return;
  const t = Math.max(0, Math.ceil(((G.level + 1) * levelSpan - G.activeTime) / 1000));
  $('clock').textContent =
    'Ур. ' +
    (G.level + 1) +
    ' · ' +
    (t ? Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : 'Повышение');
}
function enter() {
  resetTimers();
  resetLook();
  playing = true;
  paused = false;
  ending = null;
  const n = lobbySeats();
  G = newSession(
    { tour, index: sel, n, buy, bomb, freq, skill },
    opponents(n),
    cast.map((x) => x[0]),
  );
  assignChairs(G);
  document.body.classList.add('inGame');
  $('content').innerHTML = '';
  $('hud').innerHTML = '';
  if (webgl && (sceneCount !== n || sceneChair !== chosenSeat(n))) populate(n);
  timeMark = performance.now();
  nextHand();
}
function depart() {
  resetTimers();
  playing = false;
  animating = false;
  motionPlan = null;
  G = null;
  resetLook();
  document.body.classList.remove('inGame');
  $('dialog').close();
  if (webgl) {
    populate(lobbySeats());
    drawPieces();
  }
  lobby();
}
let motionPlan = null,
  eqMemo = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function cardRate() {
  return reduced ? 0.015 : 1 / dealSpeed;
}
function scheduleMotionEnd(timeline) {
  clearTimeout(animTimer);
  const remaining = timeline.start + wallDuration(timeline) - performance.now();
  animTimer = setTimeout(finishMotion, Math.max(0, remaining));
}
function nextHand() {
  resetTimers();
  clockStep();
  ending = null;
  const h = nextDeal(G);
  if (webgl && sceneCount !== N)
    populate(
      N,
      G.cfg.seats.slice(1).map((s) => s.id),
      G.cfg.seats.map((s) => s.chair),
      G.field,
    );
  header();
  eqMemo.clear();
  showHand({ deal: true, boardLen: 0 });
}
function move(action, fast = false) {
  const h = G.h;
  if (h.done) return;
  const actor = h.actor,
    old = h.players.map((p) => p.round),
    boardLen = h.board.length,
    stage = h.stage;
  let add = 0,
    count = 0;
  do {
    const i = h.actor;
    const choice = i === 0 ? action : botAction(G, memories);
    if (!i) {
      if (!action || !legal(h)) return;
      humanSample(G, choice);
    }
    const chips = h.players[i].chips;
    apply(G, choice);
    add = Math.max(0, chips - h.players[i].chips + h.paid[i]);
    count++;
  } while (fast && !h.done && h.actor !== 0 && count < 160);
  showHand({
    actor: fast ? null : actor,
    action,
    add: fast ? 0 : add,
    fast,
    old,
    boardLen,
    collect: h.done || h.stage !== stage,
  });
}
function showHand(plan) {
  clearTimeout(botTimer);
  const h = G.h;
  if (h.done) {
    clockStep();
    remember(G, memories);
    try {
      localStorage.setItem('river.memory.2', JSON.stringify(memories));
    } catch {}
    ending = result(G);
    G.archive.at(-1).explain = G.logs.slice();
  }
  const chipRate = reduced ? 0.015 : Math.min(1, speed / 1500);
  const timeline = (motionPlan = planHand(h, plan, chipRate, cardRate()));
  animating = true;
  if (webgl) drawPieces(h, timeline);
  timeline.start = performance.now();

  header();
  gameHUD();
  dock();
  timeline.pickups = Array.from(document.querySelectorAll('.dealing')).flatMap((el) => el.getAnimations());
  for (const animation of timeline.pickups) animation.pause();
  updateCue(0);
  if (!webgl) {
    const tick = () => {
      if (motionPlan !== timeline) return;
      updateCue(motionPosition(timeline, performance.now()));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  scheduleMotionEnd(timeline);
}
function finishMotion() {
  if (!playing || !animating) return;
  clearTimeout(animTimer);
  if (webgl) {
    updateFlight(motionPlan.end + 10);
    updateBomb(motionPlan.end + 10);
    updateChips(motionPlan.end + 10);
    if (G.h.done) {
      discard(chipLayer);
      chipLayer = null;
      chipMoves = [];
      drawStacks(G.h, true);
    }
    packets = [];
    gesture = null;
    if (glove) glove.visible = false;
  }
  motionPlan = null;
  animating = false;
  gameHUD();
  dock();
  schedule();
}
function schedule() {
  clearTimeout(botTimer);
  if (!playing || paused || $('dialog').open || animating || ending) return;
  if (G.h.done) {
    if (auto) botTimer = setTimeout(nextHand, Math.max(4200, speed * 2));
    return;
  }
  if (G.h.actor) botTimer = setTimeout(() => move(null), speed);
}
function accelerate() {
  if (!playing) return;
  clearTimeout(botTimer);
  if (animating) finishMotion();
  if (G.h.done) return;
  if (G.h.actor !== 0) move(null, true);
}
function updateCue(ms) {
  const plan = motionPlan;
  if (plan.pickups) for (const a of plan.pickups) a.currentTime = ms;
  let cue;
  for (const entry of plan.cues) if (entry.at <= ms) cue = entry;
  if (!cue || cue === plan.lastCue) return;
  plan.lastCue = cue;
  $('street').textContent = cue.text;
}
function cardUI(c, slot) {
  const board = slot?.target === 'board';
  const delay = slot ? (board ? slot.flip : slot.delay + slot.duration - 60) : 0;
  const red = 'hd'.includes(c[1]);
  return (
    '<div class="ownCard' +
    (slot ? ' dealing' : '') +
    (red ? ' red' : '') +
    '" style="--pickup:' +
    delay +
    'ms">' +
    '<div class="paperBack" aria-hidden="true">♠</div><div class="paperFront"><b>' +
    (c[0] === 'T' ? '10' : c[0]) +
    '</b><span>' +
    { s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]] +
    '</span></div></div>'
  );
}
function cardPanel(h) {
  const hero = h.players[0];
  const hand = hero.cards.map((c, i) => cardUI(c, motionPlan?.deal ? motionPlan.holes[0][i] : null)).join('');
  const board = boardSlots
    .map(
      (_, i) =>
        '<div class="cardSpace">' + (h.board[i] ? cardUI(h.board[i], motionPlan?.board[i]) : '') + '</div>',
    )
    .join('');
  return (
    '<section id="cardPanel" aria-label="Карты раздачи">' +
    '<div class="mine"><div class="cardCaption">' +
    (hero.fold ? 'Вы · Пас' : 'Ваши карты') +
    '</div>' +
    '<div id="hand" class="' +
    (hero.fold ? 'muck' : '') +
    '">' +
    hand +
    '</div></div>' +
    '<div class="shared"><div class="cardCaption"><span>Флоп</span><span>Тёрн</span><span>Ривер</span></div>' +
    '<div id="community">' +
    board +
    '</div></div></section>' +
    (webgl ? '' : '<div class="flatBoard">' + board + '</div>')
  );
}
function eventName(e) {
  return !e
    ? ''
    : (e.allin ? 'Олл-ин' : words[e.key]) + (e.add ? ' ' + fmt(e.key === 'raise' ? e.total : e.add) : '');
}
function gameHUD() {
  const h = G.h,
    win = h.done && !animating;
  const tags = h.players
    .slice(1)
    .map((p) => {
      const i = p.i,
        active = h.actor === i && !animating,
        victor = win && h.paid[i];
      const status = victor
        ? (h.pots.find((q) => q.ids.includes(i)).score
            ? combination(h.pots.find((q) => q.ids.includes(i)).score) + ' · '
            : '') +
          '+' +
          fmt(h.paid[i])
        : p.fold
          ? 'Фолд'
          : active
            ? 'Ходит'
            : win && live(h).length > 1
              ? combination(best7(p.cards.concat(h.board)))
              : eventName(p.last);
      return (
        '<button data-a="profile:' +
        i +
        '" class="tag ' +
        (victor ? 'winner ' : active ? 'current ' : p.fold ? 'folded ' : '') +
        '" id="seat' +
        i +
        '"><div>' +
        (i === h.btn ? '<i>D</i>' : '') +
        '<b>' +
        pname(i) +
        '</b><span>' +
        fmt(p.chips - (win ? 0 : h.paid[i])) +
        '</span></div><small>' +
        status +
        '</small>' +
        (win && live(h).length > 1 && !p.fold ? '<em>' + p.cards.map(shortCard).join(' ') + '</em>' : '') +
        '</button>'
      );
    })
    .join('');
  const total = '<div id="pot"><i></i>Банк <b>' + fmt(pot(h)) + '</b></div>';
  const detail = win
    ? '<div id="winner">' +
      h.pots
        .map(
          (q) =>
            '<div><b>' +
            q.ids.map(pname).join(' и ') +
            ' · +' +
            fmt(q.amount) +
            '</b><span>' +
            combination(q.score, true) +
            '</span></div>',
        )
        .join('') +
      '</div>'
    : '';
  $('hud').innerHTML =
    tags +
    total +
    detail +
    '<div id="street">' +
    (h.bomb ? 'Бомб-пот ' + h.bomb + ' ББ · ' : '') +
    (win ? 'Итог' : h.done ? 'Вскрытие' : streets[h.stage]) +
    '</div>' +
    cardPanel(h);
  if (!webgl) {
    h.players.slice(1).forEach((p, k) => {
      let o = $('seat' + p.i);
      o.style.left = 15 + (k % 4) * 23 + '%';
      o.style.top = 17 + Math.floor(k / 4) * 15 + '%';
    });
  } else {
    camera.updateMatrixWorld();
    projectLabels();
  }
  dirty = true;
}
function projectLabels() {
  if (!G || !$('pot')) return;
  function place(el, v, safe = 0) {
    if (!el) return;
    el.style.display = v.show ? '' : 'none';
    if (v.show)
      el.style.transform =
        'translate3d(' +
        Math.round(clamp(v.x, safe, worldW - safe)) +
        'px,' +
        Math.round(v.y) +
        'px,0) translate(-50%,-50%)';
  }
  const occupied = [];
  const dealerPoint = project(house.badge.x, house.badge.y, house.badge.z);
  if (dealerPoint.show) occupied.push({ ...dealerPoint, w: worldW < 760 ? 32 : 43, h: 13 });
  for (const [k, a] of actors.entries()) {
    const loc = a.base.localToWorld(V(0, 0.52, 0.62));
    const v = project(loc.x, loc.y, loc.z);
    const el = $('seat' + a.idx);
    if (!v.show) {
      el.style.display = 'none';
      continue;
    }
    el.style.display = '';
    const w = el.offsetWidth / 2 + 3,
      h = el.offsetHeight / 2 + 2;
    v.x = clamp(v.x, w, worldW - w);
    if (N > 6) v.y += k % 2 ? 17 : -10;
    const offsets = [0, -1, 1, -2, 2, -3, 3];
    for (const delta of offsets) {
      const y = v.y + delta * (2 * h + 3);
      if (
        occupied.every(
          (other) => Math.abs(other.x - v.x) >= other.w + w || Math.abs(other.y - y) >= other.h + h,
        )
      ) {
        v.y = y;
        break;
      }
    }
    occupied.push({ ...v, w, h });
    place(el, v);
  }
  place($('street'), viewProject(0, 0.02, 0.535));
  if ($('winner')) {
    const w = viewProject(0, 0.02, 0.68);
    const maxY = worldH - $('cardPanel').offsetHeight - $('winner').offsetHeight / 2 - 18;
    w.y = Math.min(w.y, maxY);
    if (w.y - $('winner').offsetHeight / 2 < viewProject(0, 0, 0.33).y) w.y = viewProject(0, 0.1, -0.72).y;
    place($('winner'), w, Math.min(155, worldW / 2));
  }
}
function shortCard(c) {
  return (c[0] === 'T' ? '10' : c[0]) + { h: '♥', s: '♠', d: '♦', c: '♣' }[c[1]];
}
function equityNow() {
  const h = G.h,
    p = h.players[0];
  if (p.fold || h.done) return '';
  const key = h.board.join() + live(h).length;
  if (!eqMemo.has(key))
    eqMemo.set(key, equityEngine(p.cards.concat(h.board), live(h).length - 1, '', 7000, true).eq);
  return percent(eqMemo.get(key));
}
function dock() {
  const h = G.h,
    p = h.players[0],
    turn = !h.done && !animating && h.actor === 0;
  const fast = 'Ускорить';
  let left =
    '<div class="control"><div>' +
    btn('fast', icon('fast') + fast, 'boost', 'До вашего хода или результата') +
    ib('pause', paused ? 'play' : 'pause', paused ? 'Продолжить' : 'Пауза') +
    '</div><div>' +
    btn('stats', icon('chart', 16) + 'Статистика', 'text') +
    btn('history', icon('history', 16) + 'Разбор', 'text') +
    '</div></div>';
  const eq = !animating ? equityNow() : '';
  let center =
    '<div class="hero"><small>Вы · ' +
    positions()[after(0, -h.btn)] +
    ' · Место № ' +
    (G.cfg.seats[0].chair + 1) +
    '</small><b>' +
    fmt(p.chips - (animating ? h.paid[0] : 0)) +
    '</b><small>' +
    (p.fold
      ? 'Фолд'
      : eq
        ? 'Эквити ' + eq
        : !animating && h.done && h.paid[0]
          ? '+' + fmt(h.paid[0]) + ' · ' + combination(h.pots.find((q) => q.ids.includes(0)).score)
          : animating && motionPlan.deal
            ? 'Крупье сдаёт карты'
            : eventName(p.last) || 'Карты на руках') +
    '</small></div>';
  let controls = '';
  if (turn) {
    const l = legal(h);
    if (l.canRaise)
      controls =
        '<div class="slide">' +
        [0.5, 0.75, 1, 100]
          .map((x, i) => btn('size:' + x, ['½', '¾', 'Банк', 'Олл-ин'][i], 'quick'))
          .join('') +
        '<input type="range" id="raise" aria-label="Сумма повышения" min="' +
        l.min +
        '" max="' +
        l.cap +
        '" value="' +
        l.min +
        '"><input type="number" id="amount" aria-label="Ставка до" value="' +
        l.min / G.unit +
        '" min="' +
        l.min / G.unit +
        '" max="' +
        l.cap / G.unit +
        '" step="' +
        1 / G.unit +
        '"></div>';
    controls +=
      '<div class="actions">' +
      (l.due ? btn('fold', 'Фолд', 'fold') : '') +
      btn('call', l.call ? (l.call === p.chips ? 'Олл-ин ' : 'Колл ') + fmt(l.call) : 'Чек', 'call') +
      (l.canRaise ? btn('raise', '', 'primary raise') : '') +
      '</div>';
  } else if (h.done && !animating) {
    if (ending) {
      controls =
        '<div class="endMsg"><div><b>' +
        (ending.bust
          ? 'Фишки закончились'
          : ending.place === 1
            ? 'Вы выиграли турнир!'
            : ending.place + ' место из ' + G.field) +
        '</b><small>' +
        (ending.bust ? 'Повторный вход · ' + fmt(G.cfg.buy) : 'Выплата · ' + money(ending.prize)) +
        '</small></div>' +
        sp +
        btn('exit', 'Лобби', 'quiet') +
        btn('again', ending.bust ? 'Докупить' : 'Ещё раз', 'primary') +
        '</div>';
    } else
      controls =
        '<div class="endMsg"><div><b>' +
        h.pots[0].ids.map(pname).join(' и ') +
        ' · +' +
        fmt(h.pots[0].amount) +
        '</b><small>' +
        combination(h.pots[0].score, true) +
        '</small></div>' +
        sp +
        btn('history', 'Разобрать', 'quiet') +
        btn('next', 'Далее ' + icon('right'), 'primary') +
        '</div>';
  } else {
    controls =
      '<div class="waiting"><b>' +
      (paused
        ? 'Пауза'
        : animating && motionPlan.deal
          ? 'Раздача карт'
          : h.done
            ? 'Завершение раздачи'
            : h.actor === 0
              ? 'Ваш ход'
              : pname(h.actor) + ' обдумывает ход') +
      '</b><small>' +
      (paused
        ? 'Нажмите ▶ для продолжения'
        : (G.cfg.tour ? N + ' из ' + G.field + ' игроков' : N + (N === 2 ? ' игрока' : ' игроков')) +
          ' · ' +
          levels[G.cfg.skill - 1] +
          (h.bomb ? ' · Бомб-пот ' + h.bomb + ' ББ' : '')) +
      '</small></div>';
  }
  $('content').innerHTML =
    '<section id="dock">' + left + center + '<div class="decisions">' + controls + '</div></section>';
  const skip = document.querySelector('[data-a=fast]');
  skip.disabled = turn || (h.done && !animating);
  if ($('raise')) {
    const l = legal(h),
      el = $('raise'),
      num = $('amount');
    const update = (v, write = true) => {
      el.value = clamp(Math.round(v), l.min, l.cap);
      if (write) num.value = +el.value / G.unit;
      progress(el);
      document.querySelector('[data-a=raise]').textContent =
        (+el.value === l.cap ? 'Олл-ин ' : l.price ? 'Рейз до ' : 'Ставка ') + fmt(+el.value);
    };
    el.oninput = () => update(+el.value);
    num.oninput = () => update(+num.value * G.unit, false);
    num.onchange = () => update(+num.value * G.unit);
    update(l.min);
  }
}
function stats() {
  const allSeats = G.cfg.seats
    .map((seat, i) => ({ seat, stats: G.stats[i], i }))
    .concat(G.out.filter((x) => !G.cfg.seats.includes(x.seat)));
  const pct = (v, n) => (n ? percent(v / n) : '—');
  popup(
    'Статистика за столом',
    '<div class="scroll"><table><tr>' +
      ['Игрок', 'Рук', 'VPIP', 'PFR', '3-бет', 'Ставки', 'Фолды', 'Итог']
        .map((x) => '<th>' + x + '</th>')
        .join('') +
      '</tr>' +
      allSeats
        .map(({ seat, stats: s, i }) => {
          const n = s.hands - (s.bombs || 0);
          return (
            '<tr><td>' +
            (i ? btn('profile:' + i, seat.name + ' ↗', 'text') : seat.name) +
            '</td>' +
            [
              s.hands,
              pct(s.vpip, n),
              pct(s.pfr, n),
              pct(s.three, s.threeN),
              s.bet + s.raise,
              s.fold,
              (s.profit > 0 ? '+' : '') + fmt(s.profit),
            ]
              .map((x) => '<td>' + x + '</td>')
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</table></div><p>VPIP — добровольное участие до флопа. PFR — повышение до флопа. Бомб-поты исключены из обеих частот. 3-бет — повторное повышение при возможности. Эквити — оценка доли банка против случайных рук, 7 000 симуляций.</p><h4>Как вас видят соперники</h4>' +
      G.cfg.seats
        .slice(1)
        .map((s, k) =>
          btn(
            'profile:' + (k + 1),
            s.name + sp + assessment(G, memories, k + 1).style + ' ' + icon('right', 14),
            'entry',
          ),
        )
        .join('') +
      '<p>Нажмите на имя бота, чтобы увидеть его наблюдения за каждым участником стола. Боты запоминают публичные действия и показанные на вскрытии руки. Старые наблюдения постепенно теряют вес.</p>' +
      btn('samples', icon('download') + 'Решения для обучения · ' + G.samples.length, 'quiet') +
      '<p>JSONL · до 5 000 ваших решений текущей сессии из завершённых раздач. Суммы в ББ. Без имён и карманных карт. Улица 0–3. Каждая строка содержит ситуацию до хода, действие и итог руки.</p>',
    true,
  );
}
function profile(i, target = 0) {
  const p = G.cfg.seats[i],
    who = personalities[p.style],
    a = assessment(G, memories, i, target);
  const rows = G.cfg.seats
    .map((seat, j) => {
      if (i === j) return '';
      const info = assessment(G, memories, i, j);
      const name = j ? seat.name : 'Вы';
      return (
        (j === target ? '<tr class="selectedRead">' : '<tr>') +
        '<td>' +
        (j === target ? '<b>' + name + '</b>' : btn('read:' + i + '-' + j, name + ' ↗', 'text')) +
        '</td><td>' +
        info.seen +
        '</td><td>' +
        info.style +
        '</td><td>' +
        info.shown +
        '</td></tr>'
      );
    })
    .join('');
  const metrics = a.m
    ? [
        ['VPIP', a.v, a.m.h],
        ['PFR', a.r, a.m.h],
        ['3-бет', a.three, a.m.threeN],
        ['Фолд при попытке забрать блайнды', a.steal, a.m.stealN],
        ['Фолд на ставку после флопа', a.fold, a.m.pn],
        ['Агрессивные действия после флопа', a.attack, a.m.post],
        ['Слабая ставка на ривере при вскрытии', a.weak, a.m.sd],
      ]
        .map(
          ([label, v, n]) =>
            '<div class="entry">' + label + sp + '<b>' + (n > 0 ? percent(v) : '—') + '</b></div>',
        )
        .join('')
    : '';
  popup(
    p.name + ' · ' + who.type,
    '<p>' +
      who.desc +
      '</p><h4>Память бота</h4>' +
      '<div class="scroll"><table class="reads"><thead><tr><th>Игрок</th><th>Рук</th><th>Стиль</th><th>Вскрытий</th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div>' +
      '<h4>' +
      (target ? 'Соперник · ' + pname(target) : 'Наблюдения за вами') +
      ' · ' +
      a.seen +
      '</h4><h3>' +
      a.style +
      '</h3><p>' +
      a.text +
      '</p>' +
      metrics +
      '<p>Бот начинает учитывать стиль после пяти общих раздач. Частоты сглажены, свежие наблюдения весят больше. Прочерк означает, что подходящих ситуаций ещё не было.</p>' +
      btn('stats', 'Все игроки', 'quiet'),
    true,
  );
  $('dialog').scrollTop = 0;
}
function review(index = G.archive.length - 1) {
  const h = G.archive[index];
  if (!h) {
    popup('Разбор', '<p>Здесь появятся завершённые раздачи и объяснения ходов ботов.</p>');
    return;
  }
  let street = -1,
    log = 0;
  const journal = h.events
    .map((e) => {
      let heading = '';
      if (e.stage !== street) {
        street = e.stage;
        heading = '<h4>' + streets[e.stage] + '</h4>';
      }
      const move = e.i && !['bb', 'sb', 'back', 'bomb'].includes(e.key) ? h.explain[log++] : null;
      return (
        heading +
        '<div class="entry">' +
        h.names[e.i] +
        sp +
        '<b>' +
        eventName(e) +
        '</b></div>' +
        (move ? '<p class="reason">' + move.decision + (move.adapted ? ' ' + move.model : '') + '</p>' : '')
      );
    })
    .join('');
  popup(
    'Раздача № ' + h.id,
    '<div class="row">' +
      (index ? btn('history:' + (index - 1), icon('left') + 'Раньше', 'quiet') : '') +
      sp +
      (index < G.archive.length - 1 ? btn('history:' + (index + 1), 'Позже' + icon('right'), 'quiet') : '') +
      '</div><h3>' +
      h.board.map(shortCard).join(' ') +
      '</h3>' +
      h.pots
        .map(
          (q) =>
            '<div class="entry">' +
            q.ids.map((i) => h.names[i]).join(' и ') +
            ' · +' +
            fmt(q.amount) +
            sp +
            combination(q.score, true) +
            '</div>',
        )
        .join('') +
      '<p>' +
      h.shown
        .map((cs, i) => (cs ? h.names[i] + ' ' + cs.map(shortCard).join(' ') : ''))
        .filter(Boolean)
        .join(' · ') +
      '</p>' +
      journal,
    true,
  );
}
function saveExamples() {
  if (!G.samples.length) return toast('Пока нет завершённых раздач');
  const el = document.createElement('a');
  el.download = 'river-decisions-' + G.sessionId + '.jsonl';
  el.href = URL.createObjectURL(
    new Blob([G.samples.map((x) => JSON.stringify(x)).join('\n') + '\n'], { type: 'application/x-ndjson' }),
  );
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
}
const close = () => $('dialog').close();
$('dialog').onclose = () => {
  timeMark = performance.now();
  schedule();
};
$('dialog').onclick = (e) => {
  if (e.target === $('dialog')) {
    const b = e.target.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close();
  }
};
document.addEventListener('keydown', (e) => {
  if (
    $('dialog').open ||
    e.target.matches('input,select') ||
    (e.target.matches('button') && e.code === 'Space')
  )
    return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    turnTo = clamp(turnTo + (e.key === 'ArrowRight' ? -1 : 1) * 0.19, -pi / 2, pi / 2);
    dirty = true;
  }
  if (e.code === 'Space') {
    resetLook();
    e.preventDefault();
  }
});
document.addEventListener('click', (e) => {
  const target = e.target.closest('button[data-a]');
  if (!target) return;
  const [a, v] = target.dataset.a.split(':'),
    k = +v;
  if (a === 'close') return close();
  if (a === 'aim') return resetLook();
  if (a === 'full')
    return (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => toast('Полный экран недоступен'));
  if (a === 'mood')
    return choose(
      'Выберите зал',
      palette.map((m, i) => [
        i,
        m.name,
        ['Вечерние огни и зелёное сукно', 'Синий час над городом', 'Закат и винный бархат'][i],
      ]),
      mood,
      'color',
    );
  if (a === 'settings') return settings();
  if (a === 'color') {
    changeMood(k);
    header();
    return close();
  }
  if (a === 'quality') {
    quality = k;
    if (webgl) {
      renderer.shadowMap.enabled = k >= 1;
      renderer.setPixelRatio(Math.min(1.65, devicePixelRatio) * quality);
      resize();
    }
    return settings();
  }
  if (a === 'dealSpeed' && dealSpeeds.includes(k)) {
    dealSpeed = k;
    try {
      localStorage.setItem(dealSpeedKey, String(k));
    } catch {}
    if (motionPlan) {
      retimeDeal(motionPlan, cardRate(), performance.now());
      scheduleMotionEnd(motionPlan);
    }
    return settings();
  }
  if (a === 'speed') {
    speed = k;
    return settings();
  }
  if (a === 'auto') {
    auto = !!k;
    return settings();
  }
  if (a === 'wipe')
    return popup(
      'Стереть память ботов?',
      '<p>Боты забудут наблюдения за вами и друг за другом во всех режимах. Счёт текущего стола сохранится.</p>' +
        btn('confirm', 'Стереть', 'quiet') +
        btn('close', 'Отмена', 'primary'),
    );
  if (a === 'confirm') {
    memories = {};
    try {
      localStorage.removeItem('river.memory.2');
    } catch {}
    close();
    return toast('Память очищена');
  }
  if (a === 'prizes') return prizes();
  if (!playing) {
    if (a === 'chooseSeat') return showSeats();
    if (a === 'sit') {
      sitAt(lobbySeats(), k);
      if ($('dialog').open) close();
      yaw = pitch = 0;
      resetLook();
      return lobby();
    }
    if (a === 'enter') return enter();
    if (a === 'skill')
      return choose(
        'Уровень ботов',
        levels.map((s, i) => [
          i + 1,
          s,
          [
            '600 симуляций за решение после флопа',
            '1 200 симуляций и учёт истории',
            '2 400 симуляций и максимальная адаптация',
          ][i],
        ]),
        skill,
        'level',
      );
    if (a === 'bomb') return bombMenu();
    if (a === 'force' || a === 'freq') {
      if (a === 'force') bomb = v === 'mix' ? 'mix' : k;
      else freq = v;
      lobby();
      return bombMenu();
    }
    if (a === 'level') {
      skill = k;
      close();
    }
    if (a === 'cash' || a === 'tour') {
      tour = a === 'tour';
      resetLook();
    }
    if (a === 'pick') {
      sel = k;
      if (!tour) buy = cashTiers[sel][2];
    }
    if (a === 'seats' && seatChoices.includes(k)) {
      resetLook();
      if (tour) tourSeats = k;
      else seatN = k;
    }
    return lobby();
  }
  if (a === 'exit') return depart();
  if (a === 'leave')
    return popup(
      'Вернуться в лобби?',
      '<p>Текущая сессия завершится. Наблюдения ботов сохранятся на этом устройстве.</p><div class="row">' +
        btn('close', 'Остаться', 'quiet') +
        btn('exit', 'Выйти', 'primary') +
        '</div>',
    );
  if (a === 'stats') return stats();
  if (a === 'samples') return saveExamples();
  if (a === 'profile') return profile(k);
  if (a === 'read') return profile(...v.split('-').map(Number));
  if (a === 'history') return review(v === undefined ? undefined : k);
  if (a === 'fast') return accelerate();
  if (a === 'pause') {
    clockStep();
    paused = !paused;
    dock();
    return schedule();
  }
  if (animating) return;
  if (a === 'again' && ending) {
    if (ending.bust) {
      G.stacks[0] = G.cfg.buy;
      nextHand();
    } else enter();
    return;
  }
  if (a === 'next' && G.h.done && !ending) return nextHand();
  if (G.h.actor !== 0 || G.h.done) return;
  const l = legal(G.h);
  if (a === 'size') {
    $('raise').value = clamp(Math.round(l.price + (l.pot + l.call) * k), l.min, l.cap);
    if (k === 100) $('raise').value = l.cap;
    $('raise').oninput();
    return;
  }
  if (['fold', 'call', 'raise'].includes(a))
    move({ type: a, to: a === 'raise' ? +$('raise').value : undefined });
});
initWorld();
lobby();
setInterval(() => {
  clockStep();
  setClock();
}, 250);

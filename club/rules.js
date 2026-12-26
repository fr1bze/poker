const cashTiers = [
  ['Лагуна', 10, 30, 0.1, 0.2],
  ['Сапфир', 40, 100, 0.5, 1],
  ['Рубин', 200, 500, 2.5, 5],
  ['Аметист', 600, 2000, 10, 20],
  ['Оникс', 1000, 5000, 25, 50],
];
const seatChoices = [2, 6, 7, 8, 9];
const cups = [
  ['Дуэль', 20, 2, 2000, 40, [100]],
  ['Спринт', 75, 6, 1500, 50, [65, 35]],
  ['Классика', 350, 9, 5000, 50, [50, 30, 20]],
  ['Дипстек', 1200, 6, 15000, 100, [70, 30]],
  ['Корона', 3000, 9, 30000, 200, [55, 30, 15]],
];
function cupFor(index, count = cups[index][2]) {
  const [name, fee, , stack, bb, shares] = cups[index];
  const paid = count === 2 ? 1 : count < 8 ? 2 : 3;
  const payout = shares.length === paid ? shares : paid === 1 ? [100] : paid === 2 ? [65, 35] : [50, 30, 20];
  return [index === 0 && count !== 2 ? 'Дебют' : name, fee, count, stack, bb, payout];
}
const money = (x) => x.toLocaleString('ru-RU', { maximumFractionDigits: 2 }),
  percent = (x) => Math.round(x * 100) + '%';
const levelSpan = 600000;
function blindAt(base, level) {
  const mult = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768];
  return Math.max(2, 2 * Math.round((base * (mult[level] ?? 768 + 256 * (level - 19))) / 2));
}
function newSession(cfg, ids, names, rng = Math.random) {
  const band = cfg.tour ? cupFor(cfg.index, cfg.n) : cashTiers[cfg.index];
  N = cfg.tour ? band[2] : cfg.n;
  const seats = all().map((i) => ({
    i,
    name: i ? names[ids[i - 1]] : 'Вы',
    id: i ? ids[i - 1] : -1,
    level: cfg.skill,
    style: i ? (ids[i - 1] + 1) % 9 : 0,
  }));
  const buy = cfg.tour ? band[3] : Math.round(cfg.buy * 100);
  const t = tableState({ ...cfg, buy, seats, start: N === 2 ? 0 : N - 3 });
  t.unit = cfg.tour ? 1 : 100;
  t.base = cfg.tour ? band[4] : Math.round(band[4] * 100);
  t.title = band[0];
  t.level = 0;
  t.activeTime = 0;
  t.field = N;
  t.out = [];
  t.samples = [];
  t.sessionId = Date.now();
  t.handSamples = [];
  t.round = 0;
  t.bombAt = 0;
  t.logs = [];
  if (!cfg.tour)
    for (let i = 1; i < N; i++) t.stacks[i] = 100 * Math.round(band[1] + rng() * (band[2] - band[1]));
  return t;
}
function cleanSeats(t) {
  const alive = all().filter((i) => t.stacks[i] > 0);
  if (!alive.includes(0) || alive.length <= 1) return;
  const nextFrom = (i) =>
    all()
      .map((k) => after(i, k + 1))
      .find((k) => alive.includes(k));
  // In heads-up the small blind is also the dealer. Avoid the same BB twice.
  const bbSeat = nextFrom(after(t.button, N === 2 ? 1 : 2));
  t.button = (alive.indexOf(bbSeat) + alive.length - (alive.length === 2 ? 1 : 2)) % alive.length;
  t.cfg.seats = alive.map((i) => t.cfg.seats[i]);
  t.stats = alive.map((i) => t.stats[i]);
  t.stacks = alive.map((i) => t.stacks[i]);
  N = alive.length;
}
function nextDeal(t, rng = Math.random) {
  if (t.h && !t.h.done) throw Error('Раздача ещё идёт');
  if (t.cfg.tour && t.id) cleanSeats(t);
  t.level = t.cfg.tour ? Math.floor(t.activeTime / levelSpan) : 0;
  BB = t.cfg.tour ? blindAt(t.base, t.level) : t.base;
  SB = BB / 2;
  const f = t.cfg.freq,
    interval = f === 'twice' ? Math.ceil(N / 2) : N;
  if (!t.round || t.round >= interval) {
    t.round = 0;
    t.bombAt = Math.floor(rng() * interval);
  }
  const bomb = t.cfg.bomb && (f === 'always' || (f === 'random' ? rng() < 0.4 : t.round === t.bombAt));
  t.round++;
  t.handSamples = [];
  t.logs = [];
  return deal(t, rng, bomb ? t.cfg.bomb : 0);
}
function result(t) {
  if (!t.cfg.tour) return t.stacks[0] === 0 ? { bust: true } : null;
  const dead = all()
    .filter((i) => !t.stacks[i])
    .sort((a, b) => t.h.starting[a] - t.h.starting[b]);
  for (const i of dead)
    t.out.push({ seat: t.cfg.seats[i], stats: t.stats[i], place: t.field - t.out.length });
  const place = t.out.find((x) => x.seat.id === -1)?.place || (dead.length === N - 1 ? 1 : 0);
  if (!place) return null;
  const cup = cupFor(t.cfg.index, t.field),
    prize = cup[1] * t.field;
  return { place, prize: (prize * (cup[5][place - 1] || 0)) / 100 };
}
function memoryKey(t, p) {
  return [p.id, t.cfg.tour ? 't' : 'c', t.field].join('/');
}
function remember(t, store) {
  const h = t.h,
    hero = h.players[0],
    choices = h.events.filter((e) => !e.i && !['bb', 'sb', 'bomb', 'back'].includes(e.key));
  const pre = choices.filter((e) => !e.stage);
  const faced = choices.filter((e) => e.stage && e.price > e.total - e.add);
  const riverBet = choices.some((e) => e.stage === 3 && isRaise(e));
  const shown = h.done && !hero.fold && live(h).length > 1;
  const weak = shown && riverBet && best7(hero.cards.concat(h.board)) >> 20 <= 1;
  for (const p of t.cfg.seats.slice(1)) {
    const key = memoryKey(t, p);
    let m = (store[key] ??= {
      seen: 0,
      v: 0,
      r: 0,
      h: 0,
      pf: 0,
      pn: 0,
      sd: 0,
      weak: 0,
      agg: 0,
      post: 0,
      stealN: 0,
      steal: 0,
    });
    const retention = [0.981, 0.963, 0.992, 0.95, 0.975, 0.989, 0.96, 0.985, 0.972][p.style];
    for (let k in m) if (k !== 'seen') m[k] *= retention;
    m.seen++;
    if (!h.bomb) {
      m.h++;
      m.v += Number(pre.some((e) => e.add));
      m.r += Number(pre.some(isRaise));
      if (pre[0]?.price > h.bb && ['BB', 'SB'].includes(positions()[after(0, -h.btn)])) {
        m.stealN++;
        m.steal += Number(pre[0].key === 'fold');
      }
    }
    m.pf += faced.filter((e) => e.key === 'fold').length;
    m.pn += faced.length;
    m.post += choices.filter((e) => e.stage).length;
    m.agg += choices.filter((e) => e.stage && isRaise(e)).length;
    if (shown && riverBet) {
      m.sd++;
      m.weak += Number(weak);
    }
  }
  for (const s of t.handSamples) t.samples.push({ ...s, net: (h.paid[0] - hero.total) / h.bb });
  if (t.samples.length > 5000) t.samples.splice(0, t.samples.length - 5000);
}
function assessment(t, store, i) {
  const seat = t.cfg.seats[i],
    m = store[memoryKey(t, seat)];
  if (!m) return { seen: 0, style: 'Нет наблюдений', text: 'Пока использует базовую стратегию.' };
  const v = shrink(m.v, m.h, 0.27, 10),
    r = shrink(m.r, m.h, 0.18, 12),
    fold = shrink(m.pf, m.pn, 0.39, 10),
    attack = shrink(m.agg, m.post, 0.26, 16),
    weak = shrink(m.weak, m.sd, 0.28, 9);
  let style =
    m.seen < 5
      ? 'Собирает данные'
      : (v > 0.34 ? 'Широкий диапазон' : v < 0.215 ? 'Узкий диапазон' : 'Средний диапазон') +
        (r > 0.235 || attack > 0.37 ? ', агрессия' : r < 0.13 ? ', пассивность' : '');
  let text =
    m.seen < 5
      ? 'Сглаживает оценки на малой выборке.'
      : fold > 0.46
        ? 'Чаще блефует в ответ на частые фолды.'
        : fold < 0.31
          ? 'Уменьшает долю блефов против частых коллов.'
          : r > 0.215
            ? 'Шире защищается против ваших рейзов.'
            : r < 0.145
              ? 'Считает ваши рейзы признаком более сильной руки.'
              : 'Существенных отклонений пока нет.';
  return { seen: m.seen, style, text, v, r, fold, attack, weak, m };
}
function botAction(t, store, rng = Math.random) {
  const v = observe(t),
    model = assessment(t, store, v.i),
    s = v.players[0].stats,
    op = v.players[0],
    m = model.m;
  if (m && !op.fold) {
    Object.assign(s, {
      hands: m.h,
      pfr: m.r,
      vpip: m.v,
      postFace: m.pn,
      postFold: m.pf,
      stealN: m.stealN,
      steal: m.steal,
    });
    let response = [0.55, 0.8, 1][v.profile.level - 1] * Math.min(1, m.seen / 10);
    const tilt = clamp((model.attack - 0.26) * 0.43 + (model.weak - 0.28) * 0.65, -0.16, 0.22);
    v.exploit = {
      fold: clamp(model.fold - 0.39, -0.21, 0.22) * response,
      tilt: tilt * response,
      wide: (model.r - 0.18) * response,
    };
  }
  const move = decide(v, rng);
  t.logs.push({
    i: v.i,
    stage: t.h.stage,
    decision: move.read?.reason || '',
    key: move.type,
    adapted: !!v.exploit && model.seen >= 5,
    model: model.text,
  });
  return move;
}
function humanSample(t, m) {
  const h = t.h,
    l = legal(h),
    u = h.bb;
  t.handSamples.push({
    version: 1,
    session: t.sessionId,
    hand: h.id,
    mode: t.cfg.tour ? 'tournament' : 'cash',
    seats: N,
    bb: u / t.unit,
    level: t.level + 1,
    bomb: h.bomb,
    position: positions()[after(0, -h.btn)],
    street: h.stage,
    board: [...h.board],
    pot: pot(h) / u,
    stack: h.players[0].chips / u,
    toCall: l.call / u,
    canRaise: l.canRaise,
    opponents: live(h).length - 1,
    history: h.events.map((e) => [e.i, e.stage, e.key, e.add / u]),
    action: m.type === 'call' ? (l.due ? 'call' : 'check') : m.type === 'raise' && !l.price ? 'bet' : m.type,
    to: m.type === 'raise' ? m.to / u : null,
  });
}

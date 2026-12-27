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
  // One draw for the whole table, only when this hand is a bomb pot.
  const ante = !bomb ? 0 : t.cfg.bomb === 'mix' ? (rng() < 0.5 ? 3 : 4) : t.cfg.bomb;
  return deal(t, rng, ante);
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
// A memory belongs to one observer and one opponent. IDs survive chair
// changes and tournament eliminations. Preserve existing hero-only entries.
function memoryKey(t, observer, opponent = t.cfg.seats[0]) {
  const key = [observer.id, t.cfg.tour ? 't' : 'c', t.field].join('/');
  return opponent.id === -1 ? key : key + '/' + opponent.id;
}
const memoryRetention = [0.981, 0.963, 0.992, 0.95, 0.975, 0.989, 0.96, 0.985, 0.972];

// Extract the visible facts once. Never read a hidden hand, including the
// local player's cards from the private history. Ignore forced contributions.
function publicSamples(h) {
  const showdown = h.done && live(h).length > 1;
  const samples = h.players.map((p) => ({
    h: Number(!h.bomb),
    v: 0,
    r: 0,
    three: 0,
    threeN: 0,
    steal: 0,
    stealN: 0,
    post: 0,
    agg: 0,
    pn: 0,
    pf: 0,
    sd: 0,
    weak: 0,
    shown: Number(showdown && !p.fold),
  }));
  let raises = 0,
    limped = false,
    stealing = false;
  const pos = positions();
  for (const e of h.events) {
    if (['bb', 'sb', 'back', 'bomb'].includes(e.key)) continue;
    const s = samples[e.i];
    if (!e.stage) {
      const seat = pos[after(e.i, -h.btn)];
      const raised = isRaise(e);
      if (raises === 1 && e.price > e.total - e.add) {
        if (h.starting[e.i] > e.price && !s.threeN) {
          s.threeN = 1;
          s.three = Number(raised);
        }
        if (stealing && (seat === 'SB' || seat === 'BB') && !s.stealN) {
          s.stealN = 1;
          s.steal = Number(e.key === 'fold');
        }
      }
      if (e.add) s.v = 1;
      if (raised) {
        if (!raises) stealing = !limped && (isLate(seat) || seat === 'SB');
        raises++;
        s.r = 1;
      } else if (!raises && e.key === 'call') limped = true;
    } else {
      s.post++;
      if (e.price > e.total - e.add) {
        s.pn++;
        if (e.key === 'fold') s.pf++;
      }
      if (isRaise(e)) {
        s.agg++;
        if (e.stage === 3 && s.shown) s.sd = 1;
      }
    }
  }
  for (const p of h.players) {
    const s = samples[p.i];
    // One observation per shown river bettor. Compare with all possible
    // hands on this board. A pair alone is not evidence of a bluff.
    if (s.sd) s.weak = Number(equityEngine(p.cards.concat(h.board), 1).eq < 0.5);
  }
  return samples;
}
function remember(t, store) {
  const h = t.h;
  if (!h?.done || t.rememberedHand === h.id) return;
  const samples = publicSamples(h);
  for (const observer of t.cfg.seats.slice(1)) {
    const retention = memoryRetention[observer.style];
    t.cfg.seats.forEach((opponent, j) => {
      if (observer.id === opponent.id) return;
      const key = memoryKey(t, observer, opponent);
      const m = (store[key] ??= {});
      m.seen = (m.seen || 0) + 1;
      for (const [metric, count] of Object.entries(samples[j])) {
        // Count actual showdowns for the profile, decay the evidence used
        // for decisions. New counters can coexist with older stored entries.
        m[metric] = (m[metric] || 0) * (metric === 'shown' ? 1 : retention) + count;
      }
    });
  }
  for (const s of t.handSamples) t.samples.push({ ...s, net: (h.paid[0] - h.players[0].total) / h.bb });
  if (t.samples.length > 5000) t.samples.splice(0, t.samples.length - 5000);
  t.rememberedHand = h.id;
}
function assessment(t, store, i, j = 0) {
  const seat = t.cfg.seats[i],
    target = t.cfg.seats[j];
  const m = seat && target && i !== j ? store[memoryKey(t, seat, target)] : null;
  const prior = opponentPrior(t.field);
  if (!m?.seen)
    return {
      ...prior,
      seen: 0,
      shown: 0,
      confidence: 0,
      style: 'Нет наблюдений',
      text: 'Пока использует базовую стратегию.',
    };
  const v = shrink(m.v || 0, m.h || 0, prior.v, 18),
    r = shrink(m.r || 0, m.h || 0, prior.r, 22),
    three = shrink(m.three || 0, m.threeN || 0, prior.three, 24),
    steal = shrink(m.steal || 0, m.stealN || 0, prior.steal, 20),
    fold = shrink(m.pf || 0, m.pn || 0, prior.fold, 18),
    attack = shrink(m.agg || 0, m.post || 0, prior.attack, 22),
    weak = shrink(m.weak || 0, m.sd || 0, prior.weak, 12);
  const confidence = clamp((m.seen - 4) / 12, 0, 1);
  const style = !confidence
    ? 'Собирает данные'
    : m.h < 4
      ? attack > 0.35
        ? 'Агрессия после флопа'
        : 'Мало данных до флопа'
      : (v > prior.v + 0.07
          ? 'Широкий диапазон'
          : v < prior.v - 0.055
            ? 'Узкий диапазон'
            : 'Средний диапазон') +
        (r > prior.r + 0.055 || attack > 0.37 ? ', агрессия' : r < prior.r - 0.05 ? ', пассивность' : '');
  const text = !confidence
    ? 'Сглаживает оценки на малой выборке.'
    : fold > 0.46
      ? 'Ожидает больше фолдов на ставку и чаще рассматривает блеф.'
      : fold < 0.31
        ? 'Снижает оценку вероятности фолда после флопа.'
        : weak > 0.36
          ? 'На вскрытии чаще видит слабые ставки на ривере.'
          : r > prior.r + 0.035
            ? 'Шире защищается против частых рейзов.'
            : r < prior.r - 0.035
              ? 'Считает редкие рейзы признаком более сильной руки.'
              : 'Существенных отклонений пока нет.';
  return {
    seen: m.seen,
    shown: m.shown || 0,
    style,
    text,
    v,
    r,
    three,
    steal,
    fold,
    attack,
    weak,
    confidence,
    m,
  };
}
function botAction(t, store, rng = Math.random) {
  const v = observe(t);
  v.prior = opponentPrior(t.field);
  for (const p of v.players) {
    if (p.i === v.i || p.fold) continue;
    const { m, ...estimate } = assessment(t, store, v.i, p.i);
    p.estimate = estimate;
  }
  const move = decide(v, rng);
  const adjustment = v.adjustment;
  t.logs.push({
    i: v.i,
    stage: t.h.stage,
    decision: move.read?.reason || '',
    key: move.type,
    adapted: !!adjustment,
    model: adjustment ? t.cfg.seats[adjustment.i].name + ' · ' + adjustment.reason : '',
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

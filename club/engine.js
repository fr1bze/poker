const streets = ['Префлоп', 'Флоп', 'Тёрн', 'Ривер'];
let BB = 100,
  SB = 50;
let N = 9;
const personalities = [
  {
    name: 'Феликс',
    type: 'Поляризация',
    desc: 'Выбирает крупный размер с сильной рукой и для части блефов с блокером.',
    open: 0.01,
    three: 1.16,
    call: 0.99,
    bluff: 0.19,
    big: 0.027,
    trap: 0.04,
  },
  {
    name: 'Ника',
    type: 'Строгий отбор',
    desc: 'Сужает вход в банк и редко защищает пограничные руки. Ставит на вэлью.',
    open: -0.038,
    three: 0.88,
    call: 0.88,
    bluff: 0.04,
    big: 0,
    trap: 0.06,
  },
  {
    name: 'Борис',
    type: 'Защита блайндов',
    desc: 'Чаще защищает большой блайнд коллом и ловит блефы с подходящими блокерами.',
    open: 0.005,
    three: 0.97,
    call: 1.13,
    bluff: 0.075,
    big: -0.01,
    trap: 0.1,
  },
  {
    name: 'Майя',
    type: 'Чек-рейз',
    desc: 'Иногда оставляет сильные руки в чеке, особенно на безопасной доске, и чаще повышает после ставки в ответ.',
    open: -0.01,
    three: 1,
    call: 1.06,
    bluff: 0.09,
    big: 0.01,
    trap: 0.36,
  },
  {
    name: 'Лев',
    type: 'Давление',
    desc: 'Открывает больше рук. Атакует лимпы и добавляет полублефы с дро.',
    open: 0.049,
    three: 1.24,
    call: 0.98,
    bluff: 0.21,
    big: 0.018,
    trap: 0.02,
  },
  {
    name: 'София',
    type: 'Баланс',
    desc: 'Играет от позиции и оценок доходности. Смешивает близкие по оценке действия.',
    open: 0,
    three: 1,
    call: 1,
    bluff: 0.11,
    big: 0,
    trap: 0.09,
  },
  {
    name: 'Марк',
    type: 'Сквиз',
    desc: 'Чаще переставляет рейз после одного или нескольких коллов. Учитывает мёртвые деньги в банке.',
    open: -0.005,
    three: 1.13,
    call: 0.94,
    bluff: 0.14,
    big: 0.006,
    trap: 0.06,
  },
  {
    name: 'Ася',
    type: 'Кража блайндов',
    desc: 'Чаще открывает с поздних позиций и увеличивает давление на игроков, часто сбрасывающих карты.',
    open: 0.016,
    three: 1.04,
    call: 1,
    bluff: 0.16,
    big: -0.008,
    trap: 0.08,
  },
  {
    name: 'Ян',
    type: 'Тонкое вэлью',
    desc: 'Чаще ставит небольшую долю банка с умеренно сильной рукой. Реже превращает её в блеф.',
    open: 0.008,
    three: 0.95,
    call: 1.02,
    bluff: 0.06,
    big: -0.023,
    trap: 0.09,
  },
];
const levels = ['Эксперт', 'Мастер', 'Элита'];
const positions = () =>
  N === 2
    ? ['BTN', 'BB']
    : N === 6
      ? ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO']
      : ['BTN', 'SB', 'BB', ...['UTG', 'UTG+1', 'MP', 'LJ', 'HJ', 'CO'].slice(9 - N)];
const all = () => Array.from({ length: N }, (_, i) => i),
  sum = (xs) => xs.reduce((a, b) => a + b, 0),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  after = (i, k = 1) => (i + k + N) % N;
const words = {
  bomb: 'Бомб-пот',
  sb: 'Малый блайнд',
  bb: 'Большой блайнд',
  call: 'Колл',
  check: 'Чек',
  fold: 'Фолд',
  raise: 'Рейз',
  bet: 'Ставка',
  back: 'Возврат',
};
function freshStats() {
  return {
    hands: 0,
    profit: 0,
    vpip: 0,
    pfr: 0,
    win: 0,
    bet: 0,
    call: 0,
    raise: 0,
    check: 0,
    fold: 0,
    faced: 0,
    vsFold: 0,
    show: 0,
    threeN: 0,
    three: 0,
    postFace: 0,
    postFold: 0,
    stealN: 0,
    steal: 0,
  };
}
function tableState(config) {
  return {
    cfg: structuredClone(config),
    stats: all().map(freshStats),
    stacks: all().map(() => config.buy),
    id: 0,
    button: config.start ?? 2,
    archive: [],
  };
}
function shuffled(random) {
  let deck = Array.from('23456789TJQKA', (r) => Array.from('shdc', (s) => r + s)).flat();
  for (let i = 51; i > 0; i--) {
    let j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
// Deal clockwise from the next seat after the button, twice.
// The physical croupier has no seat, cards or betting position.
function dealingOrder(h) {
  const count = h.players.length;
  return Array.from({ length: 2 * count }, (_, k) => ({
    seat: (h.btn + 1 + k) % count,
    round: Math.floor(k / count),
  }));
}
function deal(T, random = Math.random, force = 0) {
  if (T.h && !T.h.done) throw Error('Раздача ещё идёт');
  if (T.id && !T.cfg.tour) T.button = after(T.button);
  const deck = shuffled(random);
  let rebuy = [];
  if (!T.cfg.tour)
    T.stacks.forEach((v, i) => {
      if (v === 0) {
        T.stacks[i] = T.cfg.buy;
        rebuy.push(i);
      }
    });
  const h = (T.h = {
    id: ++T.id,
    btn: T.button,
    stage: 0,
    board: [],
    burned: [],
    deck,
    events: [],
    pots: [],
    paid: all().map(() => 0),
    done: false,
    actor: -1,
    price: BB,
    increment: BB,
    rebuy,
    starting: T.stacks.slice(),
    pending: all(),
    players: all().map((i) => ({
      i,
      chips: T.stacks[i],
      cards: [],
      fold: false,
      round: 0,
      total: 0,
      acted: null,
      last: null,
    })),
  });

  for (const { seat } of dealingOrder(h)) h.players[seat].cards.push(deck.shift());
  h.bb = BB;
  h.bomb = force;
  if (force) {
    for (const p of h.players) pay(h, p, 'bomb', Math.min(p.chips, BB * force));
    h.pending = [];
    route(T, h.btn);
    return h;
  }
  const offset = N === 2 ? 1 : 0;
  for (let k = 1; k <= 2; k++) {
    const p = h.players[after(h.btn, k - offset)];
    pay(h, p, k === 1 ? 'sb' : 'bb', Math.min(p.chips, k === 1 ? SB : BB));
  }
  route(T, after(h.btn, 2 - offset));
  return h;
}
const pot = (h) => sum(h.players.map((p) => p.total)),
  live = (h) => h.players.filter((p) => !p.fold);
function pay(h, p, key, add) {
  let e = {
    stage: h.stage,
    i: p.i,
    key,
    add,
    total: p.round + add,
    allin: add > 0 && p.chips === add,
    price: h.price,
    pot: pot(h),
  };
  p.round += add;
  p.total += add;
  p.chips -= add;
  p.last = e;
  h.events.push(e);
  return e;
}
function legal(h) {
  if (h.done || h.actor < 0) return null;
  let p = h.players[h.actor],
    cap = p.round + p.chips,
    due = Math.max(0, h.price - p.round),
    call = Math.min(p.chips, due);
  let reopened = p.acted === null || h.price - p.acted >= h.increment;
  let canRaise = cap > h.price && reopened && live(h).some((q) => q !== p && q.chips + q.round > h.price);
  let min = h.price + h.increment;
  return {
    due,
    call,
    canRaise,
    min: Math.min(min, cap),
    full: min,
    cap,
    price: h.price,
    invested: p.round,
    pot: pot(h),
  };
}
function apply(T, m) {
  const h = T.h,
    l = legal(h);
  if (!l) throw Error('Нет хода');
  const i = h.actor,
    p = h.players[i];
  if (m.type === 'fold') {
    if (!l.due) throw Error('Можно сыграть чек');
    p.fold = true;
    pay(h, p, 'fold', 0);
  } else if (m.type === 'call') {
    pay(h, p, l.call ? 'call' : 'check', l.call);
  } else if (m.type === 'raise' && l.canRaise && Number.isInteger(m.to) && m.to >= l.min && m.to <= l.cap) {
    let increase = m.to - h.price;
    pay(h, p, h.price ? 'raise' : 'bet', m.to - p.round);
    if (increase >= h.increment) h.increment = increase;
    h.price = m.to;
    h.pending = live(h)
      .filter((q) => q.chips > 0 && q.round < m.to)
      .map((q) => q.i);
  } else throw Error('Недопустимый размер ставки');
  if (m.read) h.events.at(-1).read = m.read;
  p.acted = h.price;
  h.pending = h.pending.filter((x) => x !== i);
  route(T, i);
}
function route(T, from) {
  const h = T.h;
  for (;;) {
    let alive = live(h),
      can = alive.filter((p) => p.chips);
    if (alive.length === 1) return settle(T);
    let waiting = can.filter(
      (p) => h.pending.includes(p.i) && (can.length > 1 || p.round < Math.max(...alive.map((q) => q.round))),
    );
    if (waiting.length) {
      h.actor = all()
        .map((i) => after(from, i + 1))
        .find((i) => waiting.some((p) => p.i === i));
      return;
    }
    if (h.stage === 3) return settle(T);
    h.stage++;
    h.burned.push(h.deck.shift());
    h.board.push(...h.deck.splice(0, h.stage === 1 ? 3 : 1));
    h.increment = BB;
    h.price = 0;
    h.pending = all();
    for (let p of h.players) {
      p.round = 0;
      p.acted = null;
      if (!p.fold && p.chips) p.last = null;
    }
    from = h.btn;
  }
}
function award(h) {
  const alive = live(h),
    rank =
      alive.length === 1 ? {} : Object.fromEntries(alive.map((p) => [p.i, best7(p.cards.concat(h.board))]));
  let prev = 0;
  for (let limit of [...new Set(h.players.map((p) => p.total))].filter(Boolean).sort((a, b) => a - b)) {
    const group = h.players.filter((p) => p.total >= limit),
      amount = (limit - prev) * group.length;
    prev = limit;
    if (group.length === 1) {
      const q = group[0];
      q.total -= amount;
      q.chips += amount;
      q.round = Math.max(0, q.round - amount);
      h.events.push({ stage: h.stage, key: 'back', i: q.i, add: amount, total: q.round });
      continue;
    }
    let candidates = group.filter((p) => !p.fold);
    if (!candidates.length) throw Error('Некому присудить банк');
    let score = Math.max(...candidates.map((p) => rank[p.i] ?? 0));
    let ids = candidates
      .filter((p) => (rank[p.i] ?? 0) === score)
      .map((p) => p.i)
      .sort((a, b) => after(a, -h.btn - 1) - after(b, -h.btn - 1));
    let last = h.pots.at(-1),
      eligible = candidates.map((p) => p.i).join(',');
    if (last && last.eligible === eligible) {
      last.amount += amount;
      continue;
    }
    h.pots.push({ amount, ids, score, eligible });
  }
  for (let { amount, ids } of h.pots)
    ids.forEach((i, j) => {
      h.paid[i] += Math.floor(amount / ids.length) + Number(j < amount % ids.length);
    });
  if (sum(h.paid) !== pot(h)) throw Error('Ошибка распределения банка');
}
function settle(T) {
  const h = T.h;
  h.actor = -1;
  h.done = true;
  award(h);
  for (let p of h.players) {
    let i = p.i,
      s = T.stats[i],
      moves = h.events.filter((e) => e.i === i && !['sb', 'bb', 'back', 'bomb'].includes(e.key));
    let raises = 0,
      opportunity = false;
    for (let e of h.events) {
      if (e.stage || e.key === 'back') break;
      if (e.i === i && !opportunity && raises === 1) {
        s.threeN++;
        s.three += Number(e.key === 'raise');
        opportunity = true;
      }
      if (e.i === i && e.price > BB && raises === 1 && [1, 2].includes(after(i, -h.btn))) {
        s.stealN++;
        s.steal += Number(e.key === 'fold');
      }
      if (e.key === 'raise') raises++;
    }
    for (let e of moves)
      if (e.stage && e.price > e.total - e.add) {
        s.postFace++;
        s.postFold += Number(e.key === 'fold');
      }
    if (h.bomb) s.bombs = (s.bombs || 0) + 1;
    s.hands++;
    s.win += Number(h.paid[i] > 0);
    s.profit += h.paid[i] - p.total;
    s.show += Number(live(h).length > 1 && !p.fold);
    s.vpip += Number(moves.some((e) => !e.stage && e.add));
    s.pfr += Number(moves.some((e) => !e.stage && e.key === 'raise'));
    for (let e of moves) {
      s[e.key]++;
      if (e.price > e.total - e.add && (e.stage || e.price > BB)) {
        s.faced++;
        if (e.key === 'fold') s.vsFold++;
      }
    }
    p.chips += h.paid[i];
    T.stacks[i] = p.chips;
  }
  T.archive.push({
    names: T.cfg.seats.map((p) => p.name),
    bomb: h.bomb,
    bb: h.bb,
    id: h.id,
    button: h.btn,
    board: h.board,
    events: h.events,
    pots: h.pots,
    starting: h.starting,
    ending: T.stacks.slice(),
    paid: h.paid,
    shown: h.players.map((p) =>
      (p.i === 0 && !T.cfg.watch) || (!p.fold && live(h).length > 1) ? p.cards : null,
    ),
  });
  if (T.archive.length > 120) T.archive.shift();
}

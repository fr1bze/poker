/**
 * River Nine — исходный код правил и стратегий из автономного тренажёра.
 * Для игры откройте River-Nine.html. Для этих примеров нужен только Node.js.
 *
 * node River-Nine-Bots.cjs              — пример решения с A♥ A♠
 * node River-Nine-Bots.cjs --match 120  — 120 серий по 100 раздач против River Six
 *
 * Где искать стратегию
 * personalities — девять наборов параметров.
 * cuts, chart — базовые диапазоны и порядок 169 стартовых рук.
 * observe — граница видимости. Здесь отбрасываются карты других игроков,
 *           содержимое колоды и чужие оценки предыдущих решений.
 * preflop — открытие, защита, сквиз, повторные повышения.
 * distribution — веса возможных комбинаций с учётом прошлых действий.
 * postflop — условные симуляции, базовое EV и поправки к нему.
 * decide — точка входа для конкретного хода. Возвращает также поле read
 *          с показателями, которые тренажёр показывает при разборе.
 *
 * Величины open выражены в долях единицы, three и call — множители.
 * bluff, big и trap используются в отдельных ветвях оценки. Они не задают
 * прямую частоту блефов или ставок по всем раздачам.
 *
 * Все ставки в целых фишках, блайнды 5/10. Оценки приближённые.
 * Ответы на постфлопе ограничены коллом или фолдом и не включают
 * следующее повышение или дальнейшие торги на оставшихся улицах.
 */
"use strict";

// 1. Профили, порядок хода и банки.
const streets = ["Префлоп", "Флоп", "Тёрн", "Ривер"],
  BB = 10,
  SB = 5;
let N = 9;
const personalities = [
  {
    name: "Феликс",
    type: "Поляризация",
    desc: "Выбирает крупный размер с сильной рукой и для части блефов с блокером.",
    open: 0.01,
    three: 1.16,
    call: 0.99,
    bluff: 0.19,
    big: 0.027,
    trap: 0.04,
  },
  {
    name: "Ника",
    type: "Строгий отбор",
    desc: "Сужает вход в банк и редко защищает пограничные руки. Ставит на вэлью.",
    open: -0.038,
    three: 0.88,
    call: 0.88,
    bluff: 0.04,
    big: 0,
    trap: 0.06,
  },
  {
    name: "Борис",
    type: "Защита блайндов",
    desc: "Чаще защищает большой блайнд коллом и ловит блефы с подходящими блокерами.",
    open: 0.005,
    three: 0.97,
    call: 1.13,
    bluff: 0.075,
    big: -0.01,
    trap: 0.1,
  },
  {
    name: "Майя",
    type: "Чек-рейз",
    desc: "Иногда оставляет сильные руки в чеке, особенно на безопасной доске, и чаще повышает после ставки в ответ.",
    open: -0.01,
    three: 1,
    call: 1.06,
    bluff: 0.09,
    big: 0.01,
    trap: 0.36,
  },
  {
    name: "Лев",
    type: "Давление",
    desc: "Открывает больше рук. Атакует лимпы и добавляет полублефы с дро.",
    open: 0.049,
    three: 1.24,
    call: 0.98,
    bluff: 0.21,
    big: 0.018,
    trap: 0.02,
  },
  {
    name: "София",
    type: "Баланс",
    desc: "Играет от позиции и оценок доходности. Смешивает близкие по оценке действия.",
    open: 0,
    three: 1,
    call: 1,
    bluff: 0.11,
    big: 0,
    trap: 0.09,
  },
  {
    name: "Марк",
    type: "Сквиз",
    desc: "Чаще переставляет рейз после одного или нескольких коллов. Учитывает мёртвые деньги в банке.",
    open: -0.005,
    three: 1.13,
    call: 0.94,
    bluff: 0.14,
    big: 0.006,
    trap: 0.06,
  },
  {
    name: "Ася",
    type: "Кража блайндов",
    desc: "Чаще открывает с поздних позиций и увеличивает давление на игроков, часто сбрасывающих карты.",
    open: 0.016,
    three: 1.04,
    call: 1,
    bluff: 0.16,
    big: -0.008,
    trap: 0.08,
  },
  {
    name: "Ян",
    type: "Тонкое вэлью",
    desc: "Чаще ставит небольшую долю банка с умеренно сильной рукой. Реже превращает её в блеф.",
    open: 0.008,
    three: 0.95,
    call: 1.02,
    bluff: 0.06,
    big: -0.023,
    trap: 0.09,
  },
];
const levels = ["Эксперт", "Мастер", "Элита"];
const positions = () =>
  N === 9
    ? ["BTN", "SB", "BB", "UTG", "UTG+1", "MP", "LJ", "HJ", "CO"]
    : ["BTN", "SB", "BB", "UTG", "HJ", "CO"];
const all = () => Array.from({ length: N }, (_, i) => i),
  sum = (xs) => xs.reduce((a, b) => a + b, 0),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  after = (i, k = 1) => (i + k + N) % N;
const words = {
  sb: "Малый блайнд",
  bb: "Большой блайнд",
  call: "Колл",
  check: "Чек",
  fold: "Фолд",
  raise: "Рейз",
  bet: "Ставка",
  back: "Возврат",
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
  let deck = Array.from("23456789TJQKA", (r) =>
    Array.from("shdc", (s) => r + s),
  ).flat();
  for (let i = 51; i > 0; i--) {
    let j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function deal(T, random = Math.random) {
  if (T.h && !T.h.done) throw Error("Раздача ещё идёт");
  if (T.id) T.button = after(T.button);
  const deck = shuffled(random);
  let rebuy = [];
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
      cards: deck.splice(0, 2),
      fold: false,
      round: 0,
      total: 0,
      acted: null,
      last: null,
    })),
  });
  for (let k = 1; k <= 2; k++) {
    const p = h.players[after(h.btn, k)];
    pay(h, p, k === 1 ? "sb" : "bb", Math.min(p.chips, k === 1 ? SB : BB));
  }
  route(T, after(h.btn, 2));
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
  let canRaise =
    cap > h.price &&
    reopened &&
    live(h).some((q) => q !== p && q.chips + q.round > h.price);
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
  if (!l) throw Error("Нет хода");
  const i = h.actor,
    p = h.players[i];
  if (m.type === "fold") {
    if (!l.due) throw Error("Можно сыграть чек");
    p.fold = true;
    pay(h, p, "fold", 0);
  } else if (m.type === "call") {
    pay(h, p, l.call ? "call" : "check", l.call);
  } else if (
    m.type === "raise" &&
    l.canRaise &&
    Number.isInteger(m.to) &&
    m.to >= l.min &&
    m.to <= l.cap
  ) {
    let increase = m.to - h.price;
    pay(h, p, h.price ? "raise" : "bet", m.to - p.round);
    if (increase >= h.increment) h.increment = increase;
    h.price = m.to;
    h.pending = live(h)
      .filter((q) => q.chips > 0 && q.round < m.to)
      .map((q) => q.i);
  } else throw Error("Недопустимый размер ставки");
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
      (p) =>
        h.pending.includes(p.i) &&
        (can.length > 1 || p.round < Math.max(...alive.map((q) => q.round))),
    );
    if (waiting.length) {
      h.actor = all()
        .map((i) => after(from, i + 1))
        .find((i) => waiting.some((p) => p.i === i));
      return;
    }
    if (h.stage === 3) return settle(T);
    h.stage++;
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
      alive.length === 1
        ? {}
        : Object.fromEntries(
            alive.map((p) => [p.i, best7(p.cards.concat(h.board))]),
          );
  let prev = 0;
  for (let limit of [...new Set(h.players.map((p) => p.total))]
    .filter(Boolean)
    .sort((a, b) => a - b)) {
    const group = h.players.filter((p) => p.total >= limit),
      amount = (limit - prev) * group.length;
    prev = limit;
    if (group.length === 1) {
      const q = group[0];
      q.total -= amount;
      q.chips += amount;
      q.round = Math.max(0, q.round - amount);
      h.events.push({
        stage: h.stage,
        key: "back",
        i: q.i,
        add: amount,
        total: q.round,
      });
      continue;
    }
    let candidates = group.filter((p) => !p.fold);
    if (!candidates.length) throw Error("Некому присудить банк");
    let score = Math.max(...candidates.map((p) => rank[p.i] ?? 0));
    let ids = candidates
      .filter((p) => (rank[p.i] ?? 0) === score)
      .map((p) => p.i)
      .sort((a, b) => after(a, -h.btn - 1) - after(b, -h.btn - 1));
    let last = h.pots.at(-1),
      eligible = candidates.map((p) => p.i).join(",");
    if (last && last.eligible === eligible) {
      last.amount += amount;
      continue;
    }
    h.pots.push({ amount, ids, score, eligible });
  }
  for (let { amount, ids } of h.pots)
    ids.forEach((i, j) => {
      h.paid[i] +=
        Math.floor(amount / ids.length) + Number(j < amount % ids.length);
    });
  if (sum(h.paid) !== pot(h)) throw Error("Ошибка распределения банка");
}
function settle(T) {
  const h = T.h;
  h.actor = -1;
  h.done = true;
  award(h);
  for (let p of h.players) {
    let i = p.i,
      s = T.stats[i],
      moves = h.events.filter(
        (e) => e.i === i && !["sb", "bb", "back"].includes(e.key),
      );
    let raises = 0,
      opportunity = false;
    for (let e of h.events) {
      if (e.stage || e.key === "back") break;
      if (e.i === i && !opportunity && raises === 1) {
        s.threeN++;
        s.three += Number(e.key === "raise");
        opportunity = true;
      }
      if (
        e.i === i &&
        e.price > BB &&
        raises === 1 &&
        [1, 2].includes(after(i, -h.btn))
      ) {
        s.stealN++;
        s.steal += Number(e.key === "fold");
      }
      if (e.key === "raise") raises++;
    }
    for (let e of moves)
      if (e.stage && e.price > e.total - e.add) {
        s.postFace++;
        s.postFold += Number(e.key === "fold");
      }
    s.hands++;
    s.win += Number(h.paid[i] > 0);
    s.profit += h.paid[i] - p.total;
    s.show += Number(live(h).length > 1 && !p.fold);
    s.vpip += Number(moves.some((e) => !e.stage && e.add));
    s.pfr += Number(moves.some((e) => !e.stage && e.key === "raise"));
    for (let e of moves) {
      s[e.key]++;
      if (e.price > e.total - e.add && (e.stage || e.price > BB)) {
        s.faced++;
        if (e.key === "fold") s.vsFold++;
      }
    }
    p.chips += h.paid[i];
    T.stacks[i] = p.chips;
  }
  T.archive.push({
    id: h.id,
    button: h.btn,
    board: h.board,
    events: h.events,
    pots: h.pots,
    starting: h.starting,
    ending: T.stacks.slice(),
    paid: h.paid,
    shown: h.players.map((p) =>
      (p.i === 0 && !T.cfg.watch) || (!p.fold && live(h).length > 1)
        ? p.cards
        : null,
    ),
  });
  if (T.archive.length > 120) T.archive.shift();
}

// 2. Старшинство комбинаций.
const suitNames = [
  "Старшая карта",
  "Пара",
  "Две пары",
  "Тройка",
  "Стрит",
  "Флеш",
  "Фулл-хаус",
  "Каре",
  "Стрит-флеш",
];
function showdown(cards) {
  const hist = Array(15).fill(0),
    s = cards.map((c) => c[1]),
    r = cards.map((c) => "--23456789TJQKA".indexOf(c[0])).sort((a, b) => b - a);
  r.forEach((k) => hist[k]++);
  let uniq = [...new Set(r)],
    flush = s.every((k) => k === s[0]);
  let straight =
    uniq.length === 5 && r[0] === r[4] + 4
      ? r[0]
      : r.join() === "14,5,4,3,2"
        ? 5
        : 0;
  uniq.sort((a, b) => hist[b] - hist[a] || b - a);
  let a = hist[uniq[0]],
    b = hist[uniq[1]],
    type =
      straight && flush
        ? 8
        : a === 4
          ? 7
          : a === 3 && b === 2
            ? 6
            : flush
              ? 5
              : straight
                ? 4
                : a === 3
                  ? 3
                  : a === 2 && b === 2
                    ? 2
                    : a === 2
                      ? 1
                      : 0;
  let digits = straight ? [straight] : uniq;
  return [type, ...digits, ...Array(5 - digits.length).fill(0)].reduce(
    (q, n) => 16 * q + n,
    0,
  );
}
function best7(cs) {
  let best = 0;
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 7; j++)
      best = Math.max(best, showdown(cs.filter((c, k) => k !== i && k !== j)));
  return best;
}
const scoreKnown = (() => {
  const SU = new Int32Array(4),
    straight = new Int8Array(8192),
    top = new Int32Array(8192),
    base = 1 << 20;
  for (let b = 0; b < 8192; b++) {
    let t = 0,
      j = 16;
    for (let i = 12; i >= 0 && j >= 0; i--)
      if (b & (1 << i)) {
        t |= (i + 2) << j;
        j -= 4;
      }
    top[b] = t;
    for (let i = 8; i >= 0; i--)
      if (((b >> i) & 31) === 31) {
        straight[b] = i + 6;
        break;
      }
    if (!straight[b] && (b & 4111) === 4111) straight[b] = 5;
  }
  const hi = (x) => 31 - Math.clz32(x);
  return function score(a, b, board) {
    SU.fill(0);
    let r = 0,
      p = 0,
      t = 0,
      q = 0;
    for (let j = -2; j < Math.min(5, board.length); j++) {
      let c = j === -2 ? a : j === -1 ? b : board[j],
        v = 1 << (c >> 2);
      SU[c & 3] |= v;
      q |= t & v;
      t |= p & v;
      p |= r & v;
      r |= v;
    }
    let f = 0;
    for (let j = 0; j < 4; j++) if (top[SU[j]] & 15) f = SU[j];
    if (f && straight[f]) return 8 * base + straight[f];
    if (q) return 7 * base + (hi(q) << 4) + hi(r ^ q);
    if (t) {
      let x = hi(t),
        z = p ^ (1 << x);
      if (z) return 6 * base + (x << 4) + hi(z);
    }
    if (f) return 5 * base + top[f];
    if (straight[r]) return 4 * base + straight[r];
    if (t) return 3 * base + (hi(t) << 8) + (top[r ^ t] >> 12);
    if (p) {
      let u = hi(p),
        v = p ^ (1 << u);
      if (v) {
        let w = hi(v);
        return 2 * base + (u << 8) + (w << 4) + hi(r ^ (1 << u) ^ (1 << w));
      }
      return base + (u << 12) + (top[r ^ p] >> 8);
    }
    return top[r];
  };
})();
function equityEngine(cards, N, rangeText = "", samples = 40000, fast = false) {
  const ranks = "23456789TJQKA",
    suits = "cdhs",
    known = cards.map((x) => 4 * ranks.indexOf(x[0]) + suits.indexOf(x[1]));
  if (
    ![2, 5, 6, 7].includes(cards.length) ||
    new Set(known).size !== cards.length ||
    cards.some((x) => !/^[2-9TJQKA][cdhs]$/.test(x)) ||
    N < 1 ||
    N > 8
  )
    throw Error("Проверьте карты и число соперников");
  const deck = Array.from({ length: 52 }, (_, i) => i).filter(
      (i) => !known.includes(i),
    ),
    L = deck.length;
  const board = new Int8Array(5);
  board.set(known.slice(2));
  const score = (a, b) => scoreKnown(a, b, board);
  let n = 0,
    win = 0,
    tie = 0,
    eq = 0,
    dist = Array(9).fill(0);
  let ranges = rangeText.trim().toUpperCase().split(/[ ,]+/).filter(Boolean);
  function allowed(a, b) {
    if (!ranges.length) return true;
    let x = Math.max(a >> 2, b >> 2),
      y = Math.min(a >> 2, b >> 2),
      s = (a & 3) === (b & 3) ? "S" : "O";
    return ranges.some((str) => {
      if (!/^[2-9TJQKA]{2}[SO]?\+?$/.test(str))
        throw Error("Пример диапазона — TT+, AJs+, AQo+");
      let u = ranks.indexOf(str[0]),
        v = ranks.indexOf(str[1]),
        plus = str.endsWith("+");
      if (u === v) return x === y && (plus ? x >= u : x === u);
      return (
        x === u &&
        y < x &&
        (plus ? y >= v : y === v) &&
        (!"SO".includes(str[2]) || s === str[2])
      );
    });
  }
  let missing = 7 - known.length,
    exact = !fast && N === 1 && missing <= 2;
  let pairs = [];
  if (exact || ranges.length)
    for (let i = 0; i < L; i++)
      for (let j = i + 1; j < L; j++)
        if (allowed(deck[i], deck[j])) pairs.push([deck[i], deck[j]]);
  if ((exact || ranges.length) && !pairs.length)
    throw Error("Нет доступных рук в диапазоне");
  if (exact) {
    function run(a, b) {
      let h = score(known[0], known[1]),
        o = score(a, b);
      n++;
      dist[h >> 20]++;
      if (h > o) {
        win++;
        eq++;
      } else if (h === o) {
        tie++;
        eq += 0.5;
      }
    }
    for (let [a, b] of pairs) {
      if (!missing) run(a, b);
      else
        for (let j = 0; j < L; j++)
          if (deck[j] !== a && deck[j] !== b) {
            board[5 - missing] = deck[j];
            if (missing === 1) run(a, b);
            else
              for (let k = j + 1; k < L; k++)
                if (deck[k] !== a && deck[k] !== b) {
                  board[4] = deck[k];
                  run(a, b);
                }
          }
    }
  } else {
    let seed = 7281843;
    function random() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    }
    const used = new Uint8Array(52),
      opp = new Int8Array(N * 2);
    outer: for (let attempt = 0; n < samples; attempt++) {
      if (attempt > samples * 15)
        throw Error("Слишком узкий диапазон для этого числа игроков");
      if (ranges.length) {
        used.fill(0);
        for (let i = 0; i < 2 * N; i += 2) {
          let [a, b] = pairs[Math.floor(random() * pairs.length)];
          if (used[a] || used[b]) continue outer;
          used[a] = used[b] = 1;
          opp[i] = a;
          opp[i + 1] = b;
        }
        for (let j = 0; j < missing; j++) {
          let c;
          do {
            c = deck[Math.floor(random() * L)];
          } while (used[c]);
          used[c] = 1;
          board[4 - j] = c;
        }
      } else {
        for (let j = 0; j < missing + N * 2; j++) {
          let k = j + Math.floor(random() * (L - j)),
            v = deck[k];
          deck[k] = deck[j];
          deck[j] = v;
          if (j < missing) board[4 - j] = v;
          else opp[j - missing] = v;
        }
      }
      let h = score(known[0], known[1]),
        split = 1;
      n++;
      dist[h >> 20]++;
      for (let j = 0; j < 2 * N; j += 2) {
        let o = score(opp[j], opp[j + 1]);
        if (o > h) continue outer;
        if (o === h) split++;
      }
      if (split === 1) win++;
      else tie++;
      eq += 1 / split;
    }
  }
  return {
    win: win / n,
    tie: tie / n,
    loss: (n - win - tie) / n,
    eq: eq / n,
    opp: (1 - eq / n) / N,
    dist: dist.map((v) => v / n),
    n,
    exact,
  };
}

// 3. Диапазоны, веса и выбор действия.
// River Nine. Все решения принимаются по копии публичного состояния и одной руке.
const cuts = {
  BTN: 0.45,
  SB: 0.38,
  BB: 0.29,
  UTG: 0.133,
  "UTG+1": 0.15,
  MP: 0.17,
  LJ: 0.195,
  HJ: 0.23,
  CO: 0.31,
};
const ranks9 = "23456789TJQKA",
  suits9 = "cdhs";
const id9 = (c) => ranks9.indexOf(c[0]) * 4 + suits9.indexOf(c[1]);
function class9(a, b) {
  const hi = Math.max(a >> 2, b >> 2),
    lo = Math.min(a >> 2, b >> 2);
  return (
    ranks9[hi] + ranks9[lo] + (hi === lo ? "" : (a & 3) === (b & 3) ? "s" : "o")
  );
}
// Приближённый порядок стартовых рук. Вес пары 6, одномастной руки 4, разномастной 12.
const chart = (() => {
  const ordered =
    `AA KK QQ AKs JJ AKo AQs TT AJs KQs AQo 99 ATs KJs QJs KQo AJo 88 KTs QTs
 JTs A9s ATo 77 KJo A5s A8s K9s T9s A4s QJo A7s 66 J9s A6s Q9s A3s KTo 98s
 A2s T8s 55 QTo K8s JTo 87s K7s Q8s J8s A9o 44 K6s 97s 76s A8o K5s K9o T7s
 Q7s 33 86s 65s J7s K4s A7o Q9o 22 K3s 96s A5o K2s Q6s T9o 75s 54s J9o
 A4o A6o Q5s 85s Q4s 64s 98o A3o 95s K8o Q3s T6s J6s A2o Q2s 74s 87o T8o
 53s K7o J5s Q8o J8o 76o 43s 84s 97o 65o K6o J4s 63s T5s`
      .trim()
      .split(/\s+/);
  const allClasses = new Set();
  for (let a = 0; a < 52; a++)
    for (let b = 0; b < a; b++) allClasses.add(class9(a, b));
  const result = {};
  let offset = 0;
  for (let h of new Set([...ordered, ...[...allClasses].reverse()])) {
    const weight = h.length === 2 ? 6 : h[2] === "s" ? 4 : 12;
    result[h] = (offset + weight / 2) / 1326;
    offset += weight;
  }
  return result;
})();
const combinations9 = [];
for (let a = 0; a < 52; a++)
  for (let b = 0; b < a; b++)
    combinations9.push({ a, b, q: chart[class9(a, b)] });
function observe(T) {
  const h = T.h,
    i = h.actor;
  return {
    i,
    legal: legal(h),
    cards: h.players[i].cards.slice(),
    stage: h.stage,
    board: h.board.slice(),
    position: positions()[after(i, -h.btn)],
    profile: { ...T.cfg.seats[i] },
    moves: h.events.map(({ read, ...e }) => e),
    players: h.players.map(({ i, chips, total, round, fold }) => ({
      i,
      chips,
      total,
      round,
      fold,
      pos: positions()[after(i, -h.btn)],
      stats: { ...T.stats[i] },
    })),
  };
}
const shrink = (k, n, p, count) => (k + p * count) / (n + count);
const isRaise = (e) => e.key === "raise" || e.key === "bet";
const isLate = (p) => ["BTN", "CO"].includes(p);
const probs = [0.5, 0.78, 1];
function preflop(v, rnd) {
  const { i, position: p, legal: l, players, moves, profile } = v,
    t = personalities[profile.style],
    level = profile.level;
  const skill = probs[level - 1],
    hand = class9(...v.cards.map(id9)),
    q = chart[hand];
  const raises = moves.filter(isRaise),
    count = raises.length,
    last = raises.at(-1),
    s = last && players[last.i].stats;
  const limps = moves.filter((e) => e.key === "call").length,
    flat = last
      ? moves.slice(moves.indexOf(last) + 1).filter((e) => e.key === "call")
          .length
      : 0;
  const bb = p === "BB",
    sb = p === "SB",
    ip = isLate(p),
    blind = sb || bb,
    active = players.filter((x) => !x.fold && x.i !== i);
  const stack =
    Math.min(l.cap, Math.max(...active.map((x) => x.chips + x.round))) / BB;
  const blockers =
    hand[0] === "A" && hand.endsWith("s") && "2345".includes(hand[1]);
  const spec =
    hand.length === 2 ||
    (hand.endsWith("s") &&
      Math.abs((id9(v.cards[0]) >> 2) - (id9(v.cards[1]) >> 2)) === 1);
  const price = l.call / (l.pot + l.call);
  let open = cuts[p] + (N === 6 && p === "UTG" ? 0.047 : 0) + t.open;
  let f = players.filter((x) => ["BB", "SB"].includes(x.pos) && x.i !== i);
  let overfold =
    sum(f.map((x) => shrink(x.stats.steal, x.stats.stealN, 0.55, 24) - 0.55)) /
    Math.max(1, f.length);
  if (ip || sb)
    open += overfold * 0.4 * skill + (profile.style === 7 ? 0.064 : 0);
  open = clamp(open - limps * 0.024, 0.075, 0.63);
  const adjusted = q + (rnd() + rnd() - 1) * [0.044, 0.019, 0.005][level - 1];
  const data = {
    pos: p,
    style: t.type,
    hand,
    percentile: q,
    price,
    stack,
    open,
    limps,
    count,
    flat,
    blockers,
  };
  const response = (type, reason, to) => ({
    type,
    to,
    read: { ...data, reason },
  });
  const consider = (size, reason) => {
    if (!l.canRaise)
      return response(
        "call",
        "Повышение закрыто. Рука проходит порог продолжения.",
      );
    let to = clamp(Math.round(size), l.min, l.cap);
    if (to > 0.68 * l.cap) to = l.cap;
    return response("raise", reason, to);
  };
  if (!count) {
    if (adjusted > open && !(blockers && ip && rnd() < 0.42))
      return response(
        l.due ? "fold" : "call",
        l.due
          ? "Рука за пределами диапазона входа с этой позиции."
          : "Бесплатный флоп на большом блайнде.",
      );
    if (
      (limps && spec && q > 0.095 && stack > 24 && rnd() < 0.46) ||
      (sb && q > 0.2 && rnd() < 0.48)
    )
      return response(
        "call",
        "Недорогой вход с рукой, которой полезно увидеть флоп.",
      );
    if (bb && q > open * 0.64)
      return response(
        "call",
        "На большом блайнде можно посмотреть флоп без доплаты.",
      );
    let size = (blind ? 3.3 : ip ? 2.23 : 2.48) + limps * 0.92;
    return consider(
      stack <= 12 && q < open * 0.65 ? l.cap : size * BB,
      limps
        ? "Изоляция после лимпа. Размер увеличен за каждого вошедшего."
        : ip || sb
          ? "Попытка забрать блайнды с поздней позиции."
          : "Открытие из позиционного диапазона.",
    );
  }
  let opener = players[last.i],
    base = cuts[opener.pos],
    pfr = shrink(s.pfr, s.hands, 0.18, 42),
    reraise = shrink(s.three, s.threeN, 0.082, 28);
  let width = clamp(
    count === 1
      ? base * (1 + skill * (pfr - 0.18) * 3.3)
      : count === 2
        ? reraise
        : 0.032,
    0.018,
    0.6,
  );
  let expensive = l.price > 5 * BB && count === 1;
  let defend =
    count === 1
      ? (bb ? 0.26 : ip ? 0.114 : sb ? 0.079 : 0.081) +
        width * (bb ? 0.58 : 0.32)
      : count === 2
        ? 0.042 + width * 0.43
        : 0.025;
  defend *= t.call * (1 + skill * clamp((0.265 - price) * 2, -0.48, 0.28));
  if (expensive) defend *= clamp((4 * BB) / l.price, 0.1, 0.76);
  if (bb && profile.style === 2 && count === 1) defend += 0.052;
  if (stack < 18 || l.price >= l.cap * 0.4)
    defend = Math.min(
      defend,
      0.015 + width * 0.21 + Math.max(0, 0.35 - price) * 0.25,
    );
  let value =
    (count === 1
      ? 0.021 + width * 0.115
      : count === 2
        ? 0.011 + width * 0.095
        : 0.011) * t.three;
  if (flat && profile.style === 6 && count === 1) value *= 1.38;
  if (expensive) value = Math.min(value, 0.024);
  Object.assign(data, {
    width,
    defend,
    value,
    pfr,
    seen: s.hands,
    target: opener.i,
  });
  let bluff =
    blockers &&
    count < 3 &&
    !expensive &&
    stack > 34 &&
    rnd() < t.bluff * (flat && profile.style === 6 ? 3.4 : 1.55);
  if (l.canRaise && (q < 0.009 || adjusted < value || bluff)) {
    let to =
      l.price *
      ((count === 1 ? (blind ? 4 : 3.05) : blind ? 2.56 : 2.22) + flat * 0.77);
    if (stack < 21 || count >= 3 || to > stack * BB * 0.51)
      to = Math.min(l.cap, Math.max(to, stack * BB));
    return consider(
      to,
      bluff && adjusted >= value
        ? "Блеф с одномастным тузом, который блокирует часть сильных рук."
        : flat
          ? "Сквиз против рейза и колла."
          : "Рука входит в диапазон повторного повышения.",
    );
  }
  if (
    !l.due ||
    q < 0.011 ||
    adjusted < defend ||
    (count === 1 &&
      spec &&
      stack * BB > l.call * 22 &&
      price < 0.25 &&
      q < 0.38)
  )
    return response(
      "call",
      "Цена продолжения и оценка диапазона допускают колл.",
    );
  return response(
    "fold",
    "Вне диапазона защиты при такой цене и истории повышений.",
  );
}
// Процентиль готовой комбинации среди всех возможных пар на текущей доске.
function strengthMap(combos, board) {
  let ranks = combos.map((c) => scoreKnown(c.a, c.b, board)),
    sorted = [...ranks].sort((a, b) => a - b),
    weight = new Map();
  for (let a = 0, b; a < sorted.length; a = b) {
    b = a + 1;
    while (b < sorted.length && sorted[b] === sorted[a]) b++;
    weight.set(sorted[a], ((a + b) * 0.5) / sorted.length);
  }
  return ranks.map((x) => weight.get(x));
}
function hasDraw(a, b, board) {
  if (board.length >= 5) return false;
  let mask = 0,
    suits = [0, 0, 0, 0];
  for (let c of [a, b, ...board]) {
    mask |= 1 << (c >> 2);
    suits[c & 3]++;
  }
  if (suits[a & 3] === 4 || suits[b & 3] === 4) return true;
  mask = mask * 2 + ((mask >> 12) & 1);
  for (let i = 0; i < 10; i++) {
    let x = (mask >> i) & 31;
    if (
      [15, 23, 27, 29, 30].includes(x) &&
      ((1 << ((a >> 2) + 1)) | (1 << ((b >> 2) + 1))) & (31 << i)
    )
      return true;
  }
  return false;
}
function distribution(p, v, combos, features) {
  const s = p.stats,
    moves = v.moves,
    pre = moves.filter((e) => !e.stage);
  let last = pre
    .filter((e) => e.i === p.i && ["call", "raise"].includes(e.key))
    .at(-1);
  let n = last ? pre.slice(0, pre.indexOf(last) + 1).filter(isRaise).length : 0;
  let cap =
    last?.key === "raise"
      ? n > 2
        ? 0.035
        : n === 2
          ? shrink(s.three, s.threeN, 0.075, 32)
          : (cuts[p.pos] * shrink(s.pfr, s.hands, 0.18, 45)) / 0.18
      : last
        ? shrink(s.vpip, s.hands, p.pos === "BB" ? 0.43 : 0.29, 40) /
          (n >= 2 ? 2.5 : 1)
        : 0.98;
  cap = clamp(cap, 0.025, 1);
  let actions = moves.filter((e) => e.stage && e.i === p.i);
  let cumulative = new Float64Array(combos.length),
    total = 0;
  let skill = probs[v.profile.level - 1];
  for (let k = 0; k < combos.length; k++) {
    let { q } = combos[k],
      weight =
        0.012 + 0.988 / (1 + Math.exp((q - cap) / (0.014 + cap * 0.145)));
    if (last?.key === "call" && q < 0.038) weight *= 0.36;
    for (let e of actions) {
      const { made, draw } = features[e.stage],
        x = made[k],
        d = draw[k];
      if (e.key === "check") weight *= 1 - 0.49 * x ** 4;
      if (e.key === "call")
        weight *= 0.09 + 0.73 * x + 0.26 * d - 0.53 * x ** 12;
      if (isRaise(e))
        weight *=
          0.026 +
          0.19 * d +
          0.058 * (1 - x) +
          x ** (2 + Math.min(3, (e.add / Math.max(1, e.pot)) * 2));
    }
    total += Math.pow(weight, skill);
    cumulative[k] = total;
  }
  return {
    cap,
    p,
    cumulative,
    total,
    fold: shrink(s.postFold, s.postFace, 0.39, 28),
  };
}
function drawIndex(dist, rng) {
  const q = rng() * dist.total,
    arr = dist.cumulative;
  let lo = 0,
    hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < q) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
// Ожидаемые фишки в пределах доступных герою частей банка. Прошлые взносы уже уплачены.
function payoff(
  heroScore,
  scores,
  invest,
  heroTotal,
  oldPot,
  opponents,
  called,
  extra,
) {
  let gain = 0,
    threshold = 0;
  while (threshold < heroTotal) {
    let limit = heroTotal;
    for (let i = 0; i < opponents.length; i++) {
      let x = opponents[i].total + extra[i];
      if (called[i] && x > threshold && x < limit) limit = x;
    }
    let ties = 1,
      lost = false,
      amount = limit - threshold;
    for (let i = 0; i < opponents.length; i++) {
      let x = opponents[i].total + extra[i];
      if (x <= threshold) continue;
      amount += Math.min(x, limit) - threshold;
      if (called[i]) {
        if (scores[i] > heroScore) lost = true;
        if (scores[i] === heroScore) ties++;
      }
    }
    for (let x of oldPot) amount += Math.max(0, Math.min(x, limit) - threshold);
    if (!lost) gain += amount / ties;
    threshold = limit;
  }
  return gain - invest;
}
function postflop(v, rnd) {
  const { legal: l, profile, stage, position: pos, players, moves } = v;
  const me = players[v.i],
    opps = players.filter((p) => !p.fold && p !== me),
    dead = players.filter((p) => p.fold).map((p) => p.total);
  const model = personalities[profile.style],
    cards = v.cards.map(id9),
    board = v.board.map(id9);
  const used = new Uint8Array(52);
  for (let c of [...cards, ...board]) used[c] = 1;
  const combos = combinations9.filter((x) => !used[x.a] && !used[x.b]),
    features = {};
  for (let street = 1; street <= stage; street++) {
    let b = board.slice(0, street + 2);
    features[street] = {
      made: strengthMap(combos, b),
      draw: combos.map(({ a, b: other }) => hasDraw(a, other, b)),
    };
  }
  const ranges = opps.map((p) => distribution(p, v, combos, features));
  const n = opps.length,
    size = l.pot + l.call,
    draws = hasDraw(...cards, board);
  const wet =
    board.some((a) => board.filter((c) => (a & 3) === (c & 3)).length >= 3) ||
    new Set(board.map((c) => c >> 2)).size < board.length;
  const block = cards.some(
    (c) =>
      c >> 2 === 12 && board.filter((b) => (b & 3) === (c & 3)).length >= 2,
  );
  const checked = moves.some(
    (e) => e.stage === stage && e.i === v.i && e.key === "check",
  );
  let effective = Math.min(
    l.cap,
    Math.max(...opps.map((p) => p.round + p.chips)),
  );
  const proposals = [{ type: "call", to: me.round + l.call }];
  if (l.canRaise) {
    let amounts = [0.33, 0.68, 1.05];
    if (profile.level >= 2) amounts.push(1.38);
    if (
      effective <= l.price + 2.35 * size ||
      (stage === 3 && effective <= l.price + 3.1 * size)
    )
      amounts.push(10);
    let distinct = new Set(
      amounts.map((x) =>
        clamp(
          Math.round(l.price + size * x),
          l.min,
          Math.max(l.min, effective),
        ),
      ),
    );
    for (let to of distinct) proposals.push({ type: "raise", to });
  }
  const trials = [600, 1200, 2400][profile.level - 1],
    out = board.slice(),
    ix = new Int32Array(n),
    scores = new Int32Array(n),
    roll = new Float64Array(n),
    called = new Uint8Array(n),
    extra = new Int32Array(n);
  let wins = 0,
    done = 0;
  for (let move of proposals) {
    move.ev = 0;
    move.folds = 0;
    move.invest = move.to - me.round;
  }
  for (let trial = 0; trial < trials; trial++) {
    let failed = false;
    for (let k = 0; k < n; k++) {
      let j = 0,
        idx;
      do {
        idx = drawIndex(ranges[k], rnd);
        j++;
      } while ((used[combos[idx].a] || used[combos[idx].b]) && j < 48);
      const { a, b } = combos[idx];
      if (used[a] || used[b]) {
        failed = true;
        break;
      }
      used[a] = used[b] = 2;
      ix[k] = idx;
      roll[k] = rnd();
    }
    if (failed) {
      for (let j = 0; j < 52; j++) if (used[j] === 2) used[j] = 0;
      continue;
    }
    for (let j = board.length; j < 5; j++) {
      let c;
      do {
        c = Math.floor(rnd() * 52);
      } while (used[c]);
      out[j] = c;
      used[c] = 2;
    }
    let score = scoreKnown(...cards, out),
      share = 1;
    for (let k = 0; k < n; k++) {
      let { a, b } = combos[ix[k]];
      scores[k] = scoreKnown(a, b, out);
      if (scores[k] > score) share = 0;
      else if (scores[k] === score && share) share++;
    }
    wins += share ? 1 / share : 0;
    for (let move of proposals) {
      let any = false;
      for (let k = 0; k < n; k++) {
        let p = opps[k],
          cost = Math.max(0, Math.min(p.chips, move.to - p.round)),
          x = features[stage].made[ix[k]],
          d = features[stage].draw[ix[k]];
        let odds = cost / (l.pot + move.invest + cost);
        let cutoff =
          0.27 +
          odds * 0.98 +
          (ranges[k].fold - 0.39) * 0.8 +
          (n - 1) * 0.025 -
          0.18 * d;
        let cont =
          cost === 0 ||
          roll[k] < 0.02 + 0.969 / (1 + Math.exp((cutoff - x) * 11));
        called[k] = Number(cont);
        extra[k] = cont ? cost : 0;
        any = any || cont;
      }
      if (!any) move.folds++;
      move.ev += payoff(
        score,
        scores,
        move.invest,
        me.total + move.invest,
        dead,
        opps,
        called,
        extra,
      );
    }
    done++;
    for (let j = 0; j < 52; j++) if (used[j] === 2) used[j] = 0;
  }
  const eq = wins / done;
  if (l.due) proposals.push({ type: "fold", invest: 0, ev: 0, folds: 0 });
  for (let m of proposals) {
    m.ev /= done;
    m.folds /= done;
    m.score = m.ev;
    if (m.type === "fold") continue;
    const future = (3 - stage) / 2;
    m.score -=
      future * (1 - eq) * (0.024 * size + (isLate(pos) ? 0 : 0.045 * size));
    if (m.type === "raise") {
      const fraction = (m.to - l.price) / size,
        weak = eq < 0.5 / n ** 0.45;
      m.score +=
        size *
        (model.big * Math.min(fraction, 1.5) +
          (checked && profile.style === 3 ? 0.04 : 0));
      m.score -=
        Math.max(0, m.invest - l.call) *
        (0.018 + 0.048 * future + 0.02 * (n - 1));
      if (weak)
        m.score +=
          size *
          ((block || draws ? model.bluff * 0.38 : 0) - (draws ? 0.02 : 0.06));
      if (!wet && eq > 0.76 && !l.due && stage < 3 && rnd() < model.trap)
        m.score -= 0.25 * size;
    } else if (l.due) m.score += l.call * (model.call - 1);
  }
  proposals.sort((a, b) => b.score - a.score);
  let first = proposals[0],
    second = proposals[1],
    mixed = second && first.score - second.score < 0.026 * size && rnd() < 0.22;
  let chosen = mixed ? second : first;
  let reason =
    chosen.type === "fold"
      ? "Цена продолжения выше оценки выигрыша."
      : chosen.type === "call"
        ? l.due
          ? "Колл сохраняет достаточно эквити с учётом цены."
          : "Чек сохраняет долю банка без дополнительного риска."
        : eq > 0.53
          ? "Ставка на вэлью против диапазонов продолжения."
          : draws
            ? "Полублеф с возможностью усилиться."
            : "Ставка с расчётом на фолды и долю банка при колле.";
  return {
    type: chosen.type,
    to: chosen.to,
    read: {
      style: model.type,
      pos,
      reason,
      mixed: !!mixed,
      eq,
      draws,
      block,
      wet,
      done,
      price: l.call / size,
      call: l.call,
      ranges: ranges.map((r) => ({ i: r.p.i, cap: r.cap, fold: r.fold })),
      options: proposals.map((m) => ({
        type: m.type,
        to: m.to,
        ev: m.ev,
        score: m.score,
        folds: m.folds,
        chosen: m === chosen,
      })),
    },
  };
}
function decide(v, random = Math.random) {
  return v.stage ? postflop(v, random) : preflop(v, random);
}

// 4. Предыдущее поколение для сравнения.
const legacy = (() => {
  const personalities = [
    {
      name: "Феликс",
      type: "Блефующий",
      desc: "Атакует после чеков, любит забирать небольшие банки и иногда ставит с пустой рукой.",
      loose: 0.08,
      agg: 0.66,
      bluff: 0.32,
      stick: 0.01,
      size: 0.66,
    },
    {
      name: "Ника",
      type: "Осторожная",
      desc: "Ждёт сильных карт. Не любит большие банки со средней рукой и редко блефует.",
      loose: -0.13,
      agg: 0.37,
      bluff: 0.028,
      stick: -0.05,
      size: 0.46,
    },
    {
      name: "Борис",
      type: "Любит коллы",
      desc: "Часто смотрит флоп, охотно доходит до вскрытия. Повышает в основном с сильными руками.",
      loose: 0.19,
      agg: 0.16,
      bluff: 0.018,
      stick: 0.13,
      size: 0.41,
    },
    {
      name: "Майя",
      type: "Ловушки",
      desc: "Скрывает силу руки за чеками. Даёт соперникам поставить первыми и отвечает чек-рейзом.",
      loose: -0.025,
      agg: 0.53,
      bluff: 0.095,
      stick: 0.045,
      size: 0.78,
    },
    {
      name: "Лев",
      type: "Напористый",
      desc: "Разыгрывает широкий диапазон, часто повышает префлоп и давит крупными ставками.",
      loose: 0.13,
      agg: 0.89,
      bluff: 0.23,
      stick: 0.025,
      size: 0.89,
    },
    {
      name: "София",
      type: "Расчётливая",
      desc: "Выбирает сильные стартовые руки. Расширяет диапазон в позиции и активно ставит на вэлью.",
      loose: -0.07,
      agg: 0.74,
      bluff: 0.09,
      stick: 0,
      size: 0.58,
    },
  ];
  const startValues = (() => {
    const deck = shuffled(() => 0.5),
      values = [];
    function rank(a, b) {
      const u = "--23456789TJQKA".indexOf(a[0]),
        v = "--23456789TJQKA".indexOf(b[0]),
        hi = Math.max(u, v),
        lo = Math.min(u, v),
        gap = hi - lo;
      if (!gap) return 13 + hi * 1.12;
      return (
        hi +
        0.51 * lo +
        (a[1] === b[1] ? 2.1 : 0) +
        (gap === 1 ? 1.35 : gap === 2 ? 0.55 : 0) +
        (hi === 14 ? 1.35 : 0)
      );
    }
    for (let i = 0; i < 52; i++)
      for (let j = i + 1; j < 52; j++) values.push(rank(deck[i], deck[j]));
    return (cards) => values.filter((x) => x > rank(...cards)).length / 1326;
  })();
  function decide(v, random = Math.random) {
    const { cards, stage, board, profile, moves, i, position, active, canAct } =
        v,
      l = v.legal;
    const t = personalities[profile.style],
      skill = (profile.level - 1) / 5;
    const call = { type: "call" },
      drop = l.due ? { type: "fold" } : call;
    const raises = moves.filter(
      (e) => e.stage === stage && ["raise", "bet"].includes(e.key),
    );
    const last = raises.at(-1),
      caller = last && v.previous[last.i];
    const pos = [1, -0.8, -0.4, -1, -0.28, 0.6][position];
    const bias =
      caller && caller.hands >= 6
        ? clamp((caller.pfr + 3) / (caller.hands + 15) - 0.18, -0.12, 0.15) *
          skill
        : 0;
    const err = (random() + random() - 1) * (0.36 - 0.32 * skill);
    const risk = l.call / (l.pot + l.call);
    function raise(wanted) {
      if (!l.canRaise) return call;
      let to = clamp(Math.round(wanted), l.min, l.cap);
      if (to > l.cap * 0.83) to = l.cap;
      return { type: "raise", to };
    }
    if (!stage) {
      let top = startValues(cards);
      let perceived = clamp(top + err, 0, 1);
      let limit = 0.32 + t.loose + skill * pos * 0.1 + (1 - skill) * 0.115;
      if (!raises.length) {
        if (perceived > limit && random() > t.bluff * 0.46) return drop;
        if (
          l.canRaise &&
          (perceived < 0.026 || random() < t.agg * (1.07 + skill * 0.26)) &&
          !(profile.style === 3 && perceived < 0.045 && random() < 0.58)
        ) {
          let limps = moves.filter((e) => e.key === "call").length;
          return raise(
            BB * (1.85 + 1.5 * t.size + limps * 0.72 + random() * 0.46),
          );
        }
        return call;
      }
      let defend =
        limit * 0.69 +
        (position === 2 || position === 0 ? 0.07 : 0) +
        t.stick +
        bias -
        (risk - 0.24) * (0.72 + skill * 0.28) -
        0.055 * (raises.length - 1) -
        0.034 * Math.log2(Math.max(1, l.price / (3 * BB)));
      let premium = 0.012 + (0.045 + t.loose * 0.07) / raises.length;
      if (
        perceived < Math.max(0.013, premium) ||
        (random() < (t.bluff * 0.15) / raises.length && perceived < 0.21)
      ) {
        if (
          l.canRaise &&
          raises.length < 4 &&
          (perceived < 0.014 || random() < 0.4 + t.agg * 0.6)
        )
          return raise(l.price * (2.15 + t.size + 0.4 * random()));
        return call;
      }
      if (perceived > Math.max(0.022, defend) && random() > 0.08 * (1 - skill))
        return drop;
      return call;
    }
    const samples = [72, 145, 260, 470, 820, 1550][profile.level - 1];
    let eq = equityEngine(
      [...cards, ...board],
      active - 1,
      "",
      samples,
      true,
    ).eq;
    let checked = moves.some(
      (e) => e.stage === stage && e.i === i && e.key === "check",
    );
    let lead = 1 / active;
    let texture = board.some(
      (a) => board.filter((b) => a[1] === b[1]).length >= 3,
    );
    let pressure =
      (0.035 +
        0.035 * stage +
        0.046 * (raises.length - 1) +
        0.09 * (l.call / Math.max(1, l.pot)) +
        (texture ? 0.015 : 0)) *
      skill;
    let adjusted = clamp(
      eq +
        err +
        (1 - skill) * 0.055 +
        pos * 0.02 * skill +
        (l.due ? bias - pressure : 0),
      0,
      1,
    );
    let size =
      t.size * (0.8 + random() * 0.45) + (skill > 0.5 && eq > 0.88 ? 0.11 : 0);
    let bet = () => raise(l.price + (l.pot + l.call) * size);
    let canBluff = canAct === active && raises.length < 2;
    let bluff = canBluff ? (t.bluff * (1 + pos * 0.33)) / (active - 1) : 0;
    if (!l.due) {
      if (!l.canRaise) return call;
      if (
        profile.style === 3 &&
        eq > lead + 0.18 &&
        stage < 3 &&
        random() < 0.7
      )
        return call;
      if (
        (adjusted > lead + 0.09 && random() < t.agg * 0.84 + adjusted * 0.29) ||
        (adjusted < lead && random() < bluff)
      )
        return bet();
      return call;
    }
    if (l.canRaise && raises.length < 3) {
      let strong = Math.max(0.56, lead + 0.23) + raises.length * 0.025;
      if (
        adjusted > strong &&
        random() < t.agg + 0.11 + (checked && profile.style === 3 ? 0.43 : 0)
      )
        return bet();
      if (adjusted < lead && random() < bluff * 0.26) return bet();
    }
    let margin =
      0.035 + (active - 2) * 0.012 + (stage === 3 ? 0 : 0.018) - t.stick;
    if (adjusted >= risk + margin || random() < (1 - skill) * 0.08) return call;
    return drop;
  }

  return decide;
})();

// 5. Повторяемые тесты.
function example() {
  N = 9;
  let s = 872;
  const rng = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  let t = tableState({
    seats: all().map((i) => ({ style: i, level: 3 })),
    buy: 1000,
    watch: true,
  });
  function show() {
    for (let j = 0; j < 180; j++) {
      const h = deal(t, rng);
      while (!h.done) {
        const v = observe(t),
          m = decide(v, rng);
        if (
          h.stage === 1 &&
          v.legal.due &&
          h.id > 18 &&
          m.type === "raise" &&
          m.read.eq > 0.57 &&
          m.read.options.length > 4 &&
          !m.read.mixed
        ) {
          console.log(
            JSON.stringify({
              id: h.id,
              player: v.i,
              position: v.position,
              board: h.board,
              hand: v.cards,
              pot: pot(h),
              moves: v.moves,
              m,
            }),
          );
          return;
        }
        apply(t, m);
      }
    }
  }
  show();
}
function benchmark(blocks) {
  let seed = 77318752;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  N = 6;
  let gain = 0,
    hands = 0,
    by = [],
    win = 0,
    pre = 0,
    post = 0;
  for (let block = 0; block < blocks; block++) {
    let delta = 0;
    let t = tableState({
      seats: all().map((i) => ({ style: (i + block) % 9, level: 3 })),
      buy: 1000,
      watch: true,
    });
    for (let j = 0; j < 100; j++) {
      const h = deal(t, rnd);
      while (!h.done) {
        const v = observe(t);
        let m;
        if ((v.i + block) % 2 === 0) {
          m = decide(v, rnd);
          if (v.stage) post++;
          else pre++;
        } else {
          m = legacy(
            {
              ...v,
              previous: t.stats,
              active: live(h).length,
              canAct: live(h).filter((p) => p.chips).length,
              position: after(v.i, -h.btn),
              profile: { style: (v.i + Math.floor(block / 2)) % 6, level: 6 },
            },
            rnd,
          );
        }
        apply(t, m);
      }
      hands++;
    }
    delta = sum(t.stats.map((s, i) => ((i + block) % 2 === 0 ? s.profit : 0)));
    by.push(delta);
    gain += delta;
    win += Number(delta > 0);
  }
  let avg = gain / by.length,
    sd = Math.sqrt(sum(by.map((x) => (x - avg) ** 2)) / (by.length - 1));
  console.log(
    JSON.stringify({
      hands,
      blocks: by.length,
      win,
      gain,
      bb100: (gain * 100) / (BB * 3 * hands),
      pre,
      post,
      stderr: sd / Math.sqrt(by.length) / BB / 3,
      by,
    }),
  );
}
if (require.main === module) {
  if (process.argv[2] === "--match") {
    const rounds = Number(process.argv[3] || 120);
    if (!Number.isInteger(rounds) || rounds < 2)
      throw Error("Нужно не меньше двух серий");
    benchmark(rounds);
  } else example();
}
module.exports = {
  personalities,
  chart,
  cuts,
  observe,
  decide,
  apply,
  deal,
  tableState,
  legal,
  example,
  benchmark,
};

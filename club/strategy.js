const cuts = {
  BTN: 0.45,
  SB: 0.38,
  BB: 0.29,
  UTG: 0.133,
  'UTG+1': 0.15,
  MP: 0.17,
  LJ: 0.195,
  HJ: 0.23,
  CO: 0.31,
};
const ranks9 = '23456789TJQKA',
  suits9 = 'cdhs';
const id9 = (c) => ranks9.indexOf(c[0]) * 4 + suits9.indexOf(c[1]);
function class9(a, b) {
  const hi = Math.max(a >> 2, b >> 2),
    lo = Math.min(a >> 2, b >> 2);
  return ranks9[hi] + ranks9[lo] + (hi === lo ? '' : (a & 3) === (b & 3) ? 's' : 'o');
}
// Приближённый порядок стартовых рук. Вес пары 6, одномастной руки 4, разномастной 12.
const chart = (() => {
  const ordered = `AA KK QQ AKs JJ AKo AQs TT AJs KQs AQo 99 ATs KJs QJs KQo AJo 88 KTs QTs
 JTs A9s ATo 77 KJo A5s A8s K9s T9s A4s QJo A7s 66 J9s A6s Q9s A3s KTo 98s
 A2s T8s 55 QTo K8s JTo 87s K7s Q8s J8s A9o 44 K6s 97s 76s A8o K5s K9o T7s
 Q7s 33 86s 65s J7s K4s A7o Q9o 22 K3s 96s A5o K2s Q6s T9o 75s 54s J9o
 A4o A6o Q5s 85s Q4s 64s 98o A3o 95s K8o Q3s T6s J6s A2o Q2s 74s 87o T8o
 53s K7o J5s Q8o J8o 76o 43s 84s 97o 65o K6o J4s 63s T5s`
    .trim()
    .split(/\s+/);
  const allClasses = new Set();
  for (let a = 0; a < 52; a++) for (let b = 0; b < a; b++) allClasses.add(class9(a, b));
  const result = {};
  let offset = 0;
  for (let h of new Set([...ordered, ...[...allClasses].reverse()])) {
    const weight = h.length === 2 ? 6 : h[2] === 's' ? 4 : 12;
    result[h] = (offset + weight / 2) / 1326;
    offset += weight;
  }
  return result;
})();
const combinations9 = [];
for (let a = 0; a < 52; a++) for (let b = 0; b < a; b++) combinations9.push({ a, b, q: chart[class9(a, b)] });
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
const isRaise = (e) => e.key === 'raise' || e.key === 'bet';
const isLate = (p) => ['BTN', 'CO'].includes(p);
const probs = [0.5, 0.78, 1];
// Shrink frequencies once in assessment(). Apply a bounded deviation from
// the relevant prior at exactly one point in each calculation. Table HUD
// statistics include the same hands, so adding them again would double count.
function opponentPrior(field) {
  return {
    v: field === 2 ? 0.6 : 0.27,
    r: field === 2 ? 0.37 : 0.18,
    three: 0.082,
    steal: 0.55,
    fold: 0.39,
    attack: 0.26,
    weak: 0.28,
  };
}
const adjustmentNotes = {
  v: ['Редко входит в банк, диапазон колла уже.', 'Часто входит в банк, диапазон колла шире.'],
  r: ['Редкие рейзы сужают оценку диапазона.', 'Частые рейзы расширяют оценку диапазона.'],
  three: [
    'Редко делает 3-бет, диапазон повторного рейза уже.',
    'Часто делает 3-бет, диапазон повторного рейза шире.',
  ],
  steal: ['Защищает блайнды, реже пробуем кражу.', 'Часто отдаёт блайнды, чаще пробуем кражу.'],
  fold: ['Редко сбрасывает, блеф менее выгоден.', 'Часто сбрасывает, блеф выгоднее.'],
  attack: ['Редкие ставки указывают на сильный диапазон.', 'Часто ставит, возможны более слабые руки.'],
  weak: [
    'На вскрытии реже показывает слабую ставку на ривере.',
    'На вскрытии чаще показывает слабую ставку на ривере.',
  ],
};
function tendency(v, p, metric, max) {
  const m = p.estimate;
  if (!m?.confidence) return 0;
  const delta = clamp(m[metric] - v.prior[metric], -max, max) * m.confidence * probs[v.profile.level - 1];
  const impact = Math.abs(delta) / max;
  if (impact > 0.16 && impact > (v.adjustment?.impact || 0))
    v.adjustment = { i: p.i, impact, reason: adjustmentNotes[metric][Number(delta > 0)] };
  return delta;
}
function preflop(v, rnd) {
  const { i, position: p, legal: l, players, moves, profile } = v,
    t = personalities[profile.style],
    level = profile.level;
  const skill = probs[level - 1],
    hand = class9(...v.cards.map(id9)),
    q = chart[hand];
  const raises = moves.filter(isRaise),
    count = raises.length,
    last = raises.at(-1);
  const limps = moves.filter((e) => e.key === 'call').length,
    flat = last ? moves.slice(moves.indexOf(last) + 1).filter((e) => e.key === 'call').length : 0;
  const bb = p === 'BB',
    sb = p === 'SB',
    ip = isLate(p),
    blind = sb || bb,
    active = players.filter((x) => !x.fold && x.i !== i);
  const stack = Math.min(l.cap, Math.max(...active.map((x) => x.chips + x.round))) / BB;
  const blockers = hand[0] === 'A' && hand.endsWith('s') && '2345'.includes(hand[1]);
  const spec =
    hand.length === 2 ||
    (hand.endsWith('s') && Math.abs((id9(v.cards[0]) >> 2) - (id9(v.cards[1]) >> 2)) === 1);
  const price = l.call / (l.pot + l.call);
  let open = (N === 2 && p === 'BTN' ? 0.78 : cuts[p]) + (N === 6 && p === 'UTG' ? 0.047 : 0) + t.open;
  if (!count && (ip || sb)) {
    const blinds = active.filter((x) => ['BB', 'SB'].includes(x.pos) && x.chips);
    const overfold = limps
      ? 0
      : sum(blinds.map((x) => tendency(v, x, 'steal', 0.18))) / Math.max(1, blinds.length);
    open += overfold * 0.4 + (profile.style === 7 ? 0.064 : 0);
  }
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
  const response = (type, reason, to) => ({ type, to, read: { ...data, reason } });
  const consider = (size, reason) => {
    if (!l.canRaise) return response('call', 'Повышение закрыто. Рука проходит порог продолжения.');
    let to = clamp(Math.round(size), l.min, l.cap);
    if (to > 0.68 * l.cap) to = l.cap;
    return response('raise', reason, to);
  };
  if (!count) {
    if (adjusted > open && !(blockers && ip && rnd() < 0.42))
      return response(
        l.due ? 'fold' : 'call',
        l.due ? 'Рука за пределами диапазона входа с этой позиции.' : 'Бесплатный флоп на большом блайнде.',
      );
    if ((limps && spec && q > 0.095 && stack > 24 && rnd() < 0.46) || (sb && q > 0.2 && rnd() < 0.48))
      return response('call', 'Недорогой вход с рукой, которой полезно увидеть флоп.');
    if (bb && q > open * 0.64)
      return response('call', 'На большом блайнде можно посмотреть флоп без доплаты.');
    let size = (blind ? 3.3 : ip ? 2.23 : 2.48) + limps * 0.92;
    return consider(
      stack <= 12 && q < open * 0.65 ? l.cap : size * BB,
      limps
        ? 'Изоляция после лимпа. Размер увеличен за каждого вошедшего.'
        : ip || sb
          ? 'Попытка забрать блайнды с поздней позиции.'
          : 'Открытие из позиционного диапазона.',
    );
  }
  let opener = players[last.i],
    base = N === 2 ? 0.7 : cuts[opener.pos],
    delta = count === 1 ? tendency(v, opener, 'r', 0.135) : 0,
    pfr = (v.prior?.r ?? 0.18) + delta,
    reraise = count === 2 ? 0.082 + tendency(v, opener, 'three', 0.06) : 0.082;
  let width = clamp(count === 1 ? base * (1 + delta * 3.3) : count === 2 ? reraise : 0.032, 0.018, 0.6);
  let expensive = l.price > 5 * BB && count === 1;
  let defend =
    count === 1
      ? (bb ? 0.26 : ip ? 0.114 : sb ? 0.079 : 0.081) + width * (bb ? 0.58 : 0.32)
      : count === 2
        ? 0.042 + width * 0.43
        : 0.025;
  defend *= t.call * (1 + skill * clamp((0.265 - price) * 2, -0.48, 0.28));
  if (expensive) defend *= clamp((4 * BB) / l.price, 0.1, 0.76);
  if (bb && profile.style === 2 && count === 1) defend += 0.052;
  if (stack < 18 || l.price >= l.cap * 0.4)
    defend = Math.min(defend, 0.015 + width * 0.21 + Math.max(0, 0.35 - price) * 0.25);
  let value = (count === 1 ? 0.021 + width * 0.115 : count === 2 ? 0.011 + width * 0.095 : 0.011) * t.three;
  if (flat && profile.style === 6 && count === 1) value *= 1.38;
  if (expensive) value = Math.min(value, 0.024);
  Object.assign(data, { width, defend, value, pfr, seen: opener.estimate?.seen ?? 0, target: opener.i });
  let bluff =
    blockers &&
    count < 3 &&
    !expensive &&
    stack > 34 &&
    rnd() < t.bluff * (flat && profile.style === 6 ? 3.4 : 1.55);
  if (l.canRaise && (q < 0.009 || adjusted < value || bluff)) {
    let to = l.price * ((count === 1 ? (blind ? 4 : 3.05) : blind ? 2.56 : 2.22) + flat * 0.77);
    if (stack < 21 || count >= 3 || to > stack * BB * 0.51) to = Math.min(l.cap, Math.max(to, stack * BB));
    return consider(
      to,
      bluff && adjusted >= value
        ? 'Блеф с одномастным тузом, который блокирует часть сильных рук.'
        : flat
          ? 'Сквиз против рейза и колла.'
          : 'Рука входит в диапазон повторного повышения.',
    );
  }
  if (
    !l.due ||
    q < 0.011 ||
    adjusted < defend ||
    (count === 1 && spec && stack * BB > l.call * 22 && price < 0.25 && q < 0.38)
  )
    return response('call', 'Цена продолжения и оценка диапазона допускают колл.');
  return response('fold', 'Вне диапазона защиты при такой цене и истории повышений.');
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
    if ([15, 23, 27, 29, 30].includes(x) && ((1 << ((a >> 2) + 1)) | (1 << ((b >> 2) + 1))) & (31 << i))
      return true;
  }
  return false;
}
function distribution(p, v, combos, features) {
  const moves = v.moves,
    pre = moves.filter((e) => !e.stage);
  let last = pre.filter((e) => e.i === p.i && ['call', 'raise'].includes(e.key)).at(-1);
  let n = last ? pre.slice(0, pre.indexOf(last) + 1).filter(isRaise).length : 0;
  let cap =
    last?.key === 'raise'
      ? n > 2
        ? 0.035
        : n === 2
          ? 0.075 + tendency(v, p, 'three', 0.055)
          : (N === 2 ? 0.7 : cuts[p.pos]) * (1 + 3.3 * tendency(v, p, 'r', 0.135))
      : last
        ? ((p.pos === 'BB' ? 0.43 : 0.29) + tendency(v, p, 'v', 0.16)) / (n >= 2 ? 2.5 : 1)
        : 0.98;
  cap = clamp(cap, 0.025, 1);
  const actions = moves.filter((e) => e.stage && e.i === p.i);
  // Only tilt the last aggressive action, not every raise in a long line.
  // Revealed weak river bets change the river response, never the flop.
  const aggressive = actions.filter(isRaise).at(-1);
  const tilt = aggressive
    ? clamp(
        tendency(v, p, 'attack', 0.18) * 1.75 +
          (aggressive.stage === 3 ? tendency(v, p, 'weak', 0.18) * 2.4 : 0),
        -0.48,
        0.6,
      )
    : 0;
  let cumulative = new Float64Array(combos.length),
    total = 0;
  let skill = probs[v.profile.level - 1];
  for (let k = 0; k < combos.length; k++) {
    let { q } = combos[k],
      weight = 0.012 + 0.988 / (1 + Math.exp((q - cap) / (0.014 + cap * 0.145)));
    if (last?.key === 'call' && q < 0.038) weight *= 0.36;
    for (let e of actions) {
      const { made, draw } = features[e.stage],
        x = made[k],
        d = draw[k];
      if (e.key === 'check') weight *= 1 - 0.49 * x ** 4;
      if (e.key === 'call') weight *= 0.09 + 0.73 * x + 0.26 * d - 0.53 * x ** 12;
      if (isRaise(e)) {
        const weakWeight = 0.026 + 0.19 * d + 0.058 * (1 - x);
        weight *=
          weakWeight * (e === aggressive ? 1 + tilt : 1) +
          x ** (2 + Math.min(3, (e.add / Math.max(1, e.pot)) * 2));
      }
    }
    total += Math.pow(weight, skill);
    cumulative[k] = total;
  }
  const fold = 0.39 + (p.chips && v.legal.canRaise ? tendency(v, p, 'fold', 0.155) : 0);
  return { cap, p, cumulative, total, fold, tilt };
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
function payoff(heroScore, scores, invest, heroTotal, oldPot, opponents, called, extra) {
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
  const block = cards.some((c) => c >> 2 === 12 && board.filter((b) => (b & 3) === (c & 3)).length >= 2);
  const checked = moves.some((e) => e.stage === stage && e.i === v.i && e.key === 'check');
  let effective = Math.min(l.cap, Math.max(...opps.map((p) => p.round + p.chips)));
  const proposals = [{ type: 'call', to: me.round + l.call }];
  if (l.canRaise) {
    let amounts = [0.33, 0.68, 1.05];
    if (profile.level >= 2) amounts.push(1.38);
    if (effective <= l.price + 2.35 * size || (stage === 3 && effective <= l.price + 3.1 * size))
      amounts.push(10);
    let distinct = new Set(
      amounts.map((x) => clamp(Math.round(l.price + size * x), l.min, Math.max(l.min, effective))),
    );
    for (let to of distinct) proposals.push({ type: 'raise', to });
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
        let cutoff = 0.27 + odds * 0.98 + (ranges[k].fold - 0.39) * 0.8 + (n - 1) * 0.025 - 0.18 * d;
        let cont = cost === 0 || roll[k] < 0.02 + 0.969 / (1 + Math.exp((cutoff - x) * 11));
        called[k] = Number(cont);
        extra[k] = cont ? cost : 0;
        any = any || cont;
      }
      if (!any) move.folds++;
      move.ev += payoff(score, scores, move.invest, me.total + move.invest, dead, opps, called, extra);
    }
    done++;
    for (let j = 0; j < 52; j++) if (used[j] === 2) used[j] = 0;
  }
  const eq = wins / done;
  if (l.due) proposals.push({ type: 'fold', invest: 0, ev: 0, folds: 0 });
  for (let m of proposals) {
    m.ev /= done;
    m.folds /= done;
    m.score = m.ev;
    if (m.type === 'fold') continue;
    const future = (3 - stage) / 2;
    m.score -= future * (1 - eq) * (0.024 * size + (isLate(pos) ? 0 : 0.045 * size));
    if (m.type === 'raise') {
      const fraction = (m.to - l.price) / size,
        weak = eq < 0.5 / n ** 0.45;
      m.score += size * (model.big * Math.min(fraction, 1.5) + (checked && profile.style === 3 ? 0.04 : 0));
      m.score -= Math.max(0, m.invest - l.call) * (0.018 + 0.048 * future + 0.02 * (n - 1));
      if (weak) m.score += size * ((block || draws ? model.bluff * 0.38 : 0) - (draws ? 0.02 : 0.06));
      if (!wet && eq > 0.76 && !l.due && stage < 3 && rnd() < model.trap) m.score -= 0.25 * size;
    } else if (l.due) m.score += l.call * (model.call - 1);
  }
  proposals.sort((a, b) => b.score - a.score);
  let first = proposals[0],
    second = proposals[1],
    mixed = second && first.score - second.score < 0.026 * size && rnd() < 0.22;
  let chosen = mixed ? second : first;
  let reason =
    chosen.type === 'fold'
      ? 'Цена продолжения выше оценки выигрыша.'
      : chosen.type === 'call'
        ? l.due
          ? 'Колл сохраняет достаточно эквити с учётом цены.'
          : 'Чек сохраняет долю банка без дополнительного риска.'
        : eq > 0.53
          ? 'Ставка на вэлью против диапазонов продолжения.'
          : draws
            ? 'Полублеф с возможностью усилиться.'
            : 'Ставка с расчётом на фолды и долю банка при колле.';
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
      ranges: ranges.map((r) => ({ i: r.p.i, cap: r.cap, fold: r.fold, tilt: r.tilt })),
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

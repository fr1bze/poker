const assert = require('node:assert/strict');
let seed = 17350;
function rng() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const mem = {};
let countHands = 0,
  tests = 0;
function playhand(t, policy = 'call') {
  const h = nextDeal(t, rng);
  assert.equal(sum(h.starting), sum(h.players.map((p) => p.chips)) + (h.done ? 0 : pot(h)));
  if (h.bomb) {
    assert(h.stage > 0);
    assert(h.events.every((e) => ['bomb', 'back'].includes(e.key)));
    for (const e of h.events.filter((e) => e.key === 'bomb'))
      assert.equal(e.add, Math.min(h.starting[e.i], BB * h.bomb));
  }
  if (N === 2 && !h.bomb && !h.done) assert.equal(h.actor, h.btn);
  let turns = 0;
  while (!h.done) {
    const i = h.actor,
      l = legal(h);
    assert(turns++ < 180);
    let move;
    if (policy === 'ai' && i) {
      move = botAction(t, mem, rng);
      assert(!JSON.stringify(t.logs).includes('deck'));
    } else if (policy === 'call') move = { type: 'call' };
    else if (rng() < 0.21 && l.canRaise) move = { type: 'raise', to: l.cap };
    else move = l.due && rng() < 0.22 ? { type: 'fold' } : { type: 'call' };
    if (!i) humanSample(t, move);
    apply(t, move);
    assert.equal(sum(h.starting), sum(h.players.map((p) => p.chips)) + (h.done ? 0 : pot(h)));
    tests++;
  }
  countHands++;
  assert.equal(sum(h.paid), pot(h));
  remember(t, mem);
  assert(!JSON.stringify(t.samples).includes('"cards"'));
  return result(t);
}
for (const tour of [false, true])
  for (const index of [0, 1, 2, 3, 4])
    for (const n of [6, 9])
      for (const freq of ['circle', 'twice', 'random', 'always']) {
        const bomb = freq === 'circle' ? 3 : freq === 'twice' ? 4 : freq === 'always' ? 3 : 0;
        const t = newSession(
          { tour, index, n, skill: 2, buy: cashTiers[index][2], bomb, freq },
          [0, 1, 2, 3, 4, 5, 6, 7],
          Array(9).fill('Bot'),
          rng,
        );
        let hands = 0,
          done = false;
        while (tour ? !done : hands < 12) {
          t.activeTime = hands * 200000;
          done = playhand(t, hands === 1 && freq === 'random' ? 'ai' : 'random');
          if (tour) assert.equal(sum(t.stacks), t.cfg.buy * t.field);
          if (!tour && done) t.stacks[0] = t.cfg.buy;
          assert(++hands < 150);
        }
      }
const tab = newSession(
  { tour: false, index: 1, n: 6, skill: 3, buy: 100, bomb: 4, freq: 'circle' },
  [0, 1, 2, 3, 4],
  Array(6).fill('Bot'),
  rng,
);
for (let r = 0; r < 4; r++) {
  let c = 0;
  for (let i = 0; i < 6; i++) {
    playhand(tab);
    c += !!tab.h.bomb;
  }
  assert.equal(c, 1);
}
console.log({ countHands, tests, mem: Object.keys(mem).length });
const duel = newSession(
  { tour: true, index: 0, n: 2, skill: 3, buy: 100, bomb: 0, freq: 'circle' },
  [2],
  ['D', 'M', 'V'],
);
duel.activeTime = 599999;
nextDeal(duel, rng);
assert.equal(BB, 40);
assert.equal(SB, 20);
assert.equal(duel.h.actor, 0);
duel.activeTime = 600000;
assert.equal(duel.h.bb, 40);
apply(duel, { type: 'fold' });
result(duel);
nextDeal(duel, rng);
assert.equal(BB, 60);
assert.equal(duel.h.btn, 1);
duel.activeTime = 1200000;
apply(duel, { type: 'fold' });
result(duel);
nextDeal(duel, rng);
assert.equal(BB, 80);
const learn = newSession(
  { tour: false, index: 1, n: 6, skill: 3, buy: 100, bomb: 0, freq: 'circle' },
  [0, 1, 2, 3, 4],
  Array(6).fill('Bot'),
  rng,
);
nextDeal(learn, rng);
apply(learn, { type: 'raise', to: 3 * BB });
const key = memoryKey(learn, learn.cfg.seats[1]);
const model = {
  seen: 180,
  h: 90,
  r: 45,
  v: 65,
  pf: 5,
  pn: 18,
  post: 45,
  agg: 24,
  weak: 3,
  sd: 6,
  steal: 0,
  stealN: 6,
};
const wide = botAction(learn, { [key]: model }, () => 0.5);
const tight = botAction(learn, { [key]: { ...model, r: 2, v: 10 } }, () => 0.5);
assert(wide.read.defend > tight.read.defend);
assert.equal(assessment(learn, {}, 1).seen, 0);
assert(!('deck' in observe(learn)));
assert(observe(learn).players.every((p) => !p.cards));
console.log('10 min / heads-up / adaptive ranges OK', wide.read.defend, tight.read.defend);

// Keep the deck in rank/suit order. The expected cards below do not depend on dealingOrder.
const ordered = () => 0.999999;
const deckOrder = shuffled(ordered);
function fixture(n, options = {}) {
  const ids = Array.from({ length: n - 1 }, (_, i) => i);
  return newSession(
    { tour: false, index: 1, n, skill: 3, buy: 100, bomb: 0, freq: 'always', ...options },
    ids,
    ids.map((i) => 'Bot ' + i),
    ordered,
  );
}
assert.deepEqual(seatChoices, [2, 6, 7, 8, 9]);
for (const [index, cup] of cups.entries()) {
  assert.deepEqual(cupFor(index), cup);
  for (const n of seatChoices) {
    const shares =
      n === 2
        ? [100]
        : n <= 7
          ? index === 3
            ? [70, 30]
            : [65, 35]
          : index === 4
            ? [55, 30, 15]
            : [50, 30, 20];
    const band = cupFor(index, n);
    assert.deepEqual(band.slice(1), [cup[1], n, cup[3], cup[4], shares]);
    assert.equal(sum(band[5]), 100);
    const t = fixture(n, { tour: true, index });
    assert.equal(t.field, n);
    assert.deepEqual(t.stacks, Array(n).fill(cup[3]));
    // Simulate each final place after earlier opponents have already left.
    for (let place = 1; place <= n; place++) {
      const final = structuredClone(t);
      const remaining = Math.max(2, place);
      final.out = final.cfg.seats.slice(remaining).map((seat, i) => ({ seat, place: n - i }));
      final.stacks.fill(0, remaining);
      cleanSeats(final);
      final.h = { starting: final.stacks.slice() };
      const winner = place === 1 ? 0 : 1;
      final.stacks[winner] += final.stacks[1 - winner];
      final.stacks[1 - winner] = 0;
      assert.deepEqual(result(final), { place, prize: (cup[1] * n * (shares[place - 1] || 0)) / 100 });
    }
  }
}

function checkDeal(h, steps) {
  const n = h.players.length;
  const order = Array.from({ length: n }, (_, i) => (h.btn + i + 1) % n);
  const rounds = [0, 1].flatMap((round) => order.map((seat) => ({ seat, round })));
  assert.deepEqual(dealingOrder(h), rounds);
  const p = planHand(h, { deal: true, boardLen: 0 }, 1);
  assert.equal(Object.keys(p.holes).length, n);
  for (const [k, { seat, round }] of rounds.entries()) {
    assert.equal(h.players[seat].cards[round], deckOrder[k]);
    assert.deepEqual(p.throws[k], p.holes[seat][round]);
    assert.equal(p.throws[k].index, seat);
    assert.equal(p.throws[k].target, 'seat');
    if (k) assert(p.throws[k].delay > p.throws[k - 1].delay);
  }
  assert.deepEqual(
    p.throws.slice(2 * n).map((s) => s.target),
    steps,
  );
  return p;
}
function checkBoard(h, p, previous) {
  const cards = deckOrder.slice(2 * h.players.length);
  const burns = [0, 4, 6],
    board = [1, 2, 3, 5, 7],
    streets = [[0, 1, 2], [3], [4]];
  assert.deepEqual(
    h.burned,
    burns.slice(0, h.stage).map((i) => cards[i]),
  );
  assert.deepEqual(
    h.board,
    board.slice(0, [0, 3, 4, 5][h.stage]).map((i) => cards[i]),
  );
  assert.deepEqual(h.deck, cards.slice(h.board.length + h.burned.length));
  assert.deepEqual(Object.keys(p.board).map(Number), h.board.map((_, i) => i).slice(previous));
  const dealt = [0, 1, 2].filter((i) => i < h.stage && streets[i][0] >= previous);
  assert.deepEqual(Object.keys(p.burns).map(Number), dealt);
  const expected = dealt.flatMap((i) => [p.burns[i], ...streets[i].map((j) => p.board[j])]);
  assert.deepEqual(
    p.throws.filter((s) => s.target !== 'seat'),
    expected,
  );
  let last = p.throws.filter((s) => s.target === 'seat').at(-1)?.delay ?? 0;
  for (const i of dealt) {
    let delivery = p.burns[i].delay;
    assert(delivery > last);
    for (const j of streets[i]) {
      const s = p.board[j];
      assert(delivery < s.delay && s.delay < s.flip && last < s.flip);
      delivery = s.delay;
      last = s.flip;
    }
  }
  if (!h.done) return;
  for (const player of h.players.slice(1)) {
    const pair = p.holes[player.i];
    if (player.fold || live(h).length === 1) assert(!pair);
    else {
      assert.equal(pair.length, 2);
      assert(last < pair[0].flip && pair[0].flip < pair[1].flip && pair[1].flip < p.settleAt);
    }
  }
  assert(p.settleAt < p.end);
}
for (const n of seatChoices) {
  for (let btn = 0; btn < n; btn++) {
    const t = fixture(n);
    t.button = btn;
    const h = nextDeal(t, ordered);
    assert.equal(h.players.length, n);
    assert.equal(h.actor, n === 2 ? btn : (btn + 3) % n);
    assert.deepEqual(
      h.events.map((e) => e.i),
      n === 2 ? [btn, 1 - btn] : [(btn + 1) % n, (btn + 2) % n],
    );
    const before = structuredClone(h);
    checkBoard(h, checkDeal(h, []), 0);
    assert.deepEqual(h, before);
    if (n > 2) apply(t, { type: 'fold' });
    while (!h.done) {
      const boardLen = h.board.length;
      apply(t, { type: 'call' });
      if (h.done || h.board.length !== boardLen)
        checkBoard(h, planHand(h, { boardLen, collect: true }, 1), boardLen);
    }
  }
  const t = fixture(n, { bomb: 4 });
  const h = nextDeal(t, ordered);
  assert.equal(h.stage, 1);
  assert.equal(h.actor, (h.btn + 1) % n);
  assert.equal(pot(h), n * 4 * h.bb);
  checkBoard(h, checkDeal(h, ['burn', 'board', 'board', 'board']), 0);
  // A called shove on the flop must only add the turn and river.
  apply(t, { type: 'raise', to: legal(h).cap });
  for (let i = 1; i < n; i++) apply(t, { type: 'call' });
  assert(h.done);
  checkBoard(h, planHand(h, { boardLen: 3, collect: true, add: true }, 1), 3);
}
{
  const t = fixture(2, { tour: true, index: 0 });
  t.stacks = [t.base / 2, t.base];
  const h = nextDeal(t, ordered);
  assert(h.done && h.events[0].allin && h.events[1].allin);
  assert.equal(sum(h.paid), t.base);
  checkBoard(h, checkDeal(h, ['burn', 'board', 'board', 'board', 'burn', 'board', 'burn', 'board']), 0);
}
{
  const t = fixture(2);
  const h = nextDeal(t, ordered);
  apply(t, { type: 'fold' });
  assert(h.done);
  const p = planHand(h, { boardLen: 0 }, 1);
  assert.deepEqual(p.throws, []);
  checkBoard(h, p, 0);
}
console.log('Seat counts / payouts / dealing order / burn cards / blind all-in / bomb pots / showdown OK');

// Swapping chairs should preserve the absolute button, all other seat
// assignments, and clockwise action even when the table becomes heads-up.
for (const n of seatChoices) {
  const start = initialChair(n);
  assert.deepEqual(opponents(n), drawOrder[n]);
  assert.equal(new Set(layout(n)).size, n);
  assert(!layout(n).includes(0));
  for (let chair = 0; chair < n; chair++) {
    const prev = roster(n).slice(),
      old = chosenSeat(n);
    sitAt(n, chair);
    assert.equal(chosenSeat(n), chair);
    assert.equal(new Set(opponents(n)).size, n - 1);
    assert(!opponents(n).includes(-1));
    for (let i = 0; i < n; i++) if (i !== chair && i !== old) assert.equal(roster(n)[i], prev[i]);
    const t = newSession(
      { tour: true, index: 2, n, skill: 3, bomb: 0 },
      opponents(n),
      Array(8).fill('Bot'),
      ordered,
    );
    assignChairs(t);
    const h = nextDeal(t, ordered);
    assert.equal(t.cfg.seats[0].chair, chair);
    assert.equal(t.cfg.seats[h.btn].chair, (start + (n === 2 ? 0 : n - 3)) % n);
    for (const s of t.cfg.seats) {
      assert.equal(s.id, roster(n)[s.chair]);
      assert.equal(s.chair, (chair + s.i) % n);
    }
    const last = t.cfg.seats.at(-1);
    t.stacks.fill(0, 1, n - 1);
    cleanSeats(t);
    assert.deepEqual(
      t.cfg.seats.map((s) => s.chair),
      [chair, last.chair],
    );
    assert.equal(N, 2);
  }
  sitAt(n, start);
}
console.log('32 physical chair choices / fixed button / eliminations OK');

// Changing the dealer tempo must not move chips faster or restart a card in flight.
assert.equal(defaultDealSpeed, 2);
for (const n of seatChoices) {
  const h = nextDeal(fixture(n), ordered);
  for (const speed of dealSpeeds) {
    const dealPlan = planHand(h, { deal: true, boardLen: 0 }, 1, 1 / speed);
    assert(Math.abs(wallDuration(dealPlan) - dealPlan.end / speed) < 1e-6);
    if (n === 6 && speed === 2) assert.equal(wallDuration(dealPlan), 2762.5);
    const bet = planHand(h, { add: 50, boardLen: 0 }, 1, 1 / speed);
    assert.equal(wallDuration(bet), 890);
  }
}
{
  const t = fixture(2, { bomb: 3 });
  const h = nextDeal(t, ordered);
  apply(t, { type: 'raise', to: legal(h).cap });
  apply(t, { type: 'call' });
  assert(h.done);
  const p = planHand(h, { boardLen: 3, collect: true, add: true }, 0.5, 1);
  p.start = 100;
  for (const [i, position] of [300, p.burns[1].delay, p.board[4].flip, p.settleAt + 50].entries()) {
    const now = p.start + wallDuration(p, position);
    retimeDeal(p, 1 / [2, 4, 1.5, 3][i], now);
    assert(Math.abs(motionPosition(p, now) - position) < 1e-6);
    assert.equal(wallDuration(p, p.cardStart), 650);
    assert(Math.abs(wallDuration(p) - wallDuration(p, p.settleAt) - 465) < 1e-6);
    assert(Math.abs(motionPosition(p, p.start + wallDuration(p)) - p.end) < 1e-6);
  }
}
console.log('Dealer speeds / chip timing / live speed changes OK');

// Physical cards keep the same scale, including the two new board streets.
assert.equal(boardSlots.length, 5);
for (const [j, x] of boardSlots.entries()) {
  assert.equal(x + boardSlots[4 - j], 0);
  if (j) assert(x - boardSlots[j - 1] > cardWidth + 0.055);
}
assert.equal(chipColumns(0, 100).length, 0);
assert.deepEqual(chipColumns(1, 100), [1]);
assert(sum(chipColumns(10000, 100)) > sum(chipColumns(500, 100)));
const front = { x: 0, z: 1.38, ry: Math.PI };
for (const open of [false, true]) {
  const [left, right] = [0, 1].map((j) => pocketAt(front, 0, j, open));
  assert(left.point[0] < right.point[0] && Math.abs(left.angle) < 0.15);
}
for (const n of seatChoices) {
  const t = fixture(n);
  t.button = n === 2 ? 0 : n - 3;
  const h = nextDeal(t, ordered);
  const folds = [];
  while (!h.done) {
    const actor = h.actor;
    folds.push(actor);
    apply(t, { type: 'fold' });
    const p = planHand(h, { actor, boardLen: 0, collect: h.done }, 1, 0.5);
    assert.equal(p.foldSeat, actor);
    assert.deepEqual(muckOrder(h), folds);
    assert.deepEqual(p.holes, {});
    assert.equal(wallDuration(p, p.settleAt), foldDuration / 2);
    assert.equal(wallDuration(p), foldDuration / 2 + (h.done ? 930 : 0));
    if (h.done) assert(p.cues.find((c) => c.text === 'Выплата банка').at >= foldDuration);
    assert.equal(planHand(h, { actor, boardLen: 0, fast: true }, 1).foldSeat, null);
    assert(discardAt(folds.length - 1, 0).y < discardAt(folds.length - 1, 1).y);
  }
  assert.equal(folds[0], 0);
  assert.equal(folds.length, n - 1);
  // A single dice roll sets the same ante for everyone.
  for (const [roll, ante] of [
    [0.49, 3],
    [0.5, 4],
  ]) {
    const game = fixture(n, { bomb: 'mix' });
    const hand = nextDeal(game, () => roll);
    assert.equal(hand.bomb, ante);
    assert.equal(hand.board.length, 3);
    assert(hand.events.every((e) => e.key === 'bomb' && e.add === ante * hand.bb));
    assert.equal(pot(hand), ante * hand.bb * n);
  }
}
console.log('Fixed board / chip stacks / fold order and timing / randomized shared ante OK');

// Appended to the normal rules tests, not shipped in the browser bundle.
{
  const check = require('node:assert/strict');
  const sameRandom = () => 0.9999;
  const replay = () => {
    let seed = 105;
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  };
  const make = (options = {}, ids = [0, 1, 2, 3, 4, 5, 6, 7]) =>
    newSession(
      { tour: false, n: 6, buy: 100, index: 1, skill: 3, bomb: 0, freq: 'always', ...options },
      ids,
      ids.map((i) => 'Bot ' + i),
      sameRandom,
    );
  const hide = (object, name) =>
    Object.defineProperty(object, name, {
      get() {
        throw Error('Read private ' + name);
      },
    });
  const modelKey = (t, i, j) => memoryKey(t, t.cfg.seats[i], t.cfg.seats[j]);
  const fold = { type: 'fold' },
    call = { type: 'call' };
  const store = {};
  const t = make();
  let h = nextDeal(t, sameRandom);
  remember(t, store);
  check.deepEqual(store, {}, 'unfinished hands must not enter memory');
  humanSample(t, fold);
  for (const action of [
    fold,
    fold,
    { type: 'raise', to: 3 * h.bb },
    fold,
    { type: 'raise', to: 9 * h.bb },
    fold,
    fold,
  ])
    apply(t, action);
  check(h.done && live(h).length === 1);
  // Hidden even for the hero and the winner when everyone else folded.
  hide(h, 'deck');
  hide(h, 'burned');
  h.players.forEach((p) => hide(p, 'cards'));
  remember(t, store);
  remember(t, store);
  check.equal(t.samples.length, 1);
  check.equal(Object.keys(store).length, 25);
  for (let i = 1; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const a = assessment(t, store, i, j);
      check.equal(a.seen, Number(i !== j));
      check.equal(a.shown, 0);
      check.equal(a.confidence, 0);
    }
  check.equal(assessment(t, store, 1, 4).m.three, 1);
  check.equal(assessment(t, store, 1, 4).m.stealN, 1);
  check.equal(assessment(t, store, 1, 5).m.stealN, 0, 'a re-raised pot is not a blind steal');
  check.equal(assessment(t, store, 1, 2).m.r, 1);
  check.equal(assessment(t, store, 1, 5).m.r, 0);
  check.equal(modelKey(t, 1, 0), '0/c/6', 'hero keys must stay compatible');
  const serialized = JSON.stringify(store);
  check(!/cards|board|deck|burned|Bot |name/.test(serialized));
  const memory = JSON.parse(serialized);
  const moved = make({}, [4, 3, 2, 1, 0]);
  check.deepEqual(assessment(moved, memory, 5, 4), assessment(t, store, 1, 2));
  check.equal(assessment(make({ tour: true }), memory, 1, 2).seen, 0);
  check.equal(assessment(make({ n: 9 }), memory, 1, 2).seen, 0);
  for (const n of [2, 6, 7, 8, 9]) {
    const session = make({ n });
    const hand = nextDeal(session, sameRandom);
    while (!hand.done) apply(session, fold);
    const pairs = {};
    remember(session, pairs);
    check.equal(Object.keys(pairs).length, (n - 1) ** 2);
  }

  // Force a legal showdown on a known board. Only a public river bettor
  // supplies evidence about the strength of river bets.
  function river(cards) {
    const t = make({ bomb: 3 });
    const h = nextDeal(t, sameRandom);
    const board = ['Ac', 'Kh', '8d', '5s', '3c'];
    h.players[4].cards = cards;
    h.players[3].cards = ['Kc', 'Qd'];
    const reserved = [...board, ...cards, ...h.players[3].cards];
    const rest = shuffled(sameRandom).filter((c) => !reserved.includes(c));
    for (const i of [0, 1, 2, 5]) h.players[i].cards = rest.splice(0, 2);
    h.board = board.slice(0, 3);
    h.burned = [rest.shift()];
    h.deck = [rest.shift(), board[3], rest.shift(), board[4], ...rest];
    const bet = { type: 'raise', to: 2 * h.bb };
    for (const action of [bet, fold, fold, fold, fold, call, call, call, bet, call]) apply(t, action);
    check(h.done && live(h).length === 2);
    h.players.filter((p) => p.fold).forEach((p) => hide(p, 'cards'));
    hide(t, 'archive');
    hide(h, 'deck');
    hide(h, 'burned');
    const mem = {};
    remember(t, mem);
    check.equal(assessment(t, mem, 1, 0).shown, 0);
    check.equal(assessment(t, mem, 1, 0).m.pf, 1);
    check.equal(assessment(t, mem, 1, 3).shown, 1);
    check.equal(assessment(t, mem, 1, 3).m.sd, 0);
    const target = assessment(t, mem, 1, 4);
    check.equal(target.m.h, 0);
    check.equal(target.shown, 1);
    check.equal(target.m.sd, 1);
    return target;
  }
  check.equal(river(['7h', '2d']).m.weak, 1);
  check.equal(river(['Ah', 'Kd']).m.weak, 0);

  // The hero folds before a bot raises into another bot. The model of
  // the raiser matters, while the hero, nonparticipants and HUD do not.
  const pre = make();
  const opening = nextDeal(pre, sameRandom);
  apply(pre, fold);
  apply(pre, { type: 'raise', to: 3 * opening.bb });
  check.equal(opening.actor, 2);
  opening.players.filter((p) => p.i !== 2).forEach((p) => hide(p, 'cards'));
  hide(opening, 'deck');
  hide(opening, 'burned');
  const data = { seen: 65, h: 44, r: 20, v: 28, post: 42, agg: 24, pn: 18, pf: 14, sd: 6, weak: 4 };
  const passive = { ...data, r: 2, v: 6, agg: 3, pf: 2, weak: 0 };
  const key = modelKey(pre, 2, 1);
  const read = (mem) => botAction(pre, mem, () => 0.5).read;
  const base = read({});
  check.deepEqual(read({ [key]: { ...data, seen: 1 } }), { ...base, seen: 1 });
  check.deepEqual(read({ [modelKey(pre, 2, 0)]: data, [modelKey(pre, 3, 1)]: data }), base);
  const wide = read({ [key]: data });
  check(pre.logs.at(-1).adapted && pre.logs.at(-1).model.includes(pre.cfg.seats[1].name));
  const narrow = read({ [key]: passive });
  check(narrow.defend < base.defend && base.defend < wide.defend);
  pre.stats[1].hands = 500;
  pre.stats[1].pfr = 500;
  check.deepEqual(read({ [key]: data }), wide);
  check.deepEqual(read({}), base);

  const post = make({ bomb: 4 });
  const flop = nextDeal(post, sameRandom);
  apply(post, { type: 'raise', to: 4 * flop.bb });
  check.equal(flop.actor, 5);
  flop.players.filter((p) => p.i !== 5).forEach((p) => hide(p, 'cards'));
  hide(flop, 'deck');
  hide(flop, 'burned');
  const key4 = modelKey(post, 5, 4);
  const outcome = (m) => botAction(post, { [key4]: m }, replay()).read;
  const loose = outcome(data),
    tight = outcome(passive);
  const range = (result, i) => result.ranges.find((x) => x.i === i);
  check(range(loose, 4).fold > range(tight, 4).fold);
  check(range(loose, 4).tilt > range(tight, 4).tilt);
  check.deepEqual(range(loose, 1), range(tight, 1));
  check.deepEqual(outcome({ ...data, weak: 0 }), loose, 'river evidence must not change flop play');
  check.notDeepEqual(loose.options, tight.options);

  const end = make({ bomb: 4 });
  const hand = nextDeal(end, sameRandom);
  while (hand.stage < 3 && !hand.done) apply(end, call);
  apply(end, { type: 'raise', to: 8 * hand.bb });
  check.equal(hand.actor, 5);
  hand.players.filter((p) => p.i !== 5).forEach((p) => hide(p, 'cards'));
  hide(hand, 'deck');
  hide(hand, 'burned');
  const respond = (weak) => botAction(end, { [key4]: { ...data, weak } }, replay()).read;
  const bluffs = respond(6),
    value = respond(0);
  check(range(bluffs, 4).tilt > range(value, 4).tilt);
  check.deepEqual(range(bluffs, 1), range(value, 1));
  check.notDeepEqual(bluffs.options, value.options);
  console.log(
    'Per-bot opponent models / private cards / sparse data / seat changes / pre- and postflop adaptation OK',
  );
}

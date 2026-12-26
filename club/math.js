const suitNames = [
  'Старшая карта',
  'Пара',
  'Две пары',
  'Тройка',
  'Стрит',
  'Флеш',
  'Фулл-хаус',
  'Каре',
  'Стрит-флеш',
];
function showdown(cards) {
  const hist = Array(15).fill(0),
    s = cards.map((c) => c[1]),
    r = cards.map((c) => '--23456789TJQKA'.indexOf(c[0])).sort((a, b) => b - a);
  r.forEach((k) => hist[k]++);
  let uniq = [...new Set(r)],
    flush = s.every((k) => k === s[0]);
  let straight = uniq.length === 5 && r[0] === r[4] + 4 ? r[0] : r.join() === '14,5,4,3,2' ? 5 : 0;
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
  return [type, ...digits, ...Array(5 - digits.length).fill(0)].reduce((q, n) => 16 * q + n, 0);
}
function best7(cs) {
  let best = 0;
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 7; j++) best = Math.max(best, showdown(cs.filter((c, k) => k !== i && k !== j)));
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
function equityEngine(cards, N, rangeText = '', samples = 40000, fast = false) {
  const ranks = '23456789TJQKA',
    suits = 'cdhs',
    known = cards.map((x) => 4 * ranks.indexOf(x[0]) + suits.indexOf(x[1]));
  if (
    ![2, 5, 6, 7].includes(cards.length) ||
    new Set(known).size !== cards.length ||
    cards.some((x) => !/^[2-9TJQKA][cdhs]$/.test(x)) ||
    N < 1 ||
    N > 8
  )
    throw Error('Проверьте карты и число соперников');
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((i) => !known.includes(i)),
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
      s = (a & 3) === (b & 3) ? 'S' : 'O';
    return ranges.some((str) => {
      if (!/^[2-9TJQKA]{2}[SO]?\+?$/.test(str)) throw Error('Пример диапазона — TT+, AJs+, AQo+');
      let u = ranks.indexOf(str[0]),
        v = ranks.indexOf(str[1]),
        plus = str.endsWith('+');
      if (u === v) return x === y && (plus ? x >= u : x === u);
      return x === u && y < x && (plus ? y >= v : y === v) && (!'SO'.includes(str[2]) || s === str[2]);
    });
  }
  let missing = 7 - known.length,
    exact = !fast && N === 1 && missing <= 2;
  let pairs = [];
  if (exact || ranges.length)
    for (let i = 0; i < L; i++)
      for (let j = i + 1; j < L; j++) if (allowed(deck[i], deck[j])) pairs.push([deck[i], deck[j]]);
  if ((exact || ranges.length) && !pairs.length) throw Error('Нет доступных рук в диапазоне');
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
      if (attempt > samples * 15) throw Error('Слишком узкий диапазон для этого числа игроков');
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

// River Nine. Все решения принимаются по копии публичного состояния и одной руке.
function combination(score, full = false) {
  if (!score) return 'Без вскрытия';
  const category = score >> 20,
    high = (score >> 16) & 15;
  const name = category === 8 && high === 14 ? 'Роял-флеш' : suitNames[category];
  if (!full) return name;
  const faces = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const pattern = ['11111', '2111', '221', '311', '', '11111', '32', '41', ''][category];
  const five = pattern
    ? Array.from(pattern, (n, i) => Array(+n).fill(faces[(score >> (16 - 4 * i)) & 15])).flat()
    : Array.from({ length: 5 }, (_, i) => faces[high - 4 + i] || 'A');
  return name + ' · ' + five.join(' ');
}

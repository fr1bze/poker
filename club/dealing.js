// One clock, in unscaled milliseconds, drives both hands, cards and HUD.
// Keep only destinations and timing here. The renderer never needs the deck.
function planHand(h, plan, rate) {
  const holes = {},
    board = {},
    burns = {},
    throws = [],
    cues = [];
  const cue = (at, text) => cues.push({ at, text });
  function send(delay, target, index, duration) {
    const slot = { delay, target, index, duration };
    throws.push(slot);
    return slot;
  }
  let end = plan.deal ? 0 : plan.fast ? 50 : plan.collect ? (plan.add ? 1300 : 760) : plan.add ? 890 : 520;
  if (plan.deal) {
    const n = h.players.length;
    const step = n === 2 ? 505 : n > 6 ? 350 : 390;
    const intro = 360;
    for (const [k, { seat, round }] of dealingOrder(h).entries()) {
      const delay = intro + k * step + round * 125;
      if (k % n === 0) cue(k === 0 ? 0 : delay - 130, round ? 'Второй круг раздачи' : 'Первый круг раздачи');
      const slot = send(delay, 'seat', seat, seat ? 465 : 510);
      (holes[seat] ??= []).push(slot);
      end = Math.max(end, delay + slot.duration + (seat ? 285 : 505));
    }
  } else if (plan.collect && !plan.fast) {
    cue(0, 'Сбор ставок');
  }
  // An all-in can advance several streets during a single move.
  for (const [k, first] of [0, 3, 4].entries()) {
    if (first < plan.boardLen || first >= h.board.length) continue;
    const count = k === 0 ? 3 : 1;
    cue(end, 'Крупье сжигает карту');
    burns[k] = send(end + 205, 'burn', k, 320);
    const start = end + 735;
    cue(start - 130, ['Флоп', 'Тёрн', 'Ривер'][k]);
    for (let j = 0; j < count; j++) {
      const slot = send(start + 358 * j, 'board', first + j, 247);
      slot.flip = start + (count - 1) * 358 + 345 + j * 73;
      board[first + j] = slot;
      end = slot.flip + 945;
    }
  }
  if (h.done && live(h).length > 1) {
    cue(end, 'Вскрытие');
    let j = 0;
    for (const p of live(h)) {
      if (!p.i) continue;
      const pair = (holes[p.i] ??= [
        { from: true, delay: 0 },
        { from: true, delay: 0 },
      ]);
      for (let k = 0; k < 2; k++) pair[k].flip = end + 83 * j + 108 * k;
      j++;
    }
    end += 620 + 83 * j;
  }
  const settleAt = end;
  if (h.done) {
    cue(end, h.paid.filter(Boolean).length > 1 ? 'Делёж банка' : 'Выплата банка');
    end += 930;
  }
  return { ...plan, rate, holes, board, burns, throws, cues, settleAt, end };
}

// All five spaces are printed on the felt. A turn or river never moves
// cards already placed. Use the same dimensions for every card in the room.
const cardWidth = 0.326;
const cardHeight = cardWidth * 1.422;
const boardSlots = Array.from({ length: 5 }, (_, i) => (i - 2) * 0.407);
function pocketAt(seat, i, j, open = false) {
  // Seat axes point towards the pot. Turn the local pair to face the
  // viewer and preserve left-to-right order in the private panel.
  const d = 2 * j - 1;
  const lateral = d * (open ? 0.182 : 0.129);
  return {
    point: seatPoint(seat, i ? lateral : 0.22 - lateral, i ? (open ? 0.097 : 0.014) : open ? 0.17 : 0.12),
    angle: seat.ry - (i ? 0 : Math.PI) - d * (open ? 0.026 : 0.128),
  };
}
// Only the seat and order of each discard are public. Keep the two cards
// slightly offset on the muck so a fresh pair settles on top of older pairs.
function muckOrder(h) {
  return h.events.filter((e) => e.key === 'fold').map((e) => e.i);
}
function discardAt(order, j) {
  const k = 2 * order + j;
  return {
    offsetX: 0.043 * Math.sin(k * 5) - 0.014,
    offsetZ: 0.046 * Math.cos(k * 7),
    angle: 0.32 * Math.sin(k * 3.8) - 0.24,
    y: 0.012 + 0.004 * k,
  };
}

function seatPoint(s, side, forward) {
  const c = Math.cos(s.ry),
    d = Math.sin(s.ry);
  return [s.x + side * c + forward * d, s.z - side * d + forward * c];
}
// Three chip columns form one compact stack beside the player's fingers.
// The same positions drive the chips sliding to and from the pot.
function chipColumns(chips, bb) {
  if (chips <= 0) return [];
  const count = clamp(Math.round(2.35 * Math.sqrt(chips / bb)), 1, 35);
  const a = Math.ceil(count * 0.45),
    b = Math.ceil((count - a) * 0.59);
  return [a, b, count - a - b].filter(Boolean);
}
function chipPlaces(seats) {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const cards = seats.map((s) => [s.x, s.z]);
  const reserved = [...cards, seatPoint(seats[0], 0.22, 0.12), [0.16, -1.58], [-0.4, -1.39], [-0.79, -1.78]];
  const zones = [];
  // Prefer one side consistently. At the ends of the oval adjacent hands
  // are closer, so check the other side and an offset towards the rail.
  for (const [i, s] of seats.entries()) {
    let best,
      score = Infinity;
    for (const dir of [1, -1]) {
      for (const depth of i ? [-0.22, -0.38, -0.06, -0.5, 0.1] : [0.08, 0.24, 0.42, -0.09]) {
        const lateral = (i ? 0.685 : -0.92) * dir;
        const cols = [
          [0, -0.116],
          [-0.119, 0.09],
          [0.119, 0.09],
        ].map(([u, v]) => seatPoint(s, lateral + u, depth + v));
        let cost = (dir === 1 ? 0 : 0.055) + Math.abs(depth - (i ? -0.22 : 0.08)) * 0.25;
        for (const [x, z] of cols) {
          const edge = Math.hypot(x / 3.55, z / 2.06);
          cost += Math.max(0, edge - 1) * 50;
          for (const pt of reserved) cost += Math.max(0, 0.505 - dist(pt, [x, z])) * 14;
          for (const group of zones)
            for (const pt of group) cost += Math.max(0, 0.25 - dist(pt, [x, z])) * 20;
          for (const other of seats.slice(1))
            for (const hand of [-0.36, 0.36])
              cost += Math.max(0, 0.215 - dist(seatPoint(other, hand, -0.265), [x, z])) * 10;
        }
        if (cost < score) {
          score = cost;
          best = cols;
        }
      }
    }
    zones.push(best);
  }
  return zones;
}

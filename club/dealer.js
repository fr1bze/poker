let house;

// The pack rests on its cut card at the rail. All distances in the animation
// are measured in the dealer's local axes, then converted to table coordinates.
function createDealer(deg, n) {
  if (house) discard(house.a);
  house = avatar(dealerId, -1, deg, n);
  const local = (x, y, z) => house.base.localToWorld(V(x, y, z));
  const pack = local(0.158, 0, 1.337);
  const tray = group(house.a);
  tray.position.copy(house.a.worldToLocal(pack));
  tray.position.y = 0.008;
  tray.rotation.y = -0.13;
  const stock = (house.stock = group(tray));
  box(tray, 0xb53337, 0, 0.005, 0, cardWidth + 0.01, 0.01, cardHeight + 0.01, 0.004);
  for (let k = 0; k < 8; k++) {
    box(stock, k % 2 ? 0xe9e1d6 : 0xcbbfa7, 0, 0.018 + k * 0.017, 0, cardWidth, 0.017, cardHeight, 0.006);
  }
  bake(stock);
  const top = shape(
    stock,
    geometry('paper', () => new THREE.PlaneGeometry(1, 1)),
    paper(null),
    0,
    0.147,
    0,
  );
  top.scale.set(cardWidth, cardHeight, 1);
  top.rotation.x = -pi / 2;
  shadow(tray, 0, -0.002, 0, 0.55, 0.68);
  house.burn = local(-0.391, 0, 1.518);
  house.muck = local(-0.78, 0, 1.13);
  house.pack = local(0.158, 0, 1.337);
  house.origin = local(-0.14, 0.135, 1.727);
  house.badge = local(0, 0.854, 0.255);
  house.turn = new THREE.Matrix4();
}
function ease(q) {
  const v = clamp(q, 0, 1);
  return v * v * (3 - 2 * v);
}
function pulse(ms, start, peak, finish) {
  return ease((ms - start) / (peak - start)) * (1 - ease((ms - peak) / (finish - peak)));
}
function updateDealer(t, ms, dt) {
  const d = house;
  const plan = playing ? motionPlan : null;
  const events = plan?.throws || [];
  const left = playing ? G.h.deck.length + events.filter((e) => e.delay > ms).length : 52;
  d.stock.scale.y = 0.42 + (0.58 * left) / 52;
  d.pack.y = 0.014 + 0.147 * d.stock.scale.y;
  const time = t / 1000;
  let focus = playing && G.h.actor >= 0 ? positions3[G.h.actor].x : 0;
  let reach = 0,
    push = 0,
    lift = 0,
    loading = 0,
    lean = 0,
    shoulder = 0;
  for (const e of events) {
    const delta = ms - e.delay;
    const targetX = e.target === 'seat' ? positions3[e.index].x : e.target === 'burn' ? d.burn.x : -0.2;
    if (delta >= -200 && delta <= 225) focus = targetX;
    if (delta >= -200 && delta < 150) {
      // Fingers meet the stock, peel its top card and follow through in
      // the direction of the throw. The card shares this release point.
      const grip = ease((delta + 200) / 90);
      const slide = ease((delta + 110) / 110);
      const retract = 1 - ease((delta - 47) / 103);
      const flick = pulse(delta, 0, 55, 150);
      loading = grip * retract;
      const aim = clamp(targetX / 1.53, -1, 1);
      reach = (0.322 * grip - 0.29 * slide) * retract + 0.33 * aim * flick;
      push = (-0.064 * grip + 0.392 * slide) * retract + 0.126 * flick;
      lift = ((d.pack.y - 0.111) * grip + 0.049 * slide + 0.048 * sin(pi * slide)) * retract + 0.057 * flick;
      lean = 0.14 * loading + 0.055 * flick;
      shoulder = 0.137 * aim * slide * retract;
    }
  }
  // Release the flop together, then sweep the fan out to the board.
  for (const first of [0, 3, 4]) {
    const slot = plan?.board[first];
    if (!slot) continue;
    const u = ms - slot.flip;
    if (u < -180 || u > 830) continue;
    const turn = pulse(u, -180, 135, 550),
      fan = pulse(u, 110, 440, 830);
    const hold = ease((u + 180) / 174) * (1 - ease((u - 435) / 395));
    const aim = viewPoint(boardSlots[first === 0 ? 1 : first], 0)[0];
    reach = -0.165 * hold + 0.245 * turn + 0.36 * aim * fan;
    push = 0.378 * hold + 0.27 * fan;
    lift = -0.054 * hold + 0.219 * turn + 0.086 * fan;
    loading = hold;
    lean = 0.23 * hold + 0.055 * fan;
    shoulder = 0.14 * aim * fan;
    focus = aim;
  }
  if (plan?.foldSeat != null && ms < foldDuration) {
    // Track the toss with the eyes, then square the pair on the discard pile.
    const catchPair = pulse(ms, 570, 953, foldDuration);
    focus = ms < 570 ? positions3[plan.foldSeat].x : d.muck.x;
    reach = -0.49 * catchPair;
    push = -0.155 * catchPair;
    lift = 0.074 * pulse(ms, 570, 760, 953) - 0.032 * catchPair;
    shoulder = -0.089 * catchPair;
    lean = 0.087 * catchPair;
  }
  if (plan && G.h.done && ms >= plan.settleAt) {
    const v = pulse(ms - plan.settleAt, 0, 340, 840);
    focus = positions3[G.h.paid.findIndex((x) => x > 0)]?.x || 0;
    push = 0.54 * v;
    reach = (0.12 + 0.14 * focus) * v;
    lift = 0.085 * v;
    lean = 0.215 * v;
  }
  d.arm.position.set(
    0.079 - 0.026 * loading,
    0.015 + 0.013 * loading + (d.stock.scale.y - 1) * 0.095,
    0.019 + 0.075 * loading,
  );
  d.other.set(reach, lift, push);
  d.lean.x += (lean - d.lean.x) * Math.min(1, dt * 15);
  d.lean.y += (shoulder - d.lean.y) * Math.min(1, dt * 13);
  const rot = d.head.rotation;
  rot.y +=
    (clamp((focus - d.origin.x) * 0.18, -0.43, 0.43) + 0.038 * sin(time * 0.8) - rot.y) * Math.min(1, dt * 8);
  rot.x +=
    ((events.length ? 0.255 : playing ? 0.11 : 0.04) + 0.027 * sin(time * 1.6) - rot.x) * Math.min(1, dt * 6);
  rot.z = 0.02 * sin(time * 0.81);
  d.pose.setFromMatrix4(d.turn.makeRotationFromEuler(rot));
  d.signal.set(
    Math.max(0, 1 - Math.abs((time % 3.61) - 0.15) / 0.11),
    0.009 * sin(time * 1.87) - 0.012 * push,
    0.034 * push,
  );
}
function receiveCards(actor, ms) {
  if (motionPlan?.foldSeat === actor.idx) {
    const gather = pulse(ms, 0, 221, 620),
      flick = pulse(ms, 166, 386, 700);
    const lift = 0.078 * pulse(ms, 285, 446, 697);
    actor.arm.position.set(-0.155 * gather, lift, 0.123 * gather + 0.292 * flick);
    actor.other.set(0.145 * gather, lift * 0.8, 0.131 * gather + 0.23 * flick);
    actor.lean.x = 0.096 * pulse(ms, 0, 355, 793);
    return actor.lean.x;
  }
  const pair = motionPlan?.holes[actor.idx];
  let right = 0,
    left = 0;
  if (pair)
    for (const [j, slot] of pair.entries()) {
      if (!slot.from) {
        const elapsed = ms - slot.delay - slot.duration;
        const touch = pulse(elapsed, -206, -28, 324);
        if (j === 0) right = touch;
        else left = touch;
      }
      if (slot.flip != null) {
        const expose = pulse(ms - slot.flip, -137, 201, 550);
        if (j === 0) right += expose;
        else left += expose;
      }
    }
  // Betting uses the same left arm on other streets.
  if (gesture?.i !== actor.idx) actor.arm.position.set(-0.106 * left, 0.065 * left, 0.24 * left);
  actor.other.set(0.102 * right, 0.072 * right, 0.21 * right);
  actor.lean.x = 0.068 * (left + right);
  return actor.lean.x;
}
function pickupCards(ms) {
  if (!glove) return;
  if (motionPlan?.foldSeat === 0) {
    const grab = pulse(ms, 0, 210, 740),
      flick = pulse(ms, 155, 400, 764);
    const v = ease(ms / 226) * (1 - ease((ms - 391) / 365));
    const [x, z] = viewPoint(
      0.68 - 0.682 * v - 0.049 * flick,
      rail + 0.06 - (rail - heroReach() - 0.12) * v - 0.282 * flick,
    );
    glove.visible = ms > 0 && ms < 764;
    glove.position.set(x, 0.34 - 0.139 * grab + 0.038 * flick, z);
    glove.rotation.set(-0.099 * grab, sight + 0.45 - 0.33 * flick, 0.125 * (1 - grab), 'YXZ');
    return;
  }
  if (!motionPlan?.deal) return;
  glove.visible = false;
  for (const [j, slot] of motionPlan.holes[0].entries()) {
    const t = ms - slot.delay - slot.duration;
    if (t < -235 || t > 315) continue;
    const v = pulse(t, -235, 12, 315);
    const [x, z] = viewPoint(0.77 - (j ? 0.443 : 0.691) * v, rail + 0.28 - (rail - heroReach() + 0.029) * v);
    glove.visible = v > 0.02;
    glove.position.set(x, 0.245 + 0.076 * sin(v * pi), z);
    glove.rotation.set(-0.08, sight + 0.37 - 0.26 * v, 0.045, 'YXZ');
  }
}
function locateDealer() {
  const el = $('croupier');
  const { x, y, z } = house.badge;
  const point = project(x, y, z);
  el.hidden = !point.show;
  if (point.show)
    el.style.transform =
      'translate3d(' +
      Math.round(clamp(point.x, 36, worldW - 36)) +
      'px,' +
      Math.round(point.y) +
      'px,0) translate(-50%,-50%)';
}

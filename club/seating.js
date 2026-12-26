const drawOrder = {
  2: [2],
  3: [0, 1],
  4: [0, 2, 1],
  5: [4, 0, 1, 3],
  6: [4, 0, 2, 1, 3],
  7: [4, 0, 5, 1, 7, 3],
  8: [4, 0, 5, 2, 1, 7, 3],
  9: [4, 7, 0, 5, 2, 1, 6, 3],
};
// Fixed physical chair numbers run clockwise from the croupier. The game
// engine always addresses the local player as 0 and the next player as 1.
const layouts = {
  2: [98, 262],
  3: [64, 180, 296],
  4: [56, 116, 180, 268],
  5: [52, 120, 180, 240, 308],
  6: [34, 70, 119, 180, 251, 312],
  7: [34, 69, 118, 180, 242, 291, 326],
  8: [30, 61, 98, 137, 180, 236, 286, 325],
  9: [27, 56, 89, 131, 180, 229, 271, 304, 333],
};
const layout = (n) => layouts[n];
const initialChair = (n) => Math.floor(n / 2);
const rosters = {};
function roster(n) {
  if (!rosters[n]) {
    const ids = [-1, ...drawOrder[n]];
    rosters[n] = ids.map((_, k) => ids[(n + k - initialChair(n)) % n]);
  }
  return rosters[n];
}
const chosenSeat = (n) => roster(n).indexOf(-1);
function sitAt(n, to) {
  if (!Number.isInteger(to) || to < 0 || to >= n) return;
  const ids = roster(n),
    from = chosenSeat(n);
  [ids[from], ids[to]] = [ids[to], ids[from]];
}
function chairs(n) {
  return layout(n).map((_, i) => (i + chosenSeat(n)) % n);
}
const opponents = (n) =>
  chairs(n)
    .slice(1)
    .map((chair) => roster(n)[chair]);
function assignChairs(session) {
  const n = session.field;
  const physical = chairs(n);
  session.cfg.seats.forEach((s, i) => (s.chair = physical[i]));
  // The button on the first hand stays at the same physical chair.
  session.button = (session.button + initialChair(n) - chosenSeat(n) + n) % n;
}
let sight = 0,
  rail = 2.79,
  sceneChair;
function viewPoint(x, z) {
  return [x * cos(sight) + z * sin(sight), z * cos(sight) - x * sin(sight)];
}
function viewProject(x, y, z) {
  const [vx, vz] = viewPoint(x, z);
  return project(vx, y, vz);
}
function pickChairControls(n) {
  return (
    '<div class="chairTools">' +
    btn(
      'chooseSeat',
      icon('chair', 20) + 'Место № ' + (chosenSeat(n) + 1) + icon('down', 15),
      'pickChair',
      'Выбрать место за столом',
    ) +
    (webgl ? '<span class="look">' + icon('look', 19) + ' Обзор 180° <i></i> Потяните мышью</span>' : '') +
    '</div>' +
    (webgl
      ? actors
          .map((o) =>
            btn('sit:' + o.chair, String(o.chair + 1), 'chairPin', 'Занять место № ' + (o.chair + 1)),
          )
          .join('')
      : '')
  );
}
function placeChairPins() {
  const pins = document.querySelectorAll('.chairPin');
  actors.forEach((o, k) => {
    const el = pins[k];
    if (!el) return;
    const loc = o.base.localToWorld(V(0, 0.775, 0.49));
    const v = project(loc.x, loc.y, loc.z);
    el.hidden = !v.show || v.y < 65 || v.y > worldH - 72;
    if (!el.hidden)
      el.style.transform =
        'translate3d(' + Math.round(v.x) + 'px,' + Math.round(v.y) + 'px,0) translate(-50%,-50%)';
  });
}

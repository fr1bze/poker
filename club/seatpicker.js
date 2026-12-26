function showSeats() {
  const n = lobbySeats(),
    current = chosenSeat(n);
  const buttons = layout(n)
    .map((angle, i) => {
      const a = (angle * Math.PI) / 180;
      const x = 50 + 41 * Math.sin(a),
        y = 50 - 40 * Math.cos(a);
      const label = 'Место № ' + (i + 1) + ' · ' + (i === current ? 'Вы' : cast[roster(n)[i]][0]);
      return `<button type="button" class="seatNumber" data-a="sit:${i}" style="left:${x}%;top:${y}%"
      aria-label="${label}" title="${label}" aria-pressed="${i === current}">${i + 1}</button>`;
    })
    .join('');
  popup(
    'Выберите место',
    '<div class="seatMap" role="group" aria-label="Вид на стол сверху">' +
      '<div class="seatFelt"><span>♠</span><strong>RIVER CLUB</strong></div>' +
      '<div class="seatDealer">' +
      icon('game', 15) +
      'Крупье</div>' +
      buttons +
      '</div>' +
      '<div class="seatSummary">' +
      icon('chair', 18) +
      'Ваше место № ' +
      (current + 1) +
      sp +
      seatLabel(n) +
      '</div><p class="seatHint">Нажмите на номер, чтобы поменяться местами с соперником.</p>',
  );
}

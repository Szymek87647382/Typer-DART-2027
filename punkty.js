/* Nowe zasady punktacji. Ładować PO głównym skrypcie index.html. */
(() => {
  /* Klucz = Best of */
  const EXACT = { 5: 3, 7: 4, 9: 4, 11: 5, 13: 8 };   // dokładny wynik
  const CLOSE = {                                       // bonus: { ile setów pomyłki: punkty }
    7:  { 1: 1 },
    9:  { 1: 1 },
    11: { 1: 2, 2: 1 },
    13: { 1: 3, 2: 2, 3: 1 }
  };
  const DRAW_180 = { 5: 4, 7: 5, 9: 6, 11: 7, 13: 8 };  // trafiony remis w 180-tkach

  window.calcMatchPoints = function (pred, match) {
    const res = { scorePts: 0, pts180: 0, exact: false, close: false, winnerHit: false, hasScorePred: false };
    if (!pred || !match.actual_score) return res;
    const bo = Number(match.best_of);
    const ps = String(pred.pred_score || '').trim();
    const as = String(match.actual_score).trim();

    if (/^\d+:\d+$/.test(ps) && /^\d+:\d+$/.test(as)) {
      const [p1, p2] = ps.split(':').map(Number);
      const [a1, a2] = as.split(':').map(Number);
      const predSign = Math.sign(p1 - p2), actualSign = Math.sign(a1 - a2);
      if (predSign !== 0 && actualSign !== 0) {
        res.hasScorePred = true;
        if (ps === as) {
          res.scorePts = EXACT[bo] ?? 3;
          res.exact = res.winnerHit = true;
        } else if (predSign === actualSign) {
          const bonus = CLOSE[bo]?.[Math.abs((p1 + p2) - (a1 + a2))] || 0;
          res.scorePts = 1 + bonus;
          res.winnerHit = true;
          res.close = bonus > 0;
        }
      }
    }
    if (pred.pred_180 && match.actual_180 && pred.pred_180 === match.actual_180) {
      res.pts180 = match.actual_180 === 'DRAW' ? (DRAW_180[bo] ?? 4) : 2;
    }
    return res;
  };

  /* Poprawne punkty za remis na liście wyboru w "Moje Typy" */
  const originalRenderMatches = window.renderMatches;
  window.renderMatches = function () {
    originalRenderMatches();
    allMatches.forEach(m => {
      const option = document.querySelector(`#m180_${m.id} option[value="DRAW"]`);
      if (option) option.textContent = `180s: Remis (+${DRAW_180[Number(m.best_of)] ?? 4}p)`;
    });
  };

  /* Zakładka "Punktacja": pięć starych punktów o meczach zastępujemy nowymi */
  const list = document.querySelector('#tab-rules ul');
  [...list.children].slice(0, 5).forEach(li => li.remove());
  list.insertAdjacentHTML('afterbegin', `
    <li><strong>Trafiony zwycięzca meczu (inny wynik setowy):</strong> <strong>+1 pkt</strong> plus ewentualny bonus za bliski wynik. Nietrafiony zwycięzca to <strong>0 pkt</strong> za wynik.</li>
    <li><strong>Dokładny wynik i bonusy za bliski wynik</strong> (bonus doliczany do 1 pkt za zwycięzcę):
      <div style="overflow-x:auto; margin-top:8px;"><table>
        <thead><tr><th>Mecz</th><th>Dokładny wynik</th><th>Pomyłka o 1 set</th><th>o 2 sety</th><th>o 3 sety</th></tr></thead>
        <tbody>
          <tr><td>Best of 5</td><td>3</td><td>1</td><td>1</td><td>—</td></tr>
          <tr><td>Best of 7</td><td>4</td><td>1 + 1 = 2</td><td>1</td><td>1</td></tr>
          <tr><td>Ćwierćfinał (Bo9)</td><td>4</td><td>1 + 1 = 2</td><td>1</td><td>1</td></tr>
          <tr><td>Półfinał (Bo11)</td><td>5</td><td>1 + 2 = 3</td><td>1 + 1 = 2</td><td>1</td></tr>
          <tr><td>Finał (Bo13)</td><td>8</td><td>1 + 3 = 4</td><td>1 + 2 = 3</td><td>1 + 1 = 2</td></tr>
        </tbody>
      </table></div>
      <div class="muted" style="margin-top:6px;">Przykład: wynik 5:3, typ 5:2 to pomyłka o 1 set.</div>
    </li>
    <li><strong>Więcej 180-tek (trafiony zawodnik):</strong> <strong>+2 pkt</strong> w każdej rundzie.</li>
    <li><strong>Więcej 180-tek (trafiony remis):</strong> Best of 5: <strong>+4</strong>, Best of 7: <strong>+5</strong>, ćwierćfinał: <strong>+6</strong>, półfinał: <strong>+7</strong>, finał: <strong>+8 pkt</strong>.</li>
  `);

  /* Jeśli dane wczytały się wcześniej, przelicz widok */
  if (currentUser && allMatches.length) {
    window.renderMatches();
    renderLeaderboard();
    renderMatchInspection();
  }
})();

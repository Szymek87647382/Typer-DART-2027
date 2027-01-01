/* Nowa zakładka "Typy Graczy". Ładować PO głównym skrypcie index.html. */
(() => {
  const state = { round: null, session: 'ALL', player: 'ALL', search: '' };
  const $ = id => document.getElementById(id);
  const esc = s => escapeHtml(s);
  const sessionKey = m => `${m.session_date} | ${m.session_name}`;
  const opt = (value, label, current) =>
    `<option value="${esc(value)}" ${String(value) === current ? 'selected' : ''}>${esc(label)}</option>`;

  const card = document.querySelector('#tab-others .card');
  card.innerHTML = `
    <h2>👀 Typy graczy</h2>
    <p class="muted">Wybierz rundę, aby zobaczyć naraz wszystkie mecze. Cudze typy odsłaniają się po starcie lub zablokowaniu meczu.</p>
    <div class="tg-rounds" id="tgRounds"></div>
    <div class="tg-filters">
      <div><label class="muted" for="tgSession">Dzień i sesja</label><select id="tgSession"></select></div>
      <div><label class="muted" for="tgPlayer">Gracz</label><select id="tgPlayer"></select></div>
      <div><label class="muted" for="tgSearch">Szukaj zawodnika</label><input type="search" id="tgSearch" placeholder="np. Littler" /></div>
    </div>
    <div id="tgOut"></div>`;

  /* Domyślnie: ostatnia runda, w której coś już wystartowało. */
  function defaultRound() {
    const started = allMatches.filter(isMatchLocked);
    const last = started[started.length - 1] || allMatches[0];
    return last ? last.round_name : 'ALL';
  }

  function render() {
    const rounds = [...new Set(allMatches.map(m => m.round_name))];
    if (state.round !== 'ALL' && !rounds.includes(state.round)) state.round = allMatches.length ? defaultRound() : null;

    $('tgRounds').innerHTML = [...rounds, 'ALL'].map(r =>
      `<button type="button" class="tg-chip ${r === state.round ? 'active' : ''}" data-round="${esc(r)}">${r === 'ALL' ? 'Wszystkie' : esc(r)}</button>`).join('');

    const inRound = allMatches.filter(m => state.round === 'ALL' || m.round_name === state.round);
    const sessions = [...new Set(inRound.map(sessionKey))];
    if (!sessions.includes(state.session)) state.session = 'ALL';
    $('tgSession').innerHTML = opt('ALL', 'Wszystkie sesje', state.session) + sessions.map(s => opt(s, s, state.session)).join('');

    if (!allProfiles.some(p => String(p.id) === state.player)) state.player = 'ALL';
    $('tgPlayer').innerHTML = opt('ALL', 'Wszyscy gracze', state.player) + allProfiles.map(p => opt(p.id, p.username, state.player)).join('');

    renderResults();
  }

  function renderResults() {
    const scope = allMatches.filter(m =>
      (state.round === 'ALL' || m.round_name === state.round) &&
      (state.session === 'ALL' || sessionKey(m) === state.session));
    const preds = new Map(allPredictions.map(p => [`${p.match_id}|${p.user_id}`, p]));
    const points = (p, m) => { const r = calcMatchPoints(p, m); return r.scorePts + r.pts180; };

    /* Punkty w wybranej rundzie / sesji */
    const ranking = allProfiles.map(prof => ({
      prof,
      pts: scope.reduce((sum, m) => sum + points(preds.get(`${m.id}|${prof.id}`), m), 0)
    })).sort((a, b) => b.pts - a.pts || a.prof.username.localeCompare(b.prof.username, 'pl'));

    const needle = state.search.trim().toLowerCase();
    const shown = scope.filter(m => !needle || `${m.player1} ${m.player2}`.toLowerCase().includes(needle));
    const started = shown.filter(isMatchLocked);
    const waiting = shown.filter(m => !isMatchLocked(m));
    const players = ranking.map(r => r.prof)
      .filter(p => state.player === 'ALL' || String(p.id) === state.player);

    const matchCard = m => {
      const rows = players.map(prof => {
        const p = preds.get(`${m.id}|${prof.id}`);
        const me = currentUser && prof.id === currentUser.id ? 'me' : '';
        const pick180 = !p?.pred_180 ? '—' : p.pred_180 === 'P1' ? m.player1 : p.pred_180 === 'P2' ? m.player2 : 'Remis';
        const pts = points(p, m);
        const noPick = !p?.pred_score && !p?.pred_180;
        return `<tr class="${me}">
          <td><strong>${esc(prof.username)}</strong></td>
          ${noPick ? '<td colspan="2" class="tg-none">brak typu</td>' : `<td>${esc(p.pred_score || '—')}</td><td>${esc(pick180)}</td>`}
          <td class="tg-pts ${pts > 0 ? 'plus' : 'tg-none'}">${m.actual_score ? (pts > 0 ? '+' + pts : '0') : '—'}</td>
        </tr>`;
      }).join('');
      const w180 = m.actual_180 === 'P1' ? m.player1 : m.actual_180 === 'P2' ? m.player2 : m.actual_180 === 'DRAW' ? 'Remis' : '—';
      return `<details class="tg-match" open>
        <summary>
          <span class="tg-names">${esc(m.player1)} – ${esc(m.player2)}
            <span class="tg-sub">${esc(m.session_date)}, ${esc(m.session_name)} • więcej 180: ${esc(w180)}</span></span>
          <span class="tg-result">${esc(m.actual_score || '?:?')}</span>
        </summary>
        <table><thead><tr><th>Gracz</th><th>Wynik</th><th>180s</th><th class="tg-pts">Pkt</th></tr></thead><tbody>${rows}</tbody></table>
      </details>`;
    };

    let html = '';
    if (scope.some(m => m.actual_score)) {
      html += `<div class="tg-title">Punkty za mecze w tym widoku (kliknij gracza, aby zobaczyć tylko jego typy)</div>
        <div class="tg-rank">${ranking.map((r, i) =>
          `<button type="button" class="tg-who ${String(r.prof.id) === state.player ? 'active' : ''}" data-player="${esc(r.prof.id)}">
            <span>${i + 1}. ${esc(r.prof.username)}</span><b>${r.pts}</b></button>`).join('')}</div>`;
    }
    if (started.length) {
      html += `<div class="tg-title">Mecze i typy (${started.length}) • kliknij nagłówek meczu, aby go zwinąć</div>
        <div class="tg-grid">${[...started].reverse().map(matchCard).join('')}</div>`;
    }
    if (waiting.length) {
      html += `<div class="tg-title">Jeszcze nie wystartowały</div>
        <div class="tg-hidden">Typy ukryte do startu:${waiting.map(m => `<div>${esc(m.player1)} – ${esc(m.player2)}</div>`).join('')}</div>`;
    }
    $('tgOut').innerHTML = html || '<p class="muted" style="margin-top:14px;">Brak meczów spełniających wybrane filtry.</p>';
  }

  card.addEventListener('click', e => {
    const chip = e.target.closest('[data-round]');
    if (chip) { state.round = chip.dataset.round; state.session = 'ALL'; render(); return; }
    const who = e.target.closest('[data-player]');
    if (who) { state.player = state.player === who.dataset.player ? 'ALL' : who.dataset.player; render(); }
  });
  $('tgSession').addEventListener('change', e => { state.session = e.target.value; renderResults(); });
  $('tgPlayer').addEventListener('change', e => { state.player = e.target.value; renderResults(); });
  $('tgSearch').addEventListener('input', e => { state.search = e.target.value; renderResults(); });

  /* Podmiana starych funkcji z index.html */
  window.populateInspectionFilters = render;
  window.renderMatchInspection = render;
  window.onInspectRoundChange = render;
  window.populateInspectionSelect = render;
  if (allMatches.length) render();
})();

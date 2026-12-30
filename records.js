'use strict';

const Records = (() => {
  const KEY = 'tetris.records';
  const MAX_ENTRIES = 5;
  const MAX_NAME = 12;
  const DEFAULT_NAME = 'Jugador';

  const startScreen = document.getElementById('start-screen');
  const playBtn = document.getElementById('play-btn');
  const gameOverPanel = document.getElementById('gameover-records');
  const message = document.getElementById('record-message');
  const form = document.getElementById('record-form');
  const nameInput = document.getElementById('record-name');
  const views = document.querySelectorAll('.records');

  let memory = emptyData();
  let storageOk = true;   // false: los records solo viven en memoria
  let combo = 0;
  let pendingScore = null; // puntuación del top todavía sin guardar
  let ignoreRepeat = false;

  function emptyData() {
    return { top: [], bestCombo: 0, maxLines: 0 };
  }

  function cleanName(value) {
    return (typeof value === 'string' && value.trim().slice(0, MAX_NAME)) || DEFAULT_NAME;
  }

  function cleanCount(value) {
    return Number.isInteger(value) && value > 0 ? value : 0;
  }

  function copyMemory() {
    return { ...memory, top: [...memory.top] };
  }

  function read() {
    if (!storageOk) return copyMemory();
    let raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      storageOk = false;
      return copyMemory();
    }
    try {
      const saved = JSON.parse(raw) || {};
      const top = Array.isArray(saved.top) ? saved.top : [];
      return {
        top: top
          .filter(entry => entry && cleanCount(entry.score))
          .map(entry => ({ name: cleanName(entry.name), score: entry.score }))
          .sort((a, b) => b.score - a.score)
          .slice(0, MAX_ENTRIES),
        bestCombo: cleanCount(saved.bestCombo),
        maxLines: cleanCount(saved.maxLines),
      };
    } catch {
      return emptyData();
    }
  }

  function write(data) {
    memory = data;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      storageOk = false;
    }
  }

  // Inserta en `top` y devuelve la posición, o -1 si no entra. En empate, la antigua va primero.
  function insert(top, name, score) {
    if (score <= 0) return -1;
    const lower = top.findIndex(entry => entry.score < score);
    const index = lower === -1 ? top.length : lower;
    if (index >= MAX_ENTRIES) return -1;
    top.splice(index, 0, { name, score });
    top.length = Math.min(top.length, MAX_ENTRIES);
    return index;
  }

  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function render(data, highlight = -1) {
    for (const view of views) {
      const list = element('ol', 'records-list');
      data.top.forEach((entry, i) => {
        const row = element('li', i === highlight ? 'current' : '');
        row.append(
          element('span', 'records-rank', i + 1),
          element('span', 'records-name', entry.name),
          element('span', 'records-score', entry.score.toLocaleString()),
        );
        list.append(row);
      });

      const stats = element('p', 'records-stats');
      stats.append(
        element('span', '', `Mejor combo: ${data.bestCombo}`),
        element('span', '', `Líneas máximas: ${data.maxLines}`),
      );

      const resetBtn = element('button', 'records-reset', 'Borrar récords');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', reset);

      view.replaceChildren(
        element('p', 'records-title', 'RÉCORDS'),
        data.top.length ? list : element('p', 'records-empty', 'Aún no hay récords'),
        stats,
        resetBtn,
      );
    }
  }

  // Muestra la puntuación pendiente en su puesto, sin guardarla todavía
  function renderPending() {
    const data = read();
    const index = insert(data.top, cleanName(nameInput.value), pendingScore);
    render(data, index);
    return index;
  }

  function savePending() {
    if (pendingScore === null) return;
    const data = read();
    const index = insert(data.top, cleanName(nameInput.value), pendingScore);
    pendingScore = null;
    if (index !== -1) write(data);
    form.hidden = true;
    render(data, index);
  }

  function reset() {
    const warning = pendingScore === null
      ? '¿Borrar todos los récords?'
      : '¿Borrar todos los récords? La puntuación de esta partida tampoco se guardará.';
    if (!confirm(warning)) return;
    pendingScore = null;
    form.hidden = true;
    message.hidden = true;
    write(emptyData());
    render(read());
  }

  function showStart() {
    render(read());
    startScreen.classList.remove('hidden');
  }

  function startGame() {
    savePending();
    combo = 0;
    gameOverPanel.hidden = true;
    startScreen.classList.add('hidden');
  }

  function trackPiece(cleared, totalLines) {
    combo = cleared ? combo + 1 : 0;
    if (!cleared) return;
    const data = read();
    if (combo <= data.bestCombo && totalLines <= data.maxLines) return;
    data.bestCombo = Math.max(data.bestCombo, combo);
    data.maxLines = Math.max(data.maxLines, totalLines);
    write(data);
  }

  function showGameOver(finalScore) {
    pendingScore = finalScore;
    nameInput.value = '';
    const index = renderPending();
    const enters = index !== -1;
    if (!enters) pendingScore = null;
    message.hidden = !enters;
    message.textContent = enters ? `¡Nuevo récord! Puesto ${index + 1}` : '';
    form.hidden = !enters;
    gameOverPanel.hidden = false;
    if (enters) {
      ignoreRepeat = true;
      nameInput.focus();
    }
  }

  // Con la pantalla de inicio visible, el juego no debe recibir ninguna tecla
  document.addEventListener('keydown', e => {
    if (!startScreen.classList.contains('hidden')) e.stopImmediatePropagation();
  }, true);

  // Una tecla que ya venía pulsada de la partida no debe escribir en el campo
  nameInput.addEventListener('keydown', e => {
    e.stopPropagation();
    if (!e.repeat) ignoreRepeat = false;
    else if (ignoreRepeat) e.preventDefault();
  });

  nameInput.addEventListener('input', renderPending);

  form.addEventListener('submit', e => {
    e.preventDefault();
    savePending();
  });

  playBtn.addEventListener('click', () => init());

  return { showStart, startGame, trackPiece, showGameOver };
})();

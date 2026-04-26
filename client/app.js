/* ============================================================
   FlashLearn — app.js  (Spaced Repetition Edition)
   ============================================================ */

const API = '/api/flashcards';

// ── XSS helper ───────────────────────────────────────────────
function esc(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str || ''));
  return d.innerHTML;
}

// ── Category color palette ───────────────────────────────────
const PALETTE = [
  '#7b6cf6','#f4768a','#5ecfa8','#60b4f0','#f0a960',
  '#a78bfa','#34d399','#fb923c','#38bdf8','#f472b6',
];
function catColor(cat) {
  let h = 0;
  for (let i = 0; i < (cat || '').length; i++) h = (h << 5) - h + cat.charCodeAt(i) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

function srBadge(rating) {
  if (!rating) return '<span class="sr-badge sr-new">New</span>';
  return `<span class="sr-badge sr-${rating}">${rating.charAt(0).toUpperCase() + rating.slice(1)}</span>`;
}

// ── Local streak tracking (localStorage) ────────────────────
function getStreak() {
  const today = new Date().toDateString();
  const { lastStudy, streak } = JSON.parse(localStorage.getItem('fl_streak') || '{"lastStudy":null,"streak":0}');
  if (lastStudy === today) return streak;
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  if (lastStudy === yesterday.toDateString()) return streak; // will be updated after study
  return 0;
}

function recordStudyToday() {
  const today = new Date().toDateString();
  const data = JSON.parse(localStorage.getItem('fl_streak') || '{"lastStudy":null,"streak":0}');
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  let newStreak = 1;
  if (data.lastStudy === yesterday.toDateString()) newStreak = data.streak + 1;
  else if (data.lastStudy === today) newStreak = data.streak;
  localStorage.setItem('fl_streak', JSON.stringify({ lastStudy: today, streak: newStreak }));
}

// ── Today-session counters (localStorage) ───────────────────
function getTodaySession() {
  const key = 'fl_session_' + new Date().toDateString();
  return JSON.parse(localStorage.getItem(key) || '{"reviewed":0,"correct":0}');
}

function recordReview(isCorrect) {
  const key = 'fl_session_' + new Date().toDateString();
  const s = getTodaySession();
  s.reviewed += 1;
  if (isCorrect) s.correct += 1;
  localStorage.setItem(key, JSON.stringify(s));
}

// ════════════════════════════════════════════════════════════
// APPLICATION STATE
// ════════════════════════════════════════════════════════════
const state = {
  flashcards: [],
  studyDeck: [],
  currentIndex: 0,
  isFlipped: false,
  editingId: null,
  currentView: 'deck',
  deckMode: 'due',      // 'all' | 'due' | 'mistakes'
  activeCategory: 'all',
  sessionReviewed: 0,
  sessionCorrect: 0,
};

// ── DOM refs ─────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const dom = {
  // Study area
  flashcard:       $('flashcard'),
  flashcardInner:  $('flashcard-inner'),
  frontText:       $('front-text'),
  backText:        $('back-text'),
  frontCat:        $('front-cat'),
  backCat:         $('back-cat'),
  sessionLabel:    $('session-label'),
  progressFill:    $('card-progress-fill'),
  progressLabel:   $('card-progress-label'),
  actionsPre:      $('actions-pre'),
  actionsPost:     $('actions-post'),
  btnReveal:       $('btn-reveal'),
  deckModeSelect:  $('deck-mode-select'),
  categoryFilter:  $('category-filter'),
  categoryDatalist:$('category-datalist'),

  // Grids
  cardsGrid:  $('cards-grid'),
  emptyState: $('empty-state'),
  deckCount:  $('deck-count'),
  mistakesGrid:  $('mistakes-grid'),
  mistakesEmpty: $('mistakes-empty'),

  // Progress stats
  statTotal:    $('stat-total'),
  statDue:      $('stat-due'),
  statAccuracy: $('stat-accuracy'),
  statReviews:  $('stat-reviews'),
  statStreak:   $('stat-streak'),
  statMistakes: $('stat-mistakes'),
  categoryBars: $('category-bars'),
  sessionStats: $('session-stats-display'),

  // Modal
  modalOverlay: $('modal-overlay'),
  modalTitle:   $('modal-title'),
  form:         $('flashcard-form'),
  inputQ:       $('input-question'),
  inputA:       $('input-answer'),
  inputCat:     $('input-category'),
  btnSave:      $('btn-save'),
  errQ:         $('err-question'),
  errA:         $('err-answer'),

  // Complete overlay
  completeOverlay: $('complete-overlay'),
  completeMsg:     $('complete-msg'),

  toast: $('toast'),
};

// ════════════════════════════════════════════════════════════
// API
// ════════════════════════════════════════════════════════════
async function apiFetch(url, opts = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

const api = {
  getAll:   (params = '') => apiFetch(`${API}${params}`),
  getStats: ()            => apiFetch(`${API}/stats`),
  create:   (b)           => apiFetch(API, { method: 'POST',  body: JSON.stringify(b) }),
  update:   (id, b)       => apiFetch(`${API}/${id}`, { method: 'PUT', body: JSON.stringify(b) }),
  review:   (id, rating)  => apiFetch(`${API}/${id}/review`, { method: 'PATCH', body: JSON.stringify({ rating }) }),
  remove:   (id)          => apiFetch(`${API}/${id}`, { method: 'DELETE' }),
};

// ════════════════════════════════════════════════════════════
// LOAD DATA
// ════════════════════════════════════════════════════════════
async function loadFlashcards() {
  try {
    let params = '';
    const parts = [];
    if (state.deckMode === 'due')      parts.push('mode=due');
    if (state.deckMode === 'mistakes') parts.push('mode=mistakes');
    if (state.activeCategory !== 'all') parts.push(`category=${encodeURIComponent(state.activeCategory)}`);
    if (parts.length) params = '?' + parts.join('&');

    // For the deck grid we always load all cards regardless of mode
    const all = await api.getAll();
    state.flashcards = all;

    // Study deck filtered by chosen mode
    let deckSource = all;
    if (state.deckMode === 'due') {
      const now = new Date();
      deckSource = all.filter(c => new Date(c.nextReview) <= now);
    } else if (state.deckMode === 'mistakes') {
      deckSource = all.filter(c => c.isMistake);
    }
    if (state.activeCategory !== 'all') {
      deckSource = deckSource.filter(c => (c.category || 'General') === state.activeCategory);
    }

    // Shuffle
    state.studyDeck = [...deckSource].sort(() => Math.random() - 0.5);
    state.currentIndex = 0;
    state.isFlipped = false;

    refreshCategoryList();
    renderStudyCard();
    renderDeckGrid();
  } catch (err) {
    showToast('Could not load cards — is the server running?', 'error');
  }
}

// ════════════════════════════════════════════════════════════
// STUDY CARD
// ════════════════════════════════════════════════════════════
function renderStudyCard() {
  const deck = state.studyDeck;
  const total = deck.length;
  const done  = state.currentIndex;

  // Progress band
  const pct = total > 0 ? (done / total) * 100 : 0;
  dom.progressFill.style.width = pct + '%';
  dom.progressLabel.textContent = total > 0 ? `${done} / ${total} reviewed` : '';
  dom.sessionLabel.textContent  = total > 0
    ? `${total - done} card${total - done !== 1 ? 's' : ''} remaining · Session`
    : 'No cards match this filter';

  if (done >= total) {
    dom.flashcard.style.display = 'none';
    dom.actionsPre.classList.remove('hidden');
    dom.actionsPost.classList.add('hidden');
    // show complete overlay
    dom.completeMsg.textContent = total === 0
      ? 'No cards match your current filter. Try switching to "All Cards".'
      : `You reviewed all ${total} card${total !== 1 ? 's' : ''} in this session.`;
    dom.completeOverlay.classList.remove('hidden');
    dom.completeOverlay.classList.add('open');
    return;
  }

  dom.flashcard.style.display = '';

  const card = deck[done];
  const color = catColor(card.category || 'General');

  dom.frontText.textContent = card.question;
  dom.backText.textContent  = card.answer;

  dom.frontCat.textContent = card.category || 'General';
  dom.frontCat.style.background = color;
  dom.backCat.textContent  = card.category || 'General';
  dom.backCat.style.background  = color;

  // Reset flip
  dom.flashcardInner.classList.remove('flipped', 'swipe-left', 'swipe-right');
  state.isFlipped = false;
  dom.actionsPre.classList.remove('hidden');
  dom.actionsPost.classList.add('hidden');
}

function flipCard() {
  state.isFlipped = !state.isFlipped;
  dom.flashcardInner.classList.toggle('flipped', state.isFlipped);
  if (state.isFlipped) {
    dom.actionsPre.classList.add('hidden');
    dom.actionsPost.classList.remove('hidden');
  }
}

async function rateCard(rating) {
  if (!state.isFlipped) { showToast('Reveal the answer first!', 'warning'); return; }
  const card = state.studyDeck[state.currentIndex];
  if (!card) return;

  const isCorrect = rating !== 'hard';
  const swipeClass = isCorrect ? 'swipe-right' : 'swipe-left';

  dom.flashcardInner.classList.add(swipeClass);
  recordReview(isCorrect);
  recordStudyToday();
  state.sessionReviewed++;
  if (isCorrect) state.sessionCorrect++;

  try {
    await api.review(card._id, rating);
  } catch {
    showToast('Could not save review — check connection.', 'error');
  }

  setTimeout(() => {
    state.currentIndex++;
    renderStudyCard();
  }, 400);
}

// ════════════════════════════════════════════════════════════
// DECK GRID
// ════════════════════════════════════════════════════════════
function refreshCategoryList() {
  const cats = [...new Set(state.flashcards.map(c => c.category || 'General'))].sort();
  const prev = dom.categoryFilter.value;

  dom.categoryFilter.innerHTML = '<option value="all">All Categories</option>';
  dom.categoryDatalist.innerHTML = '';

  cats.forEach(cat => {
    const o = document.createElement('option');
    o.value = cat; o.textContent = cat;
    dom.categoryFilter.appendChild(o);

    const d = document.createElement('option');
    d.value = cat;
    dom.categoryDatalist.appendChild(d);
  });

  if (cats.includes(prev)) dom.categoryFilter.value = prev;
}

function renderDeckGrid() {
  const all = state.flashcards;
  dom.deckCount.textContent = `${all.length} card${all.length !== 1 ? 's' : ''}`;

  if (all.length === 0) {
    dom.cardsGrid.innerHTML = '';
    dom.emptyState.classList.remove('hidden');
    return;
  }
  dom.emptyState.classList.add('hidden');

  dom.cardsGrid.innerHTML = all.map(card => {
    const color = catColor(card.category || 'General');
    const due = new Date(card.nextReview) <= new Date();
    return `
    <div class="deck-card" data-id="${card._id}">
      <div class="deck-card-ribbon" style="background:${color}"></div>
      <div class="deck-card-body">
        <div class="deck-card-question">${esc(card.question)}</div>
        <div class="deck-card-answer">${esc(card.answer)}</div>
      </div>
      <div class="deck-card-footer">
        <span class="deck-card-tag" style="background:${color}">${esc(card.category || 'General')}</span>
        <div style="display:flex;align-items:center;gap:6px">
          ${srBadge(card.lastRating)}
          ${due ? '<span class="sr-badge sr-new" style="background:rgba(94,207,168,0.14);color:#5ecfa8">Due</span>' : ''}
          <button class="icon-btn" data-action="edit" data-id="${card._id}" title="Edit" aria-label="Edit card">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="icon-btn delete" data-action="delete" data-id="${card._id}" title="Delete" aria-label="Delete card">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function renderMistakesGrid() {
  const mistakes = state.flashcards.filter(c => c.isMistake);
  if (mistakes.length === 0) {
    dom.mistakesGrid.innerHTML = '';
    dom.mistakesEmpty.classList.remove('hidden');
    return;
  }
  dom.mistakesEmpty.classList.add('hidden');
  dom.mistakesGrid.innerHTML = mistakes.map(card => {
    const color = catColor(card.category || 'General');
    return `
    <div class="deck-card" data-id="${card._id}">
      <div class="deck-card-ribbon" style="background:${color}"></div>
      <div class="deck-card-body">
        <div class="deck-card-question">${esc(card.question)}</div>
        <div class="deck-card-answer">${esc(card.answer)}</div>
      </div>
      <div class="deck-card-footer">
        <span class="deck-card-tag" style="background:${color}">${esc(card.category || 'General')}</span>
        <div style="display:flex;align-items:center;gap:6px">
          <span class="sr-badge sr-hard">Mistake ×${card.mistakeCount}</span>
          <button class="icon-btn" data-action="edit" data-id="${card._id}" title="Edit">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ════════════════════════════════════════════════════════════
// PROGRESS VIEW
// ════════════════════════════════════════════════════════════
async function loadProgress() {
  try {
    const stats = await api.getStats();
    dom.statTotal.textContent    = stats.total;
    dom.statDue.textContent      = stats.dueToday;
    dom.statAccuracy.textContent = stats.accuracy + '%';
    dom.statReviews.textContent  = stats.totalReviews;
    dom.statStreak.textContent   = getStreak() + ' d';
    dom.statMistakes.textContent = stats.mistakes;

    // Category bars
    const cats = Object.entries(stats.categories || {});
    const maxTotal = Math.max(...cats.map(([, v]) => v.total), 1);
    dom.categoryBars.innerHTML = cats.length === 0
      ? '<p style="color:var(--text-muted);font-size:13px">No categories yet.</p>'
      : cats.map(([cat, v]) => {
          const color = catColor(cat);
          const pct = (v.total / maxTotal) * 100;
          return `
          <div class="cat-bar-row">
            <span class="cat-bar-label">${esc(cat)}</span>
            <div class="cat-bar-track">
              <div class="cat-bar-fill" style="width:${pct}%;background:${color}"></div>
            </div>
            <span class="cat-bar-count">${v.due} due / ${v.total}</span>
          </div>`;
        }).join('');

    // Today's session
    const session = getTodaySession();
    const sessAcc = session.reviewed > 0 ? Math.round((session.correct / session.reviewed) * 100) : 0;
    dom.sessionStats.innerHTML = `
      <div class="sess-item"><span class="sess-val">${session.reviewed}</span><span class="sess-lbl">Reviewed</span></div>
      <div class="sess-item"><span class="sess-val">${session.correct}</span><span class="sess-lbl">Correct</span></div>
      <div class="sess-item"><span class="sess-val">${sessAcc}%</span><span class="sess-lbl">Accuracy</span></div>
      <div class="sess-item"><span class="sess-val">${getStreak()}</span><span class="sess-lbl">Day Streak</span></div>
    `;
  } catch (err) {
    showToast('Could not load stats.', 'error');
  }
}

// ════════════════════════════════════════════════════════════
// VIEW SWITCHING
// ════════════════════════════════════════════════════════════
function switchView(view) {
  state.currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.view === view);
    t.setAttribute('aria-selected', t.dataset.view === view);
  });
  document.getElementById(`view-${view}`).classList.add('active');

  if (view === 'deck')      loadFlashcards();
  if (view === 'progress')  loadProgress();
  if (view === 'mistakes')  { loadFlashcards().then(() => renderMistakesGrid()); }
}

// ════════════════════════════════════════════════════════════
// MODAL — CREATE / EDIT
// ════════════════════════════════════════════════════════════
function openModal(id = null) {
  state.editingId = id;
  dom.modalTitle.textContent = id ? 'Edit Flashcard' : 'New Flashcard';
  dom.form.reset();
  dom.errQ.textContent = '';
  dom.errA.textContent = '';
  dom.inputQ.classList.remove('invalid');
  dom.inputA.classList.remove('invalid');
  dom.btnSave.textContent = id ? 'Update Card' : 'Save Card';

  if (id) {
    const card = state.flashcards.find(c => c._id === id);
    if (card) {
      dom.inputQ.value   = card.question;
      dom.inputA.value   = card.answer;
      dom.inputCat.value = card.category || '';
    }
  }

  dom.modalOverlay.classList.add('open');
  dom.inputQ.focus();
}

function closeModal() {
  dom.modalOverlay.classList.remove('open');
  state.editingId = null;
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const q   = dom.inputQ.value.trim();
  const a   = dom.inputA.value.trim();
  const cat = dom.inputCat.value.trim() || 'General';

  let valid = true;
  if (!q) { dom.errQ.textContent = 'Question is required.'; dom.inputQ.classList.add('invalid'); valid = false; }
  else    { dom.errQ.textContent = ''; dom.inputQ.classList.remove('invalid'); }
  if (!a) { dom.errA.textContent = 'Answer is required.'; dom.inputA.classList.add('invalid'); valid = false; }
  else    { dom.errA.textContent = ''; dom.inputA.classList.remove('invalid'); }
  if (!valid) return;

  dom.btnSave.disabled = true;
  dom.btnSave.textContent = 'Saving…';

  try {
    if (state.editingId) {
      await api.update(state.editingId, { question: q, answer: a, category: cat });
      showToast('Card updated!', 'success');
    } else {
      await api.create({ question: q, answer: a, category: cat });
      showToast('Card created!', 'success');
    }
    closeModal();
    await loadFlashcards();
  } catch (err) {
    showToast(err.message || 'Failed to save.', 'error');
  } finally {
    dom.btnSave.disabled = false;
    dom.btnSave.textContent = state.editingId ? 'Update Card' : 'Save Card';
  }
}

// ════════════════════════════════════════════════════════════
// DELETE
// ════════════════════════════════════════════════════════════
async function deleteCard(id) {
  const card = state.flashcards.find(c => c._id === id);
  if (!card) return;
  if (!confirm(`Delete this card?\n\n"${card.question}"`)) return;
  try {
    await api.remove(id);
    showToast('Card deleted.', 'success');
    await loadFlashcards();
    if (state.currentView === 'mistakes') renderMistakesGrid();
  } catch (err) {
    showToast(err.message || 'Delete failed.', 'error');
  }
}

// ════════════════════════════════════════════════════════════
// SETTINGS ACTIONS
// ════════════════════════════════════════════════════════════
async function resetSR() {
  if (!confirm('Reset all spaced repetition data? Cards will appear due immediately.')) return;
  try {
    // Reset each card's SR fields via individual updates
    const all = await api.getAll();
    await Promise.all(all.map(c =>
      apiFetch(`${API}/${c._id}`, {
        method: 'PUT',
        body: JSON.stringify({ question: c.question, answer: c.answer, category: c.category })
      })
    ));
    showToast('Spaced repetition data reset.', 'info');
    await loadFlashcards();
  } catch { showToast('Reset failed.', 'error'); }
}

async function clearMistakes() {
  if (!confirm('Clear all mistake flags?')) return;
  try {
    const mistakes = state.flashcards.filter(c => c.isMistake);
    await Promise.all(mistakes.map(c =>
      apiFetch(`${API}/${c._id}/review`, { method: 'PATCH', body: JSON.stringify({ rating: 'medium' }) })
    ));
    showToast('Mistake collection cleared.', 'info');
    await loadFlashcards();
  } catch { showToast('Failed to clear mistakes.', 'error'); }
}

// ════════════════════════════════════════════════════════════
// TOAST
// ════════════════════════════════════════════════════════════
let toastTimer;
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer);
  dom.toast.textContent = msg;
  dom.toast.className = `toast toast-${type} show`;
  toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 3200);
}

// ════════════════════════════════════════════════════════════
// EVENT LISTENERS
// ════════════════════════════════════════════════════════════

// Navigation
document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => switchView(tab.dataset.view));
});

// Add card
$('btn-add-card').addEventListener('click', () => openModal());

// Flashcard click to flip
dom.flashcard.addEventListener('click', flipCard);
dom.flashcard.addEventListener('keydown', e => {
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard(); }
});

// Reveal button
dom.btnReveal.addEventListener('click', flipCard);

// Rating buttons
['easy', 'medium', 'hard'].forEach(rating => {
  $(`btn-${rating}`).addEventListener('click', () => rateCard(rating));
});

// Deck mode / category filter
dom.deckModeSelect.addEventListener('change', e => {
  state.deckMode = e.target.value;
  loadFlashcards();
});
dom.categoryFilter.addEventListener('change', e => {
  state.activeCategory = e.target.value;
  loadFlashcards();
});

// Delegated clicks on card grids
function handleGridClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'edit')   openModal(btn.dataset.id);
  if (btn.dataset.action === 'delete') deleteCard(btn.dataset.id);
}
dom.cardsGrid.addEventListener('click', handleGridClick);
dom.mistakesGrid.addEventListener('click', handleGridClick);

// Modal close
$('modal-close').addEventListener('click', closeModal);
$('btn-cancel').addEventListener('click', closeModal);
dom.modalOverlay.addEventListener('click', e => { if (e.target === dom.modalOverlay) closeModal(); });
dom.form.addEventListener('submit', handleFormSubmit);

// Complete overlay
$('btn-complete-restart'.replace('btn-complete-restart', 'btn-complete-restart')); // ensure exists
$('btn-complete-restart').addEventListener('click', () => {
  dom.completeOverlay.classList.remove('open');
  setTimeout(() => dom.completeOverlay.classList.add('hidden'), 300);
  // restart deck
  state.studyDeck = [...state.studyDeck].sort(() => Math.random() - 0.5);
  state.currentIndex = 0;
  dom.flashcard.style.display = '';
  renderStudyCard();
});
$('btn-complete-progress').addEventListener('click', () => {
  dom.completeOverlay.classList.remove('open');
  setTimeout(() => dom.completeOverlay.classList.add('hidden'), 300);
  switchView('progress');
});

// Settings
$('btn-reset-sr').addEventListener('click', resetSR);
$('btn-clear-mistakes').addEventListener('click', clearMistakes);

// Keyboard shortcuts (Space=flip, E=easy, M=medium, H=hard, Esc=close modal)
document.addEventListener('keydown', e => {
  if (dom.modalOverlay.classList.contains('open')) {
    if (e.key === 'Escape') closeModal();
    return;
  }
  if (state.currentView === 'deck') {
    if (e.key === ' ')             { e.preventDefault(); flipCard(); }
    else if (e.key === 'e' || e.key === 'E') rateCard('easy');
    else if (e.key === 'm' || e.key === 'M') rateCard('medium');
    else if (e.key === 'h' || e.key === 'H') rateCard('hard');
  }
});

// ════════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════════
loadFlashcards();


import {
  STORAGE_KEY, STATUS_NONE, STATUS_READING, STATUS_DONE,
  dateStr, computeStatus, statusLabel, progressPct,
  addBook, updateBook, deleteBook, toggleFavorite, filterBooks, sortBooks,
  statsForBooks, logPageRead, streakFromLog, totalLoggedPages,
  validateBook, loadState, seedState,
} from './js/utils.js';

let state = load();
let currentTab = 'all';
let editingId = null;

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState(new Date());
    const parsed = loadState(raw, new Date());
    if (parsed) return parsed;
  } catch { /* fall through */ }
  return seedState(new Date());
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, books: state.books, log: state.log }));
  } catch { /* silent */ }
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function render() {
  renderStats();
  renderGoal();
  renderBooks();
}

function renderStats() {
  const s = statsForBooks(state.books);
  $('stTotal').textContent = s.total;
  $('stReading').textContent = s.reading;
  $('stDone').textContent = s.done;
  const streak = streakFromLog(state.log, new Date());
  $('stStreak').textContent = streak;
}

function renderGoal() {
  const s = statsForBooks(state.books);
  $('goalPct').textContent = `${s.avgProgress}%`;
  $('goalBar').style.width = `${s.avgProgress}%`;
  $('goalSub').textContent = `${s.totalPagesRead} / ${s.pagesTotal} trang · ${totalLoggedPages(state.log)} trang đã ghi nhận hôm nay`;
}

function renderBooks() {
  const books = sortBooks(filterBooks(state.books, currentTab), 'recent');
  const grid = $('booksGrid');
  const empty = $('booksEmpty');
  grid.innerHTML = books.map((b) => {
    const status = computeStatus(b);
    const pct = progressPct(b);
    return `
      <article class="book-card" data-id="${b.id}">
        <button class="book-favorite${b.favorite ? ' is-fav' : ''}" data-act="fav" data-id="${b.id}" title="${b.favorite ? 'Bỏ yêu thích' : 'Yêu thích'}" aria-label="Yêu thích">${b.favorite ? '💛' : '🤍'}</button>
        <span class="book-status ${status}">${statusLabel(status)}</span>
        <h3 class="book-title">${escapeHtml(b.title)}</h3>
        <div class="book-author">bởi ${escapeHtml(b.author)} · ${escapeHtml(b.startedAt)}</div>
        <div class="book-bar"><div class="book-bar-fill" style="width:${pct}%"></div></div>
        <div class="book-meta"><span>📖 ${b.pagesRead}/${b.totalPages} trang</span><span>${pct}%</span></div>
        ${b.note ? `<div class="book-note">${escapeHtml(b.note)}</div>` : ''}
        <div class="book-actions">
          <button class="book-btn" data-act="edit" data-id="${b.id}">✏️ Tiến độ</button>
          <button class="book-btn danger" data-act="delete" data-id="${b.id}">🗑 Xoá</button>
        </div>
      </article>`;
  }).join('');
  const visible = books.length;
  empty.classList.toggle('hidden', visible > 0);
  grid.classList.toggle('hidden', visible === 0);
}

function openModal(id) {
  $(id).classList.add('open');
  const first = $(id).querySelector('input:not([readonly]), textarea');
  if (first) setTimeout(() => first.focus(), 60);
}

function closeModals() {
  document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open'));
  editingId = null;
}

// ---------- init ----------
function init() {
  save();
  render();

  // add button
  $('btnAdd').addEventListener('click', () => {
    $('addForm').reset();
    $('bTotal').value = 200;
    $('bRead').value = 0;
    $('addError').textContent = '';
    openModal('addModal');
  });

  // add form
  $('addForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('bTitle').value;
    const author = $('bAuthor').value;
    const totalPages = Number($('bTotal').value);
    const pagesRead = Number($('bRead').value);
    const note = $('bNote').value;
    const errors = validateBook({ title, totalPages, pagesRead });
    if (errors.length) { $('addError').textContent = errors[0]; return; }
    state = addBook(state, { title, author, totalPages, pagesRead, note }, new Date());
    // log any starting pages? Don't count initial pages as "today's reads".
    save(); closeModals(); render();
    toast('Đã thêm sách ✓');
  });

  // edit form
  $('editForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!editingId) return;
    const pagesRead = Number($('eRead').value);
    const totalPages = Number($('eTotal').value);
    const note = $('eNote').value;
    const favorite = $('eFav').checked;
    const errors = validateBook({ title: 'ok', totalPages, pagesRead });
    if (errors.length) { $('editError').textContent = errors[0]; return; }

    const { state: nextState, deltaPages } = updateBook(state, editingId, { pagesRead, totalPages, note, favorite }, new Date());
    state = deltaPages > 0 ? logPageRead(nextState, dateStr(new Date()), deltaPages) : nextState;
    save(); closeModals(); render();
    toast('Đã cập nhật tiến độ ✓');
  });

  // book grid delegated clicks
  $('booksGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const act = btn.dataset.act;
    if (act === 'fav') {
      state = toggleFavorite(state, id);
      save(); render();
    } else if (act === 'delete') {
      state = deleteBook(state, id);
      save(); render();
      toast('Đã xoá sách');
    } else if (act === 'edit') {
      openEdit(id);
    }
  });

  // filters
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      currentTab = chip.dataset.tab;
      document.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderBooks();
    });
  });

  // backdrop close
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m) closeModals(); });
  });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModals));

  // keyboard
  document.addEventListener('keydown', (e) => {
    const editing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (e.key === 'Escape') { closeModals(); e.preventDefault(); return; }
    if (editing) return;
    if (e.key === 'n' || e.key === 'N') {
      $('addForm').reset();
      $('bTotal').value = 200;
      $('bRead').value = 0;
      $('addError').textContent = '';
      openModal('addModal');
      e.preventDefault();
    }
  });
}

function openEdit(id) {
  const book = state.books.find((b) => b.id === id);
  if (!book) return;
  editingId = id;
  $('editModalTitle').textContent = `✏️ ${book.title.slice(0, 40)}`;
  $('eTitle').value = `${book.title} — ${book.author}`;
  $('eRead').value = book.pagesRead;
  $('eTotal').value = book.totalPages;
  $('eNote').value = book.note;
  $('eFav').checked = book.favorite;
  $('editError').textContent = '';
  openModal('editModal');
}

window.READ = {
  get state() { return state; },
  _debug() {
    return { today: dateStr(new Date()), books: state.books, log: state.log, stats: statsForBooks(state.books) };
  },
};

init();

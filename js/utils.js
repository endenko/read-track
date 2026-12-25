// ReadTrack — pure helper functions (ES modules, testable with node --test)
export const STORAGE_KEY = 'read-track:state:v1';

export const STATUS_NONE = 'none';
export const STATUS_READING = 'reading';
export const STATUS_DONE = 'done';

export function pad2(n) { return String(n).padStart(2, '0'); }

export function dateStr(d) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function parseDate(s) {
  if (!s || typeof s !== 'string') return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function getNextId(books) {
  return (Array.isArray(books) ? books : []).reduce((m, b) => Math.max(m, b && typeof b.id === 'number' ? b.id : 0), 0) + 1;
}

export function computeStatus(book) {
  if (!book) return STATUS_NONE;
  const read = Number(book.pagesRead) || 0;
  const total = Number(book.totalPages) || 0;
  if (total > 0 && read >= total) return STATUS_DONE;
  if (read > 0) return STATUS_READING;
  return STATUS_NONE;
}

export function statusLabel(status) {
  return status === STATUS_DONE ? 'Đã đọc ✅' : status === STATUS_READING ? 'Đang đọc 📖' : 'Chưa đọc';
}

export function progressPct(book) {
  const read = Number(book && book.pagesRead) || 0;
  const total = Number(book && book.totalPages) || 0;
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.round((read / total) * 100));
}

export function addBook(state, data, today = new Date()) {
  const id = getNextId(state.books);
  const read = Number(data.pagesRead) || 0;
  const total = Math.max(1, Math.min(10000, Number(data.totalPages) || 100));
  const newBook = {
    id,
    title: String(data.title || '').trim().slice(0, 140) || '(trống)',
    author: String(data.author || 'Không rõ tác giả').trim().slice(0, 100) || 'Không rõ tác giả',
    totalPages: total,
    pagesRead: Math.min(read, total),
    note: String(data.note || '').slice(0, 500),
    favorite: Boolean(data.favorite),
    startedAt: parseDate(data.startedAt) ? data.startedAt : dateStr(today),
    createdAt: Date.now(),
  };
  return { ...state, books: [...(state.books || []), newBook] };
}

// Returns { state, deltaPages } — deltaPages is pages newly added (≥ 0) or 0.
export function updateBook(state, id, patch, today = new Date()) {
  const old = (state.books || []).find((b) => b.id === id);
  const books = (state.books || []).map((b) => {
    if (b.id !== id) return b;
    const next = { ...b };
    if (patch.title !== undefined) next.title = String(patch.title || '').trim().slice(0, 140) || next.title;
    if (patch.author !== undefined) next.author = String(patch.author || '').trim().slice(0, 100) || next.author;
    if (patch.note !== undefined) next.note = String(patch.note || '').slice(0, 500);
    if (patch.favorite !== undefined) next.favorite = Boolean(patch.favorite);
    if (patch.totalPages !== undefined) {
      const total = Math.max(1, Math.min(10000, Number(patch.totalPages) || next.totalPages));
      next.totalPages = total;
    }
    if (patch.pagesRead !== undefined) {
      next.pagesRead = Math.max(0, Math.min(next.totalPages, Number(patch.pagesRead) || 0));
    }
    if (patch.startedAt !== undefined && parseDate(patch.startedAt)) next.startedAt = patch.startedAt;
    return next;
  });
  const next = books.find((b) => b.id === id);
  const deltaPages = old && next ? Math.max(0, (next.pagesRead || 0) - (old.pagesRead || 0)) : 0;
  return { state: { ...state, books }, deltaPages };
}

export function deleteBook(state, id) {
  return { ...state, books: (state.books || []).filter((b) => b.id !== id) };
}

export function toggleFavorite(state, id) {
  const books = (state.books || []).map((b) => (b.id === id ? { ...b, favorite: !b.favorite } : b));
  return { ...state, books };
}

export function filterBooks(books, tab = 'all') {
  const list = Array.isArray(books) ? books : [];
  switch (tab) {
    case 'reading': return list.filter((b) => computeStatus(b) === STATUS_READING);
    case 'none': return list.filter((b) => computeStatus(b) === STATUS_NONE);
    case 'done': return list.filter((b) => computeStatus(b) === STATUS_DONE);
    case 'favorites': return list.filter((b) => b.favorite);
    default: return list;
  }
}

export function sortBooks(books, key = 'recent') {
  const list = Array.isArray(books) ? [...books] : [];
  if (key === 'progress') {
    return list.sort((a, b) => progressPct(b) - progressPct(a) || String(a.startedAt).localeCompare(String(b.startedAt)));
  }
  if (key === 'title') {
    return list.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  }
  return list.sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
}

export function statsForBooks(books) {
  const list = Array.isArray(books) ? books : [];
  let reading = 0, done = 0, none = 0, totalPagesRead = 0, pagesTotal = 0;
  for (const b of list) {
    const s = computeStatus(b);
    if (s === STATUS_DONE) done++;
    else if (s === STATUS_READING) reading++;
    else none++;
    totalPagesRead += Number(b.pagesRead) || 0;
    pagesTotal += Number(b.totalPages) || 0;
  }
  return {
    total: list.length,
    reading,
    done,
    none,
    totalPagesRead,
    pagesTotal,
    avgProgress: pagesTotal ? Math.round((totalPagesRead / pagesTotal) * 100) : 0,
  };
}

export function logPageRead(state, dateStr, pages) {
  if (!parseDate(dateStr)) return state;
  const n = Math.max(0, Math.floor(pages || 0));
  if (n === 0) return state;
  const log = Object.assign({}, state.log || {});
  log[dateStr] = (log[dateStr] || 0) + n;
  return { ...state, log };
}

export function streakFromLog(log, today = new Date()) {
  const set = new Set(Object.keys(log || {}).filter((k) => (log[k] || 0) > 0));
  const t = new Date(today); t.setHours(0, 0, 0, 0);
  let cursor = new Date(t);
  if (!set.has(dateStr(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (set.has(dateStr(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}

export function totalLoggedPages(log) {
  return Object.values(log || {}).reduce((s, n) => s + (Number(n) || 0), 0);
}

export function validateBook(b) {
  const errors = [];
  if (!b || typeof b !== 'object') return ['Sách phải là object'];
  if (!b.title || !String(b.title).trim()) errors.push('Tiêu đề là bắt buộc');
  else if (String(b.title).length > 140) errors.push('Tiêu đề quá dài (tối đa 140 ký tự)');
  if (Number(b.totalPages) < 1) errors.push('Số trang phải lớn hơn 0');
  if (Number(b.pagesRead) > Number(b.totalPages)) errors.push('Số trang đã đọc không thể lớn hơn tổng số trang');
  return errors;
}

export function loadState(raw, today = new Date()) {
  try {
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const books = [];
    if (Array.isArray(parsed.books)) {
      for (const b of parsed.books) {
        if (!b || typeof b !== 'object') continue;
        const total = Math.max(1, Math.min(10000, Number(b.totalPages) || 100));
        books.push({
          id: Number.isInteger(b.id) ? b.id : Date.now() + Math.floor(Math.random() * 10000),
          title: String(b.title || '').slice(0, 140) || '(không tiêu đề)',
          author: String(b.author || 'Không rõ tác giả').slice(0, 100) || 'Không rõ tác giả',
          totalPages: total,
          pagesRead: Math.max(0, Math.min(total, Number(b.pagesRead) || 0)),
          note: String(b.note || '').slice(0, 500),
          favorite: Boolean(b.favorite),
          startedAt: parseDate(b.startedAt) ? b.startedAt : dateStr(today),
          createdAt: Number.isFinite(b.createdAt) ? b.createdAt : Date.now(),
        });
      }
    }
    const log = {};
    if (parsed.log && typeof parsed.log === 'object') {
      for (const [k, v] of Object.entries(parsed.log)) {
        const n = Number(v);
        if (parseDate(k) && Number.isFinite(n) && n > 0) log[k] = Math.floor(n);
      }
    }
    return { books, log };
  } catch {
    return null;
  }
}

// ------- seed (first-run, relative dates) -------
export function seedState(today = new Date()) {
  const t = new Date(today);
  const addDays = (n) => { const d = new Date(t); d.setDate(d.getDate() + n); return dateStr(d); };
  return {
    books: [
      { id: 1, title: 'Sapiens — Lược sử loài người', author: 'Yuval Noah Harari', totalPages: 443, pagesRead: 120, note: 'Đọc đều 30 trang mỗi buổi sáng', favorite: true, startedAt: addDays(-12), createdAt: Date.now() - 10000 },
      { id: 2, title: 'Atomic Habits — Thói quen nguyên tử', author: 'James Clear', totalPages: 320, pagesRead: 80, note: 'Tập trung vào hệ thống, không chỉ kết quả', favorite: false, startedAt: addDays(-8), createdAt: Date.now() - 8000 },
      { id: 3, title: 'Tư duy nhanh và chậm', author: 'Daniel Kahneman', totalPages: 400, pagesRead: 0, note: 'Đọc sau khi gắn thẻ deadline học kì', favorite: false, startedAt: addDays(-3), createdAt: Date.now() - 6000 },
    ],
    log: {},
  };
}

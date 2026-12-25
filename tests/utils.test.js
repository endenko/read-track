import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateStr, parseDate, getNextId, computeStatus, statusLabel, progressPct,
  addBook, updateBook, deleteBook, toggleFavorite, filterBooks, sortBooks,
  statsForBooks, logPageRead, streakFromLog, totalLoggedPages,
  validateBook, loadState, seedState, STATUS_NONE, STATUS_READING, STATUS_DONE, STORAGE_KEY,
} from '../js/utils.js';

const NOW = new Date('2026-12-25T12:00:00');

test('dateStr / parseDate round-trip', () => {
  assert.equal(dateStr(NOW), '2026-12-25');
  assert.equal(parseDate('2026-12-25').getDate(), 25);
  assert.equal(parseDate('2026-02-31'), null);
  assert.equal(parseDate('bad'), null);
});

test('getNextId: max id + 1, empty = 1', () => {
  assert.equal(getNextId([]), 1);
  assert.equal(getNextId([{ id: 5 }, { id: 2 }]), 6);
});

test('computeStatus: none/reading/done', () => {
  assert.equal(computeStatus({ pagesRead: 0, totalPages: 100 }), STATUS_NONE);
  assert.equal(computeStatus({ pagesRead: 50, totalPages: 100 }), STATUS_READING);
  assert.equal(computeStatus({ pagesRead: 100, totalPages: 100 }), STATUS_DONE);
  assert.equal(computeStatus({ pagesRead: 200, totalPages: 100 }), STATUS_DONE); // clamp visual
  assert.equal(computeStatus({ pagesRead: 10, totalPages: 0 }), STATUS_READING); // total 0 → reading
});

test('statusLabel: vi labels', () => {
  assert.equal(statusLabel(STATUS_DONE), 'Đã đọc ✅');
  assert.equal(statusLabel(STATUS_READING), 'Đang đọc 📖');
  assert.equal(statusLabel(STATUS_NONE), 'Chưa đọc');
});

test('progressPct: clamps 0-100', () => {
  assert.equal(progressPct({ pagesRead: 0, totalPages: 100 }), 0);
  assert.equal(progressPct({ pagesRead: 50, totalPages: 100 }), 50);
  assert.equal(progressPct({ pagesRead: 200, totalPages: 100 }), 100);
  assert.equal(progressPct({ pagesRead: 1, totalPages: 0 }), 0);
});

test('addBook: assigns id, defaults, clamps pagesRead', () => {
  const s = { books: [{ id: 7 }] };
  const out = addBook(s, { title: '  Tiêu đề  ', author: 'Tác giả', totalPages: 500, pagesRead: 600, favorite: true, note: 'ghi chú' }, NOW);
  const b = out.books.find((x) => x.id === 8);
  assert.equal(b.title, 'Tiêu đề');
  assert.equal(b.pagesRead, 500); // clamped to total
  assert.equal(b.totalPages, 500);
  assert.equal(b.favorite, true);
  assert.equal(b.startedAt, '2026-12-25');
});

test('updateBook: patch fields, deltaPages for log', () => {
  const s = { books: [{ id: 1, title: 'T', author: 'A', totalPages: 100, pagesRead: 20, note: '', favorite: false, startedAt: '2026-12-25', createdAt: 1 }] };
  const { state, deltaPages } = updateBook(s, 1, { pagesRead: 50, note: 'mới' }, NOW);
  const b = state.books.find((x) => x.id === 1);
  assert.equal(b.pagesRead, 50);
  assert.equal(b.note, 'mới');
  assert.equal(deltaPages, 30);
  // unreadable patch keeps other fields
  const r2 = updateBook(state, 1, { pagesRead: 5 }, NOW);
  assert.equal(r2.deltaPages, 0); // 5 < 50 → no page add
  assert.equal(r2.state.books[0].pagesRead, 5);
});

test('deleteBook / toggleFavorite', () => {
  const s = { books: [{ id: 1, title: 'A' }, { id: 2, title: 'B' }] };
  assert.equal(deleteBook(s, 1).books.length, 1);
  const fav = toggleFavorite(s, 1);
  assert.equal(fav.books.find((b) => b.id === 1).favorite, true);
});

test('filterBooks + sortBooks', () => {
  const books = [
    { id: 1, title: 'B', totalPages: 100, pagesRead: 50, startedAt: '2026-12-20' },
    { id: 2, title: 'A', totalPages: 100, pagesRead: 100, startedAt: '2026-12-10' },
    { id: 3, title: 'C', totalPages: 100, pagesRead: 0, startedAt: '2026-12-24', favorite: true },
  ];
  assert.deepEqual(filterBooks(books, 'reading').map((b) => b.id), [1]);
  assert.deepEqual(filterBooks(books, 'done').map((b) => b.id), [2]);
  assert.deepEqual(filterBooks(books, 'favorites').map((b) => b.id), [3]);
  assert.deepEqual(sortBooks(books, 'recent').map((b) => b.id), [3, 1, 2]); // startedAt desc
  assert.deepEqual(sortBooks(books, 'title').map((b) => b.id), [2, 1, 3]); // alphabetical
});

test('statsForBooks: totals', () => {
  const books = [
    { totalPages: 100, pagesRead: 100 }, // done
    { totalPages: 200, pagesRead: 50 }, // reading
    { totalPages: 50, pagesRead: 0 },   // none
  ];
  const s = statsForBooks(books);
  assert.equal(s.total, 3);
  assert.equal(s.done, 1);
  assert.equal(s.reading, 1);
  assert.equal(s.none, 1);
  assert.equal(s.totalPagesRead, 150);
  assert.equal(s.pagesTotal, 350);
});

test('logPageRead + streakFromLog', () => {
  const s = logPageRead({ books: [], log: {} }, '2026-12-25', 40);
  const s2 = logPageRead(s, '2026-12-25', 25);
  const s3 = logPageRead(s2, '2026-12-24', 10);
  const s4 = logPageRead(s3, '2026-12-22', 5); // gap
  assert.equal(s4.log['2026-12-25'], 65);
  assert.equal(streakFromLog(s4.log, NOW), 2); // 24+25
  assert.equal(totalLoggedPages(s4.log), 80);
});

test('validateBook: title + totalPages + pagesRead', () => {
  assert.ok(validateBook({}).includes('Tiêu đề là bắt buộc'));
  assert.ok(validateBook({ title: 'X', totalPages: 0 }).includes('Số trang phải lớn hơn 0'));
  assert.ok(validateBook({ title: 'X', totalPages: 100, pagesRead: 150 }).some((e) => e.includes('không thể lớn hơn')));
  assert.equal(validateBook({ title: 'X', totalPages: 100, pagesRead: 50 }).length, 0);
});

test('loadState: garbage-safe, valid load', () => {
  assert.equal(loadState(null), null);
  assert.equal(loadState('not json'), null);
  const raw = JSON.stringify({
    books: [{ id: 1, title: 'T', author: 'A', totalPages: 100, pagesRead: 50, startedAt: '2026-12-25' }],
    log: { '2026-12-25': 30, 'bad-key': 10, '2026-12-24': -5 },
  });
  const s = loadState(raw);
  assert.equal(s.books.length, 1);
  assert.equal(s.log['2026-12-25'], 30);
  assert.equal(s.log['2026-12-24'], undefined); // negative dropped
  assert.equal(s.log['bad-key'], undefined); // invalid date dropped
});

test('seedState: 3 relative-date books', () => {
  const s = seedState(NOW);
  assert.equal(s.books.length, 3);
  assert.equal(s.books[0].startedAt, '2026-12-13');
});

test('STORAGE_KEY is exported', () => {
  assert.equal(STORAGE_KEY, 'read-track:state:v1');
});

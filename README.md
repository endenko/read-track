# 📖 ReadTrack

**Theo dõi tiến trình đọc sách** — tracker đầy đủ: trạng thái, tiến độ, mục tiêu, chuỗi ngày đọc.

## Tính năng

- 📚 **Thẻ sách** — trạng thái (Đang đọc / Chưa đọc / Đã đọc), tiến độ %, ghi chú, favorited
- 📊 **Stats** — tổng sách · đang đọc · đã đọc · chuỗi ngày đọc
- 🎯 **Mục tiêu** — thanh tiến độ đọc theo số trang (17% mặc định)
- 🔍 **Lọc & sắp xếp** — tất cả / đang đọc / chưa đọc / đã đọc / yêu thích · sắp theo tiến độ / tên / ngày
- ✏️ **Edit tiến độ** — thay đổi số trang đọc, cập nhật ghi chú, favorited toggle
- 📅 **Chuỗi ngày đọc** — đếm từ log `logPageRead` ngày hiện tại
- 💾 **Lưu localStorage** — `loadState` kiểm tra dữ liệu rác
- ⌨️ **Phím tắt** — `N` mở form thêm · `Esc` đóng modal
- 🧪 **15 unit test** (node:test)

## Cấu trúc

```
read-track/
├── index.html         # Trang SPA (stats / goal / grid / modal)
├── style.css          # Dark glassmorphism
├── app.js             # State, render, keyboard, toast
├── js/
│   └── utils.js       # add/update/delete/toggleFavorite/filter/sort/stats/logPageRead/streak (thuần)
├── tests/
│   └── utils.test.js  # 15 tests
├── package.json
├── LICENSE
└── README.md
```

## Cách chạy

**Cách 1 — Mở trực tiếp:** `index.html` trong trình duyệt.

**Cách 2 — Local server:**
```bash
python3 -m http.server 8080
# mở http://127.0.0.1:8080/
```

## Chạy test

```bash
npm test
```

**15 tests pass** ✓

## Trạng thái sách

- **Đang đọc**: `0 < pagesRead < totalPages`
- **Chưa đọc**: `pagesRead = 0`
- **Đã đọc**: `pagesRead >= totalPages`

## License

MIT — xem file [LICENSE](./LICENSE).

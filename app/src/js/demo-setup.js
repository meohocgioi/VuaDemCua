// Chạy trước mọi phần khác của bản xem thử.
// Khung xem thử không cho chạy service worker, chỉ đọc tới thôi cũng báo lỗi.
delete Navigator.prototype.serviceWorker;
// Bỏ số liệu của lần xem trước, vì mỗi lần mở là một bộ mẫu mới.
try { localStorage.removeItem('heo.data'); } catch { /* không có bộ nhớ thì thôi */ }

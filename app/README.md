# Sổ Tiết Kiệm

App xem tiền lãi tiết kiệm của hai vợ chồng, chạy trên iPhone và iPad. Một người nhập sổ, người kia chỉ xem. Dữ liệu nằm trên máy chủ nên đổi máy không phải nhập lại.

## Hai đường link

| Link | Ai dùng | Làm được gì |
|---|---|---|
| Link sửa | Người nhập sổ | Thêm, sửa, tái tục, tất toán, xoá sổ, đổi link |
| Link xem | Người chỉ xem | Xem tiền lãi, sổ, lịch đáo hạn, bật thông báo |

Mỗi link chứa một mã bí mật dài, ai có link là vào được, nên đừng đăng lên chỗ công khai. Lỡ lộ thì vào Cài đặt để đổi link, link cũ hết dùng ngay. Quyền chỉ xem được chặn ở máy chủ, không chỉ là ẩn nút.

## Cài lên iPhone, iPad

1. Mở link bằng Safari.
2. Bấm Chia sẻ, rồi Thêm vào MH chính.
3. Mở app từ biểu tượng ngoài màn hình chính. Thông báo đáo hạn chỉ bật được từ đây (iOS 16.4 trở lên).

## Nhắc đáo hạn

- **Thông báo**: 8 giờ sáng (giờ Việt Nam), trước một ngày và đúng ngày đáo hạn.
- **Lịch iPhone**: đăng ký một lần, app Lịch tự có các ngày đáo hạn kèm chuông nhắc trước một ngày và đúng ngày. Thêm sổ mới thì lịch tự cập nhật.

## Widget trên iPhone

Widget chạy trong app Claude và đọc `GET /w/<mã widget>`. Địa chỉ này chỉ đọc, chỉ có số tiền, lãi mỗi ngày, ngày mở, ngày đáo hạn và ngân hàng của các sổ còn mở; mã của nó không mở được app. Logo ngân hàng lấy ở `/logo/<vị trí>.png`.

Gọi hàm với `{"action":"widget"}` để nhận địa chỉ, `{"action":"widget","renew":true}` để đổi mã khi lỡ lộ (sau đó phải sửa địa chỉ trong widget). Địa chỉ này là bí mật, đừng đưa lên repo.

## Cách tính lãi

Lãi đơn: `gốc × lãi suất ÷ 365` mỗi ngày, cộng dồn đều từng giây từ 0 giờ ngày mở sổ đến ngày đáo hạn rồi dừng. Sổ đã tất toán giữ số lãi thực nhận và vẫn được cộng vào tổng lãi từ trước đến nay.

## Chạy thử trên máy tính

Cần Node 22 trở lên.

```sh
npm ci
npm run dev    # in ra hai link ở http://localhost:8787
npm run demo   # bản xem thử một file với số liệu mẫu, ở demo/index.html
npm test
```

## Đưa lên AWS

`npm run zip` tạo `lambda.zip` (handler `server/lambda.handler`). Cần:

- Một bảng DynamoDB có khoá chính `pk` kiểu chuỗi, tính tiền theo lượt dùng, bật khôi phục theo thời điểm.
- Một hàm Lambda Node.js 22 trở lên, biến môi trường `TABLE` là tên bảng. Quyền: ghi log, và `GetItem`, `PutItem`, `DeleteItem`, `Scan` trên đúng bảng đó.
- Một Function URL kiểu `NONE`. Hàm phải cho phép cả `lambda:InvokeFunctionUrl` và `lambda:InvokeFunction` (với điều kiện `lambda:InvokedViaFunctionUrl`).
- Một luật EventBridge `cron(0 1 * * ? *)` gọi hàm mỗi ngày để gửi thông báo.

Lần đầu, gọi hàm với `{"action":"init","origin":"https://<địa chỉ function url>"}` để nhận link sửa và link xem. Gọi lại thì vẫn trả đúng hai link đó.

## Trong thư mục này

- `src/`: giao diện. `src/js/calc.js` là phần tính lãi, máy chủ dùng chung.
- `server/`: API, thông báo, file lịch. `lambda.mjs` chạy trên AWS, `dev.mjs` chạy trên máy.
- `tools/`: đóng gói, tạo logo ngân hàng và biểu tượng app.

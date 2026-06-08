# Fast VPN API Service


Hệ thống bóc tách dữ liệu tự động danh sách các máy chủ OpenVPN sạch và cung cấp API dịch vụ cho client. Dữ liệu được bóc tách từ trang nguồn [ipspeed.info](https://ipspeed.info/free-openvpn.php) và lưu cache trong 7 giờ để tối ưu tài nguyên và tăng tốc phản hồi.

---

## Tính Năng Nổi Bật

- **Tự động Cào (Scrape) dữ liệu**: Bóc tách tự động danh sách VPN server từ ipspeed.info bao gồm: quốc gia, địa chỉ IP (tên file .ovpn), thời gian uptime và ping.
- **Cơ chế Caching 7 giờ tối ưu**:
  - Lưu trữ đệm trên cả bộ nhớ đệm (RAM) và tệp tin vật lý (`cache.json`).
  - Nếu server khởi động lại, cache cũ vẫn được đọc và tiếp tục sử dụng nếu chưa hết hạn 7 giờ.
  - Tự động fallback sử dụng cache cũ (stale cache) trong trường hợp trang nguồn bị lỗi kết nối hoặc chặn IP.
- **Trang Dashboard & Tài liệu trực tuyến**:
  - Giao diện Dashboard tối giản, hiển thị các quốc gia đang hoạt động kèm nút nhấn tải file nhanh.
  - Trang tài liệu API `/docs` tích hợp tính năng thử nghiệm trực tuyến (Try it Out) và hướng dẫn tích hợp mã nguồn mẫu (cURL, JavaScript, Python).

---

## Cấu Trúc Thư Mục Dự Án

```text
├── src/
│   ├── config.ts               # Các cấu hình của server & TTL cache
│   ├── index.ts                # Điểm khởi chạy Express, cấu hình middleware & render HTML
│   ├── controllers/
│   │   └── vpn.controller.ts   # Xử lý requests và trả về phản hồi
│   ├── routes/
│   │   └── vpn.routes.ts       # Định nghĩa các tuyến API đường dẫn
│   └── services/
│       ├── scraper.service.ts  # Thực thi bóc tách dữ liệu & quản lý cache tệp tin
│       └── vpn.service.ts      # Xử lý nghiệp vụ logic VPN & tải cấu hình từ nguồn
├── .env                        # Biến môi trường cấu hình PORT và CACHE_TTL_HOURS
├── tsconfig.json               # Cấu hình biên dịch TypeScript
├── package.json                # Quản lý thư viện và scripts khởi chạy
└── cache.json                  # Tệp lưu trữ cache cục bộ (tự động tạo)
```

---

## Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1. Cài đặt các thư viện phụ thuộc
Yêu cầu máy cài sẵn Node.js (phiên bản khuyến nghị `>=20.x`).
```bash
npm install
```

### 2. Cấu hình biến môi trường
Tạo tệp `.env` tại thư mục gốc (hoặc sử dụng tệp có sẵn):
```ini
PORT=3003
CACHE_TTL_HOURS=7
```

### 3. Chạy chế độ nhà phát triển (Development)
```bash
npm run dev
```
Server sẽ chạy tại địa chỉ: `http://localhost:3003`.

### 4. Biên dịch và Chạy Production
Biên dịch TypeScript sang JavaScript:
```bash
npm run build
```
Khởi chạy server production:
```bash
npm start
```

---

## Tài Liệu Tích Hợp API

### 1. Giao diện Dashboard & Tài liệu hướng dẫn
- **Dashboard chính**: Truy cập `http://localhost:3003`
- **Tài liệu API chi tiết**: Truy cập `http://localhost:3003/docs`

### 2. Endpoint: Lấy danh sách quốc gia
- **Đường dẫn**: `/api/countries`
- **Phương thức**: `GET`
- **Kết quả trả về**:
```json
{
  "success": true,
  "count": 11,
  "countries": [
    "Argentina",
    "Grenada",
    "India",
    "Japan",
    "Lao People's Democratic Republic",
    "Romania",
    "Russian Federation",
    "South Korea",
    "Thailand",
    "USA",
    "Vietnam"
  ]
}
```

### 3. Endpoint: Tải file .ovpn ngẫu nhiên của quốc gia
- **Đường dẫn**: `/api/countries/:country/random-cert`
- **Phương thức**: `GET`
- **Mô tả**: Tải trực tiếp tệp tin cấu hình `.ovpn` ngẫu nhiên của quốc gia được chọn (với header `Content-Disposition: attachment`).
- **Ví dụ**:
  - `http://localhost:3003/api/countries/Japan/random-cert`

---

## Hướng Dẫn Triển Khai Trên VPS (Systemd Service)

Để ứng dụng tự động chạy ngầm và tự khởi động lại khi VPS reboot hoặc ứng dụng bị lỗi crash, bạn nên cấu hình nó dưới dạng một **systemd service** trên Linux (Ubuntu/Debian):

### 1. Sao chép dự án lên VPS
Tải dự án lên thư mục VPS (ví dụ: `/var/www/vpn-api`).

### 2. Cài đặt và build dự án trên VPS
Di chuyển vào thư mục dự án và thực hiện build:
```bash
npm install
npm run build
```

### 3. Cấu hình file systemd service
Chúng tôi đã chuẩn bị sẵn mẫu cấu hình [vpn-api.service](file:///c:/Users/vanso/Desktop/Fourzy/VpnApi/vpn-api.service) tại thư mục gốc. 

Hãy mở file cấu hình hệ thống trên VPS của bạn bằng lệnh:
```bash
sudo nano /etc/systemd/system/vpn-api.service
```
Copy toàn bộ nội dung trong file `vpn-api.service` của dự án dán vào đó. **Lưu ý**: Hãy kiểm tra và sửa lại đường dẫn thư mục `WorkingDirectory` và đường dẫn chạy lệnh `ExecStart` cho khớp với đường dẫn thực tế trên VPS của bạn.

### 4. Bật và Khởi động Service
Chạy các lệnh sau để đăng ký và chạy ứng dụng:
```bash
# Nạp lại cấu hình systemd daemon
sudo systemctl daemon-reload

# Khởi chạy service vpn-api
sudo systemctl start vpn-api

# Cho phép service tự động chạy cùng hệ thống khi VPS reboot
sudo systemctl enable vpn-api
```

### 5. Quản lý trạng thái và Nhật ký Logs
- **Kiểm tra trạng thái đang hoạt động**:
  ```bash
  sudo systemctl status vpn-api
  ```
- **Xem log thời gian thực (live logs)**:
  ```bash
  sudo journalctl -u vpn-api -f
  ```
- **Khởi động lại service khi có cập nhật**:
  ```bash
  sudo systemctl restart vpn-api
  ```


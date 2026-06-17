# Tài Liệu Kiến Trúc & Luồng Hoạt Động Hệ Thống Fast VPN API Service

Tài liệu này mô tả chi tiết kiến trúc, các thành phần phần mềm, cơ chế quản lý cache, chính sách thử lại (retry), luồng xử lý dữ liệu và đặc tả API của dự án **Fast VPN API Service**.

---

## 1. Tổng Quan Dự Án

**Fast VPN API Service** là một ứng dụng backend được xây dựng trên nền tảng **Node.js** sử dụng **TypeScript** và framework **Express**. 

Hệ thống thực hiện bóc tách (scrape) danh sách các máy chủ OpenVPN miễn phí từ trang nguồn [ipspeed.info](https://ipspeed.info/free-openvpn.php), sau đó tổ chức dữ liệu, áp dụng cơ chế bộ nhớ đệm (caching) nhiều tầng và cung cấp các API RESTful để khách hàng (client) truy vấn danh sách quốc gia và tải trực tiếp các tệp cấu hình `.ovpn` sạch.

### Công nghệ sử dụng:
*   **Ngôn ngữ chính**: TypeScript (đảm bảo kiểu dữ liệu an toàn và tường minh).
*   **Framework Web**: Express (cung cấp router và xử lý request/response HTTP).
*   **Công cụ cào dữ liệu**: Axios (gửi HTTP request) & Cheerio (phân tích cấu trúc HTML giống JQuery).
*   **Hệ thống Cache**: Lưu trữ trực tiếp trên RAM (Memory Cache) kết hợp ghi đè tệp tin JSON vật lý trên đĩa cứng (`cache.json`).

---

## 2. Cấu Trúc Thư Mục Dự Án

```text
├── src/
│   ├── config.ts               # Quản lý cấu hình toàn hệ thống & đọc biến môi trường (.env)
│   ├── index.ts                # Entry point: Khởi chạy Express, middleware logging & render giao diện HTML
│   ├── controllers/
│   │   └── vpn.controller.ts   # Xử lý HTTP Request, chuẩn hóa tham số & định dạng Header trả về
│   ├── routes/
│   │   └── vpn.routes.ts       # Định nghĩa các tuyến đường (routes) của API
│   ├── services/
│   │   ├── scraper.service.ts  # Logic bóc tách dữ liệu HTML & quản lý bộ nhớ đệm (RAM/File)
│   │   └── vpn.service.ts      # Logic nghiệp vụ VPN, tải tệp .ovpn & xử lý chính sách thử lại (retry)
│   └── utils/
│       └── country.ts          # Từ điển ánh xạ tên quốc gia sang mã ISO Alpha-2 (ví dụ: Vietnam -> VN)
├── .env                        # File cấu hình biến môi trường cục bộ (Port, Cache TTL)
├── tsconfig.json               # Cấu hình trình biên dịch TypeScript (tsc)
├── package.json                # Định nghĩa dependencies, devDependencies và các câu lệnh khởi chạy
├── cache.json                  # Tệp lưu trữ cache danh sách VPN server cục bộ (tự động tạo)
└── cache/
    └── certs/                  # Thư mục lưu trữ cache các tệp tin cấu hình .ovpn (tự động tạo)
```

---

## 3. Kiến Trúc & Các Thành Phần Cốt Lõi

Hệ thống được thiết kế theo kiến trúc phân tầng rõ ràng (layered architecture):

```
┌────────────────────────────────────────────────────────┐
│                   Client / Browser                     │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP Request
┌──────────────────────────▼─────────────────────────────┐
│                 Express Router & Middleware            │
│                  (src/routes/vpn.routes.ts)            │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│                       Controller                       │
│             (src/controllers/vpn.controller.ts)        │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│                       VPN Service                      │
│                (src/services/vpn.service.ts)           │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│                     Scraper Service                    │
│             (src/services/scraper.service.ts)          │
└────────────────────────────────────────────────────────┘
```

### 3.1. Cấu hình hệ thống ([src/config.ts](file:///d:/Inovation/VPN-Api/src/config.ts))
Đọc các giá trị từ tệp môi trường `.env` và xuất ra đối tượng cấu hình an toàn kiểu dữ liệu:
*   `port`: Cổng chạy ứng dụng (Mặc định `3003`).
*   `cacheTtlHours`: Thời gian sống (TTL) của bộ nhớ đệm danh sách server (Mặc định `7 giờ`).
*   `targetUrl`: Địa chỉ URL trang nguồn cào dữ liệu (`https://ipspeed.info/free-openvpn.php`).
*   `ovpnBaseUrl`: URL thư mục chứa file chứng chỉ `.ovpn` trên trang nguồn.
*   `cacheFilePath`: Đường dẫn lưu file cache danh sách server vật lý (`../cache.json`).
*   `ovpnCacheDir`: Thư mục lưu trữ tệp `.ovpn` tải về (`../cache/certs`).
*   `certCacheTtlHours`: Thời gian sống của chứng chỉ `.ovpn` trong cache cục bộ (Mặc định `24 giờ`).

### 3.2. Tiện ích mã quốc gia ([src/utils/country.ts](file:///d:/Inovation/VPN-Api/src/utils/country.ts))
*   Chứa một từ điển ánh xạ `countryMap` bao gồm hầu hết các quốc gia trên thế giới từ tên tiếng Anh chuẩn sang mã ISO Alpha-2 (2 chữ cái viết hoa).
*   Cung cấp hàm `getCountryCode(countryName: string)` giúp định dạng, chuẩn hóa chuỗi đầu vào (xóa khoảng trắng thừa, chuyển thành chữ thường) để thực hiện ánh xạ chính xác. Trả về mã quốc gia (ví dụ: "JP", "US", "VN") hoặc `null` nếu không tìm thấy.

### 3.3. Dịch vụ bóc tách dữ liệu ([src/services/scraper.service.ts](file:///d:/Inovation/VPN-Api/src/services/scraper.service.ts))
Đây là dịch vụ trọng tâm đảm nhận tương tác trực tiếp với trang nguồn:
*   **`scrape()`**: Gửi một HTTP GET request đến trang nguồn kèm theo tiêu đề giả lập trình duyệt `User-Agent` để giảm thiểu khả năng bị chặn. Sử dụng Cheerio tải và lặp qua các hàng (`<tr>`) của bảng dữ liệu có class `table.table`. Trích xuất các thuộc tính: số thứ tự, quốc gia, tên file chứng chỉ, đường dẫn file, thời gian hoạt động liên tục (uptime), ping và địa chỉ IP (được tách từ tên tệp tin `.ovpn`).
*   **`getServers()`**: Hàm cung cấp dữ liệu VPN đã qua xử lý kiểm tra cache. Nó điều phối việc đọc từ RAM trước, sau đó tới file `cache.json`, và cuối cùng mới gọi hàm `scrape()` để lấy dữ liệu mới nếu cả hai bộ nhớ đệm trên đều quá hạn hoặc không tồn tại.
*   **`forceRefresh()`**: Bỏ qua hoàn toàn bộ nhớ đệm hiện tại, kích hoạt một phiên cào dữ liệu mới và cập nhật lại toàn bộ cache RAM và file.
*   **`readCacheFile()`** & **`writeCacheFile()`**: Đọc và ghi tệp tin `cache.json` bất đồng bộ đảm bảo dữ liệu luôn được đồng bộ bền vững.

### 3.4. Dịch vụ nghiệp vụ VPN ([src/services/vpn.service.ts](file:///d:/Inovation/VPN-Api/src/services/vpn.service.ts))
*   **`getCountries()`**: Lấy toàn bộ danh sách server từ `ScraperService`, trích xuất thuộc tính quốc gia, tiến hành loại bỏ các phần tử trùng lặp, sắp xếp theo bảng chữ cái. Sau đó ánh xạ từng quốc gia sang mã quốc gia tương ứng để trả về cho Client.
*   **`getRandomCert(countryName)`**: Lọc danh sách máy chủ thuộc quốc gia yêu cầu. Thực hiện vòng lặp thử lại tối đa 5 lần (hoặc bằng số lượng server khả dụng của quốc gia đó).
    *   Với mỗi lượt, chọn ngẫu nhiên một máy chủ.
    *   Kiểm tra tệp tin cục bộ trong thư mục `cache/certs/<fileName>`. Nếu file tồn tại và nhỏ hơn 24 giờ tuổi, trả về nội dung file cấu hình ngay lập tức.
    *   Nếu không có cache hoặc cache hết hạn, tải tệp từ link URL nguồn với thời gian timeout ngắn (8 giây) để nếu lỗi sẽ chuyển hướng sang server khác nhanh chóng.
    *   Nếu tải thành công, ghi đè nội dung vào thư mục lưu trữ cache tệp cấu hình cục bộ và trả về.
    *   **Logic tự sửa lỗi**: Khi lần thử đầu tiên bị thất bại, hệ thống tự động gọi hàm `scraperService.forceRefresh()` nhằm cào lại danh sách máy chủ mới từ trang chủ (phòng trừ trường hợp danh sách đang lưu bị lỗi thời). Sau đó cập nhật lại danh sách ứng viên và thực hiện các lượt thử tiếp theo.

### 3.5. Bộ điều khiển request ([src/controllers/vpn.controller.ts](file:///d:/Inovation/VPN-Api/src/controllers/vpn.controller.ts))
*   **`getCountries`**: Gọi `vpnService.getCountries()` và trả lời dưới dạng JSON với trạng thái HTTP `200` nếu thành công, hoặc `500` kèm thông báo lỗi cụ thể nếu thất bại.
*   **`getRandomCert`**: Kiểm tra tham số đầu vào `:country`. Lấy nội dung chứng chỉ từ `vpnService.getRandomCert()`.
    *   Nếu tìm thấy cấu hình chứng chỉ, kiểm tra query parameter `download=true`.
    *   Nếu `download=true`, thiết lập các header:
        *   `Content-Disposition: attachment; filename="<tên_file>.ovpn"`
        *   `Content-Type: application/x-openvpn-profile`
    *   Nếu không yêu cầu tải về, thiết lập:
        *   `Content-Type: text/plain; charset=utf-8` (Cho phép xem nội dung cấu hình trực tiếp trên trình duyệt hoặc lấy bằng lệnh curl đơn giản).

### 3.6. Giao diện Web & Tài liệu trực quan ([src/index.ts](file:///d:/Inovation/VPN-Api/src/index.ts))
Ứng dụng Express tích hợp sẵn 2 trang HTML giao diện cao cấp:
*   **Root Route (`/`)**: Trang Dashboard hiển thị trực quan trạng thái ứng dụng (ONLINE/OFFLINE), tổng số quốc gia đang hoạt động, danh sách các Endpoint và một lưới huy hiệu (badges) quốc gia có kèm mã quốc gia. Người dùng chỉ cần nhấp chuột vào huy hiệu quốc gia tương ứng là có thể tải ngay file `.ovpn` ngẫu nhiên.
*   **Documentation Route (`/docs`)**: Trang tài liệu hướng dẫn nhà phát triển tích hợp API. Bao gồm các mẫu mã nguồn cào bằng lệnh cURL, Javascript (Fetch API) và Python (Requests library). Tích hợp thêm khung **Try it Out** trực tiếp: chọn một quốc gia bất kỳ và ấn nút gửi request để kiểm tra phản hồi từ API ngay tại chỗ.

---

## 4. Luồng Xử Lý Dữ Liệu Chi Tiết (Data Workflows)

### 4.1. Luồng hoạt động của API Lấy Danh Sách Quốc Gia (`GET /api/countries`)

```
[Client]             [VpnController]          [VpnService]          [ScraperService]          [Local Cache]         [ipspeed.info]
   │                        │                      │                       │                        │                      │
   │─── GET /countries ────>│                      │                       │                        │                      │
   │                        │─── getCountries() ──>│                       │                        │                      │
   │                        │                      │─── getServers() ─────>│                        │                      │
   │                        │                      │                       │── Check RAM/File Cache ──────>│                      │
   │                        │                      │                       │                        │                      │
   │                        │                      │                       │<─── Cache Hợp lệ ──────│                      │
   │                        │                      │                       │                        │                      │
   │                        │                      │                       │─── Cache Hết hạn/Không có ───────────────────>│
   │                        │                      │                       │                                               │ (Scrape HTML)
   │                        │                      │                       │<── Trả về danh sách thô ──────────────────────│
   │                        │                      │                       │                        │                      │
   │                        │                      │                       │─── Ghi đè RAM/File ───>│                      │
   │                        │                      │<── Trả về Servers ────│                        │                      │
   │                        │                      │                       │                        │                      │
   │                        │                      │─ Loại bỏ trùng lặp    │                        │                      │
   │                        │                      │─ Sắp xếp A-Z          │                        │                      │
   │                        │                      │─ Gán Country Code     │                        │                      │
   │                        │<── Trả về Countries ─│                        │                        │                      │
   │<── Trả về JSON (200) ──│                      │                       │                        │                      │
```

### 4.2. Luồng hoạt động của API Tải File Cấu Hình VPN (`GET /api/countries/:country/random-cert`)

```
[Client]             [VpnController]          [VpnService]          [ScraperService]        [Cert CacheDir]         [ipspeed.info]
   │                        │                      │                       │                        │                      │
   │── GET /:country/cert ─>│                      │                       │                        │                      │
   │                        │─── getRandomCert() ─>│                       │                        │                      │
   │                        │                      │─── getServers() ─────>│                        │                      │
   │                        │                      │<─ Trả về Server List ─│                        │                      │
   │                        │                      │                       │                        │                      │
   │                        │                      │─ Lọc theo quốc gia    │                        │                      │
   │                        │                      │─ Chọn ngẫu nhiên      │                        │                      │
   │                        │                      │                       │                        │                      │
   │                        │                      │── Kiểm tra file cache cục bộ ─────────────────>│                      │
   │                        │                      │                                                │                      │
   │                        │                      │<─── File Hợp lệ (< 24h) ───────────────────────│                      │
   │                        │                      │                                                │                      │
   │                        │                      │─── File không có/Hết hạn ────────────────────────────────────────────>│
   │                        │                      │                                                                       │ (Tải file .ovpn)
   │                        │                      │<── Tải thành công ────────────────────────────────────────────────────│
   │                        │                      │                                                │                      │
   │                        │                      │─── Lưu vào certs/ ────────────────────────────>│                      │
   │                        │                      │                                                │                      │
   │                        │                      │─── Tải lỗi (Lần đầu) ────>                     │                      │
   │                        │                      │             │ (forceRefresh)                   │                      │
   │                        │                      │             ▼                                  │                      │
   │                        │                      │      Lấy Server List mới                       │                      │
   │                        │                      │      Thử lại ứng viên khác                     │                      │
   │                        │                      │                                                │                      │
   │                        │<── Trả về VpnCert ───│                                                │                      │
   │─ Set Header tương ứng  │                      │                                                │                      │
   │<── Gửi nội dung file ──│                      │                                                │                      │
```

---

## 5. Cơ Chế Bộ Nhớ Đệm (Caching) Nhiều Tầng

Để giảm tải lưu lượng kết nối lên máy chủ đích, tránh việc IP của ứng dụng bị nhà cung cấp dịch vụ Cloudflare của ipspeed.info chặn (do gửi quá nhiều yêu cầu), hệ thống áp dụng cơ chế cache nghiêm ngặt:

### 5.1. Cache danh sách Server (7 giờ)
*   **Tầng 1 (Memory Cache)**: Danh sách server thô được lưu trữ trực tiếp trong thuộc tính ẩn `memoryCache` của lớp `ScraperService` dưới dạng bộ nhớ RAM. Tốc độ đọc đạt gần như tức thời.
*   **Tầng 2 (File Cache)**: Ghi file vật lý `cache.json` tại thư mục gốc. Định dạng lưu trữ:
    ```json
    {
      "timestamp": 1781792400000,
      "servers": [
        {
          "index": 1,
          "country": "Vietnam",
          "fileName": "125.212.219.141.ovpn",
          "fileUrl": "https://ipspeed.info/ovpn/125.212.219.141.ovpn",
          "uptime": "21 Hours",
          "ping": "15 ms",
          "ipAddress": "125.212.219.141"
        }
      ]
    }
    ```
*   **Quy tắc hoạt động**: Mỗi khi khởi chạy hoặc nhận request, hệ thống kiểm tra RAM. Nếu RAM hết hạn/trống, hệ thống kiểm tra tệp `cache.json`. Nếu tệp `cache.json` hợp lệ, nạp ngược lại vào RAM. Nếu tệp vật lý cũng hết hạn, hệ thống mới bắt đầu cào dữ liệu mới.
*   **Cơ chế dự phòng lỗi (Fallback)**: Trong trường hợp trang web ipspeed.info gặp sự cố không thể truy cập, hoặc cấu trúc trang web thay đổi khiến Cheerio phân tích lỗi, hệ thống sẽ **bỏ qua việc hết hạn cache** và trả về dữ liệu cache cũ từ RAM hoặc file `cache.json` để giữ cho hệ thống luôn hoạt động bình thường, thay vì quăng lỗi crash ứng dụng.

### 5.2. Cache tệp cấu hình `.ovpn` (24 giờ)
*   Mỗi tệp tin `.ovpn` khi được tải thành công từ máy chủ đích sẽ được ghi đè vào thư mục `cache/certs/` với tên tệp tin chính là tên file gốc (ví dụ: `cache/certs/125.212.219.141.ovpn`).
*   Thời gian hết hạn mặc định là 24 giờ.
*   Khi có request tải cấu hình, nếu tệp tin cục bộ này vẫn chưa quá 24 giờ kể từ thời điểm ghi (`stats.mtimeMs`), hệ thống sẽ đọc trực tiếp từ ổ đĩa và trả về mà không cần thực hiện thêm bất cứ kết nối mạng nào ra ngoài Internet.

---

## 6. Chính Sách Tự Sửa Lỗi & Thử Lại (Retry Policy)

Vì các máy chủ OpenVPN miễn phí thường không ổn định, có thể bị tắt bất ngờ dẫn đến việc tải tệp `.ovpn` tương ứng bị thất bại (mã lỗi 404 hoặc timeout kết nối). Hệ thống cung cấp cơ chế tự sửa lỗi tự động:

1.  **Vòng lặp thử lại**: Thiết lập tối đa `5` lần thử lại trên các máy chủ ứng viên khác nhau của cùng một quốc gia.
2.  **Khôi phục danh sách máy chủ**: 
    *   Tại lần tải file thất bại **đầu tiên**, hệ thống cho rằng danh sách máy chủ trong cache có thể đang bị cũ và không đồng bộ với thời gian thực của máy chủ nguồn.
    *   Ngay lập tức kích hoạt lệnh `scraperService.forceRefresh()` để ép cào lại toàn bộ danh sách server mới từ ipspeed.info.
    *   Tiến hành cập nhật danh sách ứng viên mới nhất, loại bỏ IP server vừa bị lỗi tải và chọn ngẫu nhiên một ứng viên mới để tiếp tục vòng lặp thử lại.
3.  **Hủy bỏ ứng viên lỗi**: Ở các lần lỗi tiếp theo (nếu có), hệ thống chỉ cần xóa ứng viên lỗi ra khỏi danh sách tạm thời và tiếp tục chọn ngẫu nhiên một máy chủ khác trong danh sách để thử tải.
4.  **Kết thúc**: Nếu thử hết cả 5 lần (hoặc thử hết tất cả các máy chủ khả dụng của quốc gia đó) mà vẫn không tải được file cấu hình nào, hệ thống mới ném ra Exception và trả lỗi `500` về cho client.

---

## 7. Đặc Tả Chi Tiết API Endpoints

### 7.1. Lấy danh sách quốc gia
*   **URL**: `/api/countries`
*   **Method**: `GET`
*   **Headers nhận diện**: `Accept: application/json`
*   **Phản hồi thành công (HTTP 200)**:
    ```json
    {
      "success": true,
      "count": 3,
      "countries": [
        {
          "name": "Japan",
          "code": "JP"
        },
        {
          "name": "South Korea",
          "code": "KR"
        },
        {
          "name": "Vietnam",
          "code": "VN"
        }
      ]
    }
    ```
*   **Phản hồi thất bại (HTTP 500)**:
    ```json
    {
      "success": false,
      "message": "Failed to retrieve country list",
      "error": "Mô tả lỗi chi tiết..."
    }
    ```

### 7.2. Tải/Xem file cấu hình OVPN ngẫu nhiên
*   **URL**: `/api/countries/:country/random-cert`
*   **Method**: `GET`
*   **Tham số đường dẫn**:
    *   `country` (Bắt buộc): Tên tiếng Anh của quốc gia (phân biệt chữ hoa/thường, ví dụ: `Japan`, `Vietnam`).
*   **Tham số truy vấn (Query parameters)**:
    *   `download` (Không bắt buộc): Nhận giá trị `true` để tải trực tiếp tệp cấu hình về máy dưới dạng attachment. Nếu không truyền hoặc truyền giá trị khác, hệ thống hiển thị văn bản text cấu hình thô.
*   **Phản hồi thành công (HTTP 200)**:
    *   *Trường hợp `download=true`*: Trả về file cấu hình `.ovpn` tải xuống trực tiếp.
        *   Header `Content-Disposition`: `attachment; filename="125.212.219.141.ovpn"`
        *   Header `Content-Type`: `application/x-openvpn-profile`
    *   *Trường hợp xem text*: Trả về text cấu hình thuần.
        *   Header `Content-Type`: `text/plain; charset=utf-8`
*   **Phản hồi lỗi tham số (HTTP 404)** (Không tìm thấy máy chủ nào cho quốc gia được chỉ định):
    ```json
    {
      "success": false,
      "message": "No VPN servers found for country: 'Atlantis'"
    }
    ```
*   **Phản hồi lỗi kết nối / hệ thống (HTTP 500)**:
    ```json
    {
      "success": false,
      "message": "Failed to download OVPN configuration file",
      "error": "Failed to download OVPN configuration after 5 attempts"
    }
    ```

---

## 8. Hướng Dẫn Vận Hành Hệ Thống

### 8.1. Cài đặt các thư viện phụ thuộc
```bash
npm install
```

### 8.2. Chạy ứng dụng dưới quyền phát triển (Development)
Sử dụng công cụ `ts-node-dev` tự động khởi động lại server khi phát hiện có thay đổi trong mã nguồn:
```bash
npm run dev
```

### 8.3. Biên dịch và Chạy Production
Biên dịch các tệp TypeScript nằm trong thư mục `src/` thành JavaScript thuần chạy được trên Node.js trong thư mục `dist/`:
```bash
# Biên dịch sang Javascript
npm run build

# Khởi chạy server chính thức
npm start
```

### 8.4. Cấu hình dịch vụ Systemd chạy ngầm trên máy chủ Linux (VPS)
Tạo file cấu hình dịch vụ `/etc/systemd/system/vpn-api.service`:
```ini
[Unit]
Description=Fast VPN Scraping API Service
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/var/www/vpn-api
ExecStart=/usr/bin/npm start
Restart=on-failure
RestartSec=5
Environment=PORT=3003 CACHE_TTL_HOURS=7

[Install]
WantedBy=multi-user.target
```
Đăng ký dịch vụ với hệ thống:
```bash
# Nạp lại cấu hình hệ thống daemon
sudo systemctl daemon-reload

# Cho phép khởi động cùng hệ điều hành
sudo systemctl enable vpn-api

# Khởi động dịch vụ
sudo systemctl start vpn-api

# Kiểm tra trạng thái chạy
sudo systemctl status vpn-api
```

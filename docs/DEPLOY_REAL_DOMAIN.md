# Hướng dẫn Deploy RideEat SOA lên Tên miền thật (Cloudflare Tunnel + Docker)

Kiến trúc này phục vụ toàn bộ **Frontend (React Production)**, **9 Microservices API (`/api/*`)**, **WebSocket thời gian thực (`/ws/*`)** và **Grafana Monitoring** qua **chính tên miền thật của bạn** với chứng chỉ **HTTPS/WSS SSL xanh**, hoàn toàn miễn phí tiền server (chạy Docker trực tiếp trên máy khi demo, không màn hình chờ Ngrok, không lỗi CORS).

---

## Bước 1: Chuyển Nameserver tên miền về Cloudflare (Miễn phí)
1. Đăng nhập [Cloudflare Dashboard](https://dash.cloudflare.com) → chọn **Add a site** → nhập tên miền của bạn (ví dụ `rideeat.id.vn` hoặc `tenmien.com`) → chọn gói **Free (\$0)**.
2. Cloudflare sẽ cấp cho bạn **2 Nameserver** (dạng `xxx.ns.cloudflare.com`).
3. Vào trang quản trị nhà cung cấp nơi bạn mua tên miền (Tenten, iNET, PA Việt Nam, Namecheap...) → đổi mục **Nameserver** sang 2 địa chỉ của Cloudflare và chờ 5–15 phút để kích hoạt (Active).

---

## Bước 2: Tạo Cloudflare Tunnel & gắn Tên miền vào API Gateway
1. Vào [Cloudflare Zero Trust](https://one.dash.cloudflare.com) → mục **Networks** → **Tunnels** → bấm **Create a tunnel**.
2. Chọn loại **Cloudflared** → đặt tên (ví dụ `rideeat-soa`) → bấm **Save tunnel**.
3. Ở màn hình **Install and run a connector**, chọn tab **Docker**, copy chuỗi token sau `--token` (bắt đầu bằng `eyJh...`).
4. Mở file `.env` ở thư mục gốc dự án (nếu chưa có thì copy từ `.env.example`), dán vào dòng:
   ```env
   CLOUDFLARE_TUNNEL_TOKEN=eyJh...token_cua_ban...
   ```
5. Quay lại Cloudflare Zero Trust → sang tab **Public Hostname** → bấm **Add a public hostname**:
   - **Route 1 (Trang web chính + API + WebSocket):**
     - **Domain**: chọn tên miền của bạn (để trống Subdomain để dùng `https://tenmien.com`, hoặc điền `rideeat` để dùng `https://rideeat.tenmien.com`)
     - **Service Type**: `HTTP`
     - **URL**: `api-gateway:8080`
   - **Route 2 *(Tuỳ chọn — để khoe Dashboard giám sát Grafana khi thuyết trình)*:**
     - **Subdomain**: `grafana` (→ `https://grafana.tenmien.com`)
     - **Service Type**: `HTTP`
     - **URL**: `grafana:3000`
   - Bấm **Save hostname**.

---

## Bước 3: Bật hệ thống Production bằng 1 lệnh
Chạy tại thư mục gốc `rideeat-soa`:
```powershell
.\scripts\start_domain.ps1
```
Hoặc chạy trực tiếp:
```powershell
docker compose -f docker-compose.yml -f docker-compose.domain.yml up -d --build
```

---

## Bước 4: Cho phép tên miền thật trên Firebase (nếu dùng Đăng nhập Google)
1. Vào [Firebase Console](https://console.firebase.google.com) → dự án RideEat → **Authentication** → **Settings** → **Authorized domains**.
2. Bấm **Add domain** → nhập tên miền thật của bạn (`tenmien.com` hoặc `rideeat.tenmien.com`).

---

## Kiểm tra nhanh sau khi chạy
- Mở `https://<ten-mien-cua-ban>` trên cả máy tính và điện thoại 4G → trang web tải tức thì, có ổ khóa SSL xanh.
- Mở `https://<ten-mien-cua-ban>/health` → trả JSON `{"status":"UP","gateway":"nginx-1.25",...}`.
- Đặt xe trên máy 1 và mở tab Tài xế trên máy 2 → nhận cuốc và đồng bộ GPS qua `wss://<ten-mien-cua-ban>/ws/rides/...` ngay lập tức.

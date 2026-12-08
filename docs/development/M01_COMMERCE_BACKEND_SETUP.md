# M01 — Commerce backend development

## Trạng thái

Source được điều chỉnh từ starter API Mercur v2.4.1 (commit fd4e5a3), dùng Medusa 2.22.3 và Bun 1.3.11. Release upstream có các sửa bảo mật, yêu cầu migration; xem https://github.com/mercurjs/mercur/releases/tag/v2.4.1. Starter yêu cầu Node >=22.22.0; Docker dùng Node 22.23.4. Không sửa UI hoặc hệ thống cũ. M01 được kiểm thử trên môi trường local như bên dưới; các workflow thương mại hoàn chỉnh vẫn cần kiểm thử ở các phase sau.

Commerce Compose có PostgreSQL `velin_commerce_dev` ở 127.0.0.1:15432, Redis ở 127.0.0.1:16379, backend ở 127.0.0.1:19000; volume `velin-commerce_commerce_pgdata`. MongoDB Atlas của `product-service` legacy được giữ riêng. Commerce dùng credential cố định và tắt SSL cho PostgreSQL nội bộ chỉ để chạy local, không dùng production. JWT/cookie secrets trong `.env` được tạo riêng và không commit. Event bus và lock mặc định chạy trong bộ nhớ, chỉ phù hợp local một process.

## Chuẩn bị / khởi động

Từ thư mục gốc, tạo `commerce-backend/.env` từ `.env.example` nếu chưa có và thay cả hai secret bằng chuỗi ngẫu nhiên khác nhau. KHÔNG dùng secrets mẫu. Sau khi dependency lockfile được tạo và xác minh:

```powershell
docker compose -f commerce-backend/compose.yaml up -d postgres redis
docker compose -f commerce-backend/compose.yaml ps
docker compose -f commerce-backend/compose.yaml exec -T postgres psql -U velin_commerce -d velin_commerce_dev -c 'select current_database(), current_user;'
docker compose -f commerce-backend/compose.yaml exec -T redis redis-cli ping
docker compose -f commerce-backend/compose.yaml build backend
```

Chỉ sau khi kiểm tra database, container, volume và DATABASE_URL đúng môi trường commerce cô lập, chạy migration chính thức:

```powershell
docker compose -f commerce-backend/compose.yaml run --rm backend bun run migrate
docker compose -f commerce-backend/compose.yaml up -d backend
docker compose -f commerce-backend/compose.yaml logs backend
```

Seed upstream có dữ liệu và tài khoản demo, chỉ dùng sau khi kiểm tra nội dung `src/scripts/seed.ts` và xác nhận môi trường local trống:

```powershell
docker compose -f commerce-backend/compose.yaml run --rm backend bun run seed
```

Chưa xác nhận seed idempotent: không chạy lặp tùy tiện. Tạo admin thử nghiệm bằng CLI Medusa theo hướng dẫn phiên bản đã cài, không dùng credential thực. Không thực hiện payment/payout thật.

## Dừng và reset

`docker compose -f commerce-backend/compose.yaml stop` dừng riêng stack commerce. Không dùng `down -v` nếu cần giữ data. Khi thực sự muốn reset dữ liệu thử nghiệm, trước tiên kiểm tra volume chính xác là `velin-commerce_commerce_pgdata`, sao lưu nếu cần và xác nhận không có dữ liệu cần giữ, sau đó dừng riêng project, xóa riêng volume đó và chạy lại database/migration. Reset xóa toàn bộ dữ liệu trong volume này.

## Kiểm thử đã có

- PostgreSQL: `select current_database(), current_user` trả `velin_commerce_dev`, `velin_commerce`.
- Redis: `redis-cli ping` trả `PONG`.
- Migration và link sync chính thức thành công; backend kết nối PostgreSQL và Redis, khởi động trên cổng 9000 container.
- Seed mẫu: 3 seller, 12 product, 244 offer. Có tài khoản mẫu mật khẩu yếu, chỉ sử dụng local.
- Smoke test ngày 09/12/2026: Store products; admin và member đăng nhập; admin sellers, products với 72 variants, product-attributes, order-groups, commission-rates, payouts; vendor sellers, products, offers, inventory-items; từ chối truy cập thiếu token (401) và seller khác (403). Build backend thành công bằng `bun run build`.
- MongoDB của product-service legacy trả lời `ping`; không đọc bản ghi hoặc sửa dữ liệu.
- Chưa kiểm thử thanh toán, payout thật, checkout, refund hoặc mọi workflow; chưa kiểm tra regression toàn bộ frontend legacy.

## Chạy lại smoke test

Tạo hai seller demo và một admin demo trước khi chạy. Đặt `SMOKE_ADMIN_EMAIL`, `SMOKE_ADMIN_PASSWORD`, `SMOKE_SELLER_EMAIL`, `SMOKE_SELLER_PASSWORD`, `SMOKE_OTHER_SELLER_EMAIL`, `SMOKE_OTHER_SELLER_PASSWORD` trong môi trường container bằng `docker compose exec -e ... backend node scripts/smoke.cjs`. Không đưa mật khẩu thật vào lệnh hoặc Git. Script chỉ đọc dữ liệu và đăng nhập; seed không nên chạy lại tùy tiện.

Trong PowerShell, sau khi đặt sáu biến `$env:SMOKE_*` bằng thông tin tài khoản giả lập:

```powershell
docker compose -f commerce-backend/compose.yaml exec -T -e SMOKE_ADMIN_EMAIL -e SMOKE_ADMIN_PASSWORD -e SMOKE_SELLER_EMAIL -e SMOKE_SELLER_PASSWORD -e SMOKE_OTHER_SELLER_EMAIL -e SMOKE_OTHER_SELLER_PASSWORD backend node scripts/smoke.cjs
```

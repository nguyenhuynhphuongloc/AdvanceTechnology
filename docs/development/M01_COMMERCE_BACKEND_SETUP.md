# M01 — Commerce backend development

## Trạng thái

M01 đang thực hiện, chưa được xác nhận hoàn tất. Source được điều chỉnh từ starter API Mercur v2.4.1 (commit fd4e5a3), dùng Medusa 2.22.3 và Bun 1.3.11. Release upstream có các sửa bảo mật, yêu cầu migration; xem https://github.com/mercurjs/mercur/releases/tag/v2.4.1. Starter yêu cầu Node >=22.22.0; Docker dùng Node 22.23.4. Không sửa UI hoặc hệ thống cũ.

Commerce Compose có PostgreSQL `velin_commerce_dev` ở 127.0.0.1:15432, Redis ở 127.0.0.1:16379, backend dự kiến 127.0.0.1:19000; volume `velin-commerce_commerce_pgdata`. Chúng độc lập với legacy và dùng credential cố định chỉ cho local, không dùng production. JWT/cookie secrets trong `.env` được tạo riêng và không commit.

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
- Chưa xác nhận kết nối từ backend, migration, backend startup, seed, authentication hay các API. Xem báo cáo thực thi hiện tại trước khi coi M01 hoàn tất.

# R01 — Chuyển runtime sang Mercur

**Trạng thái: PARTIAL.** Docker mặc định và frontend đã chọn Commerce; biến chuyển mode, nhiều nhánh legacy và source microservices được Git theo dõi đã loại bỏ khỏi cây làm việc, nhưng còn các client/trang legacy chưa tích hợp và chưa hoàn tất regression giao dịch và admin.

## Khôi phục và dữ liệu

Nhánh Git cục bộ `snapshot/r01-legacy-20261209` trỏ đến `5427d68bd6fb62bb4e91eafb2d70ff12b315cdfd`. Các thay đổi source chưa commit trước lần dọn được sao chép tại `artifacts/r01-pre-cleanup/` theo manifest, từng tệp đã so SHA-256 với bản gốc; snapshot không chứa dependency hoặc credential. Bản `docker-compose.legacy.yml` được lưu trong snapshot, không còn trong cấu hình chạy mặc định. Không push hoặc commit credential. MongoDB Atlas, Neon legacy, Docker volumes và dữ liệu media từ trước được giữ; chưa đánh giá đầy đủ dữ liệu cũ cần chuyển nên không xóa hay migrate.

Đã bỏ 380 tệp theo dõi trong `microservices/` sau khi xác nhận không có thay đổi Git tại đó và có thể đọc lại source từ nhánh snapshot. Tệp bị Git bỏ qua, cấu hình cá nhân và dữ liệu không bị xóa. Có thể khôi phục các tệp Git bằng `git restore --source=snapshot/r01-legacy-20261209 -- microservices`; xem kỹ thay đổi hiện tại trước khi khôi phục.

Các container thuộc project `advancetechnology` đã được xác định theo nhãn Docker và dừng, gồm frontend cũ, gateway, các service legacy, RabbitMQ và Redis legacy. PostgreSQL, Redis, backend và volume media thuộc `velin-commerce` vẫn được giữ.

## Chạy local

1. Cấu hình `commerce-backend/.env` theo `M01_COMMERCE_BACKEND_SETUP.md`; giữ `COMMERCE_MEDIA_URL` tương ứng địa chỉ frontend có thể truy cập. Từ thư mục gốc chạy `docker compose up -d --build`. Compose mặc định chỉ chứa backend, PostgreSQL và Redis Commerce; volume database và media được giữ.
2. Cấu hình `my-app/.env.local` theo `my-app/.env.commerce.example`. Lấy publishable key từ PostgreSQL Commerce theo `M02_API_AUTH_INTEGRATION.md`; không ghi token admin hay mật khẩu vào Git. `COMMERCE_BACKEND_URL=http://127.0.0.1:19000`. Manual checkout chỉ bật khi thử dữ liệu synthetic tại local.
3. Trong `my-app`, chạy `npm run dev` rồi mở `http://localhost:3009/marketplace`. Frontend chạy trên máy host; không phụ thuộc container frontend cũ. Các trang chưa hỗ trợ vẫn hiển thị trạng thái đang tích hợp.

## Kiểm thử và giới hạn

- Sau khi legacy dừng: catalog BFF smoke, seller login/membership và product list, customer đăng ký/đăng nhập, upload ảnh, tạo product synthetic 6 variants và đọc lại thành công.
- Lần hoàn thiện: bỏ biến `NEXT_PUBLIC_VELIN_BACKEND_MODE` và `commerceMode`, thay 21 trang wrapper bằng Commerce, bỏ nhánh mode của BFF và các trang đăng nhập customer/admin. Test seller dùng fixture membership thực tế; bỏ test admin product chỉ áp dụng cho API legacy. Seller login, phục hồi session, products và catalog BFF smoke thành công với legacy dừng. TypeScript, 11 Jest suite/23 test, frontend build mặc định và backend `bun run build` thành công.
- Chưa chạy đầy đủ smoke admin, cart/checkout nhiều seller và fulfillment sau cutover; chưa xác nhận toàn bộ request của mọi trang trên browser. Các trang pending và client legacy vẫn nằm trong frontend source và còn import ở một số trang chưa tích hợp; không kết luận R01 PASS.
- Media local chỉ phục vụ phát triển; cloud PostgreSQL/object storage và migration thuộc giai đoạn sau. Những tính năng product/media chưa hoàn thành tiếp tục được ghi trong `M03_M09_PROGRESS.md`.

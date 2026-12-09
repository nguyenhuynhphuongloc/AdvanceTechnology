# VELIN 2.0 — Roadmap chuyển đổi

Áp dụng tuần tự theo domain owner, giữ UI Velin, không dual-write. Mỗi phase dùng functionality upstream nếu contract phù hợp; custom chỉ khi có khoảng trống đã xác nhận. Acceptance và regression phải chạy trên dữ liệu tổng hợp trước cutover.

| Phase | Reuse; UI; adapter / custom | Phụ thuộc | Acceptance và regression |
|---|---|---|---|
| M01 Foundation | Mercur/Medusa, PostgreSQL/Redis; UI giữ nguyên; cấu hình cô lập | Môi trường Docker | Migration, boot, auth và API smoke; legacy vẫn chạy |
| M02 API + auth | Actor auth; ba UI hiện tại; typed client, session adapter | M01 | Login/logout từng role, session hết hạn, chặn chéo quyền; regression layout |
| M03 Seller / product / offer | Seller, catalog, offer, inventory; Seller/Admin UI; DTO adapter, onboarding riêng nếu cần | M02 | Seller chỉ thấy dữ liệu của mình; tạo, duyệt và xuất bản sản phẩm |
| M04 Catalog / cart / checkout | Store API, cart; Customer UI; product, price, region adapter | M03 | Duyệt catalog, thêm/sửa giỏ, checkout; test giá, tồn và trạng thái lỗi |
| M05 Order / payment / fulfillment | Order group, inventory, provider APIs; Customer/Seller UI; shipping/payment provider nội địa | M04 | Đơn nhiều seller, tồn, webhook idempotency, giao hàng; test fail/retry, không tiền thật |
| M06 Admin / moderation | Admin API, product changes; Admin UI; moderation DTO | M03 | Duyệt/từ chối và phân quyền; regression seller/customer |
| M07 Commission / payout / refund | Commission, return/refund APIs; Admin/Seller UI; payout provider | M05–M06 | Tính phí, hoàn, reconciliation; test biên số tiền và retry |
| M08 Promotion / review / wishlist / messaging | Promotions/reviews sau xác minh; UI hiện có; custom wishlist/messaging nếu thiếu | M04–M06 | Quy tắc khuyến mãi và review; test abuse và role |
| M09 Velin extensions / AI | Module, workflow, hook, subscriber; giữ UI; localization và AI nếu cần | M02–M08 | Tính năng riêng có owner, test contract, hiệu năng và quyền |
| M10 Security / retirement / deployment | Framework + providers; giữ UI; adapter/cutover | M02–M09 | E2E, security, backup/restore, rollback, đối soát; chỉ retire legacy sau parity và regression |

M01 đã đạt kiểm thử nền tảng local, theo kết quả trong `docs/development/M01_COMMERCE_BACKEND_SETUP.md`. Kiểm thử toàn bộ workflow, security và production là công việc các phase sau. Roadmap này thay thế định hướng V01–V15 về mặt chiến lược; các tài liệu lịch sử vẫn được giữ lại.

M02 đã triển khai integration layer và ba luồng xác thực local. Trạng thái kiểm thử, giới hạn token stateless và các tình huống membership còn cần xác minh nằm tại `docs/development/M02_API_AUTH_INTEGRATION.md`.

M03–M09 đang PARTIAL. Xem checkpoint `docs/development/M03_M09_PROGRESS.md`; checkout chỉ cho provider giả lập local, chưa đủ điều kiện M10 hoặc production.

## R01–R05: Định hướng hiện tại

- R01: nghỉ dùng runtime legacy — PARTIAL, xem `docs/development/R01_MERCUR_NATIVE_CUTOVER.md`.
- R02: catalog và quản lý.
- R03: mua hàng và giao dịch.
- R04: các mở rộng marketplace.
- R05: cloud và triển khai.

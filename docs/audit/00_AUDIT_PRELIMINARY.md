# Kiểm toán sơ bộ Velin — CHƯA HOÀN THÀNH

Đây là kết quả kiểm tra tĩnh ban đầu ngày 05/12/2026, không phải baseline đầy đủ. Chưa kiểm tra hết các luồng, quyền sở hữu, database thực tế và test; không suy ra an toàn hay khả năng vận hành production từ báo cáo này.

## Cấu trúc

Frontend runtime là Next.js trong `my-app`; các bản UI tham chiếu nằm trong `docs/`. `docker-compose.yml` định nghĩa API Gateway, 9 backend services, Redis, RabbitMQ và frontend. Source có các cấu hình MongoDB và PostgreSQL. Dữ liệu thực tế và quyền truy cập chưa được kiểm tra trong lượt audit này.

## Phát hiện ưu tiên

1. **P0 — User service có endpoint đặc quyền không thấy guard ở controller và port được publish.** `microservices/user-service/src/users/users.controller.ts` khai báo `AdminSellerProfilesController` với GET và PATCH status, không có `@UseGuards`; `docker-compose.yml` publish port 3002. Gateway có thể kiểm soát ở đường đi qua gateway, nhưng truy cập trực tiếp bỏ qua lớp này nếu port có thể truy cập. Đây là nhận định từ code và cấu hình; chưa kiểm tra guard toàn cục hoặc khai thác runtime, cần xác minh trước khi kết luận mức độ phơi bày thực tế.
2. **P0 cần xác minh — header danh tính có thể bị giả khi gọi trực tiếp.** `getUserId` trong `microservices/user-service/src/users/users.controller.ts` fallback sang `x-user-id`; controller profile/address không khai báo guard tại chỗ. Kiểm tra thêm global guard, network boundary và ownership trước khi xác định tác động.
3. **P1 — CI không chứng minh build/test toàn hệ thống.** `.github/workflows/node.js.yml` chạy lệnh ở root; `package.json` root không khai báo script build hoặc test. Workflow dùng `npm run build --if-present` rồi `npm test`. Chưa chạy CI thực tế.
4. **P1 — Refund và commission UI chưa hoàn thiện.** `my-app/app/admin/refunds/page.tsx` và `my-app/app/admin/commissions/page.tsx` ghi rõ coming soon. Có entity refund tại `microservices/payment-service/src/payment/entities/refund.entity.ts`, vì vậy không kết luận toàn backend refund không tồn tại.

## Kiểm tra đã thực hiện

- Đọc yêu cầu audit, liệt kê page, entity, controller, test và CI bằng `rg`.
- Đọc controller user, gateway, payment và cấu hình CI; đối chiếu `docker-compose.yml` và package root đã đọc trong phiên trước.
- Không chạy test, không kết nối database, không gửi yêu cầu thay đổi dữ liệu trong lượt này.

## Phần còn thiếu

Chưa hoàn thành bảy báo cáo yêu cầu; chưa lập đầy đủ bảng từng page, inventory database thực tế, 12 business flows, authorization matrix, state machine và gap analysis. Chưa kiểm tra global guard, các module chưa đọc, CI runtime hoặc an toàn giao dịch. Các nội dung này phải được đánh dấu UNVERIFIED cho đến khi có bằng chứng.

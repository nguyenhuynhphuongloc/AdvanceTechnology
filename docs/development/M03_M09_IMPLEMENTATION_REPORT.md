# VELIN 2.0 — Báo cáo triển khai M03–M09

**Trạng thái tổng thể: PARTIAL.** Đã có một luồng checkout giả lập qua BFF sử dụng offer có sẵn của hai seller và một phần quản trị, nhưng chưa hoàn thành tạo/sửa variant, seller offer, tồn, toàn bộ kiểm duyệt, shipping tracking, trả hàng/hoàn tiền và nhiều yêu cầu M03–M09. Không coi hệ thống sẵn sàng production hoặc M10. Checkpoint chi tiết và việc tiếp theo: `M03_M09_PROGRESS.md`.

Cập nhật: đã tạo được offer và một variant mặc định cùng đề xuất product, sửa SKU và tồn tại kho sẵn có, phân trang offer/tồn, gán region seller và xem chi tiết product. Các thao tác và giới hạn hiện tại được ghi trong checkpoint; đối chiếu thuộc tính nằm ở `docs/planning/FRONTEND_API_MAPPING.md`.

## Đã tích hợp

- Customer: `/marketplace/products` hiển thị offer thật, region, giá tính và tồn do Mercur trả; tìm kiếm và phân trang offer. `/marketplace/addresses` CRUD địa chỉ theo customer. `/marketplace/cart` thêm/sửa/xóa offer, nhóm theo seller, hiển thị tổng backend. `/marketplace/checkout` chọn địa chỉ và shipping cho từng seller; chỉ dùng `pp_system_default` thử nghiệm khi chủ động bật ở local dev. `/marketplace/orders` đọc lịch sử đơn.
- Seller: `/seller/register` đăng ký member và tạo seller theo workflow upstream, trạng thái chờ duyệt; `/seller/products/new` tạo product `proposed` chưa có variant/offer. `/seller/products`, `/seller/inventory`, `/seller/reviews`, `/seller/promotions` hiển thị dữ liệu được cấp quyền, hiện giới hạn trang đầu. `/seller/orders` hiển thị đơn và cho phép tạo fulfillment toàn bộ từ kho thuộc seller.
- Admin: `/admin/sellers` duyệt/tạm ngưng/mở lại seller; `/admin/products` xem và confirm/reject product proposal; `/admin/product-approvals` xem product change inbox; `/admin/orders` xem order groups; `/admin/commissions`, `/admin/reviews`, `/admin/promotions` chỉ đọc. Không trình bày rate cấu hình như doanh thu thực hoặc payout đã chi.
- Reuse: Mercur seller onboarding, product confirm, offers, split-order checkout, seller shipping/fulfillment, commission/review/promotions APIs; Medusa authentication, customer addresses, cart, pricing, payment session và order. Code Velin nằm ở `my-app/lib/commerce`, `my-app/app/api/commerce`, `my-app/components/commerce` và các page hiện có. Không sửa upstream package.
- M09: BFF chọn địa chỉ có mã quốc gia ISO, format theo currency do backend trả. Seller onboarding dùng currency `vnd`; **chưa cấu hình hay kiểm thử region VND/Việt Nam end-to-end**. Local Compose cấu hình `DATABASE_SSL=false`; cloud PostgreSQL phải có TLS/pool/direct migration phù hợp, chưa chuyển cloud.

## Kiểm thử thực tế

- `commerce-backend/scripts/smoke.cjs` với `SMOKE_RUN_CHECKOUT=1`: customer synthetic, hai offer thuộc hai seller và variant khác nhau, shipping theo từng seller, provider test, 1 order group/2 seller orders; gọi complete lần hai trả cùng group; customer thấy hai đơn, seller không xem đơn bên kia, mỗi seller tạo fulfillment của mình. Trạng thái payment là `authorized`, không phải COD hay xác nhận đã trả tiền.
- Kịch bản backend riêng với `SMOKE_RUN_CANCEL=1`: hủy một seller order synthetic và kiểm tra status/payment status của seller order còn lại không đổi; chưa chứng minh idempotency của mọi bút toán tài chính, refund hoặc payout.
- `my-app/scripts/commerce-smoke.cjs` qua Next.js/BFF thật: signup/login customer và seller, seller onboarding/approval/suspension, product proposal/confirm, address CRUD, cart hai seller, chọn shipping, checkout test lặp cùng group, fulfillment hai seller, session isolation, CSRF và truy cập chéo. Mỗi lần test có ghi thêm dữ liệu synthetic vào PostgreSQL Commerce local.
- Phát hiện API upstream cho phép đọc cart/chi tiết order của customer khác khi biết ID; đã thêm middleware Velin tại `commerce-backend/src/api/middlewares.ts`. Regression xác nhận customer khác 404, guest 401, owner 200; cart, shipping và payment collection có kiểm tra owner. Guest checkout/truy cập order guest bị chặn. Chưa đánh giá toàn bộ bề mặt API upstream.
- Edge headless render catalog thực tế có tên sản phẩm, seller và giá EUR. Đây không phải browser E2E cho toàn bộ giao dịch.
- Build chuẩn `npm run build` trong `my-app` và `npx tsc --noEmit --incremental false` thành công; backend `bun run build` thành công sau owner guard. Jest regression: 10 suite, 21 test đạt; các kiểm thử Jest là mocked/unit, không phải E2E. Build có cảnh báo lint tại một số trang legacy và cảnh báo nhiều lockfile.

## Chạy thử thủ công

1. Giữ stack `advancetechnology` và MongoDB Atlas legacy như cũ. Chạy riêng `docker compose -f commerce-backend/compose.yaml up -d --build`; không dùng `down -v` nếu cần giữ dữ liệu.
2. Thực hiện các bước cấu hình `my-app/.env.local`, backend URL và publishable key trong `M02_API_AUTH_INTEGRATION.md`. Đặt `NEXT_PUBLIC_VELIN_BACKEND_MODE=commerce`; cổng frontend legacy có thể đang chiếm 3009.
3. Chỉ khi cần tạo đơn **synthetic trên máy local**, thêm `COMMERCE_MANUAL_CHECKOUT_ENABLED=true` vào môi trường Next.js dev. `pp_system_default` là provider thử nghiệm, không phải COD và không chứng minh đã nhận tiền. Giá, region và shipping mẫu hiện EUR/Đức; không dùng thông tin thật.
4. Trong `my-app`, chạy `npx.cmd next dev --port 3021` nếu cổng rảnh; mở `/marketplace/products`, đăng nhập customer, thêm offer của hai seller/variant khác nhau, quản lý địa chỉ, chọn region và shipping rồi tạo đơn test. Đăng nhập seller tương ứng ở `/seller/login`, xem `/seller/orders` và tạo fulfillment. Admin xem `/admin/orders`, `/admin/sellers`, `/admin/products`. Các trang còn lại báo pending.
5. Để chạy BFF smoke, đặt `SMOKE_FRONTEND_URL`, `SMOKE_ADMIN_EMAIL`, `SMOKE_ADMIN_PASSWORD`, `SMOKE_SELLER_EMAIL`, `SMOKE_SELLER_PASSWORD`, `SMOKE_OTHER_SELLER_EMAIL`, `SMOKE_OTHER_SELLER_PASSWORD`, `SMOKE_RUN_CHECKOUT=1` bằng credential **synthetic**, rồi chạy `node scripts/commerce-smoke.cjs` trong `my-app`. Backend smoke có thể bật thêm `SMOKE_RUN_CANCEL=1`; xem script và kiểm tra DB đích trước chạy.

## Việc còn lại trước M10

Hoàn thiện seller variant/offer/media/inventory write và seller isolation; product change moderation và publication policy; product detail/category, chọn item riêng, các trường hợp thiếu shipping/stock và recovery khi timeout; vận chuyển/tracking, payment callback idempotency, stock reservation/release; commission/earnings, return/refund và đối soát financial movements. Xây promotion/review mutation và kiểm tra quyền; wishlist/follow/messaging và AI chưa triển khai. Cần E2E trình duyệt toàn chuỗi, multi-membership thực tế, test concurrent/permission rộng hơn và security review độc lập. Payout/settlement và payment/shipping địa phương phụ thuộc provider. Region VND, địa chỉ Việt Nam, quản trị môi trường cloud cần kiểm thử.

Legacy NestJS, Neon PostgreSQL, MongoDB Atlas, Redis và RabbitMQ vẫn được giữ; không dual-write hay migrate dữ liệu cũ. Cloud migration, backup/restore, retirement và deployment thuộc M10, chưa thực hiện.

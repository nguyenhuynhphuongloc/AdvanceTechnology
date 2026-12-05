# M02 — Mapping API frontend

UI giữ nguyên trong M01. Các route đích dưới đây là mục tiêu dựa trên cấu trúc mã upstream, chưa khẳng định method, payload hoặc runtime. Xác nhận OpenAPI/routes của phiên bản cài, auth và phân quyền trước khi code adapter. Client hiện tại nằm trong `my-app/lib/marketplace`, `seller`, `admin`; các trang tương ứng tại `my-app/app/marketplace`, `seller`, `admin`. Auth hiện dùng `/api/v1/auth/login` và token/user lưu phía client; không tương thích tự động với actor auth của Medusa.

| Velin feature | Existing API/client | Mercur/Medusa API dự kiến | Adapter cần thiết | UI changes | Priority |
|---|---|---|---|---|---|
| Customer auth/profile | marketplace/auth-api | /auth/customer, /store/customers | actor, session, profile DTO | Giữ layout, cập nhật state | M02 |
| Seller login/onboarding | seller/auth-api, shop-api | /auth/seller, /vendor/sellers | actor, status, onboarding | Giữ layout | M02–M03 |
| Admin auth | admin/api, session | /auth/user, /admin | actor, permission, session | Giữ layout | M02 |
| Catalog / variants / categories | marketplace/product-api; seller/product-api, category-api | /store/products, /vendor/products, /admin/products | ID, hình, money, variants, category DTO | Giữ layout | M03–M04 |
| Offers / shop | marketplace/shop-api; seller/shop-api | /vendor/offers, /vendor/sellers | seller/offer và shop slug | Giữ layout | M03 |
| Inventory | marketplace/inventory-api; seller/inventory-api; admin/api | /vendor/inventory-items, /admin/inventory-items | location/availability | Giữ layout | M03–M05 |
| Cart / checkout | marketplace/cart-api, order-api | /store/carts | cart, region, shipping, payment session | Giữ layout; điều chỉnh states | M04 |
| Order groups / seller orders | marketplace/order-api; seller/order-api; admin/api | /admin/order-groups, /vendor/orders | group/seller status, totals | Giữ layout | M05 |
| Shipping / payment | checkout, admin/api | fulfillment/payment provider APIs | provider Việt Nam, trạng thái | Giữ layout; states | M05 |
| Refund | admin/api | Medusa returns/refunds | return/refund lifecycle | Giữ layout | M07 |
| Commission / payout | admin/api | /admin/commission-rates, /vendor/payouts | tính phí, lịch chi / provider | Giữ layout | M07 |
| Promotion / review | product / admin clients | /vendor/promotions, /vendor/reviews | DTO, moderation | Giữ layout | M08 |

Không tái sử dụng token legacy cho Mercur. Đề xuất một client typed chung và adapter theo actor; kiểm thử bảo vệ token, publishable key, tenant scope, lỗi/empty/loading và hợp đồng UI trước cutover.

Các endpoint legacy đã tìm thấy gồm `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/admin/login`, `/api/v1/seller/products`, `/api/v1/seller/orders`, `/api/v1/carts/me`, `/api/v1/admin/products`, `/api/v1/admin/inventory`, `/api/v1/admin/shop-orders` và `/api/v1/admin/shops`. Endpoint có thể khác theo từng chức năng trong client; adapter cần mapping response và lỗi thay vì chỉ đổi base URL.

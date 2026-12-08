# M02 — Mapping API frontend

UI giữ nguyên trong M01. Các route đích dưới đây là mục tiêu dựa trên cấu trúc mã upstream, chưa khẳng định method, payload hoặc runtime. Xác nhận OpenAPI/routes của phiên bản cài, auth và phân quyền trước khi code adapter. Client hiện tại nằm trong `my-app/lib/marketplace`, `seller`, `admin`; các trang tương ứng tại `my-app/app/marketplace`, `seller`, `admin`. Auth hiện dùng `/api/v1/auth/login` và token/user lưu phía client; không tương thích tự động với actor auth của Medusa.

| Velin feature | Existing API/client | Mercur/Medusa API dự kiến | Adapter cần thiết | UI changes | Priority |
|---|---|---|---|---|---|
| Customer auth/profile | marketplace/auth-api | /auth/customer, /store/customers | actor, session, profile DTO | Giữ layout, cập nhật state | M02 |
| Seller login/onboarding | seller/auth-api, shop-api | /auth/member/emailpass, /vendor/sellers | actor member, seller membership, header x-seller-id, status, onboarding | Giữ layout | M02–M03 |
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

Smoke test ngày 09/12/2026: đăng nhập member, lấy membership từ `/vendor/sellers`, gửi `x-seller-id` khi gọi `/vendor/products`; dùng ID của seller khác trả 403. Store products cần publishable key. Những route khác trong bảng vẫn cần xác nhận payload và workflow trước tích hợp.

M02: BFF tại Next.js quản lý cookie HttpOnly riêng theo actor và chỉ cung cấp các route auth/session cùng GET đại diện được liệt kê sẵn. Customer đăng ký theo chuỗi `/auth/customer/emailpass/register` → `/store/customers` → `/auth/customer/emailpass` → `/store/customers/me`. Admin dùng `/auth/user/emailpass` và `/admin/users/me`; seller dùng `/auth/member/emailpass`, `/vendor/sellers`, `/vendor/members/me` và membership được xác thực trước khi gửi `x-seller-id`. Các trang nghiệp vụ còn lại hiện hiển thị pending trong commerce mode; không gọi API legacy. Xem `docs/development/M02_API_AUTH_INTEGRATION.md`.

M03–M09: đã mở từng route được liệt kê trong `docs/development/M03_M09_PROGRESS.md`: onboarding seller, product proposal/confirm, catalog offer, address, cart, checkout thử nghiệm, danh sách order và fulfillment toàn bộ seller. BFF chỉ cho action cố định và tiếp tục xác minh actor, membership, owner, origin. Các trường hợp chưa có adapter hoặc chưa kiểm thử vẫn pending; không coi toàn bộ bảng trên đã hoàn tất.

Các endpoint legacy đã tìm thấy gồm `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/admin/login`, `/api/v1/seller/products`, `/api/v1/seller/orders`, `/api/v1/carts/me`, `/api/v1/admin/products`, `/api/v1/admin/inventory`, `/api/v1/admin/shop-orders` và `/api/v1/admin/shops`. Endpoint có thể khác theo từng chức năng trong client; adapter cần mapping response và lỗi thay vì chỉ đổi base URL.

## Đối chiếu thuộc tính Velin và Mercur 2.4.1

Đối chiếu với `my-app/lib/{marketplace,seller}` và model/validator Mercur v2.4.1. Đây là mapping chức năng, không phải di chuyển dữ liệu MongoDB hoặc Neon.

| Chức năng / trường Velin cũ | Mercur / Medusa | Tình trạng tích hợp và khác biệt |
|---|---|---|
| Product `name`, `slug`, `description`, ảnh | Product `title`, `handle`, `description`, `thumbnail`, `images[].url` | Catalog và chi tiết đọc dữ liệu thật; đề xuất mới có thể gửi một URL ảnh, chưa có upload ảnh. |
| Product `categoryId`, `collectionId` | Product `categories[]`, `collection_id` | Quan hệ category có thể nhiều mục; UI commerce chưa có lọc category, không mặc định một category duy nhất. |
| Variant `size`, `color`, `sku`, `priceOverride` | Product variant, thuộc tính trục biến thể, `sku`; giá thuộc seller offer | UI chọn giá trị axis do nền tảng định nghĩa và tạo tổ hợp khi đề xuất; hỗ trợ đổi tên variant qua product-change, chưa hỗ trợ sửa tổ hợp. SKU sản phẩm chuẩn và SKU offer là hai trường riêng. Workflow upstream dùng option `__default__` khi không có attribute trục. |
| Product `basePrice`, variant `price` | Offer `prices[]`; Store `calculated_price` theo region/currency | Một variant có thể có nhiều seller/giá. Catalog và chi tiết dùng giá đã tính, không tự đổi sang VND. Chưa hỗ trợ sửa giá offer; workflow cập nhật prices cần giữ các mức giá khác. |
| Product `shopId`, `sellerId`, `sellerName` | Offer `seller_id` và quan hệ seller | Seller thuộc offer; không giả định một product chỉ có một seller. Chọn seller/variant cụ thể khi thêm giỏ hàng. |
| `approvalStatus`, `isActive`, `rejectionReason` | Product `status`; product change và các workflow xác nhận/từ chối | Không có mapping một-một giữa mọi trạng thái. Đã đề xuất và duyệt product; duyệt product change chưa hoàn chỉnh. |
| Inventory `stock`, `reservedStock`, `availableStock`, `lowStockThreshold` | Inventory item và `location_levels`: `stocked_quantity`, `reserved_quantity` | Số lượng theo từng kho; đã sửa stocked quantity ở location có sẵn. Ngưỡng cảnh báo cũ chưa có mapping đã xác nhận; không giả lập. |
| Order `shopOrders[]`, items snapshot, `totalAmount`, địa chỉ, payment | Order group và seller orders, line items, totals, shipping address, payment collections | Nhóm đơn và đơn seller được đọc từ upstream; checkout thử nghiệm tạo hai đơn seller. Mapping trạng thái, hoàn tiền và thanh toán thực còn thiếu. |

Tạo offer theo validator upstream cần `variant_id`, `sku`, `shipping_profile_id`, ít nhất một `inventory_items` và `prices` với `amount` dương, `currency_code`; tồn ở từng `location_id`. Seller phải được gán region có currency tương ứng. Admin đã có thao tác gán region, seller có thể tạo offer và sửa SKU; chưa có giao diện cho tất cả thuộc tính tùy chọn như EAN, UPC và backorder.

Các điều kiện chức năng đã đối chiếu thêm từ adapter hiện tại:

| Luồng | Trường/quan hệ cần dùng | Hiện có và còn thiếu |
|---|---|---|
| Seller onboarding | Email/member, tên và handle seller, địa chỉ, tên kinh doanh, currency | Đã tạo seller và gán region qua admin; currency VND trong onboarding chưa đồng nghĩa region VND đã được cấu hình. |
| Giỏ hàng | `region_id`, mỗi dòng `offer_id` và `quantity` | Đã nối thêm/sửa/xóa; chưa chọn thanh toán riêng một phần giỏ. |
| Checkout | Email, shipping/billing address, shipping option theo seller, payment collection/session | Đã thử trên dữ liệu tổng hợp với provider local; thiếu provider thanh toán thực, cấu hình Việt Nam và các bước phục hồi lỗi đầy đủ. |
| Fulfillment | Order, `location_id`, item ID và quantity | Đã tạo fulfillment toàn bộ từ kho seller; thiếu giao một phần và tracking. |
| Commission, review, promotion | Rate, review và promotion theo API tương ứng | Hiện mới đọc danh sách; chưa hoàn thành thao tác tạo/duyệt và đối soát tài chính. |

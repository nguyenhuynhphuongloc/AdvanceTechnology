# A03 — Customer Audit

Ngày 05/12/2026. **Trạng thái: PARTIAL**. Đã lập inventory 14 page Customer (13 trong `/marketplace` và route `/` redirect), đánh giá C01–C11 ở mức source và kiểm tra đọc một số URL công khai. Chưa kiểm tra đủ từng component, handler và dữ liệu để hoàn tất mọi traceability và journey theo yêu cầu. A01/A02 được người dùng chấp nhận làm working baseline nhưng trạng thái hoàn thành ban đầu vẫn PARTIAL; xem `AUDIT_PROGRESS.md`.

Quy ước: IMPLEMENTED = logic/persistence/integration đã có đủ bằng chứng source trong phạm vi mô tả; PARTIAL = có code nhưng thiếu hoặc chưa nối đủ; UI_ONLY = UI không nối backend; BACKEND_ONLY = backend có, Customer UI thiếu; MOCK = dữ liệu nghiệp vụ giả; MISSING = chưa tìm thấy trong phạm vi đã rà; BROKEN = lỗi chức năng đã xác nhận bằng runtime, không dùng chỉ vì suy luận code; UNVERIFIED = thiếu bằng chứng. STATIC_VERIFIED tách biệt RUNTIME_VERIFIED, NOT_TESTED. Các cảnh báo contract dưới đây là **STATIC_VERIFIED**, chưa gửi checkout.

## Kiến trúc Customer

`my-app/app/page.tsx` redirect `/marketplace`; `app/marketplace/layout.tsx` dùng `MarketplaceHeader`, `MarketplaceFooter`. Page sử dụng React state/hooks và `lib/marketplace/{auth,product,shop,cart,inventory,order}-api.ts`; API qua gateway `microservices/api-gateway/src/modules/routes/v1/routes.controller.ts`. Server-side homepage gọi API qua cấu hình server, các client page gọi public API base. Auth lưu token trong cookie có thể đọc bằng JS và localStorage; `middleware.ts` matcher chỉ bảo vệ `/admin`, Customer chủ yếu tự kiểm tra token ở client. Gateway và backend guards cần đánh giá A07.

## Danh sách page

Mọi đường dẫn dưới đây là `my-app/app/.../page.tsx`; reference Figma `docs/Marketplace_UI` không phải runtime. State phần lớn là React local state; SSR homepage dùng Promise.allSettled. API listed là source trace, không đồng nghĩa giao dịch được xác nhận runtime. Page auth không có middleware bảo vệ Customer; `token` là kiểm tra client nếu nêu.

| ID | Route | Mục đích / interaction | API / data source | Auth, trạng thái và evidence |
|---|---|---|---|---|
| P00 | `/` | redirect vào marketplace | `redirect('/marketplace')` | không cần auth; STATIC_VERIFIED `app/page.tsx` |
| P01 | `/marketplace` | hero, category, featured product/shop | `fetchProducts`, `fetchCategories`, `fetchShops`; API thực | PARTIAL; public; lỗi từng request bị đổi thành mảng rỗng; `app/marketplace/page.tsx` |
| P02 | `/marketplace/products` | tìm, lọc category, sort, danh sách | product/category API; limit 48 | PARTIAL; public, loading/error/empty; không thấy UI phân trang; `app/marketplace/products/page.tsx` |
| P03 | `/marketplace/products/[slug]` | chi tiết, ảnh, variant, stock, add cart | product, related, inventory, cart API | PARTIAL; public xem, token để thêm; loading/error, `app/marketplace/products/[slug]/page.tsx` |
| P04 | `/marketplace/shops` | tìm shop, vào shop | `fetchShops` | PARTIAL; public, loading/error/empty; `app/marketplace/shops/page.tsx` |
| P05 | `/marketplace/shops/[slug]` | shop, sản phẩm shop | `fetchShopDetail`, `fetchShopProducts` | PARTIAL; public; lỗi products được đổi empty; `app/marketplace/shops/[slug]/page.tsx` |
| P06 | `/marketplace/login` | form login, save session, chuyển hướng | `loginCustomer` → auth API | PARTIAL; public; loading/error; `app/marketplace/login/page.tsx`, `lib/marketplace/auth-api.ts` |
| P07 | `/marketplace/register` | tạo buyer account | `registerCustomer` → auth API | PARTIAL; public, required/min length/loading/error; `app/marketplace/register/page.tsx` |
| P08 | `/marketplace/cart` | xem, group shop, tăng giảm/xóa, đến checkout | `fetchMyCart`, update/remove; `cart_state`/Redis | PARTIAL; UI yêu cầu token; loading/empty; lỗi load có thể bị empty che; `app/marketplace/cart/page.tsx` |
| P09 | `/marketplace/checkout` | nhập địa chỉ, chọn payment, tạo order | `fetchMyCart`, `checkout` | PARTIAL, contract mismatch; token; loading/submit error; `app/marketplace/checkout/page.tsx` |
| P10 | `/marketplace/orders` | danh sách và status | `fetchMyOrders`, thêm `fetchOrderDetail` từng order | PARTIAL; token; loading/error/empty; `app/marketplace/orders/page.tsx` |
| P11 | `/marketplace/orders/[id]` | chi tiết, items theo shop, timeline | `fetchOrderDetail` | PARTIAL; API yêu cầu token; loading/404, lỗi khác có thể hiện not found; `app/marketplace/orders/[id]/page.tsx` |
| P12 | `/marketplace/profile` | thông tin session và order statistics | localStorage/JWT payload, order API | PARTIAL; token; order error trở thành rỗng; `app/marketplace/profile/page.tsx` |
| P13 | `/marketplace/addresses` | address placeholder | không thấy API ở page | UI_ONLY; Coming Soon, `app/marketplace/addresses/page.tsx` |

Shared components: `components/marketplace/MarketplaceUI.tsx`, `MarketplaceHeader.tsx`, `MarketplaceFooter.tsx`; các component khác cần kiểm tra callsite trước khi kết luận đang dùng. Không tìm thấy Customer modal runtime riêng trong `app/marketplace`; không loại trừ modal do dependency/route khác.

## Ma trận capability C01–C11

Mỗi dòng là một feature group được audit, không phải tỷ lệ hoàn thành sản phẩm. Status ở mức source; missing có nghĩa không thấy trong phạm vi đã rà, không chứng minh toàn repo không có code.

| ID | Capability | Status | Evidence / giới hạn |
|---|---|---|---|
| C01.1 | Registration/login/logout/session | PARTIAL | `lib/marketplace/auth-api.ts`, `app/marketplace/login/page.tsx`, `register/page.tsx`; token cookie + localStorage; expiry/refresh chưa thấy |
| C01.2 | OAuth, password recovery | MISSING | không thấy Customer entry trong login/register và auth controller; OAuth entity không chứng minh flow |
| C01.3 | Profile | PARTIAL | profile đọc local session + order API, không dùng buyer-profile API; `profile/page.tsx`, `user-service/src/users/users.controller.ts` |
| C01.4 | Address CRUD/default | BACKEND_ONLY | `users.controller.ts` có address endpoints; UI `addresses/page.tsx` Coming Soon; default UNVERIFIED |
| C02.1 | Homepage discovery/category/shop | PARTIAL | homepage gọi product/category/shop; lỗi bị chuyển rỗng |
| C02.2 | Collections/recommendation/banner/ranking/personalization/recently viewed | UNVERIFIED | không thấy luồng live đầy đủ tại homepage; related product khác personalization |
| C03.1 | Search/category/sort | PARTIAL | `products/page.tsx`, `product-api.ts`, `product.service.ts`; popular/rating ánh xạ latest |
| C03.2 | Search suggestion/price/shop filter/pagination | PARTIAL | listing limit 48, không thấy pagination hoặc price filter UI; sellerName backend không chứng minh filter UI |
| C03.3 | Publication visibility | PARTIAL | `product.service.ts` đặt filter approval sau đó search ghi đè `$or`; chi tiết security A07 |
| C04.1 | Product/variant/image/price/stock | PARTIAL | `products/[slug]/page.tsx`, `inventory-api.ts`; stock thất bại trả -1 rồi giới hạn 99; giá lấy API response, tính authoritative end-to-end chưa xác minh |
| C04.2 | Related product | PARTIAL | `fetchRelatedProducts`; error bị đổi `[]` |
| C04.3 | Add cart | PARTIAL | `handleAddToCart`, `cart-api.ts` → cart service; không xác minh runtime mutation |
| C04.4 | Buy now/review/rating/wishlist | UNVERIFIED | chưa thấy đầy đủ Customer workflow; label/field rating không chứng minh hệ thống review |
| C05.1 | Shop listing/detail/products/search | PARTIAL | `shop-api.ts`, `shops.controller.ts`, `product.controller.ts`; lấy product qua shop slug; detail lỗi product bị đổi rỗng |
| C05.2 | Shop categories/follow/rating/contact | UNVERIFIED | chưa tìm đủ Customer flow / authoritative data |
| C06.1 | Multi-shop cart/add/update/remove | PARTIAL | `cart.service.ts` group theo shopId, `CartModule` đăng ký CartState + Redis; UI group theo shop; legacy carts/cart_items không phải primary module |
| C06.2 | Chọn item/all/shop và selected-item checkout | MISSING | cart page không thấy selection state; checkout lấy toàn bộ `cart.items` |
| C06.3 | Price refresh/inventory/unavailable | PARTIAL | add item lấy variant hiện hành; checkout validate active/approved và reserve; reprice chưa thấy, tồn kho UI có fallback 99 |
| C07.1 | Multi-shop checkout + split | PARTIAL | active `orders/orders.service.ts` group cart thành shop orders, nhưng UI/DTO shipping không khớp; chưa kiểm thử order |
| C07.2 | Address/shipping/discount | PARTIAL | form nhập tay, không chọn address saved; UI 30.000, backend 0; voucher/discount không thấy trong flow |
| C08.1 | COD | PARTIAL | checkout chỉ gọi `createCodPayment` nếu cod, helper catch lỗi; chưa xác minh transaction thành công |
| C08.2 | Card/online | UI_ONLY | UI gửi `card`, DTO chỉ `cod/stripe/vnpay/momo`; active checkout chưa thấy khởi tạo/confirm Stripe. PaymentService có Stripe riêng không chứng minh nối flow |
| C08.3 | Retry/cancel/payment history | UNVERIFIED | chưa tìm thấy workflow Customer hoàn chỉnh |
| C09.1 | History/detail/shop grouping | PARTIAL | `orders/page.tsx`, `orders/[id]/page.tsx`; group items theo shop, theo dõi riêng từng shop và trạng thái chính xác cần xác minh |
| C09.2 | Customer cancellation | BACKEND_ONLY | `order-api.ts` export `cancelOrder`, `orders.controller.ts` PATCH cancel; chưa thấy action ở hai order pages |
| C09.3 | Reorder/independent tracking | UNVERIFIED | chưa thấy hoàn chỉnh trong pages đã rà |
| C10.1 | Return/refund/dispute/support | UNVERIFIED | `refunds` entity tồn tại nhưng chưa thấy request/tracking Customer; footer support là tĩnh |
| C11.1 | Reviews/wishlist/follow/vouchers/messaging/loyalty | UNVERIFIED | chưa thấy UI-to-backend workflow trong phạm vi Customer đã quét |
| C11.2 | Customer notifications/recently viewed | UNVERIFIED | notification gateway/bảng user_viewed_products tồn tại không chứng minh Customer integration |

## UI-to-backend traceability

| Feature | UI → client → gateway → handler → persistence | Status/evidence |
|---|---|---|
| Auth | login/register → `auth-api.ts` → `/api/v1/auth/*` → `auth.controller.ts`/`auth.service.ts` → `auth_users` | STATIC_VERIFIED, runtime login NOT_TESTED |
| Catalog | homepage/products → `product-api.ts` → `/api/v1/products`, `/categories` → `product.controller.ts`/`product.service.ts` → Mongo collections; Redis cache | STATIC_VERIFIED; GET API RUNTIME_VERIFIED |
| Shop | shops → `shop-api.ts` → `/api/v1/shops` → store `shops.controller.ts`/`shops.service.ts` → `shops`; products-by-shop → product controller/collections | STATIC_VERIFIED |
| Cart | product detail/cart → `cart-api.ts` → `/api/v1/carts` → `cart.controller.ts`/`cart.service.ts` → `cart_state`, Redis; service lookup product | STATIC_VERIFIED, mutation NOT_TESTED |
| Checkout | checkout → `order-api.ts` → `/api/v1/orders/checkout` → `orders.controller.ts`/active `orders.service.ts` → `orders`, `shop_orders`, `shop_order_items`; HTTP cart/inventory/store/payment | PARTIAL; contract mismatch; mutation NOT_TESTED |
| Orders | orders pages → `order-api.ts` → `/api/v1/orders` → `orders.controller.ts`/`OrdersService` → order tables | STATIC_VERIFIED, authenticated runtime NOT_TESTED |
| Stock | product detail → `inventory-api.ts` → `/api/v1/inventory/items/:variantId` → inventory controller/service → `inventory_items` | PARTIAL; failed request returns unknown; gateway authorization behavior NOT_TESTED |
| Profile/address | profile reads session, addresses placeholder; backend `/api/v1/users/me/*` → user controller/service → buyer_profiles/addresses | BACKEND_ONLY for address UI; STATIC_VERIFIED |

## Critical journeys

- **J01 Account:** register/login code saves token; profile derives data from session, address page Coming Soon. Authentication runtime and account mutations NOT_TESTED.
- **J02 Discovery:** home → listing via category/search → detail; API calls implemented, but query may replace approval condition. Home error can look empty. Public API response tested; dataset/visibility case NOT_TESTED.
- **J03 Cart:** detail chooses variant and adds via API; cart groups and updates/removes. Item selection and checkout subset absent. Runtime mutation NOT_TESTED.
- **J04 Multi-vendor checkout:** source groups cart by shop and backend creates shop order per group after inventory reserve. Customer UI payload fails required address DTO for missing `province` and `ward`; `card` invalid enum. Shipping displays 30.000 while backend stores 0. Full flow NOT_TESTED.
- **J05 Tracking:** order list and detail call API, show parent status and grouped items; seller-specific tracking and actions not established; order detail reconstructs timeline and fixed shipping.
- **J06 After-sales:** backend has buyer cancel endpoint/client export, no Customer action located; return/refund request/status flow UNVERIFIED.

```mermaid
sequenceDiagram
 actor C as Customer
 participant UI as Checkout UI
 participant G as Gateway
 participant O as Active OrdersModule
 participant Cart as Cart service
 participant Inv as Inventory service
 participant DB as Order PostgreSQL
 participant Pay as Payment service
 C->>UI: Điền địa chỉ, chọn payment
 UI->>G: POST /api/v1/orders/checkout
 G->>O: Chuyển request
 Note over UI,O: Payload UI hiện thiếu province/ward; DTO yêu cầu hai giá trị
 O->>Cart: GET /api/v1/carts/me
 O->>Inv: POST /api/v1/internal/inventory/reserve
 O->>DB: Transaction tạo orders và shop_orders theo nhóm
 opt paymentMethod = cod
 O->>Pay: POST /api/v1/payments/transactions
 end
 O->>Cart: DELETE /api/v1/carts/me
```

Sơ đồ mô tả source sau khi validation thành công, không phải khẳng định UI hiện tại đi hết luồng. Active checkout không được gán RabbitMQ event từ unregistered `OrderModule`.

## Mock, khoảng trống và rủi ro ưu tiên

| ID | Vấn đề / tác động | Evidence | Priority / phân loại |
|---|---|---|---|
| G01 | Payload thiếu `province`, `ward`; `district` UI optional nhưng DTO required; `card` không thuộc enum. UI checkout không khớp contract; cần xác nhận runtime an toàn sau | `app/marketplace/checkout/page.tsx`, `orders/dto/checkout.dto.ts`, `order-service/src/main.ts` | P0 REFACTOR; STATIC_VERIFIED |
| G02 | UI cộng shipping 30.000 ở checkout/order detail; backend đặt shipping 0; tổng hiển thị không khớp order | checkout page, orders/[id]/page.tsx, `orders/orders.service.ts` | P0 REFACTOR; STATIC_VERIFIED |
| G03 | Search gán lại `where.$or`, làm mất nhánh approval; có thể lộ sản phẩm chưa duyệt nếu thỏa điều kiện còn lại; chưa test exploit | `product-service/src/product/product.service.ts:319` | P0 REFACTOR; STATIC_VERIFIED, runtime UNVERIFIED |
| G04 | Checkout dùng snapshot price sau khi validate variant nhưng không thấy so sánh giá hiện tại; thay đổi giá sau khi add có thể dẫn tới giá cũ | `cart/cart.service.ts:90`, `orders/orders.service.ts:112`, `:173`, `:600` | P0 REVIEW; STATIC_VERIFIED |
| G05 | UI card payment gửi `card`, không gọi Stripe confirm; payment-service có Stripe không đủ chứng minh luồng | checkout page, `payment/payment.service.ts`, `orders/dto/checkout.dto.ts` | P1 EXTEND |
| G06 | UI không chọn item/shop, checkout toàn giỏ | cart/checkout pages | P1 EXTEND |
| G07 | Addresses UI placeholder, chưa nối API | `addresses/page.tsx`, `users.controller.ts` | P1 EXTEND |
| G08 | Product stock request thất bại → -1; hiển thị unknown nhưng quantity cap 99 và không disable chỉ vì unknown | `products/[slug]/page.tsx`, `inventory-api.ts` | P1 REVIEW |
| G09 | Popular/rating sort thực chất latest; ảnh fallback picsum; shop/product fallback `New`/seller label; không xác nhận dữ liệu thật | `products/page.tsx`, `MarketplaceUI.tsx` | P2 EXTEND |
| G10 | Home, related, shop product, profile errors được đổi thành empty; cart load error có thể bị nhánh empty che | `marketplace/page.tsx`, `products/[slug]/page.tsx`, `shops/[slug]/page.tsx`, `profile/page.tsx`, `cart/page.tsx` | P1 EXTEND |
| G11 | Hủy đơn chỉ thấy client/backend, không thấy UI; refund/return/dispute chưa có trace | `lib/marketplace/order-api.ts`, `orders.controller.ts`, order pages | P1 EXTEND |
| G12 | Token JS-readable cookie/localStorage; user-service header fallback và direct port; Socket.IO join room theo ID không thấy guard tại gateway class | `auth-api.ts`, `users.controller.ts`, `docker-compose.yml`, `notification.gateway.ts` | P0 REVIEW; exploitation/authorization A07 UNVERIFIED |

## Runtime verification và giới hạn

Chạy `docker compose ps`, GET `/marketplace`, `/marketplace/products`, `/marketplace/shops`, `/marketplace/cart`, `/api/v1/products`, `/api/v1/categories`: tất cả HTTP 200; container Up, Redis/RabbitMQ healthy. HTTP 200 ở page không chứng minh hydrated UI hay authenticated workflow. Không tạo user/order/cart, không gửi payment hoặc đọc thông tin cá nhân. Không chạy automated test trong lượt này. Chưa rà exhaustively mọi Customer component/page handlers, OAuth/engagement và backend ownership; mọi mục UNVERIFIED cần tiếp tục điều tra trước khi đánh dấu A03 COMPLETE.

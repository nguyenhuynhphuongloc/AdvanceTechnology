# Velin — Rapid Marketplace Audit

Ngày 05/12/2026. Kết quả **DEVELOPMENT_READY_WITH_BLOCKERS**: đủ bằng chứng để lập backlog và quyết định phạm vi; chưa thể vận hành giao dịch marketplace an toàn. Đây không phải production certification. A01–A03 được chấp nhận làm working baseline theo yêu cầu, không thay đổi trạng thái PARTIAL và giới hạn của chúng. Nguồn: [A01](01_SYSTEM_OVERVIEW.md), [A02](03_DATABASE_OVERVIEW.md), [A03](A03_CUSTOMER_AUDIT.md), [finalization](A01_A02_FINALIZATION.md).

## Hệ thống hiện tại

Một Next.js `my-app` phục vụ Customer `/marketplace`, Seller `/seller`, Admin `/admin`; NestJS API Gateway proxy tới 9 service: authentication, user, store, product, inventory, cart, order, payment, notification. PostgreSQL theo service context, MongoDB product, Redis, RabbitMQ, Cloudinary, Stripe; chi tiết và giới hạn identity DB trong `01_SYSTEM_OVERVIEW.md` và `03_DATABASE_OVERVIEW.md`. Compose local publish cả service ports. Các bundles trong `docs/*_UI` là reference, không là app runtime Compose. Source audit phản ánh working tree chưa commit; không chứng minh release đã deploy.

Status: IMPLEMENTED cần đủ source logic/integration/persistence; PARTIAL có một phần; UI_ONLY, BACKEND_ONLY, MOCK, MISSING theo phạm vi đã tìm; UNVERIFIED thiếu chứng cứ; BROKEN chỉ dùng khi có failure runtime. Mặc định các dòng dưới **STATIC_VERIFIED / runtime UNVERIFIED**, trừ A03 GET công khai HTTP 200 và metadata DB đã ghi rõ. UI calls không chứng minh authorization hoặc transaction thành công.

## Feature inventory theo actor

| Actor | Domain | Capability | UI | Backend | Integration | Overall | Evidence |
|---|---|---|---|---|---|---|---|
| Customer | Identity | register/login/logout/session | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `my-app/lib/marketplace/auth-api.ts`; `authentication-service/src/auth/auth.controller.ts` |
| Customer | Account | profile/addresses/default | UI_ONLY/PARTIAL | PARTIAL | PARTIAL | PARTIAL | `marketplace/profile/page.tsx`, `addresses/page.tsx`; `user-service/src/users/users.controller.ts` |
| Customer | Discovery | home/search/category/sort/products/variant/shop | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `my-app/app/marketplace/products/`, `product-service/src/product/product.service.ts` |
| Customer | Cart | multi-shop group, quantity/remove | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `marketplace/cart/page.tsx`, `cart-service/src/cart/cart.service.ts` |
| Customer | Checkout | selected-item và multi-shop split | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `marketplace/checkout/page.tsx`, `order-service/src/orders/orders.service.ts` |
| Customer | Payment | COD/card, history | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `orders/dto/checkout.dto.ts`, `payment-service/src/payment/payment.service.ts` |
| Customer | Orders | list/detail/tracking/cancel | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `marketplace/orders/`, `lib/marketplace/order-api.ts`, `orders/orders.controller.ts` |
| Customer | After-sales | return/refund/dispute | UNVERIFIED | PARTIAL | UNVERIFIED | UNVERIFIED | `payment-service/src/payment/entities/refund.entity.ts`, `A03_CUSTOMER_AUDIT.md` |
| Customer | Engagement | review/rating/wishlist/follow/voucher/messaging/notification | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | `A03_CUSTOMER_AUDIT.md`, `notification-service/src/notification/notification.gateway.ts` |
| Seller | Identity | register/onboard | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/register/page.tsx`, `lib/seller/auth-context.tsx`, `store-service/src/shops/shops.service.ts` |
| Seller | Approval | seller profile và shop approval/activation | PARTIAL | PARTIAL | UNVERIFIED | PARTIAL | `user-service/src/users/users.controller.ts`, `store-service/src/shops/shops.service.ts`; việc liên kết hai approval chưa xác minh |
| Seller | Account/shop | profile, shop CRUD/settings | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/profile/page.tsx`, `seller/shop/page.tsx`, `lib/seller/shop-api.ts` |
| Seller | Catalog | shop categories CRUD | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/categories/page.tsx`, `store-service/src/shops/shops-category.controller.ts` |
| Seller | Catalog | product CRUD/image/variant/price | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/products/`, `lib/seller/product-api.ts`, `product-service/src/product/product.service.ts` |
| Seller | Moderation | submit/rejection/publication | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/products/page.tsx`, `product.service.ts` `submitSellerProductForApproval`, admin approvals |
| Seller | Inventory | list/update stock | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/inventory/page.tsx`, `inventory-service/src/inventory/inventory.service.ts` |
| Seller | Warehouse | branch/warehouse management | UNVERIFIED | PARTIAL | UNVERIFIED | UNVERIFIED | `inventory-service/src/branch/branch.controller.ts`; Seller UI chưa thấy branch workflow |
| Seller | Orders | shop orders, confirm/ship/deliver/cancel | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/orders/`, `lib/seller/order-api.ts`, `order-service/src/orders/orders.service.ts` |
| Seller | Shipping | tracking/provider thủ công | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `orders.service.ts` `shipSellerShopOrder`; carrier integration UNVERIFIED |
| Seller | After-sales | returns/refunds | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | `seller/orders/`, `payment-service/src/payment/entities/refund.entity.ts` |
| Seller | Analytics | dashboard/revenue | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `seller/dashboard/page.tsx` cộng tối đa 100 order, không phải payout |
| Seller | Finance | commission/settlement/payout | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | `seller/dashboard/page.tsx`; không thấy flow đầy đủ trong phạm vi rà |
| Seller | Engagement | promotions, communication, notifications | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | `seller/` routes; `notification.gateway.ts` không chứng minh Seller workflow |
| Admin | Identity | login/session/role | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/login/page.tsx`, `components/admin/AdminSessionGate.tsx`, gateway guards |
| Admin | Users | list/detail/status/role | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/users/`, `authentication-service/src/auth/admin-users.controller.ts` |
| Admin | Sellers | profiles/status/approval/suspension | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/seller-profiles/page.tsx`, `user-service/src/users/users.controller.ts`; `/admin/sellers` unavailable |
| Admin | Shops | list/approve/reject/suspend | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/stores/page.tsx`, `admin/shop-approvals/page.tsx`, `store-service/src/shops/shops.controller.ts` |
| Admin | Catalog | category/product/media/moderation | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/categories`, `products`, `product-approvals`, `media-library`; product controllers |
| Admin | Inventory | monitoring/update | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/inventory/page.tsx`, `inventory-service/src/inventory/inventory.controller.ts` |
| Admin | Orders | order/shop order monitoring/status | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/orders/`, `admin/shop-orders/`, `orders/orders.controller.ts` |
| Admin | Payment | list/detail | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/payments/page.tsx`, `payment/payment.controller.ts` |
| Admin | Finance | refund/commission/settlement | UI_ONLY | PARTIAL | UNVERIFIED | PARTIAL | `admin/refunds/page.tsx`, `commissions/page.tsx`; refund entity không chứng minh workflow |
| Admin | Operations | dispute, promotions, review moderation, audit log | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED | `admin/reports/page.tsx` no API; chưa thấy workflow đầy đủ |
| Admin | System | notifications/settings | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/notifications/page.tsx`, `store-settings/page.tsx`, notification/store controllers |
| Admin | Analytics | dashboard/analytics | PARTIAL | PARTIAL | PARTIAL | PARTIAL | `admin/page.tsx`, `admin/analytics/page.tsx`: API; fallback empty và tổng dựa trên kết quả nhận được |

## Seller/Admin page inventory

API nghĩa là page import/call client hoặc component thực; hành vi end-to-end chưa thử. `Static` là UI/redirect/session, không mặc nhiên là mock. Evidence chung là `my-app/app/<route>/page.tsx`; mô tả client bổ sung tại `my-app/lib/{seller,admin}`.

| Actor | Route | Purpose | API integration | Real/mock/static data | Status |
|---|---|---|---|---|---|
| Seller | `/seller` | entry | redirect dashboard | static | IMPLEMENTED redirect |
| Seller | `/seller/login` | login | auth context | auth API | PARTIAL |
| Seller | `/seller/register` | onboarding | register + createMyShop | APIs, hai bước | PARTIAL |
| Seller | `/seller/dashboard` | KPI/recent orders | shop/products/orders/inventory APIs | dữ liệu API giới hạn 100, lỗi có thể hiện 0 | PARTIAL |
| Seller | `/seller/profile` | seller profile | session/client | session, chi tiết API UNVERIFIED | PARTIAL |
| Seller | `/seller/shop` | create/update shop | shop client | API | PARTIAL |
| Seller | `/seller/categories` | shop categories | category client CRUD | API | PARTIAL |
| Seller | `/seller/products` | list/delete/submit | product client | API | PARTIAL |
| Seller | `/seller/products/new` | tạo product | product/category client | API | PARTIAL |
| Seller | `/seller/products/edit/[id]` | sửa product | product client | API | PARTIAL |
| Seller | `/seller/inventory` | xem/sửa stock | inventory client | API | PARTIAL |
| Seller | `/seller/orders` | shop orders/actions | order client | API | PARTIAL |
| Seller | `/seller/orders/[id]` | chi tiết/fulfillment | order client | API | PARTIAL |
| Admin | `/admin/login` | login | loginAdmin | API | PARTIAL |
| Admin | `/admin` | dashboard | users/shops/products/orders/inventory | API, một số catch empty | PARTIAL |
| Admin | `/admin/analytics` | analytics | users/products/orders/payments | API aggregate ở UI | PARTIAL |
| Admin | `/admin/users`, `/admin/users/[id]` | users/status/role | admin user client | API | PARTIAL |
| Admin | `/admin/sellers` | seller list | unavailable state | static | UI_ONLY |
| Admin | `/admin/seller-profiles` | seller profiles/status | seller profile client | API | PARTIAL |
| Admin | `/admin/admins` | admin accounts | coming soon | static | UI_ONLY |
| Admin | `/admin/stores`, `/admin/shop-approvals` | shop list/moderation | shops client | API | PARTIAL |
| Admin | `/admin/products` | product catalog CRUD | `AdminProductsManager`, product API | API | PARTIAL |
| Admin | `/admin/product-approvals` | product moderation | product moderation client | API | PARTIAL |
| Admin | `/admin/categories` | category CRUD | server actions + API | API | PARTIAL |
| Admin | `/admin/inventory` | inventory/update | inventory API | API | PARTIAL |
| Admin | `/admin/media-library` | media | `AdminMediaLibrary` | Cloudinary-backed API | PARTIAL |
| Admin | `/admin/orders`, `/admin/orders/[id]` | order list/detail | order client | API | PARTIAL |
| Admin | `/admin/shop-orders`, `/admin/shop-orders/[id]` | shop order list/detail/status | shop order client | API | PARTIAL |
| Admin | `/admin/payments` | payment list/detail | payment API | API; schema compatibility UNVERIFIED | PARTIAL |
| Admin | `/admin/carts` | cart monitor | cart API | API | PARTIAL |
| Admin | `/admin/refunds`, `/admin/commissions` | finance | coming soon | static | UI_ONLY |
| Admin | `/admin/revenue`, `/admin/reports` | revenue/reports | no API | static | UI_ONLY |
| Admin | `/admin/notifications` | notification logs | notification API | API | PARTIAL |
| Admin | `/admin/store-settings` | platform settings | store API | API | PARTIAL |
| Admin | `/admin/settings` | settings entry | redirect | static | IMPLEMENTED redirect |
| Admin | `/admin/profile` | admin profile | session | session | PARTIAL |

Customer route inventory gồm 14 entries tại `A03_CUSTOMER_AUDIT.md`; không sao chép lại. Các label trên Seller/Admin là đánh giá cấp trang, không phải kết luận mọi nút đều hoạt động. Có lỗi state bị nuốt ở dashboard: `Promise.allSettled` và số liệu mặc định 0. Admin placeholders không được coi là mock API. Chưa kiểm tra toàn bộ buttons.

## Cross-actor flows

| Flow | Các bước source hiện có / service và persistence | Thiếu hoặc disconnected | Status |
|---|---|---|---|
| F01 Identity/onboard | seller register → auth → create shop pending; admin shop approve; `auth_users`, `seller_profiles`, `shops` | buyer-to-seller conversion, liên kết seller-profile approval với shop activation chưa được chứng minh; hai bước tạo account/shop có thể lỗi riêng | PARTIAL; `seller/register/page.tsx`, `shops.service.ts`, `users.controller.ts` |
| F02 Product lifecycle | seller product/variants/images → Mongo; `product.created` → inventory subscribe → admin approve → public listing | event delivery chưa thử; create chặn rejected/suspended nhưng pending được phép; public search có thể bỏ approval predicate | PARTIAL; `product.service.ts`, `inventory.service.ts` |
| F03 Cart/checkout | cart snapshot grouped shop → HTTP checkout → reserve → PG transaction tạo orders/shop_orders/items | selection thiếu; shipping/DTO sai; dùng snapshot price; runtime chưa thử | PARTIAL; `cart.service.ts`, `orders/orders.service.ts` |
| F04 Inventory/payment | active `OrdersModule` reserve/release/commit HTTP; COD transaction HTTP; payment/notification có RabbitMQ handlers | event publisher `order.created` nằm ở `OrderModule` không đăng ký; Stripe UI chưa nối; duplicate/retry/commit recovery UNVERIFIED | PARTIAL; `orders.module.ts`, `order/order.service.ts`, `payment.service.ts` |
| F05 Fulfillment | seller confirm/ship/deliver/cancel theo shop, parent status sync, order/shop_order tables | carrier integration, evidence delivery và mọi trạng thái runtime UNVERIFIED | PARTIAL; `orders/orders.service.ts`, `seller/orders/` |
| F06 Cancellation/refund | buyer cancel và seller cancel code release stock; refund entity | Customer UI cancel chưa thấy; return/dispute/refund allocation không được chứng minh; không có full money reversal trace | PARTIAL; `orders.service.ts`, `refund.entity.ts` |
| F07 Seller finance | seller dashboard cộng shopTotal non-cancelled | số đó không chứng minh paid earnings, commission, settlement, payout hoặc reconciliation | UNVERIFIED; `seller/dashboard/page.tsx`, `admin/commissions/page.tsx` |
| F08 Promotion | chưa tìm thấy checkout voucher allocation thực | seller/platform voucher, giới hạn và allocation UNVERIFIED | UNVERIFIED; `checkout/page.tsx`, `orders.service.ts` |
| F09 Moderation/authorization | gateway guards; shop approve; seller-product lookup theo sellerId; shop-order checks shopId | bypass direct services/header, suspension toàn hệ, Socket.IO room auth và cross-seller tests chưa xác minh | PARTIAL; `routes.controller.ts`, `product.service.ts`, `orders.service.ts` |

```mermaid
sequenceDiagram
 actor Buyer
 participant UI as Marketplace UI
 participant G as Gateway
 participant O as Active OrdersModule
 participant C as Cart
 participant I as Inventory
 participant S as Store
 participant D as Order DB
 participant P as Payment
 Buyer->>UI: Checkout toàn bộ cart
 UI->>G: Checkout request
 G->>O: JWT + request
 Note over UI,O: DTO hiện không khớp UI; sơ đồ sau khi validation thành công
 O->>C: GET cart
 O->>I: Reserve HTTP
 O->>S: Tra shop
 O->>D: Lưu order và shop orders
 opt COD
 O->>P: Tạo transaction HTTP
 end
 O->>C: Clear cart
```

## 15 vấn đề đã biết và tác động

| Issue | Evidence | Impact | Severity | Action | Verification |
|---|---|---|---|---|---|
| 1 Checkout DTO | `checkout/page.tsx`, `orders/dto/checkout.dto.ts` | UI không gửi đủ địa chỉ; enum card khác | P0 | V03 contract test + UI/DTO | source-level; runtime chưa thử |
| 2 Shipping fee | checkout/order detail UI và `orders.service.ts` | tổng hiển thị và order khác | P0 | V03 giá/phí authoritative | source-level |
| 3 Search approval | `product.service.ts:319` | search ghi đè `$or` duyệt, nguy cơ lộ listing | P0 | V02 kết hợp predicates | source-level; exposure runtime UNVERIFIED |
| 4 Price snapshot | `cart.service.ts`, `orders.service.ts` | thay giá sau add có thể giữ giá cũ | P0 | V05 revalidate/quote | source-level risk |
| 5 Online payment | checkout page, payment service | card UI không nối active flow | P1 | V07 chọn provider + test mode | source-level |
| 6 Selected checkout | cart/checkout page | không chọn subset | P1 | V05 selection contract | source-level |
| 7 Address UI | `addresses/page.tsx`, `users.controller.ts` | buyer không quản lý địa chỉ trong UI | P1 | V06 nối API | source-level |
| 8 Duplicate order | `app.module.ts`, `order/`, `orders/` | 2 implementations/entity cùng table, dễ đọc nhầm | P0 | V04 chọn active path, không xóa vội | source-level |
| 9 HTTP vs events | `orders.service.ts`, `order/order.service.ts` | event chain không chứng minh chạy từ checkout hiện hành | P0 | V04 + V07 thống nhất orchestration | source-level; delivery UNVERIFIED |
| 10 User access/header | `users.controller.ts`, `main.ts`, Compose, `proxy.service.ts` | direct service có thể bỏ gateway trust boundary | P0 | V01 enforce identity/boundary | source-level; exploit UNVERIFIED |
| 11 Seller ownership | `product.service.ts:664`, `orders.service.ts:330`, inventory service | có checks một số đường, isolation toàn hệ chưa chứng minh | P0 | V01 test A/B và suspension | potential risk |
| 12 Socket rooms | `notification.gateway.ts` | join theo order ID, không thấy guard tại class | P0 | V01 auth room | source-level; exploit UNVERIFIED |
| 13 TLS | service `app.module.ts` | certificate validation bị bỏ qua | P0 | V01 verify certs | source-level |
| 14 Legacy objects | `03_DATABASE_OVERVIEW.md`, `A01_A02_FINALIZATION.md` | sai ownership hoặc migration gây mất dữ liệu nếu xóa vội | P1 | V04/V15 map và backup | metadata verified; usage UNVERIFIED |
| 15 CI/Docker | root `package.json`, `.github/workflows/node.js.yml`, store Dockerfile | CI không test stack; clean image thiếu build | P1 | V14 pipeline/build sạch | source-level |

## Security/consistency đánh giá nhanh

JWT/role guards có tại gateway, order buyer/seller; seller product service query theo sellerId và order service đối chiếu shopId, address service query theo buyerProfileId. Đây là kiểm tra source, không xác nhận isolation toàn bộ. Direct service/header, payment auth, notification room và suspension là **potential risk requiring verification**. `inventory/internal-inventory.controller.ts` và `inventory.service.ts` cần concurrency tests trước kết luận overselling; duplicate checkout/callback, retry, out-of-order events, mất broker, release và multi-shop refund **UNVERIFIED**. Không thực hiện intrusive test; không có finding runtime mới trong lượt audit này.

## Gap analysis và MVP

| ID | Domain | Hiện tại | Target | Action | Priority | Dependencies |
|---|---|---|---|---|---|---|
| GA01 | Identity/isolation | guards không đồng đều, direct ports | actor identity và ownership end-to-end | FIX | P0 | V01 |
| GA02 | Catalog | approval/search mâu thuẫn | chỉ approved/active hiển thị | FIX | P0 | V02 |
| GA03 | Checkout | DTO, shipping, stale price | thống nhất contract/giá/phí | FIX | P0 | V03,V05 |
| GA04 | Orchestration | 2 order implementations | một active contract nhất quán | REFACTOR | P0 | V04 |
| GA05 | Buyer | cart toàn bộ, address placeholder | chọn items + địa chỉ | EXTEND | P1 | V05,V06 |
| GA06 | Transaction | COD partial, card disconnected | reserve, payment, commit/release an toàn | EXTEND | P0/P1 | V04,V07 |
| GA07 | Seller | product/stock/orders partial | seller vận hành shop độc lập | EXTEND | P1 | V01,V02,V08 |
| GA08 | Admin | approvals/list partial | moderation và giám sát transaction | EXTEND | P1 | V01,V09 |
| GA09 | After-sales | cancel partial/refund UI only | cancel/return/refund theo shop | EXTEND | P1 | V07,V10 |
| GA10 | Finance | dashboard revenue không phải payout | commission, ledger, settlement/payout | NEW | P2 | V07,V11 |
| GA11 | Engagement | workflows chưa chứng minh | reviews/wishlist/voucher/messaging | NEW | P3 | V12; business decision |
| GA12 | CI | root CI không cover services | build/test và recovery | FIX | P1 | V14 |

MVP tối thiểu: identity/ownership, approved shop/product, cart subset, address, server-authoritative price/shipping, multi-shop COD order + stock reservation, seller fulfillment, admin monitoring, cancellation và kiểm thử cross-actor. Online payment và refunds cần quyết định có bắt buộc MVP hay không; không tuyên bố complete financial lifecycle nếu bỏ qua.

## Giới hạn xác minh

Tái sử dụng A01–A03, đọc source bổ sung Seller/Admin và các luồng chính. Không chạy payment/order writes, security exploit, migration hoặc seed; không đọc dữ liệu cá nhân; không thay đổi code hay schema. HTTP 200/metadata từ báo cáo trước chỉ chứng minh các check đã ghi, không chứng minh business flow. Các mục UNVERIFIED chuyển thành test/backlog, không chặn việc lập kế hoạch.

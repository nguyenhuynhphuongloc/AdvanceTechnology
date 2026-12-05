# Velin — Target Architecture đề xuất

Đây là **TO-BE recommendation**, không mô tả hệ thống đã hoạt động. Baseline và chứng cứ xem [rapid audit](../audit/VELIN_RAPID_AUDIT.md), [A01](../audit/01_SYSTEM_OVERVIEW.md), [A02](../audit/03_DATABASE_OVERVIEW.md). Chỉ triển khai sau khi roadmap và quyết định nghiệp vụ được duyệt.

## Business model

Một buyer mua các item từ nhiều shop trong một checkout; một order cha chứa shop order cho từng seller. Mỗi seller chỉ xử lý shop order thuộc shop được ủy quyền; admin duyệt shop/product và giám sát giao dịch. Định nghĩa thời điểm thu tiền, phí vận chuyển, seller earnings, refund một phần và payout phải được chủ sản phẩm/finance quyết định.

## Container và ranh giới đề xuất

```mermaid
flowchart LR
 C[Customer] --> UI[Next.js: Marketplace / Seller / Admin]
 S[Seller] --> UI
 A[Admin] --> UI
 UI --> GW[API Gateway: xác thực và routing]
 GW --> AU[Authentication] & U[User] & ST[Store] & PR[Product] & CA[Cart] & OR[Order] & INV[Inventory] & PA[Payment] & N[Notification]
 OR -->|HTTP: quote / reserve / payment| CA & PR & ST & INV & PA
 PR -->|product lifecycle events| MQ[RabbitMQ]
 OR -->|order lifecycle events| MQ
 PA -->|payment outcome events| MQ
 MQ --> N & INV
 PR --> MG[(MongoDB catalog)]
 AU & U & ST & CA & OR & INV & PA & N --> PG[(PostgreSQL theo ownership)]
 CA & PR & INV --> RE[(Redis cache / hold)]
 PR --> CL[Cloudinary]
 PA --> PS[Payment provider test/live theo môi trường]
```

Mũi tên trên thể hiện proposal, không ngụ ý event đã phát từ active checkout. Giữ 9 service và gateway hiện có; không coi việc tách thêm service là prerequisite. PostgreSQL theo ownership là logical boundary, physical isolation vẫn cần xác minh.

| Service | Giữ / mở rộng đề xuất | Dữ liệu owner mức cao |
|---|---|---|
| Authentication | JWT/session, identity, role; harden token | auth users/providers |
| User | buyer profile/address, seller profile, ownership | buyer/seller profiles, addresses |
| Store | shop, approval, suspension, shop categories | shops, shop_categories, store_settings |
| Product | catalog, variants, media, moderation, public visibility; review chỉ là module ứng viên | products, variants, categories, images và related trong Mongo |
| Inventory | stock/hold/commit/release, concurrency và idempotency | inventory_items/transactions; hold trong Redis với DB source of truth |
| Cart | cart theo buyer/shop, selected items; snapshot cần revalidation | cart_state, Redis cache |
| Order | một registered implementation, orchestration, shop-order fulfillment và cancellation | orders, shop_orders, shop_order_items, order_events |
| Payment | COD/Stripe lifecycle, verified webhooks, refund; finance module ban đầu có thể đặt gần payment sau quyết định | transactions, refunds và financial objects được phê duyệt |
| Notification | events, templates, user-authorized delivery | notification logs/templates |
| Gateway | authn/authz, strip untrusted identity headers, proxy | không sở hữu business data |

Giữ TypeORM, NestJS, Next.js, PostgreSQL/MongoDB/Redis/RabbitMQ và các component đang có khi đáp ứng yêu cầu; không thay công nghệ chỉ để chuẩn hóa. Các hệ thống `neon_auth` và legacy table cần ownership review trước bất kỳ migration.

## Transaction strategy: hybrid có một coordinator

- **HTTP thuần:** dễ hiểu request-response; dễ phát sinh trạng thái dở dang nếu timeout sau một bên đã commit.
- **Event-driven thuần:** giảm coupling và phù hợp thông báo, nhưng đòi hỏi xử lý duplicate/out-of-order và giao diện chờ theo trạng thái; không nên giả định event chain cũ đang active.
- **Đề xuất hybrid:** Order điều phối một checkout idempotent qua HTTP để xác nhận quote, giữ stock và tạo payment intent/order; ghi trạng thái và yêu cầu phát event bền vững cùng transaction DB của service sở hữu; worker phát/nhận event có idempotency và retry. Inventory/Payment là authority của state riêng, không có distributed ACID transaction; xác định timeout, compensation và reconciliation minh bạch. Đảm bảo event delivery semantics bằng test/instrumentation, không hứa exactly-once.

Chọn một implementation active (`OrdersModule` hiện tại là ứng viên) sau kiểm toán compatibility; không xóa `OrderModule` hoặc data trước migration/recovery plan. Server tính giá/phí; frontend hiển thị quote và xác nhận lại nếu thay đổi. Không finalize stock hay order paid dựa trên callback chưa xác thực; test provider sandbox.

## Các domain chưa đủ capability

| Domain | Vị trí ban đầu đề xuất | Lý do / trigger tách service |
|---|---|---|
| Shipping/tracking | module trong Order + adapter carrier | luồng gắn shop order; tách khi carrier integration/scale/ownership độc lập rõ ràng |
| Promotions | module Product/Order theo policy owner được chọn | eligibility ở catalog và allocation ở order; quyết định ownership trước khi làm |
| Review/rating | module Product | gắn product và buyer order đã hoàn tất; tách khi moderation/traffic độc lập |
| Returns/refunds | module Order phối hợp Payment | decision ở order, money ở payment; payout/refund consistency cần explicit state |
| Commission/settlement | module finance trong Payment hoặc Order sau ADR | cần ledger và reconciliation; tách khi volume/quyền vận hành thực sự yêu cầu |
| Wishlist/follow | User module ban đầu | quan hệ user tới resource qua ID logical |
| Messaging | module Notification ban đầu nếu phạm vi nhỏ | nếu conversation/retention/traffic riêng lớn, cân nhắc tách về sau |

## Persistence — existing và proposed

**Đã quan sát/khai báo:** `auth_users`, `buyer_profiles`, `seller_profiles`, `addresses`, `shops`, `shop_categories`, Mongo `products`, `product_variants`, `product_images`, `categories`, `collections`, `product_related`; `inventory_items`, `inventory_transactions`, `cart_state`, `orders`, `shop_orders`, `shop_order_items`, `order_events`, `transactions`, `refunds`, `notification_logs`. Chi tiết evidence và 37 PostgreSQL context-table + 6 Mongo collections ở `03_DATABASE_OVERVIEW.md`. Legacy `carts`, `cart_items`, `order_items`, auth-context `store_settings` phải được xác minh dependency trước xử lý.

**Đề xuất, chưa xác nhận tồn tại; tên chỉ là ứng viên, không phải schema/migration đã duyệt:**

| Domain | Proposed table/collection | Purpose | Quan hệ chính | Owning service đề xuất |
|---|---|---|---|---|
| Checkout | checkout_attempts | idempotency và recovery cho checkout | buyer, order | Order |
| Inventory | inventory_reservations | vòng đời giữ stock bền vững | shop order, inventory item | Inventory |
| Payment | payment_events | deduplicate và audit callback | transaction/order | Payment |
| Delivery | shipments | tracking theo shop order | shop order | Order |
| After-sales | return_requests | request/decision theo item/shop | shop order, refund | Order |
| Finance | commission_records | tính phí theo policy snapshot | shop order, payment | Payment hoặc Order — REVIEW |
| Finance | settlement_records, payout_records | theo dõi settle và chuyển tiền | seller, earnings | Payment — REVIEW |
| Finance | seller_ledger_entries | giải thích movement và reconciliation | seller, transaction/refund/payout | Payment — REVIEW |
| Promotion | vouchers, voucher_redemptions | eligibility và usage | shop/buyer/order | Store hoặc Product — REVIEW |
| Engagement | product_reviews, wishlist_items, shop_follows | review và sở thích | buyer, product/shop | Product/User — REVIEW |
| Messaging | conversations, messages | customer–seller communication | buyer, seller/shop, optional order | Notification — REVIEW |
| Reliability | outbox_events | phát event bền vững từ DB của service phát | aggregate liên quan | service phát event |

Danh sách là hypothesis theo capability, chưa xác minh toàn bộ persistence hiện có; reuse object phù hợp sau inventory và quyết định business. Không mô tả columns, types, indexes hay DDL.

## Quyết định cần review

1. MVP gồm COD hay online payment; thanh toán một lần cho multi-shop và refund một phần như thế nào?
2. Chính sách phí vận chuyển per-shop, discount allocation, tax, rounding và giá khi stock/price thay đổi?
3. Seller profile approval có bắt buộc trước shop approval? Suspension ảnh hưởng product/listing/order đang xử lý ra sao?
4. Thời điểm ghi nhận revenue, commission, settlement và payout; refund sau payout xử lý thế nào?
5. Authn/authorization cho mọi direct service và internal endpoint; secret rotation, token storage, TLS, audit log và socket room.
6. Transaction contract, reservation expiration, idempotency scope, retry/timeout, outbox/consumer dedup và reconciliation.
7. Runtime DB identity, legacy object ownership, backups và schema drift trước mọi migration.

Chưa có production load/SLA hoặc provider contracts nên size, retention và service split để REVIEW. Tài liệu là định hướng phát triển, không chứng nhận tính an toàn hiện tại.

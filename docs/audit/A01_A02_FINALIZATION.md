# A01/A02 — Finalization

Ngày 05/12/2026. Kiểm toán tĩnh và metadata chỉ đọc; không chạy migration/seed hay thay đổi application code. `STATIC_VERIFIED` chỉ xác nhận đường code được đăng ký và có lời gọi trong source, không chứng minh đường đó chạy thành công. `RUNTIME_VERIFIED` chỉ xác nhận metadata; không phải end-to-end.

## Kết quả các mục còn lại

Đã dò `@Controller`, module, `NestFactory.create`, `APP_GUARD`, `useGlobalGuards`, publish/subscribe, entity, migration SQL/TS, raw SQL, `new Client`/`MongoClient` và scripts bằng `rg`. Source module và API group theo service được cập nhật trong `01_SYSTEM_OVERVIEW.md`. SQL động được rà theo mẫu, không bảo đảm tìm được tên sinh động ở runtime. Test, scripts và entrypoint không dùng để kết luận code là unused.

## So sánh hai implementation của order

| Nội dung | `src/orders` — `OrdersModule` | `src/order` — `OrderModule` |
|---|---|---|
| Entry registration | **ACTIVE theo module graph:** `src/main.ts` tạo AppModule; `src/app.module.ts` import `OrdersModule` | **DECLARED_ONLY trong entrypoint Compose:** có `order.module.ts`, chưa tìm thấy import module ở entrypoint khác; không khẳng định không có sử dụng ngoài repo |
| Controller | `orders/orders.controller.ts`: checkout, buyer order, seller order, admin orders, admin shop-orders | `order/order.controller.ts`: POST orders, user/my-orders, approve, deliver, detail, admin orders; không đăng ký trong AppModule hiện tại |
| Persistence | `orders/orders.module.ts`: Order, ShopOrder, ShopOrderItem, OrderEvent; `orders/orders.service.ts` checkout lưu và tách shop order | `order/order.module.ts` đăng ký `OrderEntity`; không thấy xử lý shop_orders |
| `orders` object | `orders/entities/order.entity.ts` trỏ `orders` | `order/entities/order.entity.ts` cũng trỏ `orders`; hình dạng/khả năng tương thích chưa kiểm toán chi tiết |
| Events | không thấy RabbitMqModule trong registered OrdersModule; checkout đi HTTP | `order/order.service.ts` publish `order.created`, subscribe inventory.reserved/failed và payment.succeeded/failed |
| Scripts/entry | `src/data-source.ts` là datasource migrations; `run-migrations*.ts`, seed scripts kết nối DB trực tiếp | tìm `OrderModule`/`OrderService` trong repo chỉ thấy module/controller/service cùng nhánh; migration và seed đụng dữ liệu order không chứng minh chạy module |

Cả hai có khai báo cùng table name, không suy ra cùng instance vật lý trong deployment khác. Không gọi phiên bản cũ là unused toàn hệ thống. Inventory và payment có event handlers, nhưng publisher `order.created` trong nhánh không đăng ký; không chứng minh handler đó được kích hoạt bởi checkout hiện hành. `product.created` là event khác được product publish và inventory subscribe.

## Các communication paths — STATIC_VERIFIED

| Caller → receiver | Endpoint/event | Module hiện hành và điều kiện | Bằng chứng |
|---|---|---|---|
| Order → Cart | GET/DELETE `/api/v1/carts/me` | `OrdersService` gọi với identity header | `orders/orders.service.ts:576`, `:591`; `cart/cart.controller.ts` |
| Order → Inventory | POST `/api/v1/internal/inventory/reserve`, `/release`, `/commit` | helper HTTP của `OrdersService`; receiver `InternalInventoryController` | `orders/orders.service.ts:624`, `:638`, `:650`; `inventory/internal-inventory.controller.ts` |
| Order → Payment | POST `/api/v1/payments/transactions` | helper `createCodPayment`, checkout khi COD | `orders/orders.service.ts:183`, `:662`; `payment/payment.controller.ts` |
| Order → Store | GET `/api/v1/internal/shops/:id` và `/by-seller/:sellerId` | `OrdersService` HTTP | `orders/orders.service.ts:679`, `:688`; `store/shops/shops.controller.ts` |
| Inventory → Payment | RabbitMQ `inventory.reserved` | inventory publish trong `handleOrderCreated`; payment subscribe. Đường `order.created` từ active checkout chưa thấy | `inventory/inventory.service.ts:69`, `:374`; `payment/payment.service.ts:27` |
| Payment → Notification | `payment.succeeded`, `payment.failed` | payment publish và notification subscribe; delivery/routing runtime chưa thử | `payment/payment.service.ts:154`, `notification/notification.service.ts:19` |
| Product → Inventory | `product.created` | product service publish; inventory subscribe khi RabbitMQ bật | `product/product.service.ts:291`, `inventory/inventory.service.ts:77` |
| Order → Product | GET `/api/v1/internal/products/:productId/variants/:variantId` | validateCartItems | `orders/orders.service.ts:606`, `product/product.controller.ts` |
| Cart → Product | GET internal product variant | fetch per item | `cart/cart.service.ts:281` |
| Inventory → Product/Store | HTTP lookup | controller/service validation | `inventory/inventory.service.ts:492`, `:509` |

Không có business transaction hoặc production payment nào được thực thi trong lượt audit. Guard coverage của tất cả đường vẫn thuộc A07.

## Identity và foreign key runtime

Tám PostgreSQL contexts: so sánh fingerprint (băm nội bộ, không lưu identifiers) cho thấy 8 tổ hợp endpoint cấu hình/database khác nhau; cùng fingerprint role name và cùng tuple server-address/port/database trả về qua pooler. Pooler có thể che backend và tên role/database có thể trùng giữa cluster: **không đủ để chứng minh 8 database vật lý hay logical database riêng**. Inventory metadata khác nhau chứng minh các context thấy bộ object khác, không chứng minh physical isolation. MongoDB là một context, không so sánh identity cluster. Không có cơ sở xác nhận shared database giữa các context. Số unique physical database/table: **UNVERIFIED**.

Read-only `pg_constraint` trong mỗi service context cho thấy các FK giữa table sau (schema public trừ khi nói rõ):

- auth: `auth_oauth_providers → auth_users`.
- user: `addresses → buyer_profiles`, `user_addresses → user_profiles`, `user_viewed_products → user_profiles`.
- store: `shop_categories → shops`; `neon_auth.account → user`, `invitation → organization/user`, `member → organization/user`, `session → user` (cùng schema `neon_auth`).
- inventory: `inventory_transactions → inventory_items`; cart: `cart_items → carts`.
- order: `order_events → orders`, `order_items → orders`, `shop_orders → orders`, `shop_order_items → shop_orders`.
- payment: `refunds → transactions`; notification: `notification_logs → notification_templates`.

Đây là constraint metadata theo quyền role đang dùng; không khẳng định không có FK ẩn do quyền. MongoDB không có relational FK được xác minh. Mọi cross-service ID vẫn là logical reference, không suy ra FK.

```mermaid
erDiagram
 AUTH_USERS ||--o{ AUTH_OAUTH_PROVIDERS : fk
 BUYER_PROFILES ||--o{ ADDRESSES : fk
 USER_PROFILES ||--o{ USER_ADDRESSES : fk
 USER_PROFILES ||--o{ USER_VIEWED_PRODUCTS : fk
 SHOPS ||--o{ SHOP_CATEGORIES : fk
 INVENTORY_ITEMS ||--o{ INVENTORY_TRANSACTIONS : fk
 CARTS ||--o{ CART_ITEMS : fk
 ORDERS ||--o{ ORDER_ITEMS : fk
 ORDERS ||--o{ ORDER_EVENTS : fk
 ORDERS ||--o{ SHOP_ORDERS : fk
 SHOP_ORDERS ||--o{ SHOP_ORDER_ITEMS : fk
 TRANSACTIONS ||--o{ REFUNDS : fk
 NOTIFICATION_TEMPLATES ||--o{ NOTIFICATION_LOGS : fk
```

ERD dùng cardinality conceptual; nullable/unique không được kiểm tra, nên ký hiệu one/many mô tả hướng FK chứ không xác nhận đầy đủ constraint cardinality.

## Phân loại object cần làm rõ

| Context/object | Phân loại | Evidence và giới hạn |
|---|---|---|
| auth `store_settings` | LEGACY theo ý định migration; usage hiện tại UNVERIFIED | `store-service/migrations/001_create_shops_and_store_settings.sql` mô tả copy từ auth và không drop; metadata thấy object, chưa kiểm tra ai dùng |
| user `user_addresses`, `user_profiles`, `user_viewed_products` | RUNTIME_ONLY | metadata + FK; search source service/scripts không tìm thấy entity/controller tương ứng. Không chứng minh chúng không được client ngoài dùng |
| cart `carts`, `cart_items` | LEGACY theo source | `cart/entities/cart.entity.ts`, `cart-item.entity.ts` ghi compatibility; `cart.module.ts` đăng ký `CartState`; seed `order-service/seed-test-data.ts` truy cập trực tiếp |
| order `order_items` | LEGACY theo migration | `order-service/migrations/001_create_shop_orders_and_shop_order_items.sql` mô tả table cũ; runtime FK tới orders; truy cập ngoài chưa biết |
| store `neon_auth.*` | UNVERIFIED | tên schema/metadata tương thích external auth nhưng không đủ chứng minh thực sự do platform quản lý; không kết luận EXTERNAL_MANAGED |
| `orders` hai entity | ACTIVE (nhánh `orders`), DECLARED_ONLY (nhánh `order`) | cùng `@Entity('orders')`; module graph như bảng trên |

Ngoài metadata có `sellers` được `order-service/seed-test-data.ts:65` tham chiếu để seed, không thấy trong metadata các context đã kiểm tra; đây là object tham chiếu trong script, runtime UNVERIFIED và không tính vào số thực tế.

Số lượng không đổi so với A02: 37 PostgreSQL table theo context gồm 28 public + 9 neon_auth, 6 Mongo collections; 43 cặp context-object. Số object vật lý unique UNVERIFIED. 8 PostgreSQL contexts với metadata thành công, Mongo 1 context đã `listCollections`; Redis/RabbitMQ không tính thành table.

## Kiến trúc và an ninh chưa đóng

`user-service/src/main.ts`, `app.module.ts`, `users/users.module.ts` không khai báo global guard qua `useGlobalGuards`/`APP_GUARD`; `users/users.controller.ts` không gắn guard cho admin seller profiles, fallback `x-user-id`, Compose publish port 3002. Không thực hiện request bypass, chưa xác minh firewall/deployment/khai thác. Giữ P0 pending A07. Giữ rủi ro TLS certificate và Socket.IO room auth trong A01. `scripts/phase-5e1-unified-seed.js`, `order-service/seed-all.ts` kết nối nhiều DB trực tiếp nhưng là công cụ, không chứng minh service runtime cross-DB. Migration `src/migrations/1732000000001-AddSnapshotColumnsToShopOrderItems.ts` có SQL join sang catalog trong context order; chưa chạy, chưa chứng minh đối tượng catalog tồn tại tại DB đó.

## Giới hạn finalization

Chưa có bảo đảm liệt kê toàn bộ dynamic SQL/ODMs bên ngoài các mẫu tìm kiếm, mọi module transitive hoặc event phụ thuộc configuration; chưa kiểm tra giao dịch, quyền và môi trường production. Khả năng sử dụng A03 làm việc độc lập: có thể bắt đầu, nhưng trạng thái A01/A02 giữ PARTIAL nếu đòi coverage tuyệt đối theo completion criteria.

## Bổ sung coverage graph

`01_SYSTEM_OVERVIEW.md` đã liệt kê module/controller files reachable từ mỗi `src/main.ts` qua static import, cùng files không reachable. Phương pháp này bao gồm import type và chỉ là upper bound; các entry scripts và dynamic imports không thể kết luận từ graph. Tìm source cho 81 file ứng viên persistence, bao gồm seed, migration và metadata; không thực thi các file này.

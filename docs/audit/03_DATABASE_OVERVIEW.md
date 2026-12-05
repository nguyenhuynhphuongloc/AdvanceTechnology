# A02 — Database overview AS-IS

Ngày: 05/12/2026. Trạng thái **PARTIAL**: đã kiểm tra các entity được phát hiện, module đăng ký chính và tên runtime, đã rà SQL, script và metadata foreign key theo mẫu, nhưng chưa chứng minh coverage tuyệt đối của mọi dynamic SQL và persistence ngoài source; không kết luận inventory persistence đã đầy đủ. Không chạy migration, seed hoặc ghi dữ liệu.

## Phương pháp và số lượng

Dùng `docker compose exec -T <service> node` với driver đã cài và env hiện hành; PostgreSQL chạy SELECT `information_schema.tables` chỉ lấy schema/tên base table; MongoDB `listCollections({},{nameOnly:true})`. Không đọc bản ghi. Đã kết nối **8 PostgreSQL service contexts** và **1 MongoDB context**; đây là 9 configured connections, không khẳng định 9 database vật lý độc lập. PostgreSQL: **37 base table quan sát theo connection** gồm 28 `public` và 9 `neon_auth`; MongoDB: **6 collection**. Đây là số cặp connection/schema/name; `store_settings` xuất hiện trong hai context nên không được khẳng định 37 đối tượng vật lý duy nhất. Quyền kết nối có thể giới hạn metadata nhìn thấy. Redis và RabbitMQ có volume persisted nhưng không đưa key/queue thành business table.

Status: **RUNTIME_VERIFIED** = metadata name quan sát được; **STATIC_VERIFIED** = entity/migration/source; không có status nào chứng minh API hay business flow hoạt động. Không suy luận Neon Auth được app sử dụng chỉ vì schema tồn tại.

## Inventory

Tên DB là nhãn theo service, không tiết lộ tên DB thực hoặc kết nối. `public`/`neon_auth` là schema PostgreSQL, Mongo dùng `—`. Dấu `?` là quan hệ chưa xác minh. Quan hệ logical cross-service không phải FK đã chứng minh.

| Database | Schema | Service owner theo source | Bảng / collection | Mục đích / quan hệ mức domain | Evidence | Verification |
|---|---|---|---|---|---|---|
| auth | public | authentication | auth_users | danh tính và tài khoản; liên quan logic profile | `authentication-service/src/auth/entities/auth-user.entity.ts` | STATIC + RUNTIME_VERIFIED |
| auth | public | authentication | auth_oauth_providers | danh tính OAuth; liên quan auth user | `authentication-service/src/auth/entities/auth-oauth-provider.entity.ts` | STATIC + RUNTIME_VERIFIED |
| auth | public | chưa rõ | store_settings | metadata trùng tên bảng của store; ownership ở auth DB chưa rõ | runtime metadata; `store-service/src/store-settings/entities/store-settings.entity.ts` | RUNTIME_VERIFIED; ownership UNVERIFIED |
| user | public | user | buyer_profiles | hồ sơ buyer, liên quan addresses | `user-service/src/users/entities/buyer-profile.entity.ts` | STATIC + RUNTIME_VERIFIED |
| user | public | user | seller_profiles | hồ sơ seller; liên kết logic shop | `user-service/src/users/entities/seller-profile.entity.ts` | STATIC + RUNTIME_VERIFIED |
| user | public | user | addresses | địa chỉ buyer, relation tới buyer_profiles | `user-service/src/users/entities/address.entity.ts` | STATIC + RUNTIME_VERIFIED |
| user | public | chưa rõ | user_addresses | tên gợi ý địa chỉ; mục đích và quan hệ chưa chứng minh | runtime metadata | RUNTIME_VERIFIED; ownership UNVERIFIED |
| user | public | chưa rõ | user_profiles | tên gợi ý profile; mục đích chưa chứng minh | runtime metadata | RUNTIME_VERIFIED; ownership UNVERIFIED |
| user | public | chưa rõ | user_viewed_products | tên gợi ý lịch sử xem; mục đích chưa chứng minh | runtime metadata | RUNTIME_VERIFIED; ownership UNVERIFIED |
| store | public | store | shops | shop, seller ownership logic; shop_categories | `store-service/src/shops/entities/shop.entity.ts`, `migrations/001_create_shops_and_store_settings.sql` | STATIC + RUNTIME_VERIFIED |
| store | public | store | shop_categories | danh mục theo shop, relation tới shops | `store-service/src/shops/entities/shop-category.entity.ts`, `migrations/002_create_shop_categories.sql` | STATIC + RUNTIME_VERIFIED |
| store | public | store | store_settings | cấu hình cửa hàng/nền tảng | `store-service/src/store-settings/entities/store-settings.entity.ts`, `migrations/001_create_shops_and_store_settings.sql` | STATIC + RUNTIME_VERIFIED |
| store | neon_auth | chưa rõ | account | đối tượng managed auth; quan hệ thực tế chưa kiểm tra | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | invitation | lời mời trong managed auth theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | jwks | key set theo tên; không đọc nội dung | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | member | thành viên theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | organization | tổ chức theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | project_config | cấu hình auth theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | session | phiên theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | user | tài khoản theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| store | neon_auth | chưa rõ | verification | xác minh theo tên | runtime metadata | RUNTIME_VERIFIED; app usage UNVERIFIED |
| product | — | product | products | catalog product; liên kết logic category, shop, seller | `product-service/src/product/entities/product.entity.ts` | STATIC + RUNTIME_VERIFIED |
| product | — | product | categories | danh mục catalog | `product-service/src/product/entities/category.entity.ts` | STATIC + RUNTIME_VERIFIED |
| product | — | product | collections | bộ sưu tập catalog | `product-service/src/product/entities/collection.entity.ts` | STATIC + RUNTIME_VERIFIED |
| product | — | product | product_variants | biến thể sản phẩm, liên kết logic product | `product-service/src/product/entities/product-variant.entity.ts` | STATIC + RUNTIME_VERIFIED |
| product | — | product | product_images | ảnh sản phẩm, liên kết logic product | `product-service/src/product/entities/product-image.entity.ts` | STATIC + RUNTIME_VERIFIED |
| product | — | product | product_related | sản phẩm liên quan, quan hệ logic product | `product-service/src/product/entities/product-related.entity.ts` | STATIC + RUNTIME_VERIFIED |
| inventory | public | inventory | branches | branch tồn kho | `inventory-service/src/branch/entities/branch.entity.ts` | STATIC + RUNTIME_VERIFIED |
| inventory | public | inventory | inventory_items | tồn kho theo biến thể/shop | `inventory-service/src/inventory/entities/inventory-item.entity.ts` | STATIC + RUNTIME_VERIFIED |
| inventory | public | inventory | inventory_transactions | lịch sử giao dịch tồn kho | `inventory-service/src/inventory/entities/inventory-transaction.entity.ts` | STATIC + RUNTIME_VERIFIED |
| cart | public | cart | cart_state | snapshot trạng thái cart | `cart-service/src/cart/entities/cart-state.entity.ts`, `cart.module.ts` | STATIC + RUNTIME_VERIFIED |
| cart | public | cart, đăng ký runtime chưa thấy | carts | cart entity khai báo; CartModule chỉ đăng ký CartState | `cart-service/src/cart/entities/cart.entity.ts`, `cart.module.ts` | STATIC + RUNTIME_VERIFIED; usage UNVERIFIED |
| cart | public | cart, đăng ký runtime chưa thấy | cart_items | cart item entity khai báo; CartModule chỉ đăng ký CartState | `cart-service/src/cart/entities/cart-item.entity.ts`, `cart.module.ts` | STATIC + RUNTIME_VERIFIED; usage UNVERIFIED |
| order | public | order | orders | đơn buyer; chứa nhiều shop orders | `order-service/src/orders/entities/order.entity.ts` | STATIC + RUNTIME_VERIFIED |
| order | public | order | shop_orders | đơn tách theo shop; relation orders | `order-service/src/orders/entities/shop-order.entity.ts`, `migrations/001_create_shop_orders_and_shop_order_items.sql` | STATIC + RUNTIME_VERIFIED |
| order | public | order | shop_order_items | item theo shop order | `order-service/src/orders/entities/shop-order-item.entity.ts`, migration 001 | STATIC + RUNTIME_VERIFIED |
| order | public | order | order_events | event log của order | `order-service/src/orders/entities/order-event.entity.ts` | STATIC + RUNTIME_VERIFIED |
| order | public | chưa rõ | order_items | tên gợi ý order item; module hiện hành đăng ký shop_order_items | runtime metadata; `orders/orders.module.ts` | RUNTIME_VERIFIED; usage UNVERIFIED |
| payment | public | payment | transactions | giao dịch payment; logical order | `payment-service/src/payment/entities/payment-transaction.entity.ts` | STATIC + RUNTIME_VERIFIED |
| payment | public | payment | refunds | refund entity; quan hệ nghiệp vụ chưa xác minh | `payment-service/src/payment/entities/refund.entity.ts` | STATIC + RUNTIME_VERIFIED |
| notification | public | notification | notification_logs | log thông báo | `notification-service/src/notification/entities/notification-log.entity.ts` | STATIC + RUNTIME_VERIFIED |
| notification | public | notification | notification_templates | template thông báo | `notification-service/src/notification/entities/notification-template.entity.ts` | STATIC + RUNTIME_VERIFIED |
| notification | public | notification | notification_event_logs | event log thông báo | `notification-service/src/notification/entities/notification-event-log.entity.ts` | STATIC + RUNTIME_VERIFIED |

## Quan hệ và ownership

Relation TypeORM khai báo: buyer_profile 1—N address; shop 1—N shop_category; order 1—N shop_order; shop_order 1—N shop_order_item. Bằng chứng `user-service/src/users/entities/address.entity.ts`, `store-service/src/shops/entities/shop-category.entity.ts`, `order-service/src/orders/entities/shop-order.entity.ts`, `shop-order-item.entity.ts`. Decorator cho thấy ý định quan hệ; **foreign key runtime đã được kiểm tra chỉ đọc, chi tiết trong `A01_A02_FINALIZATION.md`**. Chưa tìm thấy bằng chứng đủ để khẳng định many-to-many hoặc one-to-one toàn hệ thống.

```mermaid
erDiagram
 BUYER_PROFILE ||--o{ ADDRESS : has
 SHOP ||--o{ SHOP_CATEGORY : has
 ORDER ||--o{ SHOP_ORDER : has
 SHOP_ORDER ||--o{ SHOP_ORDER_ITEM : contains
```

```mermaid
erDiagram
 AUTH_USER ||--o| BUYER_PROFILE : "liên hệ logic chưa xác minh đầy đủ"
 AUTH_USER ||--o| SELLER_PROFILE : "liên hệ logic chưa xác minh đầy đủ"
 SELLER_PROFILE ||--o{ SHOP : "ownership logic"
 SHOP ||--o{ PRODUCT : "ownership logic"
 ORDER ||--o{ SHOP_ORDER : "relation source"
 SHOP_ORDER ||--o{ SHOP_ORDER_ITEM : "relation source"
 PRODUCT ||--o{ PRODUCT_VARIANT : "tham chiếu logic"
```

Sơ đồ tổng quan là conceptual references, không phải chứng cứ FK hay cardinality runtime. Các kết nối qua service nằm ở HTTP theo A01; chưa rà hết script direct DB. Trường thể hiện seller/shop trong model không chứng minh isolation hoặc authorization.

## Chênh lệch và giới hạn

- Hai entity `orders` tồn tại trong `order-service/src/order/entities/order.entity.ts` và `src/orders/entities/order.entity.ts`; AppModule chỉ import `OrdersModule` trong `src/orders`. Không xóa hoặc suy diễn legacy vô dụng.
- `carts`, `cart_items`, `order_items`, auth-context `store_settings` và các `user_*` ngoài entity chính cần truy vết runtime trước khi coi là orphan.
- 9 bảng `neon_auth` có trong store connection nhưng không thấy bằng chứng app dùng Neon Auth trong source đã đọc.
- Không kiểm tra cột, index, quyền ghi hoặc row; các FK đọc qua pg_constraint được liệt kê tại `A01_A02_FINALIZATION.md`. Không khẳng định missing entity business khi chưa rà hết SQL/script. Không kiểm tra nguồn dữ liệu bên ngoài DB hoặc cross-service DB access trong toàn bộ script.


## Bổ sung finalization

`A01_A02_FINALIZATION.md` ghi kết quả phân loại object, các FK thực tế và kiểm tra ẩn danh identity của 8 context. `carts`, `cart_items` là LEGACY theo chú thích entity; `order_items` LEGACY theo migration; auth `store_settings` LEGACY theo ý định migration nhưng usage chưa xác minh; ba `user_*` là RUNTIME_ONLY; `neon_auth.*` UNVERIFIED về ownership. Duplicate orders entity: nhánh `orders` ACTIVE theo module graph, nhánh `order` DECLARED_ONLY tại entry Compose. Các phân loại này bổ sung cột ownership/usage trong bảng ở trên, không thay đổi danh sách object.

`pg_constraint` xác nhận foreign key `auth_oauth_providers → auth_users`, `addresses → buyer_profiles`, `user_addresses → user_profiles`, `user_viewed_products → user_profiles`, `shop_categories → shops`, `inventory_transactions → inventory_items`, `cart_items → carts`, `order_events → orders`, `order_items → orders`, `shop_orders → orders`, `shop_order_items → shop_orders`, `refunds → transactions`, `notification_logs → notification_templates`, cùng các FK nội bộ neon_auth. Không khẳng định đây là toàn bộ FK có thể tồn tại ngoài quyền quan sát.


### Đối tượng chỉ được script tham chiếu

| Context | Schema | Tên | Mục đích | Evidence | Status |
|---|---|---|---|---|---|
| user theo `seed-test-data.ts` | chưa xác định | sellers | seed seller; model/ownership hiện hành chưa chứng minh | `microservices/order-service/seed-test-data.ts:65` | DECLARED_ONLY qua script; không thấy trong metadata context đã kiểm tra, runtime UNVERIFIED |

Dò `CREATE TABLE`, `CREATE VIEW`, `CREATE SCHEMA`, `createCollection`, `@Schema`, `new Schema` trong source/scripts tìm thấy các migration đã liệt kê và `scripts/ensure-product-atlas-schema.js` tạo collection theo danh sách runtime; `seed-all.ts` tạo `auth_users`, `shops` khi được chạy riêng. Đây không xác nhận các script được chạy. Source audit tìm được 81 file có các mẫu truy cập/persistence; danh sách chỉ là ứng viên vì có false positive và không bảo đảm tìm SQL được sinh động.

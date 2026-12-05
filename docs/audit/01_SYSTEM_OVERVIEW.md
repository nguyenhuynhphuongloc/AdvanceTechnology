# A01 — Kiến trúc hệ thống AS-IS

Ngày kiểm tra: 05/12/2026. Trạng thái: **PARTIAL** — đã kiểm tra entry point của 10/10 backend/gateway trong Compose nhưng chưa kiểm tra đầy đủ mọi public/internal API và dependencies của từng module. `STATIC_VERIFIED` là bằng chứng source; `RUNTIME_VERIFIED` chỉ là bằng chứng container/metadata đã đọc, không chứng minh nghiệp vụ thành công. Đây là workspace đang có thay đổi chưa commit.

## Repository và runtime

- `my-app/`: Next.js App Router, React, TypeScript; `app/marketplace`, `app/seller`, `app/admin` là ba route group trong cùng app. `app/layout.tsx`, từng `layout.tsx`, `lib/marketplace`, `lib/seller`, `lib/admin`, `middleware.ts` là entry, layout, API client và bảo vệ route. Seller dùng auth context/localStorage, Admin dùng cookie/session gate, Marketplace có client riêng; không phải một cơ chế auth frontend duy nhất.
- `docs/Marketplace_UI/src`, `docs/Seller_UI`, `docs/Admin_UI`: source bundle tham chiếu Figma, không nằm trong stack Compose. `microservices/api-tests` là test project, không phải service Compose. Các script trong `scripts/`, `microservices/*/seed*` là công cụ, không tự xem là runtime.
- `microservices/`: NestJS/TypeScript, TypeORM; `docker-compose.yml` là topology local, `.env` root và `.env` từng service cấu hình runtime. Dockerfile Node 22; `docker-compose.n8n.yml` là stack riêng. `docs/` có tài liệu và bản thiết kế; source mới là bằng chứng.
- JWT/Passport tại `authentication-service/src/auth/auth.module.ts` và gateway guards; PostgreSQL cho 8 service, MongoDB Atlas qua TypeORM cho product; sql.js dùng trong test; RabbitMQ/amqplib, Redis/ioredis, Stripe, Cloudinary, Socket.IO. `.github/workflows/node.js.yml` chạy npm tại root, không chứng minh CI của từng app.
- Các migration SQL tại `store-service/migrations/`, `order-service/migrations/`; seed trong `scripts/phase-5e1-unified-seed.js`, `order-service/seed*.ts`, `product-service/seed.js`. Không chạy migration/seed trong audit.

## Service inventory

Các nhóm API dưới đây là nhóm controller đã thấy, không phải khẳng định mọi endpoint đã runtime-verified. DB chỉ là ownership theo cấu hình. Các module/flow chưa đọc sâu được ghi UNVERIFIED.

| Service | Trách nhiệm và module | DB | Giao tiếp, phụ thuộc | Status / evidence |
|---|---|---|---|---|
| api-gateway | AuthModule, RoutesModule; proxy public, customer, seller, admin, internal theo route | không thấy DB riêng | HTTP/fetch; JWT/role guards; gọi 9 service; AI route cấu hình nhưng Compose không có AI service | STATIC_VERIFIED: `api-gateway/src/app.module.ts`, `modules/routes/v1/routes.controller.ts`, `modules/proxy/proxy.service.ts` |
| authentication-service | AuthModule, AuthController, AdminAuthController, AdminUsersController; user và token | PostgreSQL | HTTP JWT/Passport | STATIC_VERIFIED: `authentication-service/src/auth/auth.module.ts`, `auth.controller.ts` |
| user-service | UsersModule: buyer, address, seller profile, admin seller profile | PostgreSQL | HTTP; đọc user identity từ request/header | STATIC_VERIFIED: `user-service/src/users/users.module.ts`, `users.controller.ts` |
| store-service | ShopsModule, StoreSettingsModule; shop, seller/admin/internal shop, category | PostgreSQL | HTTP | STATIC_VERIFIED: `store-service/src/app.module.ts`, `shops/shops.module.ts` |
| product-service | ProductModule; products, categories, moderation, seller, internal, Cloudinary | MongoDB | HTTP tới store trong service khi cấu hình; Redis; MessagingModule publish `product.created`; Cloudinary | STATIC_VERIFIED: `product-service/src/product/product.module.ts`, `product.service.ts` |
| inventory-service | InventoryModule, BranchModule; seller/admin/internal inventory | PostgreSQL | Redis, RabbitMQ; HTTP product/store. Subscribe `order.created`, `product.created`, `payment.failed`, `payment.succeeded`, `order.cancelled`; publish `inventory.reserved`, `inventory.reservation_failed` | STATIC_VERIFIED: `inventory-service/src/inventory/inventory.module.ts`, `inventory.service.ts` |
| cart-service | CartModule: customer/admin/internal cart | PostgreSQL cart_state, Redis | HTTP product; Redis | STATIC_VERIFIED: `cart-service/src/cart/cart.module.ts`, `cart.service.ts` |
| order-service | OrdersModule: checkout, buyer/seller/admin order và shop order | PostgreSQL | HTTP tới cart, inventory, payment, store, product; module đang import không có RabbitMQ | STATIC_VERIFIED: `order-service/src/app.module.ts`, `orders/orders.module.ts`, `orders/orders.service.ts` |
| payment-service | PaymentModule: transactions, payment intent, refund entity | PostgreSQL | Stripe, RabbitMQ; consume `inventory.reserved`, publish `payment.succeeded`/`payment.failed` | STATIC_VERIFIED: `payment-service/src/payment/payment.module.ts`, `payment.service.ts` |
| notification-service | NotificationModule: log, template, event log và Socket.IO | PostgreSQL | RabbitMQ consume payment success/fail và inventory failure; Socket.IO namespace notifications | STATIC_VERIFIED: `notification-service/src/notification/notification.module.ts`, `notification.service.ts`, `notification.gateway.ts` |

## Giao tiếp và sơ đồ

Các đường dưới đây mô tả cấu hình/source, không xác nhận mọi request thực thi thành công. Redis/RabbitMQ là process riêng; Cloudinary/Stripe là phụ thuộc ngoài, không phải database local.

```mermaid
flowchart LR
 C[Customer] --> UI[Next.js my-app]
 S[Seller] --> UI
 A[Admin] --> UI
 UI --> G[API Gateway]
 G --> B[Backend services]
 B --> PG[(PostgreSQL)]
 B --> MG[(MongoDB Atlas)]
 B --> EXT[Stripe / Cloudinary]
```

```mermaid
flowchart LR
 UI[Next.js :3009] --> G[Gateway :3000]
 G --> AU[Auth :3008] & U[User :3002] & ST[Store :3012] & P[Product :3001] & I[Inventory :3006] & C[Cart :3007] & O[Order :3004] & PAY[Payment :3003] & N[Notification :3005]
 AU & U & ST & I & C & O & PAY & N --> PG[(PostgreSQL theo service)]
 P --> MG[(MongoDB)]
 P & I & C --> R[(Redis)]
 I & PAY & N --> MQ[RabbitMQ]
 P --> CL[Cloudinary]
 PAY --> STR[Stripe]
```

```mermaid
flowchart LR
 O[OrdersModule] --> C[Cart]
 O --> I[Inventory]
 O --> P[Product]
 O --> S[Store]
 O --> PAY[Payment]
 C --> P
 I --> P
 I --> S
 P --> S
```

Dependencies: `orders/orders.service.ts:88`, `:576`, `:606`, `:624`, `:679`; `cart/cart.service.ts:281`; `inventory/inventory.service.ts:492`; `product/product.service.ts:1170`. Không suy ra edge từ biến URL đơn lẻ nếu chưa xác minh lời gọi.

## Quan sát

1. **P0 chưa đóng:** user-service `users.controller.ts` lấy `x-user-id` fallback và admin controller không khai báo guard; `user-service/src/app.module.ts`, `users.module.ts`, `main.ts` không khai báo global guard; chưa thử truy cập trực tiếp port 3002 hoặc xác minh firewall. `docker-compose.yml` publish port; đây là rủi ro ranh giới tin cậy, không khẳng định internet exposure.
2. **Hai module order:** `src/app.module.ts` import `OrdersModule` (`src/orders`), trong khi event publisher/consumer nằm `src/order/order.service.ts` và `src/order/order.module.ts`, không thấy import trong AppModule. Vì vậy không được vẽ event từ legacy module như event runtime của checkout hiện tại. Runtime event chain UNVERIFIED.
3. TLS: `product-service/src/app.module.ts` bật `tlsAllowInvalidCertificates` và `tlsAllowInvalidHostnames` khi DB_SSL true; nhiều PostgreSQL app module dùng `rejectUnauthorized: false`. Đây là cấu hình tắt kiểm tra chứng chỉ, không chứng minh sự cố đã xảy ra.
4. `AI_AGENT_SERVICE_URL` được gateway cấu hình route nhưng không thấy service tương ứng trong Compose; hoạt động UNVERIFIED.
5. `store-service/Dockerfile` không build nhưng Compose chạy `start:prod`; startup phụ thuộc `dist` có sẵn trong bind mount. Không suy ra image sạch hoạt động.
6. CI root dùng `npm run build --if-present` và `npm test`, trong khi root `package.json` không có hai script; `.github/workflows/node.js.yml`, `package.json`.
7. `notification.gateway.ts` cho client join room bằng order ID; authorization room và tính riêng tư cần audit A07, chưa kết luận khai thác.

Chưa xác nhận toàn bộ module, event publisher, route guard, deployment ngoài Compose, cycle thực thi, shared DB access của script và mọi integrations. Không thay đổi application code.


## A01 finalization — danh mục API group và module source

Danh mục module bên dưới là file tìm thấy, **không đồng nghĩa tất cả được đăng ký**; trạng thái module order được xác minh riêng bên dưới. Route group là `@Controller` trong source, root controller không có path tường minh. Bằng chứng mỗi file controller có thể tìm theo `rg @Controller microservices/<service>/src`.

| Service | Controller group | Module files phát hiện |
|---|---|---|
| api-gateway | `api/v1/auth`, `api/v1/auth`, `api/v1/users`, `api/v1/seller/me/profile`, `api/v1/seller/shop`, `api/v1/shops`, `api/v1/products`, `api/v1/categories`, `api/v1/admin/products`, `api/v1/admin/categories`, `api/v1/admin/orders`, `api/v1/orders`, `api/v1/carts`, `api/v1/inventory`, `api/v1/admin/inventory`, `api/v1/admin/branches`, `api/v1/admin/users`, `api/v1/admin/seller-profiles`, `api/v1/payments`, `api/v1/admin/payments`, `api/v1/notifications`, `api/v1/admin/notifications`, `api/v1/admin/carts`, `api/v1/admin/store-settings`, `api/v1/store-settings`, `api/v1/admin/shops`, `api/v1/seller/products`, `api/v1/admin/products/moderation`, `api/v1/shops/:slug/products`, `api/v1/seller/inventory`, `api/v1/seller/categories`, `api/v1/seller/orders`, `api/v1/admin/shop-orders`, `api/v1/ai` | `microservices/api-gateway/src/app.module.ts`, `microservices/api-gateway/src/config/config.module.ts`, `microservices/api-gateway/src/modules/auth/auth.module.ts`, `microservices/api-gateway/src/modules/proxy/proxy.module.ts`, `microservices/api-gateway/src/modules/routes/routes.module.ts` |
| authentication-service | `api/v1/admin/users`, `api/v1/auth`, `api/v1/auth/admin` | `microservices/authentication-service/src/app.module.ts`, `microservices/authentication-service/src/auth/auth.module.ts`, `microservices/authentication-service/src/config/app-config.module.ts` |
| user-service | `api/v1/users`, `api/v1/seller`, `api/v1/admin/seller-profiles` | `microservices/user-service/src/app.module.ts`, `microservices/user-service/src/users/users.module.ts` |
| store-service | `api/v1/seller/categories`, `api/v1/shops`, `api/v1/seller/shop`, `api/v1/admin/shops`, `api/v1/internal/shops`, `api/v1/store-settings`, `api/v1/admin/store-settings` | `microservices/store-service/src/app.module.ts`, `microservices/store-service/src/config/app-config.module.ts`, `microservices/store-service/src/shops/shops.module.ts`, `microservices/store-service/src/store-settings/store-settings.module.ts` |
| product-service | `api/v1/products`, `api/v1/categories`, `api/v1/admin/categories`, `api/v1/admin/products`, `api/v1/seller/products`, `api/v1/shops/:slug/products`, `api/v1/internal/products`, `api/v1/admin/products/moderation` | `microservices/product-service/src/app.module.ts`, `microservices/product-service/src/cloudinary/cloudinary.module.ts`, `microservices/product-service/src/config/app-config.module.ts`, `microservices/product-service/src/messaging/messaging.module.ts`, `microservices/product-service/src/product/product.module.ts`, `microservices/product-service/src/redis/redis.module.ts` |
| inventory-service | `api/v1/branches`, `api/v1/admin/branches`, `api/v1/internal/inventory`, `api/v1/inventory`, `api/v1/admin/inventory`, `api/v1/seller/inventory` | `microservices/inventory-service/src/app.module.ts`, `microservices/inventory-service/src/branch/branch.module.ts`, `microservices/inventory-service/src/config/app-config.module.ts`, `microservices/inventory-service/src/inventory/inventory.module.ts`, `microservices/inventory-service/src/messaging/rabbitmq.module.ts`, `microservices/inventory-service/src/redis/redis.module.ts` |
| cart-service | `api/v1/carts`, `api/v1/admin/carts`, `api/v1/internal/carts` | `microservices/cart-service/src/app.module.ts`, `microservices/cart-service/src/cart/cart.module.ts`, `microservices/cart-service/src/config/app-config.module.ts`, `microservices/cart-service/src/redis/redis.module.ts` |
| order-service | `api/v1/orders`, `api/v1/admin/orders`, `api/v1/orders`, `api/v1/seller/orders`, `api/v1/admin/orders`, `api/v1/admin/shop-orders` | `microservices/order-service/src/app.module.ts`, `microservices/order-service/src/config/app-config.module.ts`, `microservices/order-service/src/messaging/rabbitmq.module.ts`, `microservices/order-service/src/order/order.module.ts`, `microservices/order-service/src/orders/orders.module.ts` |
| payment-service | `api/v1/payments`, `api/v1/admin/payments` | `microservices/payment-service/src/app.module.ts`, `microservices/payment-service/src/config/app-config.module.ts`, `microservices/payment-service/src/messaging/rabbitmq.module.ts`, `microservices/payment-service/src/payment/payment.module.ts` |
| notification-service | `api/v1/notifications`, `api/v1/admin/notifications` | `microservices/notification-service/src/app.module.ts`, `microservices/notification-service/src/config/app-config.module.ts`, `microservices/notification-service/src/messaging/rabbitmq.module.ts`, `microservices/notification-service/src/notification/notification.module.ts` |


Chi tiết cập nhật về module graph `order`/`orders`, HTTP endpoints và RabbitMQ reachability nằm tại `A01_A02_FINALIZATION.md`; source module files trong bảng không tự chứng minh module được import.


## Module graph theo static imports của từng runtime

Đường đi xuất phát từ `src/main.ts`, theo mọi import/export tương đối có thể resolve trong source TypeScript; đây là upper bound dependency graph, không thay thế Nest DI runtime. Cần phân biệt tên file reachable và registered controllers. `unreachable` chỉ trong graph này, không khẳng định unused toàn repo.

### api-gateway

- Reachable module files: `app.module.ts`, `config/config.module.ts`, `modules/auth/auth.module.ts`, `modules/proxy/proxy.module.ts`, `modules/routes/routes.module.ts`.
- Reachable controller files: `modules/routes/v1/routes.controller.ts`.
- Module/controller không reachable từ main theo static import: `app.controller.ts`, `modules/routes/v1/auth.controller.ts`.

### authentication-service

- Reachable module files: `app.module.ts`, `auth/auth.module.ts`, `config/app-config.module.ts`.
- Reachable controller files: `app.controller.ts`, `auth/admin-users.controller.ts`, `auth/auth.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### user-service

- Reachable module files: `app.module.ts`, `users/users.module.ts`.
- Reachable controller files: `app.controller.ts`, `users/users.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### store-service

- Reachable module files: `app.module.ts`, `config/app-config.module.ts`, `shops/shops.module.ts`, `store-settings/store-settings.module.ts`.
- Reachable controller files: `shops/shops-category.controller.ts`, `shops/shops.controller.ts`, `store-settings/store-settings.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### product-service

- Reachable module files: `app.module.ts`, `cloudinary/cloudinary.module.ts`, `config/app-config.module.ts`, `messaging/messaging.module.ts`, `product/product.module.ts`, `redis/redis.module.ts`.
- Reachable controller files: `app.controller.ts`, `product/product.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### inventory-service

- Reachable module files: `app.module.ts`, `branch/branch.module.ts`, `config/app-config.module.ts`, `inventory/inventory.module.ts`, `messaging/rabbitmq.module.ts`, `redis/redis.module.ts`.
- Reachable controller files: `app.controller.ts`, `branch/branch.controller.ts`, `inventory/internal-inventory.controller.ts`, `inventory/inventory.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### cart-service

- Reachable module files: `app.module.ts`, `cart/cart.module.ts`, `config/app-config.module.ts`, `redis/redis.module.ts`.
- Reachable controller files: `app.controller.ts`, `cart/cart.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### order-service

- Reachable module files: `app.module.ts`, `config/app-config.module.ts`, `orders/orders.module.ts`.
- Reachable controller files: `app.controller.ts`, `orders/orders.controller.ts`.
- Module/controller không reachable từ main theo static import: `messaging/rabbitmq.module.ts`, `order/order.module.ts`, `order/order.controller.ts`.

### payment-service

- Reachable module files: `app.module.ts`, `config/app-config.module.ts`, `messaging/rabbitmq.module.ts`, `payment/payment.module.ts`.
- Reachable controller files: `app.controller.ts`, `payment/payment.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.

### notification-service

- Reachable module files: `app.module.ts`, `config/app-config.module.ts`, `messaging/rabbitmq.module.ts`, `notification/notification.module.ts`.
- Reachable controller files: `app.controller.ts`, `notification/notification.controller.ts`.
- Module/controller không reachable từ main theo static import: không thấy.


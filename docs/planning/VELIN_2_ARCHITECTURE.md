# VELIN 2.0: Kiến trúc mục tiêu

Velin là marketplace độc lập, powered by Mercur và Medusa. Giao diện, thương hiệu, tích hợp và phần mở rộng riêng thuộc dự án Velin, tuân theo license bên thứ ba. Các UI Customer, Seller và Admin hiện tại tiếp tục là giao diện sản phẩm. Backend mới là một ứng dụng riêng, dùng package upstream thay vì fork monorepo.

```mermaid
flowchart LR
  C[Velin Customer UI] --> A[Integration layer M02]
  S[Velin Seller UI] --> A
  D[Velin Admin UI] --> A
  A --> M[Mercur / Medusa APIs]
  M --> P[(Commerce PostgreSQL)]
  M --> R[(Commerce Redis)]
  M --> X[Velin extensions / providers]
  L[Legacy services] --> O[(Legacy databases)]
```

Mỗi aggregate commerce có một owner duy nhất. Trước cutover, legacy tiếp tục là owner của dữ liệu hiện tại; Commerce DB mới chỉ chứa dữ liệu thử nghiệm. Không dual-write. Thay đổi route theo từng miền sau kiểm thử; không nối migration vào database cũ. Thanh toán/vận chuyển thật cần provider và kiểm thử riêng.

`product-service` legacy sử dụng MongoDB Atlas và tiếp tục sở hữu dữ liệu product legacy trong giai đoạn chuyển tiếp. MongoDB này độc lập với PostgreSQL của Mercur, không được migration hay seed của commerce kết nối tới. Ngày 09/12/2026, ping chỉ đọc từ product-service thành công; chưa đối chiếu hay di chuyển bản ghi.

Đích M10 là một PostgreSQL cloud cho commerce, ưu tiên Neon; PostgreSQL local chỉ dành cho phát triển. `DATABASE_SSL=false` chỉ đặt trong Compose local. Khi chuyển cloud phải xác minh TLS, pooling và kết nối migration trực tiếp theo provider; chưa thực hiện migration hay hợp nhất dữ liệu.

## Mô hình khái niệm

| Entity / aggregate | Trách nhiệm | Owner | Quan hệ chính |
|---|---|---|---|
| Seller, member | Người bán và thành viên | Mercur | Seller có members, offers, orders |
| Customer | Người mua | Medusa | Customer có cart, orders |
| Product, variant | Danh mục, biến thể | Medusa / Mercur | Product có variants, attributes và offers |
| Offer | Điều kiện bán của seller | Mercur | Seller + product/variant |
| Product change / moderation | Đề xuất và duyệt | Mercur | Seller, product, admin |
| Inventory / location | Tồn theo vị trí | Medusa | Variant, seller/location |
| Cart | Giỏ hàng | Medusa | Customer, variants |
| Order group / order | Gom đơn / đơn seller | Mercur / Medusa | Cart, seller, payment, fulfillment |
| Payment / refund | Thanh toán / hoàn | Medusa + provider | Order, return |
| Fulfillment / return | Giao và hoàn hàng | Medusa + provider | Order, seller |
| Commission / payout | Phí sàn / chi trả | Mercur + provider | Seller, order |

```mermaid
erDiagram
 CUSTOMER ||--o{ CART : owns
 CART ||--o| ORDER_GROUP : creates
 ORDER_GROUP ||--|{ ORDER : groups
 SELLER ||--o{ MEMBER : has
 SELLER ||--o{ OFFER : publishes
 PRODUCT ||--|{ VARIANT : has
 VARIANT ||--o{ OFFER : references
 VARIANT ||--o{ INVENTORY : stocked
 SELLER ||--o{ ORDER : fulfills
 ORDER ||--o{ PAYMENT : paid_by
 ORDER ||--o{ FULFILLMENT : shipped_by
 ORDER ||--o{ RETURN : may_have
 ORDER ||--o{ COMMISSION : incurs
 SELLER ||--o{ PAYOUT : receives
```

Đây là mô hình kinh doanh khái niệm, không khẳng định bảng hoặc quan hệ vật lý. Product master/offer và biên giới sở hữu cần xác nhận bằng contract test trên bản đã cài trước khi chuyển dữ liệu.

## Legacy retirement

| Service | Phân loại dự kiến | Điều kiện |
|---|---|---|
| API gateway | RETAIN_TEMPORARILY | Giữ trong chuyển tiếp; retire sau khi route/auth mới kiểm thử |
| Authentication, User | REPLACE_WITH_MEDUSA | Mapping identity và session; kiểm tra bảo mật |
| Store | REPLACE_WITH_MERCUR | Xác nhận seller/shop mapping |
| Product | REPLACE_WITH_MERCUR | Product, offer, moderation đạt parity |
| Inventory, Cart | REPLACE_WITH_MEDUSA | Kiểm thử tồn và checkout đồng thời |
| Order | REPLACE_WITH_MERCUR | Đối soát order group / seller order |
| Payment | REPLACE_WITH_MEDUSA | Provider địa phương, reconciliation và refund đạt yêu cầu |
| Notification | RETAIN_TEMPORARILY | Quyết định provider/subscriber sau khi xác minh yêu cầu |

Không xóa service M01. Extension dự kiến dùng module, module link, workflow/hook, subscriber và provider; localization Việt Nam, thanh toán, shipping, AI và analytics chỉ làm khi cần.

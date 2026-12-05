# Ma trận khả năng Mercur v2.4.1 / Medusa 2.22.3

Bằng chứng tĩnh: source tag `v2.4.1`, commit `fd4e5a3e311fe1d39596f6b53c5e729a65ff2d4d`, và manifest starter. Có route trong source không chứng minh runtime, quyền truy cập, tính đầy đủ hay điều kiện thương mại. UNVERIFIED là chưa đủ bằng chứng; mọi chức năng cần contract test trên bản cài.

| Khả năng | Phân loại sơ bộ | Bằng chứng / việc còn lại |
|---|---|---|
| Store API, catalog, variants, cart | UNVERIFIED | Medusa dependency; cần kiểm thử API và publishable key |
| Vendor / Admin API | UNVERIFIED | Có thư mục `packages/core/src/api/vendor`, `admin`; cần runtime/auth |
| Auth customer, seller, admin | UNVERIFIED | Kiểm thử từng actor và phạm vi seller |
| Seller / members | UNVERIFIED | Routes vendor/admin sellers, members trong tag |
| Offers / product attributes | UNVERIFIED | Routes offers, product-attributes trong tag; test workflow |
| Inventory | UNVERIFIED | Có vendor/admin inventory-items; test isolation |
| Order groups, seller orders | UNVERIFIED | Có admin/order-groups và vendor/orders; test checkout |
| Commission | UNVERIFIED | Có admin/commission-rates; test tính phí |
| Payout | PROVIDER_REQUIRED | Có payout routes; chi trả thực cần provider và đối soát |
| Payment / shipping Việt Nam | PROVIDER_REQUIRED | Tích hợp nhà cung cấp phù hợp; không dùng tiền thật trong M01 |
| Product moderation | UNVERIFIED | Có admin/product-changes; kiểm thử lifecycle |
| Promotions / reviews | UNVERIFIED | Routes hiện diện; kiểm tra policy và API thực tế |
| Wishlist / messaging | UNVERIFIED | Chưa xác định tính khả dụng hoặc license |
| AI / recommendation riêng Velin | CUSTOM_REQUIRED | Chỉ triển khai nếu yêu cầu sản phẩm xác nhận |

Phân loại CORE_AVAILABLE, BLOCK_REQUIRED, ENTERPRISE_REQUIRED chỉ dùng khi đã xác minh implementation và quyền sử dụng tương ứng. Không coi documentation bản main là contract của tag v2.4.1.

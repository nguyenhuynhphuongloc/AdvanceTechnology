# Ma trận khả năng Mercur v2.4.1 / Medusa 2.22.3

Bằng chứng tĩnh: source tag `v2.4.1`, commit `fd4e5a3e311fe1d39596f6b53c5e729a65ff2d4d`, và manifest starter. Có route trong source không chứng minh runtime, quyền truy cập, tính đầy đủ hay điều kiện thương mại. UNVERIFIED là chưa đủ bằng chứng; mọi chức năng cần contract test trên bản cài.

| Khả năng | Phân loại sơ bộ | Bằng chứng / việc còn lại |
|---|---|---|
| Store API / catalog | CORE_AVAILABLE | Store products trả 200, 12 product mẫu với publishable key; chưa kiểm thử checkout |
| Variants | CORE_AVAILABLE | Admin products trả về 72 variants trong 12 products mẫu; chưa kiểm thử cập nhật variants |
| Cart | CORE_AVAILABLE | Đã thêm/sửa/xóa 2 offer seller khác nhau; cart API bị bổ sung owner guard; chọn từng item checkout chưa có |
| Vendor / Admin API | CORE_AVAILABLE | Các GET sellers/products trả 200 khi có token và 401 khi thiếu token |
| Auth seller / admin | CORE_AVAILABLE | Login actor member/user trả 200; seller khác bị chặn 403 |
| Auth customer | CORE_AVAILABLE | Đăng ký, tạo customer, đăng nhập và đọc `/store/customers/me` đã kiểm thử với dữ liệu tổng hợp |
| Seller / members | CORE_AVAILABLE | Admin sellers và vendor seller memberships trả 200 trên dữ liệu mẫu |
| Offers / product attributes | CORE_AVAILABLE | Đã thử tạo product với hai axis và sáu variant qua vendor API; descriptive attributes và chỉnh sửa cấu trúc chưa hoàn thiện |
| Product media | CORE_AVAILABLE | Upstream có vendor uploads và Medusa file providers local/S3; Commerce chưa cấu hình provider hoặc nối upload, chưa xác minh runtime |
| Inventory | CORE_AVAILABLE | Vendor inventory-items trả 200; chưa kiểm thử reservation |
| Order groups / seller orders | CORE_AVAILABLE | Checkout synthetic tạo 1 group/2 orders; customer history, seller isolation và hai fulfillment đã thử. Chưa xác minh mọi trạng thái/hoàn tiền |
| Commission | CORE_AVAILABLE | Admin commission-rates trả 200; chưa kiểm thử tính phí |
| Payout | PROVIDER_REQUIRED | Admin payouts trả 200; chi trả thực cần provider và đối soát |
| Payment / shipping Việt Nam | PROVIDER_REQUIRED | Tích hợp nhà cung cấp phù hợp; không dùng tiền thật trong M01 |
| Product moderation | CORE_AVAILABLE | Seller tạo proposed, Admin confirm thành published; product change inbox chỉ đọc, chưa kiểm thử mọi lifecycle |
| Promotions / reviews | CORE_AVAILABLE | Admin/Vendor list API trả 200, UI chỉ đọc; chưa kiểm thử tạo, áp dụng hoặc kiểm duyệt |
| Wishlist / messaging | UNVERIFIED | Chưa xác định tính khả dụng hoặc license |
| AI / recommendation riêng Velin | CUSTOM_REQUIRED | Chỉ triển khai nếu yêu cầu sản phẩm xác nhận |

CORE_AVAILABLE ở đây chỉ khẳng định API đọc tương ứng chạy trên môi trường test; không khẳng định toàn bộ workflow hoặc khả năng sản xuất. BLOCK_REQUIRED và ENTERPRISE_REQUIRED chỉ dùng khi đã xác minh implementation và quyền sử dụng. Không coi documentation bản main là contract của tag v2.4.1.

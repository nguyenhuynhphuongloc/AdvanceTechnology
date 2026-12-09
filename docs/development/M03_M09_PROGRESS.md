# M03–M09 — Checkpoint thực hiện

R01 cutover: **PARTIAL**. Compose mặc định chỉ chạy Commerce, các container legacy đã dừng, biến chuyển mode và source microservices đã theo dõi được loại bỏ; client/trang frontend legacy và regression giao dịch/admin vẫn còn. Xem `R01_MERCUR_NATIVE_CUTOVER.md`.

## M03.1 / M03.2 — Tiếp tục triển khai

Trạng thái cả hai: **PARTIAL**. Ảnh Commerce dùng volume Docker `commerce_media`, provider `@medusajs/file-local` và `COMMERCE_MEDIA_URL` (mặc định `http://localhost:19000/static`). Đây là lưu trữ local cho phát triển; chưa cấu hình provider cloud. MongoDB Atlas và Neon legacy không thay đổi.

| Item | Implementation Status | Runtime Test | Evidence | Remaining Blocker |
|---|---|---|---|---|
| A01 Local provider | PARTIAL | PASS local | Upload ảnh PNG tổng hợp, GET 200 trước và sau restart backend; volume `commerce_media` | Cloud provider chưa cấu hình/kiểm thử |
| A02 Upload | PARTIAL | PASS valid image | `my-app/app/api/commerce/vendor/upload/route.ts` dùng `/vendor/uploads`, kiểm tra file và giải mã metadata; URL trả về tải lại đúng bytes | Chưa có browser E2E và chưa kiểm thử đầy đủ lỗi upload |
| A03 Gallery | PARTIAL | PASS create/removal | Upload 2 ảnh, chọn thumbnail, tạo product proposed, gỡ một ảnh và đọc lại qua BFF; `ImageGalleryEditor.tsx`, `CreateProduct.tsx`, `EditProduct.tsx` | Đổi thứ tự bị tắt: `product-edit-update-product.ts` upstream chuẩn hóa mảng bằng `.sort()` trước so sánh; thử đảo thứ tự trả 200 nhưng thứ tự lưu không đổi. Chưa xác minh published moderation |
| A04 Shop media | PARTIAL | PASS seller API | Lưu/đọc logo và banner trên seller demo, sau đó khôi phục giá trị ban đầu; `CommerceSellerShop.tsx`, `vendor/shop/route.ts`, `CommerceShops.tsx` | Chưa kiểm thử giao diện khách hàng bằng browser |
| B01 Descriptive attributes | PARTIAL | Unit và đọc API | `DescriptiveAttributes.tsx`, `product-options.ts`, `vendor/product/route.ts`; `EditProductAttributes.tsx` và `vendor/product-attributes/route.ts` nối chỉnh sửa từng thuộc tính qua `/vendor/products/:id/attributes/batch`. Đã đọc lại product thử nghiệm, API trả `product_attribute_values` | Chưa có định nghĩa mô tả synthetic để kiểm thử tạo/sửa thực tế; chưa xác minh luồng duyệt published |
| B02 Category editing | PARTIAL | Chưa chạy | Form tạo product giữ các lựa chọn tương thích khi đổi category và yêu cầu xác nhận trước khi bỏ lựa chọn không tương thích | Chưa hỗ trợ sửa category product hiện hữu và giữ attribute liên quan |
| B03 Variant editing | PARTIAL | PASS trước đó | Tạo default và 6 variants; sửa tên variant proposed giữ ID; hồi quy default/6 variants PASS lượt này | Chưa thêm/bớt tổ hợp hiện hữu, chưa xác minh offer/order tham chiếu |
| B04 Published moderation | PARTIAL | Chưa chạy | Product-change workflow hiện có; proposed tự confirm theo upstream | Chưa thử submit/approve/reject published product bằng tài khoản admin synthetic |

Backend `bun run build` thành công sau thay đổi provider; TypeScript, Jest 2 suite/4 test và catalog-only BFF smoke thành công. Chưa chạy full backend/BFF smoke, browser E2E hay checkout trong lượt này. Các tệp chính đã sửa: `commerce-backend/medusa-config.ts`, `compose.yaml`; `my-app/app/api/commerce/vendor/{upload,product,product-change,shop}/route.ts`; `my-app/components/commerce/{ImageGalleryEditor,DescriptiveAttributes,CreateProduct,EditProduct,CommerceSellerShop,CommerceShops}.tsx`; `my-app/lib/commerce/product-options.ts` và test.

Lượt tiếp theo: thêm `my-app/app/api/commerce/vendor/product-attributes/route.ts` và `my-app/components/commerce/EditProductAttributes.tsx`, gắn vào `EditProduct.tsx` để đọc và gửi thay đổi từng attribute mô tả qua workflow upstream; API đọc product mẫu có trả `product_attribute_values`. TypeScript, Jest product-options (3 test), catalog BFF smoke và build frontend thư mục riêng thành công. Chưa có dữ liệu attribute mô tả synthetic để xác minh mutation runtime; build hoàn tất trước thay đổi nhỏ về giữ selection khi đổi category, thay đổi đó đã qua TypeScript.

## M03.1 — Product, attributes và variants: PARTIAL

- Đã nối danh mục và attribute definition hiện có của Mercur, chọn giá trị axis `multi_select`, xem trước Cartesian tối đa 100 tổ hợp và gửi product proposal qua `/vendor/products`. Không tạo bảng riêng hoặc định nghĩa attribute mới. Không chọn axis thì tạo một variant `Standard` mặc định.
- Seller đọc chi tiết qua `/vendor/products/:id`, sửa tên/mô tả qua product-change workflow, sửa tên variant qua `/vendor/products/:id/variants/:variant_id`. Không xóa hay tạo lại variant khi sửa. Với product `proposed` thử nghiệm, Mercur tự confirm thay đổi; workflow `stage-product-change.ts` cho thấy `draft`/`proposed` được auto-confirm, còn thay đổi published phụ thuộc cờ `PRODUCT_REQUEST`.
- Mã: `my-app/lib/commerce/product-options.ts`, `product-options.test.ts`, `my-app/app/api/commerce/data/[resource]/route.ts`, `vendor/product/route.ts`, `vendor/product-change/route.ts`, `my-app/components/commerce/CreateProduct.tsx`, `EditProduct.tsx`, `SellerCommerceView.tsx`, `CommerceBoundary.tsx`, trang seller new/edit và middleware.
- Runtime: tạo sản phẩm không có axis và đọc lại một default variant; tạo 2 màu × 3 size và đọc lại 6 variant; sửa product proposed và đổi tên variant proposed, giữ nguyên ID variant; catalog BFF smoke thành công. Jest 4 suite/7 test và TypeScript thành công. Build frontend thành công trong thư mục build riêng sau khi build mặc định lỗi thiếu tệp chunk; có cảnh báo lint ở trang cũ. Dữ liệu thử được ghi vào PostgreSQL Commerce local.
- Đã nối phân trang riêng cho danh sách product và lựa chọn product khi tạo offer. Runtime BFF có 21 product synthetic/mẫu: trang đầu 20, trang sau 1 và không trùng ID; kiểm tra này chưa phải browser E2E.
- Chưa hoàn tất: form tạo/sửa attribute mô tả chưa được xác minh runtime; sửa category, thêm/bớt axis hoặc tổ hợp của sản phẩm hiện hữu chưa hỗ trợ. Chưa kiểm thử thay đổi published và duyệt product-change bằng admin, variant đang có offer/order, giao diện trên browser, hoặc đầy đủ smoke đa actor. Không kết luận M03.1 PASS khi các tiêu chí này còn thiếu.

## M03.2 — Media: PARTIAL

- Product detail hiển thị các ảnh từ Commerce và cho chọn ảnh; URL ảnh tại product proposal vẫn được hỗ trợ. Mã: `my-app/components/commerce/CommerceProductDetail.tsx`, `SellerCommerceView.tsx`, `CreateOffer.tsx`.
- Mercur 2.4.1 có `/vendor/uploads` gọi Medusa `uploadFilesWorkflow`; các provider `@medusajs/file-local` và `@medusajs/file-s3` đã có trong lockfile. Cấu hình Commerce hiện chưa khai báo file provider, Compose backend chưa có volume media. Cloudinary cũ nằm ở product-service legacy, chưa được tích hợp thành provider Commerce.
- Chưa triển khai hoặc kiểm thử upload thực, provider cloud/local bền vững, quản lý gallery và thumbnail trong seller, logo/banner seller hoặc kiểm thử ảnh qua browser; không đánh dấu PASS. Chưa có căn cứ coi đây là hạn chế không thể giải quyết của upstream.
- Đã chạy TypeScript, 3 Jest suite/5 test và BFF catalog smoke; chưa chạy backend hoặc BFF smoke đầy đủ và chưa xác minh checkout trong lượt này.
- Build frontend cấu hình mặc định đã chạy thành công trong lượt này, có cảnh báo lint ở trang cũ. Lỗi thiếu chunk ở lần trước không tái hiện; chưa xác định được nguyên nhân chính xác.

Ngày 09/12/2026. Giữ nguyên thay đổi M01/M02 chưa commit và database Neon/MongoDB Atlas legacy. Commerce tiếp tục dùng PostgreSQL local cô lập. Không chạy thanh toán thật hoặc dual-write.

| Phase | Trạng thái | Checkpoint / việc còn lại |
|---|---|---|
| M03 Seller, product, offer, inventory | PARTIAL | Seller có onboarding, product proposal với nhiều variant theo axis Mercur, chỉnh tên product/variant qua workflow, phân trang product/offer, tạo offer và sửa SKU, cập nhật tồn kho đã có; admin gán region. M03.1 còn thiếu attribute mô tả và các thao tác sửa cấu trúc; M03.2 chưa có upload/gallery editor. Chưa hoàn thiện giá offer và inventory. |
| M06 Admin, moderation | PARTIAL | `/admin/sellers` approve/suspend/unsuspend; `/admin/products` confirm/reject product proposed; đã kiểm thử BFF, trạng thái và quyền. `/admin/product-approvals` chỉ đọc product change inbox; chưa hỗ trợ duyệt change hay quản trị đầy đủ. |
| M04 Catalog, cart, checkout | PARTIAL | `/marketplace/products`, `/marketplace/products/[slug]`, `/marketplace/addresses`, `/marketplace/cart`, `/marketplace/checkout` dùng API thật; chi tiết hiển thị variant, seller offer, giá và tồn theo region, có thể thêm vào cart. BFF smoke tạo giỏ 2 seller, CRUD address, nhóm theo seller, chọn shipping và hoàn tất bằng provider test. Chưa có selected-item checkout và category filter; checkout chỉ bật ở local dev. |
| M05 Order, payment, fulfillment | PARTIAL | Backend và BFF smoke có customer synthetic, 2 seller/2 variant, 2 shipping option, provider `pp_system_default`, 2 seller orders, lặp complete cùng group, seller isolation và 2 fulfillment thủ công qua BFF. Payment `authorized`, không khẳng định paid hoặc COD. `/marketplace/orders`, `/seller/orders`, `/admin/orders` hiển thị; Seller có thể tạo full fulfillment. Chưa có tracking, xử lý thất bại đầy đủ, kiểm thử reservation/callback. |
| M07 Commission, payout, returns, refund | PARTIAL | `/admin/commissions` chỉ đọc rate; thử hủy seller order synthetic riêng không đổi status/payment của seller còn lại. Không khẳng định tính phí, refund, thanh toán hay payout; cần kiểm thử bút toán và provider. |
| M08 Promotions, review, engagement | PARTIAL | `/admin/reviews`, `/admin/promotions`, `/seller/reviews`, `/seller/promotions` chỉ đọc qua upstream; API trả 200 trên data trống. Chưa có tạo/duyệt, customer flow và chưa xác minh license của chức năng nâng cao. |
| M09 Localization và extensions | PARTIAL | `DATABASE_SSL=false` chỉ đặt trong Compose local; backend khởi động và Redis/PostgreSQL hoạt động sau thay đổi. Giá theo currency thực, chưa cấu hình VND/địa chỉ VN hoặc cloud. |

PASS chỉ áp dụng cho chức năng đã có code và kiểm thử runtime phù hợp. Các phần còn lại giữ pending để không hiển thị dữ liệu giả.

Giá offer dùng `calculated_price.calculated_amount` và currency của region, không giả định VND hoặc nhân/chia 100. Edge headless đã render tên product, seller và EUR từ API thật. Offer/inventory seller, product seller, product chọn tạo offer và seller/commission admin đã nối phân trang; các màn khác cần xem xét riêng.

Đã đối chiếu trường Velin cũ với model và validator Mercur 2.4.1 tại `docs/planning/FRONTEND_API_MAPPING.md`. Tạo product kèm một variant mặc định đã kiểm tra qua BFF và API seller bằng dữ liệu synthetic; workflow upstream tự thêm option mặc định khi chưa có attribute trục. TypeScript `tsc --noEmit` thành công.

Tiếp tục M03/M04: `/seller/shop` đọc và lưu tên, mô tả, số điện thoại của seller đang chọn qua `/vendor/sellers/me`; chưa hỗ trợ thay ảnh, địa chỉ hoặc cài đặt khác. `/marketplace` đã hiển thị catalog Commerce và catalog có sắp xếp offer theo thời gian tạo. Kiểm tra BFF lưu lại dữ liệu hiện có của seller mẫu và hai hướng sắp xếp thành công; 3 Jest suite/5 test thành công. M03 và M04 vẫn PARTIAL vì các mục còn thiếu ở bảng và danh sách dưới đây.

`/marketplace/shops` và `/marketplace/shops/[slug]` dùng `/store/sellers`; catalog của shop lọc offer theo seller ID, giữ giá và tồn theo region. Đã kiểm tra dữ liệu của seller mẫu, offer thuộc seller được chọn và hai route qua BFF. Store API upstream áp dụng chính sách hiển thị seller.

Đề xuất sản phẩm hỗ trợ một URL ảnh HTTP(S) làm thumbnail và ảnh sản phẩm, đã thử cùng variant mặc định qua BFF. Chưa có upload hoặc gallery editor. Build frontend commerce thành công sau các thay đổi này, còn cảnh báo lint ở trang cũ.

Quan sát upstream quan trọng: thử thêm cùng một variant qua offer của hai seller vào cùng cart trả 400; hai seller với hai variant khác nhau thì tạo cart 2 item thành công. Không mô tả trường hợp đầu là được hỗ trợ; cần xác định phương án upstream trước khi thiết kế UI.

## Checkpoint bảo mật

Kiểm thử trực tiếp Mercur v2.4.1 phát hiện Store API trả chi tiết đơn và cart của customer khác khi biết ID, gồm email và địa chỉ. `commerce-backend/src/api/middlewares.ts` bổ sung kiểm tra customer owner cho `GET /store/orders/:id`, cart và route shipping/payment liên quan. Test thực tế: chủ đơn/cart được phép; customer khác nhận 404, không đăng nhập nhận 401; giả mạo cart ID ở query/body bị từ chối. Checkout và fulfillment synthetic vẫn thành công sau thay đổi. Guest checkout và truy xuất đơn guest hiện bị chặn, cần thiết kế cơ chế guest an toàn trước khi mở. Chưa kiểm tra bảo mật toàn bộ API upstream; không coi đây là bảo đảm production.

Kiểm tra cuối: BFF smoke hai seller và fulfillment thành công sau khi sửa giả định thứ tự dòng cart; backend smoke checkout/cancel, `bun run build`, frontend `npm run build` chuẩn, `tsc --noEmit` và 10 suite/21 Jest test thành công. Chưa kiểm thử toàn bộ giao dịch qua trình duyệt hoặc finance thật.

## Việc tiếp theo chính xác

1. Hoàn thiện M03: variant/attribute, media, tạo và sửa seller offer, pricing/inventory theo owner, pagination; test seller A không ghi dữ liệu seller B.
2. M06: duyệt product change, category và chính sách public; test product proposed, published, offer đủ điều kiện và seller suspended.
3. M04–M05: product detail, category filter, chọn item/seller an toàn, recovery khi checkout gián đoạn; test stock reservation, thanh toán test idempotent và tracking. Provider manual chỉ local, không phải COD.
4. M07: test cancellation/returns/refund trên đơn riêng, commission tính thực tế, không trùng bút toán; payout chờ provider. M08: mutation promotion/review và quyền; wishlist/follow/chat chưa triển khai.
5. M09: region VND và địa chỉ VN end-to-end bằng dữ liệu synthetic; xác minh managed PostgreSQL TLS/pool/direct migration trước M10.

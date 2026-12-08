# M02 — Tích hợp Commerce API và xác thực

## Kiến trúc và giới hạn

M02 bổ sung `my-app/lib/commerce/` (HTTP client, lỗi, actors, session, membership và kiểm tra redirect) cùng các Next.js Route Handler `/api/commerce/auth/[actor]` và `/api/commerce/data/[resource]`. Các data route chỉ cho phép Store products, Vendor seller/products và Admin sellers/products; không có proxy URL tùy ý. Request có timeout, hỗ trợ cancellation, không tự retry thao tác ghi. Dùng fetch cho số route nhỏ và BFF HttpOnly; Medusa JS SDK và Mercur client đã được xem xét nhưng chưa thêm dependency vì cần kiểm soát cookie server và whitelist route. Chưa chuyển đổi money/ID hoặc các DTO nghiệp vụ ngoài thông tin phiên; thực hiện theo từng domain trong M03 trở đi.

Mode là `NEXT_PUBLIC_VELIN_BACKEND_MODE=legacy|commerce` (mặc định legacy). Biến `NEXT_PUBLIC` được Next.js nhúng lúc build: đổi mode phải rebuild frontend. Commerce dùng cookie HttpOnly `velin_commerce_customer`, `velin_commerce_member`, `velin_commerce_user` và cookie chọn seller riêng; legacy token không chuyển sang Commerce hoặc ngược lại. Không fallback sang legacy khi Commerce lỗi. Middleware rewrite các trang chưa tích hợp sang trang chờ trước khi server render, ngăn trang legacy tải dữ liệu. MongoDB product-service legacy và PostgreSQL legacy không bị sửa.

Cookie có SameSite=Lax, Secure khi production, giới hạn theo hạn JWT và tối đa 8 giờ. Server kiểm tra hạn và gọi backend để xác minh actor/permission khi phục hồi phiên; middleware chỉ là UX gate. Các POST/DELETE yêu cầu Origin trùng origin của ứng dụng, không dùng redirect tùy ý; 401 và 403 được phân biệt. Bearer JWT của Medusa hiện stateless: logout xóa cookie tại trình duyệt, không thu hồi được bản sao token đã bị đánh cắp trước khi hết hạn. Production cần HTTPS, cơ chế thu hồi/token rotation và cấu hình origin theo proxy tin cậy trước triển khai.

Customer: đăng ký lấy token registration, tạo `/store/customers`, đăng nhập lại rồi lấy `/store/customers/me`; lỗi tạo profile gợi ý thử đăng ký lại cùng thông tin. Seller: actor `member`, đọc `/vendor/sellers`, chỉ chọn ID nằm trong membership trả về; các Vendor request lấy seller ID từ cookie HttpOnly và kiểm tra membership lại. Một membership được chọn tự động, nhiều membership phải chọn; chưa có membership hiển thị onboarding pending. Admin dùng actor `user` và `/admin/users/me`; không có đăng ký admin. Tối đa 100 membership được nạp hiện tại, cần phân trang nếu một member có hơn 100 seller. Chưa kiểm thử thực tế member thuộc nhiều seller, seller bị suspended hoặc quy trình phục hồi mọi trường hợp đăng ký dở dang.

## Chạy local

1. Khởi động commerce theo `M01_COMMERCE_BACKEND_SETUP.md`. Kiểm tra database commerce cô lập và đã seed dữ liệu thử nghiệm.
2. Lấy **publishable key** từ database commerce local bằng lệnh sau. Đây là public key cho Store API, không dùng secret API key. Không đưa token admin hoặc mật khẩu vào file theo dõi Git.

```powershell
docker compose -f commerce-backend/compose.yaml exec -T postgres psql -U velin_commerce -d velin_commerce_dev -t -A -c "select token from api_key where type='publishable' and deleted_at is null and revoked_at is null limit 1"
```

3. Sao chép các biến từ `my-app/.env.commerce.example` vào `my-app/.env.local` và thay `COMMERCE_PUBLISHABLE_KEY` bằng giá trị trên. Chạy Next trực tiếp trên Windows: `COMMERCE_BACKEND_URL=http://127.0.0.1:19000`. Nếu chạy Next trong Docker, địa chỉ này trỏ vào chính container; cần cấu hình địa chỉ mạng Docker phù hợp và kiểm tra kết nối. Không ghi đè file `.env.local` hiện có nếu chưa xem nội dung.
4. Nếu frontend legacy đang chiếm cổng 3009, trong `my-app` chạy `npx.cmd next dev --port 3019`; mở `http://localhost:3019` và tới `/marketplace/register`, `/marketplace/login`, `/seller/login`, `/admin/login`. Dùng seller/admin synthetic đã tạo tại M01. Sau login, mở profile; các trang domain chưa tích hợp sẽ báo pending. Seller dùng dropdown để chọn membership. Logout nằm ở giao diện tương ứng.
5. Chuyển lại legacy bằng cách bỏ biến mode hoặc đặt `NEXT_PUBLIC_VELIN_BACKEND_MODE=legacy`, khởi động/rebuild lại; cookie hai mode độc lập.

Chạy smoke thật bằng `node scripts/commerce-smoke.cjs` trong `my-app` khi frontend commerce đang chạy. Đặt `SMOKE_FRONTEND_URL` và `SMOKE_ADMIN_EMAIL`, `SMOKE_ADMIN_PASSWORD`, `SMOKE_SELLER_EMAIL`, `SMOKE_SELLER_PASSWORD` trong môi trường bằng tài khoản giả lập. Mỗi lần test tạo một customer tổng hợp trong database commerce. Backend smoke gốc được mở rộng trong `commerce-backend/scripts/smoke.cjs` và cũng tạo customer synthetic.

## Kết quả kiểm thử

- Mercur 2.4.1 / Medusa 2.22.3 được giữ nguyên; migration mới hoặc ghi vào MongoDB/DB legacy không được thực hiện trong M02.
- Kiểm thử trực tiếp trên backend thật: đăng ký/login/profile customer; login seller/admin; chặn customer và seller vào Admin (401), customer vào Vendor (401), seller A dùng seller B (403).
- Kiểm thử HTTP qua Next.js BFF: cả ba login/session, customer register, store products, vendor seller/products, admin seller/products, thiếu session, invalid password, cookie hết hạn, CSRF Origin khác, chọn seller không thuộc membership và logout. Kiểm tra middleware rewrite trang legacy chưa tích hợp. Session restoration được kiểm bằng request tiếp theo với cookie, không phải kiểm thử reload trình duyệt.
- Jest: 9 suite/20 test, gồm UI login customer giả lập, chọn membership, lỗi, redirect, chặn mount trang legacy cùng regression legacy admin/seller. Mock UI test không phải E2E. Trang login của frontend legacy đang chạy trả HTTP 200.
- `next build` commerce đã biên dịch thành công với distDir và tsconfig tạm để tránh `.next/types` cũ tham chiếu route không còn tồn tại; có cảnh báo lint tồn tại ở các trang legacy.
- Chưa kiểm thử E2E bằng trình duyệt, so sánh screenshot, revoke phía backend, tài khoản đa seller thực tế hoặc mọi permission admin. Không có thanh toán hay payout thật.

Các phần thay đổi chính: `my-app/lib/commerce`, `my-app/app/api/commerce`, middleware và boundary; login/profile customer, seller context/layout, admin login/session/shell; smoke scripts tại `my-app/scripts` và `commerce-backend/scripts`. File môi trường mẫu không chứa key thực.

## M03

Tích hợp seller onboarding và vòng đời seller/shop; xây adapter typed cho catalog, product, variant và seller offer; kiểm thử tenant, moderation và mapping ID/giá trước khi bật các trang hiện đang pending. Duy trì một owner cho từng aggregate và không dual-write.

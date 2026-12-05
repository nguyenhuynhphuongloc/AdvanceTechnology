# Audit progress — Velin

Cập nhật 05/12/2026. Quy ước: COMPLETE chỉ khi đáp ứng toàn bộ completion criteria trong yêu cầu; PARTIAL là đã có bằng chứng nhưng còn phần bắt buộc; NOT STARTED là chưa thực hiện theo phạm vi audit riêng. Không dùng báo cáo sơ bộ làm baseline cuối.

| Task | Phạm vi | Trạng thái |
|---|---|---|
| A01 | Architecture và runtime service | PARTIAL |
| A02 | Database inventory và ownership | PARTIAL |
| A03 | Customer Audit | PARTIAL |
| A04 | Seller Audit | NOT STARTED |
| A05 | Admin Audit | NOT STARTED |
| A06 | Business Flow Audit | NOT STARTED |
| A07 | Security and Authorization Audit | NOT STARTED |
| A08 | Runtime Verification and Transaction Consistency | NOT STARTED |
| A09 | Marketplace Gap Analysis | NOT STARTED |
| A10 | Target Architecture and Development Planning | NOT STARTED |

## Phủ kiểm tra

- [x] Đã đọc preliminary, yêu cầu gốc và A01/A02; đã liệt kê cấu trúc runtime Compose.
- [x] Đã kiểm tra entry/module/cấu hình chính của gateway và 9 backend: gateway, authentication, user, store, product, inventory, cart, order, payment, notification.
- [x] Đã kiểm tra route-group/layout frontend ở mức cấu trúc, không audit từng page.
- [x] Đã tìm `@Entity` trong entity files, module registrations chính; liệt kê migration SQL tìm thấy và seed filenames.
- [x] Đã đọc metadata runtime 8 PostgreSQL connection và 1 MongoDB context; không đọc dữ liệu và không ghi DB.
- [x] Đã lập report sơ bộ và sơ đồ có gắn giới hạn nguồn.
- [x] Đã tìm controller groups, entrypoints, module files, event và các HTTP path chính; xem `A01_A02_FINALIZATION.md`.
- [ ] Chưa chứng minh toàn bộ module transitive và mọi giao tiếp dynamic; A01 chưa COMPLETE.
- [x] Đã rà SQL/migration/seed theo mẫu và xác minh các FK hiển thị bằng metadata read-only.
- [ ] Chưa khẳng định mọi dynamic SQL/ODM, metadata bị giới hạn quyền hoặc unique physical DB; A02 chưa COMPLETE.
- [ ] Chưa xác minh uniqueness của database vật lý giữa các service context; chưa chứng minh nguồn gốc/quyền sở hữu các bảng runtime-only.
- [ ] Chưa kiểm tra direct database access của tất cả scripts; chưa kiểm tra end-to-end, permissions hoặc data isolation.

## Vấn đề chưa đóng

1. P0 preliminary: direct `user-service` và fallback `x-user-id`; xem `00_AUDIT_PRELIMINARY.md` và `01_SYSTEM_OVERVIEW.md`. Chưa kiểm tra exploit runtime, global security/deployment boundary đầy đủ.
2. `OrdersModule` đang chạy khác với `OrderModule` chứa event logic; chưa xác nhận event path checkout.
3. TLS settings bỏ xác thực certificate, và Socket.IO room access cần kiểm tra security.
4. CI root scripts không khớp workflow; store Dockerfile không build dist; gateway route AI chưa thấy service trong Compose.
5. Runtime-only tables và duplicate entity được liệt kê trong `03_DATABASE_OVERVIEW.md`, không kết luận orphan.

## Bước còn lại trong A01/A02

Hoàn tất source coverage theo controller, module và event; rà mọi persistence definitions, SQL dynamic, migration/seed và kiểm tra quan hệ metadata chỉ đọc. A01/A02 đã được chấp nhận làm working baseline; các phần còn thiếu vẫn được ghi nhận, không chặn việc thực hiện A03.

## Lệnh và giới hạn

Đã dùng `rg` tìm entity, module, controller, migration, events, dependencies; đọc `docker-compose.yml`, Dockerfiles, service sources, package và CI. Runtime: Node `pg` trong từng container chạy SELECT metadata `information_schema.tables`; MongoDB driver chạy `listCollections`. Lần đầu gửi script qua `node -e` lỗi PowerShell quote, sau đó dùng stdin và thành công cả 9 contexts. Không chạy test hoặc build trong lượt audit, không thay đổi source ứng dụng và không chạy các lệnh ghi DB.


## Finalization bổ sung

`A01_A02_FINALIZATION.md` có order module comparison, communication paths, phân loại object, danh sách FK và kết quả identity. Trạng thái A01/A02 PARTIAL được giữ; việc chấp nhận baseline và kết quả A03 ghi ở mục bên dưới.

Đã bổ sung graph static import từ 10 `src/main.ts`, quét 81 file ứng viên persistence theo pattern và thêm bảng `sellers` chỉ được seed tham chiếu. Chưa xác nhận mỗi file ứng viên và mọi dynamic runtime path, nên không nâng trạng thái A01/A02.


## A03 — Customer Audit (05/12/2026)

Người dùng chấp nhận A01/A02 làm working AS-IS baseline; trạng thái hoàn thành gốc và giới hạn xác minh vẫn giữ PARTIAL, không biến baseline acceptance thành COMPLETE.

Đã inventory 14 Customer pages bao gồm `/` redirect, đánh giá 29 nhóm capability C01–C11, trace các client/controller chính và ghi journey. Đã kiểm tra read-only 4 trang public và 2 API public HTTP 200. Không chạy thao tác ghi hay payment. Xem `A03_CUSTOMER_AUDIT.md` và `02_FEATURE_INVENTORY.md`.

Chưa rà đủ từng UI component, backend handler, engagement và authenticated runtime để khẳng định completion criteria; A03 giữ PARTIAL. Phát hiện source: payload checkout không khớp DTO, card option không khớp enum, shipping UI/backend khác nhau, product search ghi đè approval filter và giá snapshot cần A06/A08 kiểm tra. Giữ user-service identity fallback, TLS, Socket.IO để A07.

Sau khi hoàn tất phần còn thiếu của A03, task tiếp theo là A04 — Seller Audit; chưa bắt đầu.


## Consolidated rapid audit thay thế A04–A10 tuần tự (05/12/2026)

Theo yêu cầu mới, A01–A03 được chấp nhận làm working baseline; status gốc PARTIAL và các giới hạn được giữ nguyên. Quy trình audit tuần tự A04–A10 được thay bằng consolidated rapid audit và preliminary planning; các task ID lịch sử ở trên không bị định nghĩa lại hoặc đánh dấu COMPLETE.

Kết quả **DEVELOPMENT_READY_WITH_BLOCKERS**: xem `VELIN_RAPID_AUDIT.md`, `../planning/VELIN_TARGET_ARCHITECTURE.md` và `../planning/VELIN_UPGRADE_ROADMAP.md`. Seller/Admin đã được rà nhanh cấp capability và page, chín cross-actor flows đã map; runtime authenticated, security exploit, transaction recovery và DB physical identity còn UNVERIFIED. Không thực hiện implementation, DB mutation, migration, seed hoặc payment. Roadmap cần review trước khi bắt đầu V01.

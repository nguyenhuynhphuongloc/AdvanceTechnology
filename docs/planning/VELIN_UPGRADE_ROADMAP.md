# Velin — Upgrade Roadmap

Phân loại **DEVELOPMENT_READY_WITH_BLOCKERS**: đủ thông tin bắt đầu sau review, không phải production-ready. Nguồn evidence: [rapid audit](../audit/VELIN_RAPID_AUDIT.md); mục tiêu: [target architecture](VELIN_TARGET_ARCHITECTURE.md). Không thực hiện code, migration, seed hoặc payment trong audit.

## MVP và trình tự

MVP đề xuất: customer đăng ký/đăng nhập, seller đăng ký/shop approval, admin moderation, catalog approved, cart nhiều shop + selected items, address, quote giá/phí, một order với shop orders, reserve stock, COD, seller fulfillment, admin monitoring và cancellation với test isolation/consistency. **Quyết định bắt buộc:** online payment, return/refund và seller settlement có nằm trong phiên bản MVP thương mại không; nếu có thì V07/V10/V11 là release blockers. COD-only không được quảng bá như đã có online payment hay settlement.

Các phase là thứ tự phụ thuộc, không buộc hoàn thành mọi optional feature trước khi test. Security, integration test và CI thực hiện xuyên suốt; Phase 7 là cổng regression cuối.

1. **Foundation/P0:** V01–V04 và CI tối thiểu V14; xác nhận security và contract trước data changes.
2. **Catalog & inventory:** V02, V08; moderation, ownership, stock và product lifecycle.
3. **Transactions:** V05–V07; cart selection, address, quote, reserve và COD; Stripe nếu được chọn.
4. **Fulfillment & after-sales:** V09–V10; seller shop order, cancellation, return/refund theo scope duyệt.
5. **Finance:** V11 sau quyết định policy/ledger; không nhầm revenue UI với payout.
6. **Operations & engagement:** V12–V13 theo ưu tiên business, không mặc định là MVP.
7. **Stabilization:** V14–V15 cùng test theo phase; release gate end-to-end và runbook.

## Backlog thực thi

Complexity là estimate tương đối S/M/L, không là cam kết thời gian. Acceptance phải chạy trên isolated test data; không dựa chỉ vào status UI hay unit mock.

| Task | Title / objective | Services | Actors | Dependencies | Priority / complexity | Acceptance criteria |
|---|---|---|---|---|---|---|
| V01 | Identity, direct service boundary và seller isolation | Gateway, Auth, User, Store, Product, Inventory, Order, Notification | C/S/A | ADR identity; test identities | P0 / L | Direct spoofed header bị từ chối; customer A/B và seller A/B không xem/sửa chéo; suspended seller bị chặn theo policy; socket room chỉ owner; TLS xác thực; tests fail trước và pass sau. |
| V02 | Catalog visibility và moderation | Product, Store, Gateway | C/S/A | V01 | P0 / M | Search/category/sort/detail không trả unapproved/inactive marketplace item; regression cả query search và filter; admin approve và seller ownership được test. |
| V03 | Checkout contract, shipping và totals | UI, Gateway, Order | C/S | V01; chính sách địa chỉ/phí | P0 / M | UI và DTO đồng nhất; valid/invalid request được test; quote và persisted totals hiển thị nhất quán, UI không cộng phí giả; lỗi không mất form. |
| V04 | Chọn một order implementation và communication contract | Order, Inventory, Payment, Notification | C/S/A | ADR hybrid; backup/schema review | P0 / L | Một registered checkout path; inventory/payment HTTP/event boundaries, retry/idempotency contract được ghi; tests chứng minh không phụ thuộc unregistered publisher; legacy data không bị xóa. |
| V05 | Multi-shop cart selection và price quote | Cart, Product, Order, UI | C/S | V02,V03,V04 | P0 / L | Chọn subset nhiều shop, chỉ selected items được đặt; price/stock được xác thực server tại checkout; stale price thông báo hoặc yêu cầu confirm; concurrent/cart-change test. |
| V06 | Customer profile và address | User, Gateway, UI | C | V01,V03 | P1 / M | Tạo/sửa/xóa/chọn default và dùng address trong checkout; buyer A không truy cập B; lỗi API có trạng thái rõ. |
| V07 | Payment và stock lifecycle | Order, Inventory, Payment, Notification | C/S/A | V01,V04,V05; chọn COD/Stripe, compensation | P0 / L | COD happy/failure; provider test-mode nếu scope chọn; callback xác thực/dedup; retry/timeout không double charge/stock; release/commit và reconciliation tests. |
| V08 | Seller shop/catalog/inventory | Store, Product, Inventory, UI | S/A/C | V01,V02 | P1 / L | Onboarding/approval policy rõ; CRUD variants/media/inventory, suspension, re-submit, stock nonnegative; A/B ownership tests; product event failure có recovery. |
| V09 | Fulfillment và admin monitoring | Order, Store, Notification, UI | S/A/C | V01,V04,V07 | P1 / M | Seller xác nhận/ship/deliver đúng shop order và tracking; admin xem state; parent status multi-shop đúng; transition không hợp lệ bị từ chối. |
| V10 | Cancellation/return/refund theo shop | Order, Inventory, Payment, UI | C/S/A | V07,V09; policy after-sales | P1 / L | Buyer/seller/admin tạo/duyệt theo quyền; partial shop cancellation không ảnh hưởng shop khác; stock và tiền phản ánh status; retry không double refund. |
| V11 | Commission, ledger, settlement/payout | Payment, Order, Store | S/A | V07,V10; finance policy/ADR | P2 / L | Earned/paid/refunded/settled/payout phân biệt; commission snapshot, reconciliation và retry test; báo cáo không coi pending order là tiền thực nhận. |
| V12 | Engagement có ưu tiên | Product, User, Store, Notification | C/S/A | V01,V02,V09; product decision | P3 / L | Chọn scope reviews/wishlist/follow/messaging; mỗi tính năng có persistence, ownership, moderation/error state và acceptance test. |
| V13 | Promotions/vouchers | Product hoặc Store, Order, Payment | C/S/A | V05,V07; allocation policy | P3 / L | Eligibility/usage/discount allocation server-side; multi-shop/rounding/cancel test; không áp voucher quá giới hạn dưới concurrency. |
| V14 | CI/CD và Docker clean build | Frontend, Gateway, 9 services | Dev/A | dependencies hiện có | P1 / M | Pipeline cài/build/test từng app thực sự; clean Docker build có store dist; artifacts/logs không lộ secret; rollback và service startup smoke. |
| V15 | Schema/data ownership và recovery | 8 PostgreSQL contexts, Mongo, scripts | Dev/A | backup/DB identity; V04 ADR | P1 / M | Xác định DB identity, owner và legacy consumers; backup/restore rehearsal; schema drift test; migration review; không drop legacy khi chưa chứng minh an toàn. |

C = Customer, S = Seller, A = Admin. `Affected Services` là phạm vi dự kiến cần xác minh tại implementation, không khẳng định chắc chắn mọi file đều cần thay đổi.

## Dependencies

```mermaid
flowchart LR
 V01 --> V02 & V03 & V08
 V03 --> V05 & V06
 V02 --> V05 & V08
 V04 --> V05 & V07
 V05 --> V07
 V07 --> V09 & V10 & V11
 V09 --> V10 & V12
 V10 --> V11
 V07 --> V13
 V14[V14 CI từ đầu] --> Gate[Release gate]
 V15[V15 DB ownership] --> Gate
```

V01 và V14 có thể làm song song sau review; V02 và V03 có thể tách sau V01. V04 cần quyết định orchestration trước khi sửa transaction; V15 cần evidence/backup trước migration. Đồ thị là tối thiểu để lập kế hoạch, không hứa mọi task hoàn toàn độc lập.

## Test strategy / release gate

- Unit: visibility predicate, DTO mapping, price/fee rounding, state transitions, authorization decisions; regression cho failure đã xác nhận source.
- Integration: gateway → services, identity header sanitization, DB ownership, Mongo filters, Redis reservation và RabbitMQ duplicate/retry; simulate DB/service timeout.
- E2E test tenant: buyer A/B và seller A/B; onboarding → moderation → multi-shop cart → selected checkout → COD/payment sandbox → seller fulfillment → cancellation/refund theo scope. Không dùng production accounts hay thực hiện real payment.
- Concurrency/failure: hai buyer mua item cuối; duplicate checkout/callback; mất broker; crash giữa steps; out-of-order event; cancel một shop sau shop khác shipped; fail compensation và reconciliation. Kiểm tra cả dữ liệu lẫn UI error.
- Build/operational: clean container startup, CI từng service, migration forward/rollback có backup, logging không lộ secrets/PII, metrics và runbook.

## First implementation task

**V01 — Identity, direct service boundary và seller isolation** là ưu tiên đầu tiên sau khi review. Bắt đầu bằng tests A/B trên môi trường test, kiểm tra guard actual, header trust và public exposure; sau đó sửa enforcement ở boundary và service cần thiết trong cùng task. Song song chuẩn bị V14 CI để mọi sửa đổi có kiểm thử.

Mức độ hoàn thành hiện tại không được quy đổi thành phần trăm. Runtime authenticated, ownership toàn hệ, physical DB identity, payment provider và transaction recovery vẫn UNVERIFIED; phải xác minh trước khi đóng acceptance tương ứng.

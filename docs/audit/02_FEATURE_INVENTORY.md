# Feature inventory — Customer

Ngày 05/12/2026. A03 đang PARTIAL; inventory này dẫn tới [A03_CUSTOMER_AUDIT.md](A03_CUSTOMER_AUDIT.md), bao gồm status và bằng chứng cho 14 page (tính cả `/` redirect), 29 nhóm capability thuộc C01–C11 và traceability. Không suy ra hoàn thiện từ giao diện hay HTTP 200.

| Domain | Tóm tắt source | Status |
|---|---|---|
| Account | Register/login/session; profile chủ yếu local session; addresses UI Coming Soon, backend có API | PARTIAL |
| Discovery | Product/category/shop API, filter và sort; search có rủi ro thay thế điều kiện approval | PARTIAL |
| Product | Details/variants/related/add cart; inventory unknown fallback | PARTIAL |
| Cart | Nhiều shop và add/update/remove có code; không thấy chọn item trước checkout | PARTIAL |
| Checkout | Backend split shop orders; UI không khớp address/payment DTO và shipping | PARTIAL |
| Payment | COD có đường gọi source; card UI chưa nối flow Stripe | PARTIAL |
| Order | List/detail/group có code; cancel client/backend nhưng chưa thấy UI | PARTIAL |
| After-sales/engagement | Chưa xác minh workflow Customer đầy đủ | UNVERIFIED |

Các actor Seller/Admin thuộc các audit A04/A05, chưa lập inventory tại đây.

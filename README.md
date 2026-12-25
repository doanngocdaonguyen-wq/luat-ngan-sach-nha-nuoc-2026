# Luật Ngân sách nhà nước 2026 (59/2026/QH16) · trang học luật

Trang web tĩnh (GitHub Pages) để đọc, tra cứu, hỏi đáp và luyện tập Luật Ngân sách nhà nước số 59/2026/QH16.
Song ngữ Việt - Anh (bản tiếng Anh là bản dịch không chính thức, chỉ bản tiếng Việt là nguyên văn của Luật).

**Site:** https://doanngocdaonguyen-wq.github.io/luat-ngan-sach-nha-nuoc-2026/

## Tính năng
- Đọc toàn văn 11 chương, 103 điều, có mục lục, tìm kiếm không dấu, đánh dấu từ khóa.
- Trợ lý hỏi đáp: tìm và trích dẫn nguyên văn điều, khoản (chạy hoàn toàn trên trình duyệt). Tùy chọn nhập khóa API Anthropic của bạn để nhận câu trả lời viết bởi Claude dựa trên các trích dẫn đó.
- Trắc nghiệm nhiều lựa chọn theo chương (162 câu, mỗi câu có gợi ý; chọn xem đáp án sau mỗi câu hoặc sau khi làm hết) và kéo thả ghép nối (7 bộ, 96 cặp). Mọi đáp án được kiểm tra tự động là nguyên văn trong điều, khoản được dẫn.
- Thuật ngữ Điều 4 với thuật ngữ tiếng Anh tương ứng.
- Chuyển đổi VI/EN, giao diện sáng/tối, dùng được ngoại tuyến sau lần tải đầu (service worker).

## Cấu trúc
```
index.html            app shell
css/style.css         giao diện
js/app.js             router, i18n, reader, search, glossary
js/agent.js           trợ lý hỏi đáp (BM25 trên từng khoản + chế độ API tùy chọn)
js/quiz.js            trắc nghiệm
js/match.js           kéo thả ghép nối
data/law_vi.json      nguyên văn Luật (từ file Word thuvienphapluat.vn)
data/law_en.json      bản dịch tiếng Anh không chính thức, cùng cấu trúc
data/quiz.json        câu hỏi trắc nghiệm (mỗi câu có ref điều/khoản/điểm)
data/match.json       bộ ghép nối (mỗi cặp có ref)
data/glossary.json    thuật ngữ Điều 4
data/ui.json          chuỗi giao diện VI/EN
tools/validate.mjs    kiểm tra toàn vẹn dữ liệu (chạy trong CI)
tools/smoke.mjs       kiểm tra trang đang chạy (CI hằng tuần)
```

## Bảo trì
- Mỗi lần push lên `main`: CI chạy `tools/validate.mjs` rồi triển khai lên GitHub Pages.
- Mỗi tuần: CI kiểm tra trang đang chạy (`tools/smoke.mjs`). Lỗi sẽ hiện ở tab Actions.
- Chạy tại chỗ: `python3 -m http.server 8000` rồi mở http://localhost:8000.


## Góp ý / feedback vào Google Sheet

1. Tạo một Google Sheet trống. Mở **Extensions → Apps Script**, xóa mã mẫu, dán nội dung `tools/feedback-apps-script.gs`, lưu.
2. **Deploy → New deployment → Web app**: Execute as *Me*, Who has access *Anyone* → Deploy, cấp quyền khi được hỏi.
3. Chép URL Web app (kết thúc bằng `/exec`) vào `FEEDBACK_ENDPOINT` trong `js/app.js`. Nút "Góp ý" ở chân trang chỉ hiện khi giá trị này khác rỗng.
4. Mỗi lần gửi thêm một dòng: thời gian, loại, nội dung, tên người gửi, email liên hệ, ngôn ngữ, trang, trình duyệt. Muốn nhận email khi có dòng mới: trong Sheet chọn **Tools → Notification settings**.

# TOEIC Vocab Quiz (Next.js + Tailwind CSS)

Web app trắc nghiệm, flashcard và tra cứu từ vựng TOEIC (**ETS 2026 - Test 01**), lọc tự động các từ có cột A = `FALSE` từ Google Sheet.

## Tính năng
- **3 chế độ ôn tập:** Anh → Việt (4 đáp án), Việt → Anh (4 đáp án), và Flashcard lật thẻ.
- **Bộ lọc thông minh:** Lọc theo **Part** (`Part 1–7`), **Level** (`B1–C2`), trạng thái ôn (`Chưa thuộc / Từng sai`), và số câu mỗi lượt.
- **Lưu tiến độ trên trình duyệt (`localStorage`):** Ghi nhớ số lần đúng/sai của từng từ để ưu tiên ôn lại từ hay quên.
- **Phát âm & ghi chú chi tiết:** Nghe phát âm tiếng Anh (Web Speech API), xem IPA, câu ví dụ + dịch và Syn/Ant.
- **Tab Tra cứu nhanh:** Tìm kiếm và lọc toàn bộ 306 từ cần ôn.

## Chạy local
```powershell
npm install
npm run dev
```

## Đồng bộ từ Google Sheet mới nhất
Sau khi tick thêm `TRUE` trên Google Sheet `ETS-2026 - Test 01`:
```powershell
.\sync_from_sheet.ps1
git add src/data/ets2026-test1.json
git commit -m "Sync vocab from Google Sheet"
git push
```

## Deploy lên Vercel
Push repo lên GitHub và import vào [vercel.com/new](https://vercel.com/new) — Vercel tự động nhận diện Next.js và deploy.

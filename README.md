# TOEIC Vocab Quiz (ETS 2026 - Test 01)

Web app trắc nghiệm & flashcard ôn từ vựng TOEIC, lọc tự động các từ có cột A = `FALSE` từ Google Sheet `ETS-2026 - Test 01`.

## Chạy cục bộ
Mở trực tiếp file `index.html` bằng trình duyệt bất kỳ.

## Cập nhật từ vựng mới từ Google Sheet
Sau khi tick thêm `TRUE` (đã thuộc) trên Google Sheet, chạy:
```powershell
.\sync_from_sheet.ps1
git add data/vocab.js
git commit -m "Sync vocab from Google Sheet"
git push
```

## Deploy lên Vercel
1. Tạo repo mới trên GitHub và push thư mục này lên:
   ```powershell
   git remote add origin https://github.com/<username>/toeic-vocab-quiz.git
   git push -u origin main
   ```
2. Vào [vercel.com/new](https://vercel.com/new) → **Import** repo GitHub vừa tạo → bấm **Deploy** (Framework Preset: `Other`, không cần build command).

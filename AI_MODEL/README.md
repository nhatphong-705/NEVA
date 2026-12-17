# DHGNN + EBM Global8

## Email báo cáo NEVA

Trong `.env` ở thư mục gốc, điền `SMTP_HOST`, `SMTP_USER` và `SMTP_PASSWORD` theo tài khoản SMTP. Nếu nhà cung cấp yêu cầu mật khẩu ứng dụng, dùng mật khẩu đó. Đặt `SMTP_PORT=465` cho TLS trực tiếp hoặc `SMTP_PORT=587` cho STARTTLS. `SMTP_FROM` là địa chỉ gửi đã được nhà cung cấp cho phép, mặc định dùng `SMTP_USER` nếu để trống. Khởi động lại máy chủ với `npm run live`.

Trong Rủi ro, chọn mã và bấm **Tiến hành phân tích**. Sau khi có đủ báo cáo, máy chủ gửi đến email của tài khoản đăng nhập. Biến cũ `NEVA_REPORT_TO` không được sử dụng. Mở lại báo cáo hoặc đọc trạng thái không kích hoạt gửi. NEVA lưu trạng thái trong SQLite theo tài khoản, mã và ngày giao dịch. Khi SMTP đã nhận thư, phân tích lại cùng phiên sẽ không gửi thêm. Nếu gửi lỗi, kiểm tra cấu hình rồi bấm phân tích lại trong cùng phiên để tận dụng báo cáo đã lưu. Trạng thái đã gửi chỉ xác nhận SMTP đã tiếp nhận.

Kiểm thử bằng `node --test` và `python -B AI_MODEL/test_report_mail.py`. Bài kiểm thử Python dùng OpenSSL tạo chứng chỉ tạm và máy chủ STARTTLS trên localhost.

Mã nguồn trong `research/msft_month_baseline` lấy từ [UI-AI4life tại commit 4a2ca08](https://github.com/trinhduyhieuVN/UI-AI4life/tree/4a2ca089690b414d1c6a49515886c72e68b75bab/research/msft_month_baseline). 14 tệp được trích nguyên bản. Thư mục con `global8` bị loại trong .gitignore của repo gốc.

Chín tệp trong `global8` được sao chép từ `C:\Users\Hieu\Documents\Codex\2026-11-16\c\msft_month_baseline\global8`. Các tệp train_global.py, model.py, features.py, score_session.py, prepare_global.py, prepare.py và train.py ở bản cục bộ trùng nội dung bản GitHub sau khi chuẩn hóa xuống dòng. SHA256SUMS.txt ghi mã kiểm tra của 23 tệp.

- `score_session.py` đọc `global8/model.pt`, `global8/normalization.npz` và `global8/thresholds.csv`.
- Phiên kiểm thử có sẵn là `global8/MSFT/sessions/2020-12-31.npz`. Trong môi trường Python có các thư viện theo requirements.txt, lệnh dự kiến từ thư mục chứa script là `python score_session.py --symbol MSFT --date 2020-12-31`. Đã chạy trên CPU. Từ thư mục gốc, dùng `python AI_MODEL/verify_msft.py` để đối chiếu lại kết quả trong scored_sessions với bản gốc. Xem `AI_MODEL/msft-verification.json`.
- Đối chiếu kết quả với `global8/test_intraday.csv` theo symbol và day. Dùng observed_energy và observed_alert cho chuỗi quan sát. Không dùng synthetic_energy cho dữ liệu quan sát.
- Đầu ra theo phút gồm energy, threshold, margin và alert. Ngưỡng thay đổi theo phút. Điểm năng lượng không phải xác suất thao túng. Xem giới hạn đánh giá trong `global8/README.md`.
- Phiên mẫu chứa đặc trưng MBO đã xử lý. Giá và khối lượng OHLCV đơn thuần không đủ để tái tạo tất cả đầu vào. Không sao chép toàn bộ tập huấn luyện.


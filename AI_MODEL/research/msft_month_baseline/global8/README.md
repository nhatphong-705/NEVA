# DHGNN + EBM cấp phiên trên 8 mã

Thư mục global8 chứa đặc trưng MBO đã xử lý cùng mô hình, ngưỡng, điểm kiểm thử và điểm của vụ VIAC. Mỗi mã dùng toàn bộ 20 phiên tháng 11/2020 để train. Tháng 12 tách theo ngày: 01–07 validation, 08–14 hiệu chỉnh, 15–31 test. Mô hình học từ đầu với seed 42 và một bộ trọng số dùng chung. Mỗi mã–phiên huấn luyện sinh một bản đối chiếu bằng cách làm trễ đồ thị trong một đoạn 30 phút. Mỗi epoch bao phủ 160 mã–phiên. Toàn bộ lớp được cập nhật trong 24 epoch, chọn checkpoint theo loss validation.

Ngưỡng chính ở mỗi phút là năng lượng lớn nhất của 40 mã–phiên hiệu chỉnh tại phút đó. Phiên ngắn dùng số phút thực tế. Quy tắc maximum được giữ từ baseline, số phiên hiệu chỉnh đã tăng từ 5 lên 40. matched_msft_metrics.json là phép so sánh phụ dùng đúng 5 phiên MSFT để hiệu chỉnh. Các chỉ số phân loại đo khả năng nhận biết sự lệch nhân tạo; dữ liệu thật không có nhãn theo phút.

Để chạy lại với đặc trưng có sẵn, dùng Python 3.11+:
```console
python -m pip install -r requirements.txt
python train_global.py --epochs 24
```
Chạy từ thư mục có tệp train_global.py. Có thể dùng GPU CUDA nếu môi trường có PyTorch tương thích. Để dựng lại đặc trưng, chạy `python prepare_global.py --data D:/DATA_AI4LIFE`. Tệp resume.pt chỉ được tạo trên máy đang huấn luyện và cho phép khôi phục sau khi gián đoạn. Bản ZIP chỉ đóng gói checkpoint dùng cho suy luận.

Tệp metrics.json tóm tắt kết quả chung, metrics_by_symbol.csv tách theo mã, test_sessions.csv ghi điểm cuối phiên, test_intraday.csv ghi điểm tích lũy từng phút. Hai tệp viac_march_* trình bày riêng ca kiểm tra tháng 3, chưa dùng để chọn trọng số hay ngưỡng. Phiên VIAC chưa thấy nhưng mã VIAC có mặt trong train.

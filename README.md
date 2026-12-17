# NEVA

Chạy Node 22.18+, npm ci, npx expo export --platform web và npm run live. Mở http://127.0.0.1:8787. Expo Go dùng npm start. NEVA_LAN_IP trong .env.mobile.local chọn IP của máy chủ khi thử trên Wi-Fi. HTTP nội bộ chỉ dùng trong môi trường phát triển tin cậy. Dùng HTTPS/WSS và giới hạn người được phép tiêu credit trước khi triển khai bên ngoài.

## Tài khoản

POST /api/register nhận email và trả sáu từ một lần. POST /api/login nhận email và phrase, trả token có thời hạn 12 giờ. Các API khác cần Authorization Bearer. GET /api/me trả thông tin tài khoản. POST /api/watch và /api/trade kiểm tra phiên bản version của tài khoản. POST /api/logout thu hồi phiên. WebSocket /stream dùng subprotocol neva và token. Client giữ token trong bộ nhớ, tải lại trang cần đăng nhập lại. Email chưa được xác minh và chưa có khôi phục mật khẩu.

SQLite lưu hồ sơ, salt, mã băm scrypt, phiên đăng nhập, vị thế Trade Demo, 200 lệnh gần nhất, danh sách theo dõi và quyền xem báo cáo. Đặt NEVA_DATABASE để thay đường dẫn .neva.sqlite mặc định. Tệp thô XNAS được tái sử dụng giữa các yêu cầu. Dữ liệu cục bộ cũ không tự gắn vào tài khoản mới.

npm test chạy kiểm thử Node. npm run test:ui dùng Chrome sau khi xuất web và cơ sở dữ liệu tạm. Python cần môi trường mô hình trong .env.risk.local và các thư viện dưới đây. Kiểm thử Python bằng python AI_MODEL/test_eod.py.

Đặt APCA_API_KEY_ID và APCA_API_SECRET_KEY trong .env phía máy chủ.

## Quy ước Trade demo

Màn hình giao dịch hiển thị thống kê theo khoảng thời gian đã chọn trên biểu đồ. Báo giá IEX hiển thị một mức mua và bán. Lệnh demo tính theo giá khớp gần nhất lúc xác nhận.

Trong Danh mục, tỷ suất mỗi vị thế tính theo giá trị hợp đồng lúc mở, trước tác động của đòn bẩy. Biểu đồ phân bổ tách tiền khả dụng và phần ký quỹ Long, Short. Chọn 1%, 3% hoặc 5% để xem kịch bản bất lợi đồng thời cho tất cả vị thế. Đây là phép tính giả định theo giá trị tuyệt đối từng vị thế, không dự báo biến động.


Vốn 100.000 USD, vị thế ròng từng mã, đòn bẩy tùy chọn từ 1× cho phần mở mới, giảm vị thế hoàn ký quỹ theo tỷ lệ, một hợp đồng theo một cổ phiếu. Ký quỹ theo giá vốn. Lệnh thị trường khớp ngay theo giá hiển thị sau xác nhận. Lệnh ngược chiều giảm, đóng hoặc đảo vị thế. Chưa mô phỏng sổ lệnh, phí, trượt giá, đáo hạn hoặc thanh lý tự động. Không kết nối lệnh thật.


Biểu tượng thương hiệu lấy từ Simple Icons 11. Phông chữ Be Vietnam Pro qua Expo Google Fonts.
## Phân tích sau phiên theo yêu cầu

Dùng Python 3.14 với môi trường mô hình đã cài torch. Từ thư mục dự án chạy
`python -m pip install --target .risk-deps databento==0.93.0 exchange-calendars==4.13.4`.

Mở Rủi ro, chọn một trong 12 cổ phiếu, bấm Tiến hành phân tích. Không có lịch tự chạy. POST /risk/jobs/{symbol} tạo tác vụ, GET /risk/jobs/{id} chỉ đọc trạng thái. Nếu chưa có dữ liệu đầy đủ hãy bấm lại sau. Mỗi lần chọn phiên giao dịch Mỹ đã đóng cửa gần nhất, dùng lịch XNYS cho cổ phiếu Mỹ. MBO tính từ 00:00 UTC để dựng sổ lệnh. Hai ETF dùng nến trong phiên chính. Chỉ xuất điểm khi đủ phiên. Mô hình hiệu chỉnh năm 2020, chưa xác thực trên các mã mới.

Biến trong .env chỉ dành cho máy chủ. Khởi động lại sau khi thay đổi.
- DATABENTO_API_KEY dùng để tải trực tiếp những tệp còn thiếu khi bấm Tiến hành phân tích. Databento có thể trừ credit hoặc tính phí theo tài khoản.
- GROQ_API_KEY để gửi tóm tắt, phút cảnh báo và độ lệch lớn nhất cho openai/gpt-oss-120b qua Groq. Không gửi sổ lệnh.
- .risk-cache lưu dữ liệu, điểm, báo cáo GPT-OSS 120B theo ngày/mã. Bấm lại khi đã cấu hình bổ sung để tiếp tục bước còn thiếu trong cùng phiên. Khi thay checkpoint phải tách cache cũ. Chỉ hiển thị báo cáo trong tab Rủi ro. Gửi email đã tắt.

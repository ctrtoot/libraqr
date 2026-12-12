# LibraQR — Library QR Management (ReactJS + ASP.NET Core)

MVP hệ thống thư viện dưới 500 cuốn sách. Thủ thư/Admin quét QR để mượn, trả; thành viên đăng nhập để xem danh mục và lịch sử riêng. **Frontend và Backend là hai project độc lập, giao tiếp qua REST API.**

## Cấu trúc

```text
LibraQR-Fullstack/
├── backend/
│   └── LibraQR.Api/
│       ├── Program.cs              # REST endpoints, validation, policies
│       ├── Models/Entities.cs      # User, Book, BookCopy, Loan
│       ├── Data/LibraryDbContext.cs # EF Core + PostgreSQL
│       ├── Data/SeedData.cs        # Demo data
│       ├── Services/AuthService.cs # BCrypt/PBKDF2 + JWT
│       ├── DTOs/Requests.cs
│       └── LibraQR.Api.csproj
└── frontend/
    ├── src/pages/               # Dashboard, Books, Members, Loans, ScannerPage
    ├── src/components/UI.jsx
    ├── src/lib/api.js
    ├── src/main.jsx
    └── package.json
```

## Yêu cầu

- .NET SDK 8+ (project target `net8.0`, khuyến nghị SDK 8+)
- PostgreSQL 14+ (tạo sẵn database, ví dụ `libraqr`)
- Node.js 20+ và npm
- Trình duyệt Chrome, Edge hoặc Safari. Camera trên điện thoại cần HTTPS.

## 1. Chạy Backend (Terminal 1)

```bash
cd backend/LibraQR.Api
```

Cấu hình **chuỗi kết nối PostgreSQL (`ConnectionStrings__Default`)** và **khóa JWT (`LIBRAQR_JWT_KEY`)** (không commit khóa/mật khẩu thật vào repository):

**Windows PowerShell**
```powershell
$env:ConnectionStrings__Default="Host=localhost;Port=5432;Database=libraqr;Username=postgres;Password=YOUR_POSTGRES_PASSWORD"
$env:LIBRAQR_JWT_KEY="local-development-key-change-before-production-2026-12345"
dotnet restore
dotnet run --launch-profile http
```

**macOS / Linux**
```bash
export ConnectionStrings__Default="Host=localhost;Port=5432;Database=libraqr;Username=postgres;Password=YOUR_POSTGRES_PASSWORD"
export LIBRAQR_JWT_KEY="local-development-key-change-before-production-2026-12345"
dotnet restore
dotnet run --launch-profile http
```

Hoặc lưu cục bộ qua `dotnet user-secrets` (chỉ áp dụng khi `ASPNETCORE_ENVIRONMENT=Development`, tức chạy với `--launch-profile http`):

```powershell
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=libraqr;Username=postgres;Password=YOUR_POSTGRES_PASSWORD"
dotnet run --launch-profile http
```

Backend tự động chạy EF Core migration (`MigrateAsync`) và seed dữ liệu demo lúc khởi động lần đầu.

- Swagger: http://localhost:5088/swagger (khi `ASPNETCORE_ENVIRONMENT=Development`)
- Health check: http://localhost:5088/api/health
- Database: PostgreSQL theo `ConnectionStrings:Default`

`launchSettings.json` có profile `http` (cổng `5088`) và khóa JWT thử nghiệm cục bộ để chạy nhanh với `dotnet run --launch-profile http`. Không dùng khóa này cho môi trường thật.

## 2. Chạy Frontend (Terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Mở **http://localhost:5173**. Vite proxy requests `/api` sang Backend `http://localhost:5088`.

Nếu API chạy trên domain hoặc port khác: sao chép `.env.example` thành `.env`, sửa `VITE_API_URL=https://your-api.example.com/api` rồi restart Vite. Khi dùng origin FE khác `http://localhost:5173`, cần cập nhật CORS backend. Dùng proxy localhost là cấu hình mặc định được khuyến nghị cho dev.

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin / Thủ thư | `admin@libraqr.local` | `Admin@123456` |
| Thành viên | `member@libraqr.local` | `Member@123456` |

**Bắt buộc thay tài khoản demo và JWT secret trước khi đưa lên Internet.** Dữ liệu demo chỉ seed khi database chưa có người dùng.

## Quy trình test end-to-end

1. Đăng nhập Admin → **Kho sách** → Thêm sách (số lượng 2 bản).
2. Chọn **QR (2)** → thấy mỗi bản có mã riêng → **In QR** để in tem.
3. Admin tạo thành viên mới ở **Thành viên**.
4. Vào **Quét QR mượn / trả**, chọn **Mượn sách**, quét hoặc nhập mã `LQR-...`, chọn thành viên và hạn trả → xác nhận.
5. Kiểm tra **Kho sách** (số lượng có sẵn giảm), **Tổng quan**, **Phiếu mượn**.
6. Đăng xuất Admin → đăng nhập thành viên → thấy lịch sử của mình, không thấy nút sửa/mượn/trả.
7. Đăng nhập lại Admin → **Trả sách** → quét đúng QR → xác nhận; trạng thái cập nhật.

## API chính

| Method | Endpoint | Quyền | Mục đích |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Nhận JWT token |
| GET | `/api/auth/me` | Login | Thông tin tài khoản |
| GET | `/api/dashboard` | Login | Tổng quan, lọc giao dịch theo quyền |
| GET | `/api/books` | Login | Danh mục sách và bản QR |
| GET | `/api/books/{id}` | Login | Chi tiết sách |
| POST | `/api/books` | Admin | Thêm đầu sách, tạo N bản QR |
| PUT | `/api/books/{id}` | Admin | Chỉnh sửa đầu sách |
| DELETE | `/api/books/{id}` | Admin | Xóa sách chưa từng có giao dịch |
| POST | `/api/books/{id}/copies` | Admin | Thêm bản sách + QR mới |
| PATCH | `/api/copies/{id}/status` | Admin | Đưa vào bảo trì / đánh dấu thất lạc |
| GET | `/api/copies/lookup/{code}` | Admin | Quét/tra cứu bản sách |
| GET | `/api/members` | Admin | Danh sách thành viên |
| POST | `/api/members` | Admin | Tạo tài khoản thành viên |
| PUT | `/api/members/{id}` | Admin | Sửa thành viên |
| GET | `/api/loans` | Login | Tất cả (Admin) / giao dịch cá nhân (Member) |
| POST | `/api/loans/borrow` | Admin | Mượn sách |
| POST | `/api/loans/return` | Admin | Trả sách |
| GET | `/api/health` | Public | Health check |

## Quy tắc nghiệp vụ MVP

- Tối đa 500 **bản sách vật lý**.
- Mỗi bản sách có một mã QR `LQR-XXXXXXXXXXXX` duy nhất, mã này chỉ là định danh; không chứa thông tin cá nhân.
- Chỉ sách `Available` được cho mượn; không thể mượn cùng một bản hai lần.
- Một thành viên tối đa 5 lượt mượn đang hoạt động; hạn trả từ 1–90 ngày.
- Khi trả, phiếu mượn giữ lịch sử; sách trở về trạng thái `Available`.
- Không xóa đầu sách khi đã có lịch sử mượn (giữ tính toàn vẹn dữ liệu).
- Admin xử lý giao dịch; Member chỉ xem được thông tin và lịch sử thuộc tài khoản của mình.

## Lưu ý khi triển khai production

Đây là MVP nền tảng, **chưa phải bản production hardened**. Bản hiện tại đã dùng PostgreSQL, EF Core migration, rate limit cho đăng nhập/đăng ký, audit log và ràng buộc một lượt mượn đang hoạt động trên mỗi bản sách. Trước khi vận hành cần cấu hình HTTPS, CORS domain thật, đổi tài khoản demo/JWT secret, lịch backup tự động, SMTP thật, reset mật khẩu, token refresh hoặc đăng xuất cưỡng bức, logging tập trung, monitoring và kiểm thử tải/concurrency.

## Sao lưu PostgreSQL

Tạo backup thủ công trên máy có PostgreSQL client tools:

```powershell
.\scripts\backup-postgres.ps1 -ConnectionString "Host=localhost;Port=5432;Database=libraqr;Username=postgres;Password=YOUR_PASSWORD"
```

Script tạo file `.dump` trong thư mục `backups`. Hãy đặt lịch chạy hằng ngày bằng Windows Task Scheduler hoặc cơ chế scheduled job của nền tảng triển khai, và lưu bản sao ở nơi tách biệt với máy chủ.

using System.Net.Mail;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using LibraQR.Api.Data;
using LibraQR.Api.DTOs;
using LibraQR.Api.Models;
using LibraQR.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var secret = builder.Configuration["LIBRAQR_JWT_KEY"] ?? builder.Configuration["Jwt:Key"] ?? "";
if (Encoding.UTF8.GetByteCount(secret) < 32) throw new InvalidOperationException("Configure LIBRAQR_JWT_KEY (at least 32 bytes) in environment variables. See README.");
var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString)) throw new InvalidOperationException("Configure ConnectionStrings__Default for PostgreSQL. See README.");
builder.Services.AddDbContext<LibraryDbContext>(o => o.UseNpgsql(connectionString, npgsql => npgsql.EnableRetryOnFailure()));
builder.Services.AddScoped<TokenService>();
builder.Services.AddSingleton<OverdueNotificationService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<OverdueNotificationService>());
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 8, Window = TimeSpan.FromMinutes(1), QueueLimit = 0, AutoReplenishment = true }));
});
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters {
        ValidateIssuer = true, ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidateAudience = true, ValidAudience = builder.Configuration["Jwt:Audience"],
        ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30)
    };
});
builder.Services.AddAuthorization(options => options.AddPolicy("Admin", policy => policy.RequireRole("Admin")));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c => {
    c.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme {
        Name = "Authorization", Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
        Scheme = "bearer", BearerFormat = "JWT", In = Microsoft.OpenApi.Models.ParameterLocation.Header
    });
    c.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement {
        [new Microsoft.OpenApi.Models.OpenApiSecurityScheme {
            Reference = new Microsoft.OpenApi.Models.OpenApiReference { Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme, Id = "Bearer" }
        }] = Array.Empty<string>()
    });
});
var rawOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
if (rawOrigins is null || rawOrigins.Length == 0)
{
    var singleOrigin = builder.Configuration["Cors:AllowedOrigins"];
    if (!string.IsNullOrWhiteSpace(singleOrigin))
        rawOrigins = singleOrigin.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
var allowedOrigins = (rawOrigins ?? ["http://localhost:5173", "http://127.0.0.1:5173"])
    .Select(origin => origin.Trim().TrimEnd('/'))
    .Where(origin => !string.IsNullOrWhiteSpace(origin))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();
if (allowedOrigins.Length == 0)
    allowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
builder.Services.AddCors(o => o.AddPolicy("Frontend", p => p
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()));
var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
    await db.Database.MigrateAsync();
    await SeedData.Initialize(db);
}
if (app.Environment.IsDevelopment()) { app.UseSwagger(); app.UseSwaggerUI(); }
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

static int CurrentUser(ClaimsPrincipal user) => int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : -1;
static object BookDto(Book b) => new {
    b.Id, b.Title, b.Author, b.Isbn, b.Category, b.Publisher, b.Shelf, b.CoverUrl, b.Description,
    total = b.Copies.Count, available = b.Copies.Count(c => c.Status == CopyStatus.Available),
    borrowed = b.Copies.Count(c => c.Status == CopyStatus.Borrowed),
    copies = b.Copies.OrderBy(c => c.Id).Select(c => new { c.Id, c.Code, status = c.Status.ToString() })
};
static object LoanDto(Loan l) => new {
    l.Id, l.MemberId, memberName = l.Member.FullName, l.BookCopyId, l.BookCopy.Code,
    bookTitle = l.BookCopy.Book.Title, bookAuthor = l.BookCopy.Book.Author,
    l.BorrowedAtUtc, l.DueAtUtc, l.ReturnedAtUtc, l.RenewalCount, l.LastRenewedAtUtc, status = l.Status.ToString(), l.Note,
    isOverdue = l.Status == LoanStatus.Borrowed && l.DueAtUtc < DateTime.UtcNow
};
static bool ValidEmail(string? email) => !string.IsNullOrWhiteSpace(email) && email.Trim().Length <= 200 && MailAddress.TryCreate(email.Trim(), out var addr) && addr.Host.Contains('.');
static string NewCopyCode() => "LQR-" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();
static async Task WriteAudit(LibraryDbContext db, ClaimsPrincipal user, HttpContext http, string action, string entityType, object entityId, string? detail = null)
{
    db.AuditLogs.Add(new AuditLog {
        ActorUserId = CurrentUser(user) > 0 ? CurrentUser(user) : null,
        Action = action, EntityType = entityType, EntityId = entityId.ToString() ?? "",
        Detail = detail, IpAddress = http.Connection.RemoteIpAddress?.ToString()
    });
    await Task.CompletedTask;
}

app.MapPost("/api/auth/login", async (LoginRequest req, LibraryDbContext db, TokenService tokens) => {
    if (string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
        return Results.BadRequest(new { message = "Vui lòng nhập đầy đủ email và mật khẩu." });
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == req.Email.Trim().ToLower());
    if (user == null || !Passwords.Verify(req.Password, user.PasswordHash)) return Results.Unauthorized();
    if (!user.IsActive) return Results.Json(new { message = "Tài khoản đã bị khóa. Vui lòng liên hệ thủ thư." }, statusCode: StatusCodes.Status403Forbidden);
    if (Passwords.NeedsUpgrade(user.PasswordHash))
    {
        user.PasswordHash = Passwords.Hash(req.Password);
        await db.SaveChangesAsync();
    }
    return Results.Ok(new { token = tokens.Create(user), user = new { user.Id, user.FullName, user.Email, role = user.Role.ToString(), user.Phone } });
}).AllowAnonymous().RequireRateLimiting("auth");

app.MapPost("/api/auth/register", async (RegisterRequest req, LibraryDbContext db, TokenService tokens, HttpContext http) => {
    if (string.IsNullOrWhiteSpace(req.FullName) || req.FullName.Trim().Length > 200 || !ValidEmail(req.Email) || string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 8)
        return Results.BadRequest(new { message = "Họ tên, email hợp lệ và mật khẩu tối thiểu 8 ký tự là bắt buộc." });
    if (!string.Equals(req.Password, req.ConfirmPassword, StringComparison.Ordinal))
        return Results.BadRequest(new { message = "Xác nhận mật khẩu không khớp." });
    var phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim();
    if (phone != null && phone.Length > 30)
        return Results.BadRequest(new { message = "Số điện thoại tối đa 30 ký tự." });

    var email = req.Email.Trim().ToLowerInvariant();
    if (await db.Users.AnyAsync(u => u.Email == email))
        return Results.Conflict(new { message = "Email đã tồn tại." });

    var user = new AppUser {
        FullName = req.FullName.Trim(),
        Email = email,
        Phone = phone,
        PasswordHash = Passwords.Hash(req.Password),
        Role = UserRole.Member
    };
    db.Users.Add(user);
    await db.SaveChangesAsync();
    db.AuditLogs.Add(new AuditLog { ActorUserId = user.Id, Action = "REGISTER", EntityType = "User", EntityId = user.Id.ToString(), Detail = "Public member registration", IpAddress = http.Connection.RemoteIpAddress?.ToString() });
    await db.SaveChangesAsync();
    return Results.Created($"/api/members/{user.Id}", new { token = tokens.Create(user), user = new { user.Id, user.FullName, user.Email, role = user.Role.ToString(), user.Phone } });
}).AllowAnonymous().RequireRateLimiting("auth");

app.MapGet("/api/auth/me", async (ClaimsPrincipal identity, LibraryDbContext db) => {
    var u = await db.Users.FindAsync(CurrentUser(identity));
    return u == null || !u.IsActive ? Results.Unauthorized() : Results.Ok(new { u.Id, u.FullName, u.Email, role = u.Role.ToString(), u.Phone });
}).RequireAuthorization();

app.MapPut("/api/auth/profile", async (ProfileRequest req, ClaimsPrincipal user, LibraryDbContext db, HttpContext http) => {
    var account = await db.Users.FindAsync(CurrentUser(user));
    if (account == null || !account.IsActive) return Results.Unauthorized();
    if (string.IsNullOrWhiteSpace(req.FullName) || req.FullName.Trim().Length > 200) return Results.BadRequest(new { message = "Họ tên không hợp lệ." });
    var phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim();
    if (phone?.Length > 30) return Results.BadRequest(new { message = "Số điện thoại tối đa 30 ký tự." });
    var changingPassword = !string.IsNullOrWhiteSpace(req.NewPassword) || !string.IsNullOrWhiteSpace(req.CurrentPassword) || !string.IsNullOrWhiteSpace(req.ConfirmNewPassword);
    if (changingPassword)
    {
        if (string.IsNullOrWhiteSpace(req.CurrentPassword) || !Passwords.Verify(req.CurrentPassword, account.PasswordHash)) return Results.BadRequest(new { message = "Mật khẩu hiện tại không đúng." });
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 8) return Results.BadRequest(new { message = "Mật khẩu mới tối thiểu 8 ký tự." });
        if (!string.Equals(req.NewPassword, req.ConfirmNewPassword, StringComparison.Ordinal)) return Results.BadRequest(new { message = "Xác nhận mật khẩu mới không khớp." });
        account.PasswordHash = Passwords.Hash(req.NewPassword);
    }
    account.FullName = req.FullName.Trim(); account.Phone = phone;
    await WriteAudit(db, user, http, changingPassword ? "CHANGE_PASSWORD" : "UPDATE_PROFILE", "User", account.Id);
    await db.SaveChangesAsync();
    return Results.Ok(new { account.Id, account.FullName, account.Email, role = account.Role.ToString(), account.Phone, message = changingPassword ? "Đã cập nhật hồ sơ và mật khẩu." : "Đã cập nhật hồ sơ." });
}).RequireAuthorization();

app.MapGet("/api/notifications", async (ClaimsPrincipal user, LibraryDbContext db, int? take) => {
    var id = CurrentUser(user);
    var notifications = await db.NotificationLogs.Where(x => x.UserId == id).OrderByDescending(x => x.CreatedAtUtc).Take(Math.Clamp(take ?? 20, 1, 100)).Select(x => new { x.Id, x.Type, x.Channel, x.Subject, x.Message, x.CreatedAtUtc }).ToListAsync();
    return Results.Ok(notifications);
}).RequireAuthorization();

app.MapGet("/api/dashboard", async (ClaimsPrincipal user, LibraryDbContext db) => {
    int id = CurrentUser(user);
    bool admin = user.IsInRole("Admin");
    var loans = db.Loans.Where(l => admin || l.MemberId == id);
    return Results.Ok(new {
        bookTitles = await db.Books.CountAsync(),
        totalCopies = await db.Copies.CountAsync(),
        availableCopies = await db.Copies.CountAsync(c => c.Status == CopyStatus.Available),
        borrowedCopies = await db.Copies.CountAsync(c => c.Status == CopyStatus.Borrowed),
        members = admin ? await db.Users.CountAsync(u => u.Role == UserRole.Member && u.IsActive) : 0,
        activeLoans = await loans.CountAsync(l => l.Status == LoanStatus.Borrowed),
        overdueLoans = await loans.CountAsync(l => l.Status == LoanStatus.Borrowed && l.DueAtUtc < DateTime.UtcNow),
        recentLoans = (await loans.Include(l => l.Member).Include(l => l.BookCopy).ThenInclude(c => c.Book)
            .OrderByDescending(l => l.BorrowedAtUtc).Take(6).ToListAsync()).Select(LoanDto)
    });
}).RequireAuthorization();

app.MapGet("/api/books", async (LibraryDbContext db, string? search, string? category) => {
    var query = db.Books.Include(b => b.Copies).AsQueryable();
    if (!string.IsNullOrWhiteSpace(search)) query = query.Where(b => b.Title.Contains(search) || b.Author.Contains(search) || (b.Isbn != null && b.Isbn.Contains(search)));
    if (!string.IsNullOrWhiteSpace(category)) query = query.Where(b => b.Category == category);
    return Results.Ok((await query.OrderByDescending(b => b.Id).ToListAsync()).Select(BookDto));
}).RequireAuthorization();

app.MapGet("/api/books/{id:int}", async (int id, LibraryDbContext db) => {
    var b = await db.Books.Include(x => x.Copies).FirstOrDefaultAsync(x => x.Id == id);
    return b == null ? Results.NotFound() : Results.Ok(BookDto(b));
}).RequireAuthorization();

app.MapPost("/api/books", async (BookRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    if (string.IsNullOrWhiteSpace(req.Title) || string.IsNullOrWhiteSpace(req.Author) || req.Quantity is < 1 or > 500)
        return Results.BadRequest(new { message = "Tên sách, tác giả và số lượng (1–500) là bắt buộc." });
    if (await db.Copies.CountAsync() + req.Quantity > 500) return Results.BadRequest(new { message = "MVP giới hạn tối đa 500 bản sách." });
    var b = new Book { Title = req.Title.Trim(), Author = req.Author.Trim(), Isbn = req.Isbn?.Trim(), Category = req.Category?.Trim() ?? "Khác", Publisher = req.Publisher?.Trim(), Shelf = req.Shelf?.Trim(), CoverUrl = req.CoverUrl?.Trim(), Description = req.Description?.Trim() };
    for (int i = 0; i < req.Quantity; i++) b.Copies.Add(new BookCopy { Code = NewCopyCode() });
    db.Books.Add(b);
    await db.SaveChangesAsync();
    await WriteAudit(db, user, http, "CREATE", "Book", b.Id, $"{b.Title}; quantity={req.Quantity}");
    await db.SaveChangesAsync();
    return Results.Created($"/api/books/{b.Id}", BookDto(b));
}).RequireAuthorization("Admin");

app.MapPut("/api/books/{id:int}", async (int id, BookRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    if (string.IsNullOrWhiteSpace(req.Title) || string.IsNullOrWhiteSpace(req.Author)) return Results.BadRequest(new { message = "Tên sách và tác giả không được trống." });
    var b = await db.Books.Include(x => x.Copies).FirstOrDefaultAsync(x => x.Id == id);
    if (b == null) return Results.NotFound();
    b.Title = req.Title.Trim(); b.Author = req.Author.Trim(); b.Isbn = req.Isbn?.Trim(); b.Category = req.Category?.Trim() ?? "Khác";
    b.Publisher = req.Publisher?.Trim(); b.Shelf = req.Shelf?.Trim(); b.CoverUrl = req.CoverUrl?.Trim(); b.Description = req.Description?.Trim();
    await WriteAudit(db, user, http, "UPDATE", "Book", b.Id, b.Title);
    await db.SaveChangesAsync();
    return Results.Ok(BookDto(b));
}).RequireAuthorization("Admin");

app.MapPost("/api/books/{id:int}/copies", async (int id, LibraryDbContext db) => {
    if (await db.Copies.CountAsync() >= 500) return Results.BadRequest(new { message = "MVP giới hạn 500 bản sách." });
    var b = await db.Books.FindAsync(id);
    if (b == null) return Results.NotFound();
    var copy = new BookCopy { BookId = id, Code = NewCopyCode() }; db.Copies.Add(copy);
    await db.SaveChangesAsync();
    return Results.Ok(new { copy.Id, copy.Code, status = copy.Status.ToString() });
}).RequireAuthorization("Admin");

app.MapPatch("/api/copies/{id:int}/status", async (int id, CopyStatusRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    var copy = await db.Copies.FindAsync(id);
    if (copy == null) return Results.NotFound();
    if (copy.Status == CopyStatus.Borrowed) return Results.Conflict(new { message = "Phải trả sách trước khi đổi trạng thái." });
    if (!Enum.TryParse<CopyStatus>(req.Status, true, out var status) || status == CopyStatus.Borrowed) return Results.BadRequest(new { message = "Trạng thái không hợp lệ." });
    copy.Status = status; await WriteAudit(db, user, http, "CHANGE_STATUS", "BookCopy", copy.Id, $"{copy.Code}; {status}"); await db.SaveChangesAsync(); return Results.Ok(new { copy.Id, status = copy.Status.ToString() });
}).RequireAuthorization("Admin");

app.MapDelete("/api/books/{id:int}", async (int id, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    var b = await db.Books.Include(x => x.Copies).FirstOrDefaultAsync(x => x.Id == id);
    if (b == null) return Results.NotFound();
    var ids = b.Copies.Select(c => c.Id).ToArray();
    if (await db.Loans.AnyAsync(l => ids.Contains(l.BookCopyId))) return Results.Conflict(new { message = "Sách đã có lịch sử mượn, không thể xóa. Hãy giữ lại để bảo toàn dữ liệu." });
    await WriteAudit(db, user, http, "DELETE", "Book", b.Id, b.Title); db.Copies.RemoveRange(b.Copies); db.Books.Remove(b); await db.SaveChangesAsync(); return Results.NoContent();
}).RequireAuthorization("Admin");

app.MapGet("/api/copies/lookup/{code}", async (string code, LibraryDbContext db) => {
    var c = await db.Copies.Include(c => c.Book).FirstOrDefaultAsync(x => x.Code == code);
    return c == null ? Results.NotFound(new { message = "Không tìm thấy QR sách." }) : Results.Ok(new { c.Id, c.Code, status = c.Status.ToString(), c.BookId, c.Book.Title, c.Book.Author });
}).RequireAuthorization("Admin");

app.MapGet("/api/members", async (LibraryDbContext db, string? search) => {
    var q = db.Users.Where(u => u.Role == UserRole.Member).AsQueryable();
    if (!string.IsNullOrWhiteSpace(search)) q = q.Where(u => u.FullName.Contains(search) || u.Email.Contains(search));
    return Results.Ok(await q.OrderBy(u => u.FullName).Select(u => new { u.Id, u.FullName, u.Email, u.Phone, u.IsActive, u.CreatedAtUtc }).ToListAsync());
}).RequireAuthorization("Admin");

app.MapPost("/api/members", async (MemberRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    if (string.IsNullOrWhiteSpace(req.FullName) || !ValidEmail(req.Email) || string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 8)
        return Results.BadRequest(new { message = "Họ tên, email hợp lệ và mật khẩu tối thiểu 8 ký tự là bắt buộc." });
    var email = req.Email.Trim().ToLower();
    if (await db.Users.AnyAsync(u => u.Email == email)) return Results.Conflict(new { message = "Email đã tồn tại." });
    var u = new AppUser { FullName = req.FullName.Trim(), Email = email, Phone = req.Phone?.Trim(), PasswordHash = Passwords.Hash(req.Password), Role = UserRole.Member };
    db.Users.Add(u); await db.SaveChangesAsync(); await WriteAudit(db, user, http, "CREATE", "Member", u.Id, u.Email); await db.SaveChangesAsync(); return Results.Created($"/api/members/{u.Id}", new { u.Id, u.FullName, u.Email, u.Phone, u.IsActive });
}).RequireAuthorization("Admin");

app.MapPut("/api/members/{id:int}", async (int id, MemberRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    var u = await db.Users.FindAsync(id);
    if (u == null || u.Role != UserRole.Member) return Results.NotFound();
    if (string.IsNullOrWhiteSpace(req.FullName) || !ValidEmail(req.Email)) return Results.BadRequest(new { message = "Thông tin không hợp lệ." });
    var email = req.Email.Trim().ToLower();
    if (await db.Users.AnyAsync(x => x.Id != id && x.Email == email)) return Results.Conflict(new { message = "Email đã tồn tại." });
    u.FullName = req.FullName.Trim(); u.Email = email; u.Phone = req.Phone?.Trim();
    if (!string.IsNullOrWhiteSpace(req.Password)) { if (req.Password.Length < 8) return Results.BadRequest(new { message = "Mật khẩu tối thiểu 8 ký tự." }); u.PasswordHash = Passwords.Hash(req.Password); }
    await WriteAudit(db, user, http, "UPDATE", "Member", u.Id, u.Email); await db.SaveChangesAsync(); return Results.Ok(new { u.Id, u.FullName, u.Email, u.Phone, u.IsActive });
}).RequireAuthorization("Admin");

app.MapGet("/api/loans", async (ClaimsPrincipal user, LibraryDbContext db, string? status) => {
    var id = CurrentUser(user);
    var q = db.Loans.Include(l => l.Member).Include(l => l.BookCopy).ThenInclude(c => c.Book)
        .Where(l => user.IsInRole("Admin") || l.MemberId == id).AsQueryable();
    if (string.Equals(status, "active", StringComparison.OrdinalIgnoreCase)) q = q.Where(l => l.Status == LoanStatus.Borrowed);
    if (string.Equals(status, "returned", StringComparison.OrdinalIgnoreCase)) q = q.Where(l => l.Status == LoanStatus.Returned);
    return Results.Ok((await q.OrderByDescending(l => l.BorrowedAtUtc).ToListAsync()).Select(LoanDto));
}).RequireAuthorization();

app.MapPost("/api/loans/borrow", async (BorrowRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    if (req.Days is < 1 or > 90) return Results.BadRequest(new { message = "Số ngày mượn phải từ 1–90." });
    await using var tx = await db.Database.BeginTransactionAsync();
    var member = await db.Users.FindAsync(req.MemberId);
    if (member == null || !member.IsActive || member.Role != UserRole.Member) return Results.BadRequest(new { message = "Thành viên không hợp lệ." });
    var copy = await db.Copies.FirstOrDefaultAsync(c => c.Code == req.CopyCode);
    if (copy == null) return Results.NotFound(new { message = "Không tìm thấy QR sách." });
    if (copy.Status != CopyStatus.Available) return Results.Conflict(new { message = "Cuốn sách này không sẵn sàng cho mượn." });
    var expiredReservations = await db.Reservations.Where(r => r.BookId == copy.BookId && r.Status == ReservationStatus.Ready && r.ExpiresAtUtc <= DateTime.UtcNow).ToListAsync();
    foreach (var expired in expiredReservations) expired.Status = ReservationStatus.Cancelled;
    var readyFor = await db.Reservations.Where(r => r.BookId == copy.BookId && r.Status == ReservationStatus.Ready).OrderBy(r => r.ReadyAtUtc).FirstOrDefaultAsync();
    if (readyFor != null && readyFor.MemberId != member.Id)
        return Results.Conflict(new { message = "Sách này đang được giữ cho một thành viên đã đặt trước." });
    if (await db.Loans.AnyAsync(l => l.BookCopyId == copy.Id && l.Status == LoanStatus.Borrowed)) return Results.Conflict(new { message = "Sách đã được mượn." });
    if (await db.Loans.CountAsync(l => l.MemberId == member.Id && l.Status == LoanStatus.Borrowed) >= 5) return Results.BadRequest(new { message = "Mỗi thành viên được mượn tối đa 5 cuốn." });
    var readyReservation = await db.Reservations.FirstOrDefaultAsync(r => r.BookId == copy.BookId && r.MemberId == member.Id && r.Status == ReservationStatus.Ready);
    if (readyReservation != null) readyReservation.Status = ReservationStatus.Fulfilled;
    var loan = new Loan { MemberId = member.Id, BookCopyId = copy.Id, BorrowedAtUtc = DateTime.UtcNow, DueAtUtc = DateTime.UtcNow.AddDays(req.Days), Note = req.Note };
    copy.Status = CopyStatus.Borrowed; db.Loans.Add(loan);
    await WriteAudit(db, user, http, "BORROW", "Loan", copy.Code, $"member={member.Id}; days={req.Days}");
    try { await db.SaveChangesAsync(); await tx.CommitAsync(); }
    catch (DbUpdateException) { await tx.RollbackAsync(); return Results.Conflict(new { message = "Sách vừa được thao tác trên thiết bị khác. Vui lòng quét lại." }); }
    return Results.Ok(new { loan.Id, loan.MemberId, loan.BookCopyId, loan.DueAtUtc, message = "Mượn sách thành công." });
}).RequireAuthorization("Admin");

app.MapPost("/api/loans/return", async (ReturnRequest req, LibraryDbContext db, ClaimsPrincipal user, HttpContext http) => {
    await using var tx = await db.Database.BeginTransactionAsync();
    var copy = await db.Copies.FirstOrDefaultAsync(c => c.Code == req.CopyCode);
    if (copy == null) return Results.NotFound(new { message = "Không tìm thấy QR sách." });
    var loan = await db.Loans.Where(l => l.BookCopyId == copy.Id && l.Status == LoanStatus.Borrowed).OrderByDescending(l => l.BorrowedAtUtc).FirstOrDefaultAsync();
    if (loan == null) return Results.Conflict(new { message = "Không có phiếu mượn đang hoạt động." });
    loan.Status = LoanStatus.Returned; loan.ReturnedAtUtc = DateTime.UtcNow; copy.Status = CopyStatus.Available;
    var nextReservation = await db.Reservations.Where(r => r.BookId == copy.BookId && r.Status == ReservationStatus.Waiting).OrderBy(r => r.CreatedAtUtc).FirstOrDefaultAsync();
    if (nextReservation != null) { nextReservation.Status = ReservationStatus.Ready; nextReservation.ReadyAtUtc = DateTime.UtcNow; nextReservation.ExpiresAtUtc = DateTime.UtcNow.AddDays(2); }
    await WriteAudit(db, user, http, "RETURN", "Loan", loan.Id, copy.Code);
    await db.SaveChangesAsync(); await tx.CommitAsync();
    return Results.Ok(new { loan.Id, loan.ReturnedAtUtc, message = "Trả sách thành công." });
}).RequireAuthorization("Admin");

app.MapPost("/api/loans/{id:int}/renew", async (int id, RenewLoanRequest req, ClaimsPrincipal user, LibraryDbContext db, HttpContext http) => {
    if (req.Days is < 1 or > 30) return Results.BadRequest(new { message = "Gia hạn từ 1 đến 30 ngày." });
    var loan = await db.Loans.Include(x => x.BookCopy).FirstOrDefaultAsync(x => x.Id == id);
    if (loan == null) return Results.NotFound();
    if (!user.IsInRole("Admin") && loan.MemberId != CurrentUser(user)) return Results.Forbid();
    if (loan.Status != LoanStatus.Borrowed) return Results.Conflict(new { message = "Chỉ gia hạn phiếu đang mượn." });
    if (loan.DueAtUtc < DateTime.UtcNow) return Results.Conflict(new { message = "Sách đã quá hạn, vui lòng liên hệ thủ thư." });
    if (loan.RenewalCount >= 2) return Results.Conflict(new { message = "Phiếu mượn đã đạt tối đa 2 lần gia hạn." });
    var hasQueue = await db.Reservations.AnyAsync(x => x.BookId == loan.BookCopy.BookId && (x.Status == ReservationStatus.Waiting || x.Status == ReservationStatus.Ready));
    if (hasQueue) return Results.Conflict(new { message = "Sách đang có người đặt trước, không thể gia hạn." });
    loan.DueAtUtc = loan.DueAtUtc.AddDays(req.Days); loan.RenewalCount++; loan.LastRenewedAtUtc = DateTime.UtcNow;
    await WriteAudit(db, user, http, "RENEW", "Loan", loan.Id, $"days={req.Days}; count={loan.RenewalCount}");
    await db.SaveChangesAsync();
    return Results.Ok(new { loan.Id, loan.DueAtUtc, loan.RenewalCount, message = "Gia hạn thành công." });
}).RequireAuthorization();

app.MapGet("/api/reservations", async (ClaimsPrincipal user, LibraryDbContext db) => {
    var query = db.Reservations.Include(x => x.Book).Include(x => x.Member).AsQueryable();
    var currentUserId = CurrentUser(user);
    if (!user.IsInRole("Admin")) query = query.Where(x => x.MemberId == currentUserId);
    var result = await query.OrderByDescending(x => x.CreatedAtUtc).Select(x => new { x.Id, x.BookId, bookTitle = x.Book.Title, x.MemberId, memberName = x.Member.FullName, status = x.Status.ToString(), x.CreatedAtUtc, x.ReadyAtUtc, x.ExpiresAtUtc }).ToListAsync();
    return Results.Ok(result);
}).RequireAuthorization();

app.MapPost("/api/reservations", async (ReservationRequest req, ClaimsPrincipal user, LibraryDbContext db, HttpContext http) => {
    var memberId = CurrentUser(user);
    var book = await db.Books.Include(x => x.Copies).FirstOrDefaultAsync(x => x.Id == req.BookId);
    if (book == null) return Results.NotFound(new { message = "Không tìm thấy sách." });
    if (book.Copies.Any(x => x.Status == CopyStatus.Available)) return Results.Conflict(new { message = "Sách hiện còn sẵn, không cần đặt trước." });
    if (await db.Reservations.AnyAsync(x => x.BookId == req.BookId && x.MemberId == memberId && (x.Status == ReservationStatus.Waiting || x.Status == ReservationStatus.Ready))) return Results.Conflict(new { message = "Bạn đã đặt trước đầu sách này." });
    var reservation = new Reservation { BookId = req.BookId, MemberId = memberId };
    db.Reservations.Add(reservation); await db.SaveChangesAsync();
    await WriteAudit(db, user, http, "RESERVE", "Book", req.BookId, book.Title); await db.SaveChangesAsync();
    return Results.Created($"/api/reservations/{reservation.Id}", new { reservation.Id, status = reservation.Status.ToString(), message = "Đã thêm vào danh sách chờ." });
}).RequireAuthorization();

app.MapDelete("/api/reservations/{id:int}", async (int id, ClaimsPrincipal user, LibraryDbContext db, HttpContext http) => {
    var reservation = await db.Reservations.FindAsync(id);
    if (reservation == null) return Results.NotFound();
    if (!user.IsInRole("Admin") && reservation.MemberId != CurrentUser(user)) return Results.Forbid();
    if (reservation.Status is ReservationStatus.Cancelled or ReservationStatus.Fulfilled) return Results.Conflict(new { message = "Không thể hủy yêu cầu này." });
    reservation.Status = ReservationStatus.Cancelled;
    await WriteAudit(db, user, http, "CANCEL_RESERVATION", "Reservation", reservation.Id);
    await db.SaveChangesAsync(); return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/reports/statistics", async (DateTime? from, DateTime? to, LibraryDbContext db) => {
    var start = (from ?? DateTime.UtcNow.AddDays(-30)).Date;
    var end = (to ?? DateTime.UtcNow).Date.AddDays(1);
    if (end <= start || end - start > TimeSpan.FromDays(366)) return Results.BadRequest(new { message = "Khoảng thời gian không hợp lệ (tối đa 366 ngày)." });
    var loans = db.Loans.Where(x => x.BorrowedAtUtc >= start && x.BorrowedAtUtc < end);
    var byCategory = await loans.Include(x => x.BookCopy).ThenInclude(x => x.Book).GroupBy(x => x.BookCopy.Book.Category).Select(g => new { category = g.Key, loans = g.Count(), returned = g.Count(x => x.Status == LoanStatus.Returned) }).OrderByDescending(x => x.loans).ToListAsync();
    var byDay = await loans.GroupBy(x => x.BorrowedAtUtc.Date).Select(g => new { date = g.Key, loans = g.Count() }).OrderBy(x => x.date).ToListAsync();
    return Results.Ok(new { from = start, to = end.AddTicks(-1), totalLoans = await loans.CountAsync(), activeLoans = await loans.CountAsync(x => x.Status == LoanStatus.Borrowed), overdueLoans = await loans.CountAsync(x => x.Status == LoanStatus.Borrowed && x.DueAtUtc < DateTime.UtcNow), byCategory, byDay });
}).RequireAuthorization("Admin");

app.MapGet("/api/audit-logs", async (int? take, LibraryDbContext db) => Results.Ok(await db.AuditLogs.OrderByDescending(x => x.CreatedAtUtc).Take(Math.Clamp(take ?? 100, 1, 500)).ToListAsync())).RequireAuthorization("Admin");
app.MapPost("/api/admin/overdue-notifications/run", async (OverdueNotificationService notifier) => Results.Ok(new { created = await notifier.RunOnceAsync(), message = "Đã kiểm tra thông báo quá hạn." })).RequireAuthorization("Admin");

app.MapGet("/api/recommendations", async (int? bookId, int? memberId, int? limit, ClaimsPrincipal user, LibraryDbContext db) => {
    bool admin = user.IsInRole("Admin");
    int currentId = CurrentUser(user);
    int targetMemberId = admin ? (memberId ?? currentId) : currentId;

    var books = await db.Books.Include(b => b.Copies).OrderBy(b => b.Id).ToListAsync();
    List<int> likedIds;
    string mode;

    if (bookId.HasValue)
    {
        if (!books.Any(b => b.Id == bookId.Value))
            return Results.NotFound(new { message = "Không tìm thấy sách mẫu." });
        likedIds = [bookId.Value];
        mode = "book";
    }
    else
    {
        likedIds = await db.Loans
            .Where(l => l.MemberId == targetMemberId)
            .Select(l => l.BookCopy.BookId)
            .Distinct()
            .ToListAsync();
        mode = "history";
    }

    if (likedIds.Count == 0)
        return Results.Ok(new {
            mode,
            sourceBooks = Array.Empty<string>(),
            recommendations = Array.Empty<object>(),
            message = "Chưa có lịch sử mượn. Hãy chọn một sách mẫu để xem AI gợi ý."
        });

    var result = BookRecommendation.Recommend(books, likedIds, limit ?? 5);
    var sourceNames = books.Where(b => likedIds.Contains(b.Id)).Select(b => b.Title).ToList();
    return Results.Ok(new {
        mode,
        sourceBooks = sourceNames,
        recommendations = result,
        message = result.Count == 0
            ? "Không tìm thấy sách phù hợp đang còn sẵn."
            : "Đã tính điểm bằng ML.NET TF-IDF và Cosine Similarity."
    });
}).RequireAuthorization();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok", service = "LibraQR.Api", time = DateTime.UtcNow }));
app.Run();

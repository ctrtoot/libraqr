using LibraQR.Api.Models;
using LibraQR.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace LibraQR.Api.Data;

public static class SeedData
{
    private sealed record BookSeed(
        string Title,
        string Author,
        string Isbn,
        string Category,
        string Publisher,
        string Shelf,
        string CoverUrl,
        string Description,
        int Copies = 2);

    private static readonly BookSeed[] Catalog =
    [
        // Công nghệ
        new("Clean Code", "Robert C. Martin", "9780132350884", "Công nghệ", "Prentice Hall", "C1", "/covers/clean-code.svg",
            "Kỹ thuật viết mã sạch, đặt tên rõ ràng, thiết kế hàm gọn gàng, refactoring và nâng cao chất lượng phần mềm.", 3),
        new("C# Cơ Bản", "Nhóm tác giả", "9786043001129", "Công nghệ", "NXB Khoa Học & Kỹ Thuật", "C1", "/covers/csharp-co-ban.svg",
            "Học lập trình C# và .NET từ nền tảng: biến, hàm, lớp, lập trình hướng đối tượng và xây dựng ứng dụng phần mềm.", 3),
        new("Python Cho Người Mới", "Nhóm tác giả", "9786043002058", "Công nghệ", "NXB Thông Tin & Truyền Thông", "C2", "/covers/python-cho-nguoi-moi.svg",
            "Lập trình Python cơ bản, cấu trúc dữ liệu, hàm, xử lý file, bài tập viết code và tự động hóa phần mềm.", 2),
        new("Cấu Trúc Dữ Liệu & Giải Thuật", "Nguyễn Đức Nghĩa", "9786043003192", "Công nghệ", "NXB Bách Khoa", "C2", "/covers/cau-truc-du-lieu.svg",
            "Thuật toán sắp xếp, tìm kiếm, cây, đồ thị, quy hoạch động và phân tích độ phức tạp cho lập trình máy tính.", 3),
        new("Thiết Kế Cơ Sở Dữ Liệu", "Lê Tiến Vương", "9786043004106", "Công nghệ", "NXB Giáo Dục", "C3", "/covers/thiet-ke-csdl.svg",
            "SQL, chuẩn hóa dữ liệu, mô hình quan hệ, đánh chỉ mục PostgreSQL và thiết kế hệ thống quản lý thông tin.", 2),
        new("Designing Data-Intensive Applications", "Martin Kleppmann", "9781449373320", "Công nghệ", "O'Reilly Media", "C3", "/covers/ddia.svg",
            "Kiến trúc hệ thống dữ liệu phân tán, replication, partitioning, transaction và xử lý dữ liệu quy mô lớn.", 2),
        new("Refactoring", "Martin Fowler", "9780134757599", "Công nghệ", "Addison-Wesley", "C1", "/covers/refactoring.svg",
            "Tái cấu trúc mã nguồn an toàn, nhận diện code smell, cải thiện kiến trúc và khả năng bảo trì phần mềm.", 2),

        // Văn học
        new("Nhà Giả Kim", "Paulo Coelho", "9786041145023", "Văn học", "NXB Văn Học", "A1", "/covers/nha-gia-kim.svg",
            "Tiểu thuyết văn học nổi tiếng về hành trình theo đuổi ước mơ, lắng nghe trái tim và khám phá ý nghĩa cuộc sống.", 3),
        new("Dế Mèn Phiêu Lưu Ký", "Tô Hoài", "9786042183017", "Văn học", "NXB Kim Đồng", "A1", "/covers/de-men.svg",
            "Tác phẩm văn học thiếu nhi kinh điển kể về chuyến phiêu lưu, tình bạn, bài học trưởng thành và khát vọng hòa bình.", 2),
        new("Tuổi Thơ Dữ Dội", "Phùng Quán", "9786042179058", "Văn học", "NXB Kim Đồng", "A2", "/covers/tuoi-tho-du-doi.svg",
            "Tiểu thuyết văn học lịch sử xúc động về tuổi trẻ, lòng dũng cảm, tình đồng đội và tinh thần yêu nước.", 2),
        new("Hoàng Tử Bé", "Antoine de Saint-Exupéry", "9786041152014", "Văn học", "NXB Hội Nhà Văn", "A2", "/covers/hoang-tu-be.svg",
            "Câu chuyện văn học triết lý nhẹ nhàng về tình bạn, tình yêu thương và cách nhìn thế giới bằng trái tim.", 2),
        new("Giết Con Chim Nhại", "Harper Lee", "9786041160897", "Văn học", "NXB Văn Học", "A3", "/covers/giet-con-chim-nhai.svg",
            "Tiểu thuyết kinh điển về công lý, lòng nhân ái, sự trưởng thành và đấu tranh chống định kiến xã hội.", 2),

        // Kỹ năng
        new("Đắc Nhân Tâm", "Dale Carnegie", "9786043182019", "Kỹ năng", "NXB Tổng Hợp TP.HCM", "B1", "/covers/dac-nhan-tam.svg",
            "Nghệ thuật giao tiếp, lắng nghe, thuyết phục người khác, xây dựng mối quan hệ và kỹ năng sống tích cực.", 3),
        new("Atomic Habits", "James Clear", "9780735211292", "Kỹ năng", "Avery", "B1", "/covers/atomic-habits.svg",
            "Phương pháp xây dựng thói quen tốt, loại bỏ thói quen xấu, thay đổi hành vi nhỏ mỗi ngày để phát triển bản thân.", 3),
        new("Tư Duy Nhanh Và Chậm", "Daniel Kahneman", "9786043201055", "Kỹ năng", "NXB Thế Giới", "B2", "/covers/tu-duy-nhanh-va-cham.svg",
            "Tâm lý học hành vi, hai hệ thống tư duy, thiên kiến nhận thức và cách con người đưa ra quyết định.", 2),
        new("7 Thói Quen Hiệu Quả", "Stephen R. Covey", "9786043210088", "Kỹ năng", "NXB Trẻ", "B2", "/covers/7-thoi-quen.svg",
            "Nguyên lý phát triển bản thân, quản lý thời gian, tư duy chủ động, hợp tác và cân bằng cuộc sống.", 2),
        new("Deep Work", "Cal Newport", "9781455586691", "Kỹ năng", "Grand Central Publishing", "B3", "/covers/deep-work.svg",
            "Kỹ năng làm việc sâu, tập trung cao độ trong thế giới nhiều xao nhãng để tạo ra giá trị vượt trội.", 2),

        // Kinh tế
        new("Cha Giàu Cha Nghèo", "Robert T. Kiyosaki", "9786043221015", "Kinh tế", "NXB Trẻ", "E1", "/covers/cha-giau-cha-ngheo.svg",
            "Tư duy tài chính cá nhân, phân biệt tài sản và tiêu sản, đầu tư thông minh và tự do tài chính.", 2),
        new("Tâm Lý Học Về Tiền", "Morgan Housel", "9786043234510", "Kinh tế", "NXB Dân Trí", "E1", "/covers/tam-ly-hoc-ve-tien.svg",
            "Những bài học về hành vi tài chính, quản lý rủi ro, tiết kiệm dài hạn và tâm lý khi đầu tư tiền bạc.", 3),
        new("Khởi Nghiệp Tinh Gọn", "Eric Ries", "9780307887894", "Kinh tế", "Crown Business", "E2", "/covers/khoi-nghiep-tinh-gon.svg",
            "Phương pháp xây dựng sản phẩm MVP, đo lường phản hồi khách hàng nhanh và tối ưu nguồn lực startup.", 2),
        new("Từ Tốt Đến Vĩ Đại", "Jim Collins", "9780066620992", "Kinh tế", "HarperBusiness", "E2", "/covers/tu-tot-den-vi-dai.svg",
            "Nghiên cứu quản trị doanh nghiệp, lãnh đạo cấp độ 5, văn hóa kỷ luật và chiến lược tăng trưởng bền vững.", 2),

        // Lịch sử
        new("Sapiens: Lược Sử Loài Người", "Yuval Noah Harari", "9786043250114", "Lịch sử", "NXB Tri Thức", "D1", "/covers/sapiens.svg",
            "Lịch sử loài người từ thời kỳ đồ đá, cách mạng nhận thức, nông nghiệp, văn minh đến xã hội hiện đại.", 3),
        new("Homo Deus: Lược Sử Tương Lai", "Yuval Noah Harari", "9786043250220", "Lịch sử", "NXB Thế Giới", "D1", "/covers/homo-deus.svg",
            "Dự báo tương lai nhân loại, trí tuệ nhân tạo, công nghệ sinh học và những biến đổi của xã hội.", 2),
        new("Súng, Vi Trùng Và Thép", "Jared Diamond", "9786043250992", "Lịch sử", "NXB Tri Thức", "D2", "/covers/sung-vi-trung-va-thep.svg",
            "Lịch sử phát triển các nền văn minh nhân loại qua góc nhìn địa lý, nông nghiệp, công nghệ và sinh học.", 2),

        // Khoa học
        new("Lược Sử Thời Gian", "Stephen Hawking", "9780553380163", "Khoa học", "Bantam Books", "F1", "/covers/luoc-su-thoi-gian.svg",
            "Khám phá vật lý thiên văn, vụ nổ Big Bang, hố đen, không gian, thời gian và nguồn gốc vũ trụ.", 2),
        new("Vũ Trụ Trong Vỏ Hạt Dẻ", "Stephen Hawking", "9786043260151", "Khoa học", "NXB Trẻ", "F1", "/covers/vu-tru-trong-vo-hat-de.svg",
            "Thuyết tương đối, cơ học lượng tử, du hành thời gian và những bí ẩn hiện đại của vũ trụ học.", 2)
    ];

    public static async Task Initialize(LibraryDbContext db)
    {
        var existingEmails = (await db.Users.Select(u => u.Email).ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var demoUsers = new[]
        {
            new AppUser { FullName = "Quản trị thư viện", Email = "admin@libraqr.local", PasswordHash = Passwords.Hash("Admin@123456"), Role = UserRole.Admin },
            new AppUser { FullName = "Nguyễn Minh Anh", Email = "member@libraqr.local", PasswordHash = Passwords.Hash("Member@123456"), Role = UserRole.Member, Phone = "0900000000" },
            new AppUser { FullName = "Trần Thùy Linh", Email = "linh.tran@libraqr.local", PasswordHash = Passwords.Hash("Member@123456"), Role = UserRole.Member, Phone = "0901112233" },
            new AppUser { FullName = "Lê Đăng Khoa", Email = "khoa.le@libraqr.local", PasswordHash = Passwords.Hash("Member@123456"), Role = UserRole.Member, Phone = "0902223344" }
        };

        foreach (var u in demoUsers)
        {
            if (!existingEmails.Contains(u.Email))
                db.Users.Add(u);
        }

        var existingBooks = await db.Books.Include(b => b.Copies).ToListAsync();
        var byTitle = existingBooks.ToDictionary(b => b.Title, StringComparer.OrdinalIgnoreCase);

        foreach (var item in Catalog)
        {
            if (byTitle.TryGetValue(item.Title, out var existing))
            {
                if (string.IsNullOrWhiteSpace(existing.Description)) existing.Description = item.Description;
                if (string.IsNullOrWhiteSpace(existing.Isbn)) existing.Isbn = item.Isbn;
                if (string.IsNullOrWhiteSpace(existing.Publisher)) existing.Publisher = item.Publisher;
                if (string.IsNullOrWhiteSpace(existing.Shelf)) existing.Shelf = item.Shelf;
                if (string.IsNullOrWhiteSpace(existing.CoverUrl)) existing.CoverUrl = item.CoverUrl;
                continue;
            }

            var book = new Book
            {
                Title = item.Title,
                Author = item.Author,
                Isbn = item.Isbn,
                Category = item.Category,
                Publisher = item.Publisher,
                Shelf = item.Shelf,
                CoverUrl = item.CoverUrl,
                Description = item.Description
            };
            for (int i = 0; i < item.Copies; i++)
                book.Copies.Add(new BookCopy { Code = "LQR-" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant() });

            db.Books.Add(book);
        }

        await db.SaveChangesAsync();

        // Seed sample loans once when database has no loan history yet.
        if (!await db.Loans.AnyAsync())
        {
            var members = await db.Users.Where(u => u.Role == UserRole.Member && u.IsActive).OrderBy(u => u.Id).ToListAsync();
            var availableCopies = await db.Copies.Include(c => c.Book).Where(c => c.Status == CopyStatus.Available).OrderBy(c => c.Id).ToListAsync();

            if (members.Count > 0 && availableCopies.Count >= 4)
            {
                var now = DateTime.UtcNow;
                var m1 = members[0];
                var m2 = members.Count > 1 ? members[1] : m1;

                var c0 = availableCopies[0]; // Returned
                var c1 = availableCopies[1]; // Returned
                var c2 = availableCopies[2]; // Active
                var c3 = availableCopies[3]; // Active (overdue)

                c2.Status = CopyStatus.Borrowed;
                c3.Status = CopyStatus.Borrowed;

                db.Loans.AddRange(
                    new Loan
                    {
                        MemberId = m1.Id,
                        BookCopyId = c0.Id,
                        BorrowedAtUtc = now.AddDays(-20),
                        DueAtUtc = now.AddDays(-6),
                        ReturnedAtUtc = now.AddDays(-8),
                        Status = LoanStatus.Returned,
                        Note = "Đã trả đúng hạn"
                    },
                    new Loan
                    {
                        MemberId = m1.Id,
                        BookCopyId = c1.Id,
                        BorrowedAtUtc = now.AddDays(-14),
                        DueAtUtc = now.AddDays(0),
                        ReturnedAtUtc = now.AddDays(-2),
                        Status = LoanStatus.Returned,
                        Note = "Dữ liệu mẫu lịch sử mượn"
                    },
                    new Loan
                    {
                        MemberId = m1.Id,
                        BookCopyId = c2.Id,
                        BorrowedAtUtc = now.AddDays(-3),
                        DueAtUtc = now.AddDays(11),
                        Status = LoanStatus.Borrowed,
                        Note = "Phiếu mượn đang hoạt động"
                    },
                    new Loan
                    {
                        MemberId = m2.Id,
                        BookCopyId = c3.Id,
                        BorrowedAtUtc = now.AddDays(-18),
                        DueAtUtc = now.AddDays(-4),
                        Status = LoanStatus.Borrowed,
                        Note = "Phiếu mượn quá hạn mẫu"
                    }
                );

                await db.SaveChangesAsync();
            }
        }
    }
}

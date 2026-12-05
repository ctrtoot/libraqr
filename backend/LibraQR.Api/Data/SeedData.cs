using LibraQR.Api.Models;
using LibraQR.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace LibraQR.Api.Data;

public static class SeedData
{
    public static async Task Initialize(LibraryDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var admin = new AppUser { FullName = "Quản trị thư viện", Email = "admin@libraqr.local", PasswordHash = Passwords.Hash("Admin@123456"), Role = UserRole.Admin };
        var member = new AppUser { FullName = "Nguyễn Minh Anh", Email = "member@libraqr.local", PasswordHash = Passwords.Hash("Member@123456"), Role = UserRole.Member, Phone = "0900000000" };
        db.Users.AddRange(admin, member);
        var books = new[] {
            new Book { Title = "Nhà Giả Kim", Author = "Paulo Coelho", Category = "Văn học", Shelf = "A1", Description = "Tiểu thuyết về hành trình theo đuổi ước mơ." },
            new Book { Title = "Đắc Nhân Tâm", Author = "Dale Carnegie", Category = "Kỹ năng", Shelf = "B2" },
            new Book { Title = "Clean Code", Author = "Robert C. Martin", Category = "Công nghệ", Shelf = "C1" },
            new Book { Title = "Atomic Habits", Author = "James Clear", Category = "Phát triển bản thân", Shelf = "B1" },
            new Book { Title = "Sapiens: Lược Sử Loài Người", Author = "Yuval Noah Harari", Category = "Lịch sử", Shelf = "D1" }
        };
        db.Books.AddRange(books);
        foreach (var (book, count) in books.Select((book, i) => (book, i == 2 ? 3 : 2)))
            for (int i = 0; i < count; i++) book.Copies.Add(new BookCopy { Code = "LQR-" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant() });
        await db.SaveChangesAsync();
    }
}

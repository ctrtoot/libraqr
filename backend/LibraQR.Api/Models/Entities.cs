namespace LibraQR.Api.Models;

public enum CopyStatus { Available, Borrowed, Maintenance, Lost }
public enum LoanStatus { Borrowed, Returned }
public enum UserRole { Admin, Member }

public sealed class AppUser
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public UserRole Role { get; set; } = UserRole.Member;
    public string? Phone { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public List<Loan> Loans { get; set; } = [];
}

public sealed class Book
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Author { get; set; } = "";
    public string? Isbn { get; set; }
    public string Category { get; set; } = "Khác";
    public string? Publisher { get; set; }
    public string? Shelf { get; set; }
    public string? CoverUrl { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public List<BookCopy> Copies { get; set; } = [];
}

public sealed class BookCopy
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public string Code { get; set; } = ""; // QR payload, one code per physical copy
    public CopyStatus Status { get; set; } = CopyStatus.Available;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public List<Loan> Loans { get; set; } = [];
}

public sealed class Loan
{
    public int Id { get; set; }
    public int BookCopyId { get; set; }
    public BookCopy BookCopy { get; set; } = null!;
    public int MemberId { get; set; }
    public AppUser Member { get; set; } = null!;
    public DateTime BorrowedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime DueAtUtc { get; set; }
    public DateTime? ReturnedAtUtc { get; set; }
    public LoanStatus Status { get; set; } = LoanStatus.Borrowed;
    public string? Note { get; set; }
}

namespace LibraQR.Api.Models;

public enum CopyStatus { Available, Borrowed, Maintenance, Lost }
public enum LoanStatus { Borrowed, Returned }
public enum UserRole { Admin, Member }
public enum ReservationStatus { Waiting, Ready, Cancelled, Fulfilled }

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
    public List<Reservation> Reservations { get; set; } = [];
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
    public int RenewalCount { get; set; }
    public DateTime? LastRenewedAtUtc { get; set; }
}

public sealed class Reservation
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public int MemberId { get; set; }
    public AppUser Member { get; set; } = null!;
    public ReservationStatus Status { get; set; } = ReservationStatus.Waiting;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ReadyAtUtc { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
}

public sealed class AuditLog
{
    public long Id { get; set; }
    public int? ActorUserId { get; set; }
    public string Action { get; set; } = "";
    public string EntityType { get; set; } = "";
    public string EntityId { get; set; } = "";
    public string? Detail { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class NotificationLog
{
    public long Id { get; set; }
    public int UserId { get; set; }
    public int? LoanId { get; set; }
    public string Type { get; set; } = "";
    public string Channel { get; set; } = "InApp";
    public string Subject { get; set; } = "";
    public string Message { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

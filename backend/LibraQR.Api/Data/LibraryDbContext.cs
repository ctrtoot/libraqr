using LibraQR.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace LibraQR.Api.Data;

public sealed class LibraryDbContext(DbContextOptions<LibraryDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<BookCopy> Copies => Set<BookCopy>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<NotificationLog> NotificationLogs => Set<NotificationLog>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<AppUser>().HasIndex(x => x.Email).IsUnique();
        b.Entity<BookCopy>().HasIndex(x => x.Code).IsUnique();
        b.Entity<BookCopy>().HasOne(x => x.Book).WithMany(x => x.Copies).HasForeignKey(x => x.BookId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Loan>().HasOne(x => x.Member).WithMany(x => x.Loans).HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Loan>().HasOne(x => x.BookCopy).WithMany(x => x.Loans).HasForeignKey(x => x.BookCopyId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Book>().HasIndex(x => x.Title);
        b.Entity<Loan>().HasIndex(x => new { x.BookCopyId, x.Status });
        // PostgreSQL partial unique index: one physical copy can have only one active loan.
        b.Entity<Loan>().HasIndex(x => x.BookCopyId).HasFilter("\"Status\" = 0").IsUnique();
        b.Entity<Reservation>().HasOne(x => x.Book).WithMany(x => x.Reservations).HasForeignKey(x => x.BookId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Reservation>().HasOne(x => x.Member).WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Reservation>().HasIndex(x => new { x.BookId, x.Status, x.CreatedAtUtc });
        b.Entity<AuditLog>().HasIndex(x => x.CreatedAtUtc);
        b.Entity<NotificationLog>().HasIndex(x => new { x.LoanId, x.Type, x.CreatedAtUtc });
    }
}

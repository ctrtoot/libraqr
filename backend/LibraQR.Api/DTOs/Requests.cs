namespace LibraQR.Api.DTOs;

public record LoginRequest(string Email, string Password);
public record RegisterRequest(string FullName, string Email, string Password, string ConfirmPassword, string? Phone = null);
public record ProfileRequest(string FullName, string? Phone, string? CurrentPassword = null, string? NewPassword = null, string? ConfirmNewPassword = null);
public record BookRequest(string Title, string Author, string? Isbn, string? Category, string? Publisher, string? Shelf, string? CoverUrl, string? Description, int Quantity = 1);
public record MemberRequest(string FullName, string Email, string? Phone, string? Password);
public record BorrowRequest(string CopyCode, int MemberId, int Days = 14, string? Note = null);
public record ReturnRequest(string CopyCode);
public record RenewLoanRequest(int Days = 14);
public record ReservationRequest(int BookId);
public record CopyStatusRequest(string Status);

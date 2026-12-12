using System.Net;
using System.Net.Mail;
using LibraQR.Api.Data;
using LibraQR.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace LibraQR.Api.Services;

/// <summary>Creates one overdue reminder per loan per UTC day. SMTP is optional; without it reminders remain visible in the audit data.</summary>
public sealed class OverdueNotificationService(IServiceScopeFactory scopes, IConfiguration config, ILogger<OverdueNotificationService> logger) : BackgroundService
{
    public async Task<int> RunOnceAsync(CancellationToken cancellationToken = default)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var today = DateTime.UtcNow.Date;
        var expiredReservations = await db.Reservations.Where(x => x.Status == ReservationStatus.Ready && x.ExpiresAtUtc < DateTime.UtcNow).ToListAsync(cancellationToken);
        foreach (var reservation in expiredReservations) reservation.Status = ReservationStatus.Cancelled;
        var overdue = await db.Loans
            .Include(x => x.Member)
            .Include(x => x.BookCopy).ThenInclude(x => x.Book)
            .Where(x => x.Status == LoanStatus.Borrowed && x.DueAtUtc < DateTime.UtcNow)
            .ToListAsync(cancellationToken);
        var sentLoanIds = await db.NotificationLogs
            .Where(x => x.Type == "OverdueReminder" && x.CreatedAtUtc >= today)
            .Select(x => x.LoanId)
            .ToListAsync(cancellationToken);
        var count = 0;
        foreach (var loan in overdue.Where(x => !sentLoanIds.Contains(x.Id)))
        {
            var days = Math.Max(1, (int)Math.Ceiling((DateTime.UtcNow - loan.DueAtUtc).TotalDays));
            var subject = $"LibraQR: sách quá hạn {days} ngày";
            var message = $"Chào {loan.Member.FullName}, sách ‘{loan.BookCopy.Book.Title}’ đã quá hạn {days} ngày. Vui lòng trả hoặc liên hệ thủ thư để gia hạn.";
            var channel = "InApp";
            if (await TrySendEmail(loan.Member.Email, subject, message, cancellationToken)) channel = "Email";
            db.NotificationLogs.Add(new NotificationLog { UserId = loan.MemberId, LoanId = loan.Id, Type = "OverdueReminder", Channel = channel, Subject = subject, Message = message });
            count++;
        }
        if (count > 0 || expiredReservations.Count > 0) await db.SaveChangesAsync(cancellationToken);
        return count;
    }

    private async Task<bool> TrySendEmail(string to, string subject, string message, CancellationToken cancellationToken)
    {
        var host = config["Email:SmtpHost"];
        if (string.IsNullOrWhiteSpace(host)) return false;
        try
        {
            using var client = new SmtpClient(host, config.GetValue("Email:SmtpPort", 587))
            {
                EnableSsl = config.GetValue("Email:EnableSsl", true),
                Credentials = new NetworkCredential(config["Email:Username"], config["Email:Password"])
            };
            var from = config["Email:From"] ?? config["Email:Username"] ?? throw new InvalidOperationException("Email:From is required.");
            await client.SendMailAsync(new MailMessage(from, to, subject, message), cancellationToken);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not send overdue reminder to {Email}", to);
            return false;
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await RunOnceAsync(stoppingToken); }
            catch (Exception ex) { logger.LogError(ex, "Overdue reminder run failed"); }
            await Task.Delay(TimeSpan.FromHours(6), stoppingToken);
        }
    }
}

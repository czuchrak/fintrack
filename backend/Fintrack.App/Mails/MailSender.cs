using Fintrack.App.Models;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;
using MimeKit.Text;

namespace Fintrack.App.Mails;

public interface IMailSender
{
    Task SendUserMessage(MessageModel message, CancellationToken cancellationToken);
    Task SendStatusMessage(string message, CancellationToken cancellationToken);
}

public class MailSender(IOptions<MailSettings> mailSettingsAccessor) : IMailSender
{
    private const string AppName = "Fintrack.app";
    private readonly MailSettings _mailSettings = mailSettingsAccessor.Value;

    public async Task SendStatusMessage(string message, CancellationToken cancellationToken)
    {
        await SendMail(
            CreateMessage(_mailSettings.ContactMail, _mailSettings.ContactMail, "Status", message),
            cancellationToken);
    }

    public async Task SendUserMessage(MessageModel message, CancellationToken cancellationToken)
    {
        await SendMail(
            CreateMessage(_mailSettings.ContactMail, message.Email, message.Topic, message.Message),
            cancellationToken);
    }

    private MimeMessage CreateMessage(string emailTo, string replyTo, string subject, string message)
    {
        var mail = new MimeMessage();
        mail.From.Add(MailboxAddress.Parse(_mailSettings.ContactMail));
        mail.To.Add(new MailboxAddress(AppName, emailTo));
        if (MailboxAddress.TryParse(replyTo, out var replyToAddress))
            mail.ReplyTo.Add(replyToAddress);
        mail.Subject = SanitizeSubject(subject);
        mail.Body = new TextPart(TextFormat.Plain)
        {
            Text = message
        };

        return mail;
    }

    private static string SanitizeSubject(string subject)
    {
        return new string((subject ?? string.Empty).Where(c => !char.IsControl(c)).ToArray()).Trim();
    }

    private async Task SendMail(MimeMessage mail, CancellationToken cancellationToken)
    {
        using var client = new SmtpClient();
        await client.ConnectAsync(_mailSettings.SmtpHost, _mailSettings.SmtpPort, SecureSocketOptions.SslOnConnect,
            cancellationToken);
        await client.AuthenticateAsync(_mailSettings.ContactMail, _mailSettings.SmtpPassword, cancellationToken);
        await client.SendAsync(mail, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}

public class MailSettings
{
    public string SmtpHost { get; set; }
    public int SmtpPort { get; set; }
    public string SmtpPassword { get; set; }
    public string ContactMail { get; set; }
}
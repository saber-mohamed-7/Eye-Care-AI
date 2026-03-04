using Microsoft.AspNetCore.Identity.UI.Services;
using System.Net.Mail;
using System.Net;

namespace Eye_Care.api.Utility
{
    // This class implements the IEmailSender interface to send emails using SMTP.
    public class EmailSender : IEmailSender
    {
        public Task SendEmailAsync(string email, string subject, string message)
        {
            var client = new SmtpClient("smtp.gmail.com", 587)
            {
                EnableSsl = true,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential("sabersabre333@gmail.com", "bwpm rdyl cecr mwuc")

            };

            return client.SendMailAsync(
                new MailMessage(from: "sabersabre333@gmail.com",
                                to: email,
                                subject,
                                message
                                )
                {
                    IsBodyHtml = true
                });
        }
    }
}

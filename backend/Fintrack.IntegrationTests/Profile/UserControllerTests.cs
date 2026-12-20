using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Fintrack.App.Features.Profile;
using Fintrack.App.Features.Profile.Models;
using Fintrack.App.Features.Worker;
using Fintrack.App.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace Fintrack.IntegrationTests.Profile;

public class UserControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/user";

    private Task<Database.Entities.User?> UserAsync(string id)
    {
        return QueryAsync(c => c.Users.SingleOrDefaultAsync(x => x.Id == id));
    }

    private static MultipartFormDataContent CsvFile(string content)
    {
        return new MultipartFormDataContent { { new StringContent(content), "file", "data.csv" } };
    }

    [Fact]
    public async Task Get_CreatesNewUserOnFirstCall_WithDefaults()
    {
        var result = await GetAsync<UserModel>(Factory.CreateClientFor("brand-new-user"), Url);

        result.IsAdmin.Should().BeFalse();
        result.Currency.Should().Be("PLN");
        result.Language.Should().Be("pl");
        result.Currencies.Should().BeEquivalentTo("PLN", "USD", "EUR");
        result.Properties.Should().BeEmpty();
        result.MailVerificationSent.Should().BeFalse();
        result.UserSettings.Should().BeEquivalentTo(new { NewMonthEmailEnabled = true, NewsEmailEnabled = true });
        var user = await UserAsync("brand-new-user");
        user!.Email.Should().Be("brand-new-user@example.com");
        user.CreationDate.Should().BeCloseTo(DateTime.Now, TimeSpan.FromMinutes(1));
    }

    [Fact]
    public async Task Get_ReturnsProfile_WithOwnPropertiesAndActiveNotifications()
    {
        var read = Guid.NewGuid();
        var unread = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.Properties.AddRange(
                new Database.Entities.Property { UserId = UserId, Name = "Zeta", IsActive = true },
                new Database.Entities.Property { UserId = UserId, Name = "Alpha", IsActive = false },
                new Database.Entities.Property { UserId = OtherUserId, Name = "Foreign", IsActive = true });
            c.Notifications.AddRange(
                new Notification { Id = read, Type = "update", Message = "Read", IsActive = true, ValidFrom = DateTime.Now.AddDays(-2), ValidUntil = DateTime.Now.AddDays(1) },
                new Notification { Id = unread, Type = "update", Message = "Unread", Url = "/networth/data", IsActive = true, ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1) },
                new Notification { Type = "update", Message = "Inactive", IsActive = false, ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1) },
                new Notification { Type = "update", Message = "Expired", IsActive = true, ValidFrom = DateTime.Now.AddDays(-3), ValidUntil = DateTime.Now.AddDays(-1) });
            c.UserNotifications.Add(new UserNotification { NotificationId = read, UserId = UserId });
        });

        var result = await GetAsync<UserModel>(User, Url);

        result.Properties.Select(x => x.Name).Should().Equal("Alpha", "Zeta");
        result.Notifications.Select(x => (x.Id, x.Message, x.IsRead)).Should()
            .Equal((unread, "Unread", false), (read, "Read", true));
        result.Notifications.First().Url.Should().Be("/networth/data");
    }

    [Fact]
    public async Task Get_ReportsAdmin_AndUpdatesLastActivity()
    {
        await SeedAsync(c => c.Users.Single(x => x.Id == AdminId).LastActivity = new DateTime(2020, 1, 1));

        (await GetAsync<UserModel>(Admin, Url)).IsAdmin.Should().BeTrue();

        (await UserAsync(AdminId))!.LastActivity.Should().BeCloseTo(DateTime.Now, TimeSpan.FromMinutes(1));
    }

    [Fact]
    public async Task Get_HidesEntryReminder_WhenUserHasEntryInCurrentMonth()
    {
        var part = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.Notifications.Add(new Notification
            {
                Type = WorkerService.EntryNotificationType, Message = "Add entry", IsActive = true,
                ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1)
            });
            c.NetWorthParts.Add(new NetWorthPart { Id = part, UserId = OtherUserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1 });
            c.NetWorthEntries.Add(new NetWorthEntry { UserId = OtherUserId, Date = DateTime.Now.Date, ExchangeRateDate = DatabaseFixture.RateDate });
        });

        (await GetAsync<UserModel>(User, Url)).Notifications.Should()
            .ContainSingle(x => x.Type == WorkerService.EntryNotificationType);
        (await GetAsync<UserModel>(OtherUser, Url)).Notifications.Should().BeEmpty();
    }

    [Fact]
    public async Task Get_IsAvailableForUnverifiedUser()
    {
        (await UnverifiedUser.GetAsync(Url)).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Delete_RemovesUserWithAllData_AndLeavesOtherUsersUntouched()
    {
        var part = Guid.NewGuid();
        var property = Guid.NewGuid();
        var category = Guid.NewGuid();
        var notification = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.PropertyCategories.Add(new PropertyCategory { Id = category, Name = "Rent", Type = "rent", IsCost = true });
            c.NetWorthParts.Add(new NetWorthPart { Id = part, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1 });
            c.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate,
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = part, Value = 1 }]
            });
            c.NetWorthGoals.Add(new NetWorthGoal
            {
                UserId = UserId, Name = "Goal", Deadline = new DateTime(2030, 1, 1),
                GoalParts = [new NetWorthGoalPart { NetWorthPartId = part }]
            });
            c.Properties.Add(new Database.Entities.Property
            {
                Id = property, UserId = UserId, Name = "Flat", IsActive = true,
                Transactions = [new PropertyTransaction { CategoryId = category, Date = new DateTime(2022, 1, 1), Value = 1 }]
            });
            c.Notifications.Add(new Notification { Id = notification, Type = "update", Message = "Hi", ValidFrom = DateTime.Now, ValidUntil = DateTime.Now });
            c.UserNotifications.Add(new UserNotification { NotificationId = notification, UserId = UserId });
            c.NetWorthParts.Add(new NetWorthPart { UserId = OtherUserId, Name = "Other", Type = "asset", Currency = "PLN", Order = 1 });
        });

        await (await User.DeleteAsync(Url)).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await UserAsync(UserId)).Should().BeNull();
        (await QueryAsync(c => c.NetWorthParts.Select(x => x.UserId).ToListAsync())).Should().Equal(OtherUserId);
        (await QueryAsync(c => c.NetWorthEntries.CountAsync())).Should().Be(0);
        (await QueryAsync(c => c.NetWorthGoals.CountAsync())).Should().Be(0);
        (await QueryAsync(c => c.Properties.CountAsync())).Should().Be(0);
        (await QueryAsync(c => c.PropertyTransactions.CountAsync())).Should().Be(0);
        (await QueryAsync(c => c.UserNotifications.CountAsync())).Should().Be(0);
        (await QueryAsync(c => c.Notifications.CountAsync())).Should().Be(1);
        (await UserAsync(OtherUserId)).Should().NotBeNull();
    }

    [Fact]
    public async Task Message_SendsMailFromTokenEmail()
    {
        var response = await User.PostAsJsonAsync($"{Url}/message",
            new { email = "spoofed@example.com", topic = "Question", message = "Hello there" });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        Factory.MailSender.Verify(x => x.SendUserMessage(
            It.Is<MessageModel>(m => m.Email == $"{UserId}@example.com" && m.Topic == "Question" && m.Message == "Hello there"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Message_RejectsInvalidMessage()
    {
        await (await User.PostAsJsonAsync($"{Url}/message", new { topic = "", message = "Hello" }))
            .ShouldBeValidationProblemAsync("Topic");
        await (await User.PostAsJsonAsync($"{Url}/message", new { topic = "Hi", message = new string('x', 5001) }))
            .ShouldBeValidationProblemAsync("Message");

        Factory.MailSender.Verify(x => x.SendUserMessage(It.IsAny<MessageModel>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Message_IsRateLimitedPerUser()
    {
        var factory = CreateFactory(f => f.Settings["RateLimiting:ContactPermitLimit"] = "2");
        var client = factory.CreateClientFor(UserId);
        var message = new { topic = "Hi", message = "Hello" };

        (await client.PostAsJsonAsync($"{Url}/message", message)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsJsonAsync($"{Url}/message", message)).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsJsonAsync($"{Url}/message", message)).StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        (await factory.CreateClientFor(OtherUserId).PostAsJsonAsync($"{Url}/message", message)).StatusCode
            .Should().Be(HttpStatusCode.OK);

        factory.MailSender.Verify(x => x.SendUserMessage(It.IsAny<MessageModel>(), It.IsAny<CancellationToken>()),
            Times.Exactly(3));
    }

    [Fact]
    public async Task MarkAsRead_MarksNotificationOnce_ForCurrentUserOnly()
    {
        var notification = Guid.NewGuid();
        await SeedAsync(c => c.Notifications.Add(new Notification
        {
            Id = notification, Type = "update", Message = "News", IsActive = true,
            ValidFrom = DateTime.Now.AddDays(-1), ValidUntil = DateTime.Now.AddDays(1)
        }));

        await (await User.PostAsync($"{Url}/notifications/markAsRead?notificationId={notification}", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);
        await (await User.PostAsync($"{Url}/notifications/markAsRead?notificationId={notification}", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.UserNotifications.Select(x => x.UserId).ToListAsync())).Should().Equal(UserId);
        (await GetAsync<UserModel>(User, Url)).Notifications.Single().IsRead.Should().BeTrue();
        (await GetAsync<UserModel>(OtherUser, Url)).Notifications.Single().IsRead.Should().BeFalse();
    }

    [Fact]
    public async Task MarkAsRead_ReturnsNotFound_ForUnknownNotification()
    {
        (await User.PostAsync($"{Url}/notifications/markAsRead?notificationId={Guid.NewGuid()}", null))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Theory]
    [InlineData("NewMonthEmailEnabled")]
    [InlineData("NewsEmailEnabled")]
    public async Task Settings_UpdatesEmailSetting(string name)
    {
        await (await User.PostAsync($"{Url}/settings?name={name}&value=false", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        var settings = (await GetAsync<UserModel>(User, Url)).UserSettings;
        settings.NewMonthEmailEnabled.Should().Be(name != "NewMonthEmailEnabled");
        settings.NewsEmailEnabled.Should().Be(name != "NewsEmailEnabled");

        await (await User.PostAsync($"{Url}/settings?name={name}&value=true", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await GetAsync<UserModel>(User, Url)).UserSettings
            .Should().BeEquivalentTo(new { NewMonthEmailEnabled = true, NewsEmailEnabled = true });
    }

    [Fact]
    public async Task Settings_RejectsUnknownSetting()
    {
        await (await User.PostAsync($"{Url}/settings?name=Currency&value=true", null))
            .ShouldBeValidationProblemAsync("name");
    }

    [Fact]
    public async Task Language_ChangesLanguage_AndRejectsUnsupported()
    {
        await (await User.PostAsync($"{Url}/language?value=en", null)).ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await GetAsync<UserModel>(User, Url)).Language.Should().Be("en");

        await (await User.PostAsync($"{Url}/language?value=de", null)).ShouldBeValidationProblemAsync("language");
        await (await User.PostAsync($"{Url}/language", null)).ShouldBeValidationProblemAsync("language");
        (await UserAsync(UserId))!.Language.Should().Be("en");
    }

    [Fact]
    public async Task MailVerificationSent_IsReportedForFiveMinutes()
    {
        await (await UnverifiedUser.PostAsync($"{Url}/mailVerificationSent", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await GetAsync<UserModel>(UnverifiedUser, Url)).MailVerificationSent.Should().BeTrue();

        await SeedAsync(c => c.Users.Single(x => x.Id == UserId).VerificationMailSent = DateTime.Now.AddMinutes(-6));
        (await GetAsync<UserModel>(UnverifiedUser, Url)).MailVerificationSent.Should().BeFalse();
    }

    [Fact]
    public async Task Export_ReturnsCsvWithNetWorthAndProperties()
    {
        var cash = Guid.NewGuid();
        var category = Guid.NewGuid();
        await SeedAsync(c =>
        {
            c.PropertyCategories.Add(new PropertyCategory { Id = category, Name = "Rent", Type = "rent", IsCost = true });
            c.NetWorthParts.AddRange(
                new NetWorthPart { Id = cash, UserId = UserId, Name = "Cash", Type = "asset", Currency = "PLN", Order = 1, Icon = "wallet" },
                new NetWorthPart { UserId = UserId, Name = "Loan", Type = "liability", Currency = "USD", Order = 2 });
            c.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId, Date = new DateTime(2022, 1, 31), ExchangeRateDate = DatabaseFixture.RateDate,
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = cash, Value = 100.5m }]
            });
            c.Properties.Add(new Database.Entities.Property
            {
                UserId = UserId, Name = "Flat", IsActive = true,
                Transactions = [new PropertyTransaction { CategoryId = category, Date = new DateTime(2022, 1, 10), Value = -500, Details = "January" }]
            });
        });

        var response = await User.GetAsync($"{Url}/export");

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.MediaType.Should().Be("text/csv");
        response.Content.Headers.ContentDisposition!.FileName.Should().StartWith("fintrack_export_");
        var lines = (await response.Content.ReadAsStringAsync()).Split('\n').Select(x => x.TrimEnd('\r')).ToArray();
        lines.Should().ContainInOrder(
            "## Net Worth",
            "Date,Cash (PLN|asset|wallet),Loan (USD|liability)",
            "2022-01-31,100.50,0",
            "## Properties",
            "Property Name,Category Type,Value,Date,Description",
            "Flat,rent,-500.00,2022-01-10 00:00:00,January");
    }

    [Fact]
    public async Task Import_ReplacesUserData_AndExportRoundTrips()
    {
        await SeedAsync(c =>
        {
            c.PropertyCategories.Add(new PropertyCategory { Name = "Rent", Type = "rent", IsCost = true });
            c.NetWorthParts.Add(new NetWorthPart { UserId = UserId, Name = "Old part", Type = "asset", Currency = "PLN", Order = 1 });
        });
        const string csv = "## Net Worth\n" +
                           "Date,Cash (USD|asset),Loan (PLN|liability|car)\n" +
                           "2022-01-31,100,-20\n" +
                           "2022-02-28,150,0\n" +
                           "\n" +
                           "## Properties\n" +
                           "Property Name,Category Type,Value,Date,Description\n" +
                           "Flat,rent,-500,2022-01-10 00:00:00,January\n";

        var response = await User.PostAsync($"{Url}/import", CsvFile(csv));

        var result = await ReadAsync<ImportUserDataResult>(response);
        result.Should().BeEquivalentTo(new
        {
            PartsAdded = 2, EntriesAdded = 2, PropertiesAdded = 1, PropertyTransactionsAdded = 1, Errors = Array.Empty<string>()
        });
        (await QueryAsync(c => c.NetWorthParts.Where(x => x.UserId == UserId).OrderBy(x => x.Order).Select(x => x.Name).ToListAsync()))
            .Should().Equal("Cash", "Loan");

        var export = await (await User.GetAsync($"{Url}/export")).Content.ReadAsStringAsync();
        export.Should().Contain("Date,Cash (USD|asset),Loan (PLN|liability|car)")
            .And.Contain("2022-01-31,100.00,-20.00")
            .And.Contain("Flat,rent,-500.00,2022-01-10 00:00:00,January");
    }

    [Fact]
    public async Task Import_WithErrors_KeepsExistingData()
    {
        await SeedAsync(c => c.NetWorthParts.Add(new NetWorthPart { UserId = UserId, Name = "Keep me", Type = "asset", Currency = "PLN", Order = 1 }));

        var result = await ReadAsync<ImportUserDataResult>(await User.PostAsync($"{Url}/import",
            CsvFile("## Net Worth\nDate,Cash (XXX|asset)\n2022-01-31,100\n")));

        result.Errors.Should().NotBeEmpty();
        result.PartsAdded.Should().Be(0);
        (await QueryAsync(c => c.NetWorthParts.Select(x => x.Name).ToListAsync())).Should().Equal("Keep me");
    }

    [Fact]
    public async Task Import_RejectsMissingEmptyOrOversizedFile()
    {
        (await User.PostAsync($"{Url}/import", new MultipartFormDataContent())).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await User.PostAsync($"{Url}/import", CsvFile(""))).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        using var oversized = new MultipartFormDataContent
        {
            { new ByteArrayContent(new byte[UserDataService.MaxFileSize + 10]), "file", "data.csv" }
        };
        (await User.PostAsync($"{Url}/import", oversized)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ExportAndImport_ShareDataTransferRateLimit()
    {
        var factory = CreateFactory(f => f.Settings["RateLimiting:DataTransferPermitLimit"] = "2");
        var client = factory.CreateClientFor(UserId);

        (await client.GetAsync($"{Url}/export")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.PostAsync($"{Url}/import", CsvFile("## Net Worth\n"))).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.GetAsync($"{Url}/export")).StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        (await client.PostAsync($"{Url}/import", CsvFile("## Net Worth\n"))).StatusCode
            .Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task ProfileEndpoints_RequireAuthentication()
    {
        var client = Anonymous;

        (await client.GetAsync(Url)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await client.DeleteAsync(Url)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await client.GetAsync($"{Url}/export")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await UserAsync(UserId)).Should().NotBeNull();
        (await QueryAsync(c => c.Users.CountAsync())).Should().Be(3);
    }

    [Fact]
    public async Task Responses_UseCamelCaseJson()
    {
        var json = await GetAsync<JsonElement>(User, Url);

        json.TryGetProperty("userSettings", out _).Should().BeTrue();
        json.TryGetProperty("mailVerificationSent", out _).Should().BeTrue();
    }
}

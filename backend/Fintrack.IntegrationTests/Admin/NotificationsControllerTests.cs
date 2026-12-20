using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.Admin;

public class NotificationsControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/admin/notifications";

    private static readonly DateTime From = new(2022, 1, 1, 8, 0, 0);
    private static readonly DateTime Until = new(2022, 2, 1, 8, 0, 0);

    private readonly Guid _notification = Guid.NewGuid();

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();
        await SeedAsync(c =>
        {
            c.Notifications.Add(new Notification
            {
                Id = _notification, Type = "update", Message = "New version", Url = "/networth/dashboard",
                ValidFrom = From, ValidUntil = Until, IsActive = true
            });
            c.UserNotifications.AddRange(
                new UserNotification { NotificationId = _notification, UserId = UserId },
                new UserNotification { NotificationId = _notification, UserId = OtherUserId });
        });
    }

    private Task<Notification?> NotificationAsync(Guid id)
    {
        return QueryAsync(c => c.Notifications.SingleOrDefaultAsync(x => x.Id == id));
    }

    [Fact]
    public async Task Get_ReturnsNotificationsWithReadStatistics()
    {
        var result = await GetAsync<List<NotificationModel>>(Admin, Url);

        result.Should().ContainSingle().Which.Should().BeEquivalentTo(new
        {
            Id = _notification, Type = "update", Message = "New version", Url = "/networth/dashboard",
            ValidFrom = From, ValidUntil = Until, IsActive = true, ReadCount = 2, UsersCount = 3
        });
    }

    [Theory]
    [InlineData("/networth/data")]
    [InlineData("https://fintrack.app/blog")]
    [InlineData(null)]
    public async Task Post_CreatesNotification(string? url)
    {
        var response = await Admin.PostAsJsonAsync(Url, new
        {
            type = "info", message = "Maintenance", url, validFrom = "2023-01-01T00:00:00", validUntil = "2023-01-02T00:00:00",
            isActive = true
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await QueryAsync(c => c.Notifications.SingleAsync(x => x.Message == "Maintenance"))).Should().BeEquivalentTo(new
        {
            Type = "info", Url = url, ValidFrom = new DateTime(2023, 1, 1), ValidUntil = new DateTime(2023, 1, 2), IsActive = true
        });
    }

    [Theory]
    [InlineData("", "Message", "/x", "Type")]
    [InlineData("this-type-is-way-too-long", "Message", "/x", "Type")]
    [InlineData("info", "", "/x", "Message")]
    [InlineData("info", "Message", "//evil.example.com", "Url")]
    [InlineData("info", "Message", "http://insecure.example.com", "Url")]
    [InlineData("info", "Message", "javascript:alert(1)", "Url")]
    public async Task Post_RejectsInvalidNotification(string type, string message, string url, string property)
    {
        var response = await Admin.PostAsJsonAsync(Url, new
        {
            type, message, url, validFrom = "2023-01-01", validUntil = "2023-01-02", isActive = true
        });

        await response.ShouldBeValidationProblemAsync(property);
        (await QueryAsync(c => c.Notifications.CountAsync())).Should().Be(1);
    }

    [Fact]
    public async Task Post_RejectsValidUntilBeforeValidFrom()
    {
        await (await Admin.PostAsJsonAsync(Url, new
        {
            type = "info", message = "Backwards", validFrom = "2023-01-02", validUntil = "2023-01-01"
        })).ShouldBeValidationProblemAsync("ValidUntil");
    }

    [Fact]
    public async Task Put_UpdatesNotification()
    {
        var response = await Admin.PutAsJsonAsync(Url, new
        {
            id = _notification, type = "entry", message = "Updated", url = (string?)null,
            validFrom = "2022-03-01T00:00:00", validUntil = "2022-04-01T00:00:00", isActive = false
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await NotificationAsync(_notification)).Should().BeEquivalentTo(new
        {
            Type = "entry", Message = "Updated", Url = (string?)null, ValidFrom = new DateTime(2022, 3, 1),
            ValidUntil = new DateTime(2022, 4, 1), IsActive = false
        });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForUnknownNotification_AndRequiresId()
    {
        (await Admin.PutAsJsonAsync(Url, new
        {
            id = Guid.NewGuid(), type = "info", message = "Ghost", validFrom = "2023-01-01", validUntil = "2023-01-02"
        })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        await (await Admin.PutAsJsonAsync(Url, new
        {
            type = "info", message = "No id", validFrom = "2023-01-01", validUntil = "2023-01-02"
        })).ShouldBeValidationProblemAsync("Id");
    }

    [Fact]
    public async Task Duplicate_CreatesInactiveCopy()
    {
        await (await Admin.PostAsync($"{Url}/duplicate?id={_notification}", null))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        var copy = await QueryAsync(c => c.Notifications.SingleAsync(x => x.Id != _notification));
        copy.Should().BeEquivalentTo(new
        {
            Type = "update", Message = "New version", Url = "/networth/dashboard", ValidFrom = From, ValidUntil = Until,
            IsActive = false
        });
        (await NotificationAsync(_notification))!.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Duplicate_ReturnsNotFound_ForUnknownNotification()
    {
        (await Admin.PostAsync($"{Url}/duplicate?id={Guid.NewGuid()}", null)).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Delete_RemovesNotificationAndReadMarks()
    {
        await (await Admin.DeleteAsync($"{Url}?id={_notification}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await NotificationAsync(_notification)).Should().BeNull();
        (await QueryAsync(c => c.UserNotifications.CountAsync())).Should().Be(0);
        (await Admin.DeleteAsync($"{Url}?id={_notification}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Mutations_AreForbiddenForRegularUser()
    {
        (await User.PostAsJsonAsync(Url, new { type = "info", message = "x", validFrom = "2023-01-01", validUntil = "2023-01-02" }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await User.PostAsync($"{Url}/duplicate?id={_notification}", null)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await User.DeleteAsync($"{Url}?id={_notification}")).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        (await QueryAsync(c => c.Notifications.CountAsync())).Should().Be(1);
    }
}

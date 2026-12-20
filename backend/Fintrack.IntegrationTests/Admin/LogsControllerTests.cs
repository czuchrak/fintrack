using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Threading.Tasks;
using Fintrack.App.Features.Admin.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.Admin;

public class LogsControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/admin/logs";

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();
        await SeedAsync(c =>
        {
            for (var i = 1; i <= 5; i++)
                c.Logs.Add(new Log
                {
                    Level = i == 5 ? "Error" : "Information",
                    Message = $"Message {i}",
                    TimeStamp = new DateTime(2022, 1, i, 12, 0, 0),
                    Exception = i == 5 ? "System.Exception: boom" : null
                });
        });
    }

    [Fact]
    public async Task Get_ReturnsNewestLogsFirst()
    {
        var result = await GetAsync<List<LogModel>>(Admin, Url);

        result.Select(x => x.Message).Should().Equal("Message 5", "Message 4", "Message 3", "Message 2", "Message 1");
        result[0].Should().BeEquivalentTo(new { Level = "Error", Exception = "System.Exception: boom" });
        result[0].Timestamp.DateTime.Should().Be(new DateTime(2022, 1, 5, 12, 0, 0));
    }

    [Theory]
    [InlineData(2, 2)]
    [InlineData(0, 1)]
    [InlineData(-5, 1)]
    [InlineData(100_000, 5)]
    public async Task Get_ClampsLimit(int limit, int expectedCount)
    {
        var result = await GetAsync<List<LogModel>>(Admin, $"{Url}?limit={limit}");

        result.Should().HaveCount(expectedCount);
        result[0].Message.Should().Be("Message 5");
    }

    [Fact]
    public async Task Delete_RemovesAllLogs()
    {
        await (await Admin.DeleteAsync(Url)).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.Logs.CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Delete_IsForbiddenForRegularUser()
    {
        (await User.DeleteAsync(Url)).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        (await QueryAsync(c => c.Logs.CountAsync())).Should().Be(5);
    }
}

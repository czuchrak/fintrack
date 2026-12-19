using System;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Fintrack.App.Features.Profile;
using Fintrack.Database;
using Fintrack.Database.Entities;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Fintrack.Tests.Services;

public class UserDataServiceTests : TestBase
{
    private static readonly Guid CategoryId = new("92EA3A0F-EBB8-43CE-AF8F-F5A8807484B6");

    private const string CsvContent = """
                                      ## Net Worth
                                      Date,Checking Account (USD|asset),Credit Card (USD|liability)
                                      2023-01-31,2500,500

                                      ## Properties
                                      Property Name,Category Type,Value,Date,Description
                                      My Job,Income,5000,2023-01-15,Monthly Paycheck

                                      """;

    private static UserDataService CreateService(DatabaseContext context)
    {
        return new UserDataService(context, NullLogger<UserDataService>.Instance);
    }

    private async Task SeedReferenceDataAsync()
    {
        await using var context = CreateContext();
        context.PropertyCategories.Add(new PropertyCategory
            { Id = CategoryId, Name = "Salary", Type = "Income", IsCost = false });
        context.ExchangeRates.Add(new ExchangeRate
            { Currency = "USD", Rate = 1.0m, Date = DateTime.Parse("2023-01-30") });
        await context.SaveChangesAsync();
    }

    private async Task SeedExistingUserDataAsync()
    {
        await using var context = CreateContext();
        var part = new NetWorthPart
            { Id = Guid.NewGuid(), Name = "Old Part", Currency = "PLN", Type = "asset", UserId = UserId, Order = 1 };
        context.NetWorthParts.Add(part);
        context.NetWorthEntries.Add(new NetWorthEntry
        {
            UserId = UserId,
            Date = DateTime.Parse("2022-05-01"),
            EntryParts = [new NetWorthEntryPart { NetWorthPartId = part.Id, Value = 1 }]
        });
        context.Properties.Add(new Database.Entities.Property { Name = "Old Property", UserId = UserId });
        await context.SaveChangesAsync();
    }

    [Fact]
    public async Task ImportAsync_ImportsDataCorrectly()
    {
        await SeedReferenceDataAsync();
        await SeedExistingUserDataAsync();
        await using var context = CreateContext();

        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(CsvContent));

        result.Errors.Should().BeEmpty();
        result.PartsAdded.Should().Be(2);
        result.EntriesAdded.Should().Be(1);
        result.PropertiesAdded.Should().Be(1);
        result.PropertyTransactionsAdded.Should().Be(1);

        await using var verify = CreateContext();
        var parts = await verify.NetWorthParts.Where(x => x.UserId == UserId).ToListAsync();
        parts.Should().HaveCount(2);
        parts.Should().Contain(p => p.Name == "Checking Account" && p.Type == "asset");
        parts.Should().Contain(p => p.Name == "Credit Card" && p.Type == "liability");

        var entry = await verify.NetWorthEntries.Include(e => e.EntryParts).SingleAsync(x => x.UserId == UserId);
        entry.EntryParts.Should().HaveCount(2);
        entry.ExchangeRateDate.Should().Be(DateTime.Parse("2023-01-30"));

        (await verify.Properties.SingleAsync(x => x.UserId == UserId)).Name.Should().Be("My Job");
        var transaction = await verify.PropertyTransactions.SingleAsync();
        transaction.Value.Should().Be(5000);
        transaction.CategoryId.Should().Be(CategoryId);
    }

    [Fact]
    public async Task ImportAsync_LeavesExistingDataUntouched_WhenFileContainsErrors()
    {
        await SeedReferenceDataAsync();
        await SeedExistingUserDataAsync();
        await using var context = CreateContext();
        var invalidCsv = CsvContent.Replace("My Job,Income", "My Job,UnknownCategory");

        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(invalidCsv));

        result.Errors.Should().Contain(x => x.Contains("UnknownCategory"));
        result.Errors.Should().Contain(x => x.Contains("nie zostały zmienione"));
        result.PartsAdded.Should().Be(0);

        await using var verify = CreateContext();
        (await verify.NetWorthParts.SingleAsync(x => x.UserId == UserId)).Name.Should().Be("Old Part");
        (await verify.NetWorthEntries.CountAsync(x => x.UserId == UserId)).Should().Be(1);
        (await verify.Properties.SingleAsync(x => x.UserId == UserId)).Name.Should().Be("Old Property");
    }

    [Theory]
    [InlineData("2023-01-31,abc", "Nieprawidłowa liczba kolumn")]
    [InlineData("2019-01-31,1,2", "Minimalna data")]
    [InlineData("not-a-date,1,2", "Nieprawidłowa data")]
    [InlineData("2023-01-31,20000000,2", "10 mln")]
    public async Task ImportAsync_ReportsInvalidNetWorthRows(string row, string expectedError)
    {
        await SeedReferenceDataAsync();
        await using var context = CreateContext();
        var csv = CsvContent.Replace("2023-01-31,2500,500", row);

        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(csv));

        result.Errors.Should().Contain(x => x.Contains(expectedError));
        (await CreateContext().NetWorthEntries.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task ImportAsync_RejectsEmptyOversizedAndTooLongFiles()
    {
        await using var context = CreateContext();
        var service = CreateService(context);

        (await service.ImportAsync(UserId, [])).Errors.Should().ContainSingle();
        (await service.ImportAsync(UserId, new byte[UserDataService.MaxFileSize + 1])).Errors.Should()
            .ContainSingle(x => x.Contains("za duży"));
        (await service.ImportAsync(UserId,
                Encoding.UTF8.GetBytes(string.Concat(Enumerable.Repeat("\n", UserDataService.MaxLines + 1)))))
            .Errors.Should().ContainSingle(x => x.Contains("za dużo wierszy"));
    }

    [Fact]
    public async Task ImportAsync_RejectsTooLongNames()
    {
        await SeedReferenceDataAsync();
        await using var context = CreateContext();
        var csv = CsvContent.Replace("My Job,Income", new string('x', 51) + ",Income");

        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(csv));

        result.Errors.Should().Contain(x => x.Contains("Maksymalna długość"));
    }

    [Fact]
    public async Task ExportAsync_ReturnsCorrectCsvData()
    {
        await using (var seed = CreateContext())
        {
            var category = new PropertyCategory { Id = Guid.NewGuid(), Name = "Salary", Type = "Income" };
            var property = new Database.Entities.Property
                { Id = Guid.NewGuid(), Name = "My Job", UserId = UserId, IsActive = true };
            var part1 = new NetWorthPart
            {
                Id = Guid.NewGuid(), Name = "Checking Account", Currency = "USD", Type = "Asset", UserId = UserId,
                Order = 1
            };
            var part2 = new NetWorthPart
            {
                Id = Guid.NewGuid(), Name = "Credit Card", Currency = "USD", Type = "Liability", UserId = UserId,
                Order = 2
            };
            seed.AddRange(category, property, part1, part2);
            seed.PropertyTransactions.Add(new PropertyTransaction
            {
                PropertyId = property.Id, CategoryId = category.Id, Value = 5000,
                Date = new DateTime(2023, 1, 15, 15, 0, 0), Details = "Monthly Paycheck"
            });
            seed.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId,
                Date = new DateTime(2023, 1, 31),
                EntryParts =
                [
                    new NetWorthEntryPart { NetWorthPartId = part1.Id, Value = 2500 },
                    new NetWorthEntryPart { NetWorthPartId = part2.Id, Value = 500 }
                ]
            });
            await seed.SaveChangesAsync();
        }

        await using var context = CreateContext();
        var result = await CreateService(context).ExportAsync(UserId);

        result.ContentType.Should().Be("text/csv");
        result.FileName.Should().StartWith("fintrack_export");
        var csv = Encoding.UTF8.GetString(result.Content);
        csv.Should().Contain("## Net Worth");
        csv.Should().Contain("Date,Checking Account (USD|Asset),Credit Card (USD|Liability)");
        csv.Should().Contain("2023-01-31,2500,500");
        csv.Should().Contain("## Properties");
        csv.Should().Contain("Property Name,Category Type,Value,Date,Description");
        csv.Should().Contain("My Job,Income,5000,2023-01-15 15:00:00,Monthly Paycheck");
    }

    [Fact]
    public async Task ExportAndImport_KeepPartIcons_AndStillAcceptHeadersWithoutIcon()
    {
        await SeedReferenceDataAsync();
        await using (var seed = CreateContext())
        {
            seed.NetWorthParts.AddRange(
                new NetWorthPart
                {
                    Id = Guid.NewGuid(), Name = "Car (old)", Currency = "USD", Type = "asset", UserId = UserId, Order = 1,
                    Icon = "car"
                },
                new NetWorthPart
                {
                    Id = Guid.NewGuid(), Name = "Card", Currency = "USD", Type = "liability", UserId = UserId,
                    Order = 2
                });
            await seed.SaveChangesAsync();
        }

        await using var context = CreateContext();
        var csv = Encoding.UTF8.GetString((await CreateService(context).ExportAsync(UserId)).Content);
        csv.Should().Contain("Date,Car (old) (USD|asset|car),Card (USD|liability)");

        var withEntry = csv.Replace("Date,Car (old) (USD|asset|car),Card (USD|liability)",
            "Date,Car (old) (USD|asset|car),Card (USD|liability)\n2023-01-31,100,50");
        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(withEntry));
        result.Errors.Should().BeEmpty();

        await using var verify = CreateContext();
        var parts = await verify.NetWorthParts.Where(x => x.UserId == UserId).OrderBy(x => x.Order).ToListAsync();
        parts.Select(x => $"{x.Name}|{x.Currency}|{x.Type}|{x.Icon}").Should()
            .Equal("Car (old)|USD|asset|car", "Card|USD|liability|");
    }

    [Fact]
    public async Task ImportAsync_RejectsInvalidPartIcon()
    {
        await SeedReferenceDataAsync();
        await using var context = CreateContext();
        var csv = CsvContent.Replace("Checking Account (USD|asset)", "Checking Account (USD|asset|Not Valid!)");

        var result = await CreateService(context).ImportAsync(UserId, Encoding.UTF8.GetBytes(csv));

        result.Errors.Should().Contain(x => x.Contains("Nieprawidłowa ikona"));
    }

    [Fact]
    public async Task ExportAsync_EscapesFormulas_AndImportRestoresOriginalValues()
    {
        await SeedReferenceDataAsync();
        await using (var seed = CreateContext())
        {
            var property = new Database.Entities.Property
                { Id = Guid.NewGuid(), Name = "=HYPERLINK(\"x\")", UserId = UserId, IsActive = true };
            var part = new NetWorthPart
            {
                Id = Guid.NewGuid(), Name = "@SUM(A1), cash", Currency = "USD", Type = "asset", UserId = UserId,
                Order = 1
            };
            seed.AddRange(property, part);
            seed.PropertyTransactions.Add(new PropertyTransaction
            {
                PropertyId = property.Id, CategoryId = CategoryId, Value = 1, Date = new DateTime(2023, 1, 15),
                Details = "+cmd"
            });
            seed.NetWorthEntries.Add(new NetWorthEntry
            {
                UserId = UserId,
                Date = new DateTime(2023, 1, 31),
                EntryParts = [new NetWorthEntryPart { NetWorthPartId = part.Id, Value = 10 }]
            });
            await seed.SaveChangesAsync();
        }

        byte[] exported;
        await using (var context = CreateContext())
        {
            exported = (await CreateService(context).ExportAsync(UserId)).Content;
        }

        var csv = Encoding.UTF8.GetString(exported);
        csv.Should().Contain("'=HYPERLINK");
        csv.Should().Contain("\"'@SUM(A1), cash (USD|asset)\"");
        csv.Should().Contain(",'+cmd");
        csv.Split('\n').Should().NotContain(line => line.StartsWith('=') || line.StartsWith('@'));

        await using (var context = CreateContext())
        {
            var result = await CreateService(context).ImportAsync(UserId, exported);
            result.Errors.Should().BeEmpty();
        }

        await using var verify = CreateContext();
        (await verify.Properties.SingleAsync(x => x.UserId == UserId)).Name.Should().Be("=HYPERLINK(\"x\")");
        (await verify.NetWorthParts.SingleAsync(x => x.UserId == UserId)).Name.Should().Be("@SUM(A1), cash");
        (await verify.PropertyTransactions.SingleAsync()).Details.Should().Be("+cmd");
    }
}

using System;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.Property;

public class PropertyTransactionControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/propertytransaction";

    private readonly Guid _flat = Guid.NewGuid();
    private readonly Guid _foreign = Guid.NewGuid();
    private readonly Guid _rent = Guid.NewGuid();
    private readonly Guid _income = Guid.NewGuid();
    private readonly Guid _transaction = Guid.NewGuid();
    private readonly Guid _foreignTransaction = Guid.NewGuid();

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();
        await SeedAsync(c =>
        {
            c.PropertyCategories.AddRange(
                new PropertyCategory { Id = _rent, Name = "Rent", Type = "rent", IsCost = true },
                new PropertyCategory { Id = _income, Name = "Income", Type = "rentalIncome", IsCost = false });
            c.Properties.AddRange(
                new Database.Entities.Property { Id = _flat, UserId = UserId, Name = "Flat", IsActive = true },
                new Database.Entities.Property { Id = _foreign, UserId = OtherUserId, Name = "Foreign", IsActive = true });
            c.PropertyTransactions.AddRange(
                new PropertyTransaction { Id = _transaction, PropertyId = _flat, CategoryId = _rent, Date = new DateTime(2022, 1, 10), Value = -500, Details = "January" },
                new PropertyTransaction { Id = _foreignTransaction, PropertyId = _foreign, CategoryId = _income, Date = new DateTime(2022, 1, 15), Value = 1 });
        });
    }

    private Task<PropertyTransaction?> TransactionAsync(Guid id)
    {
        return QueryAsync(c => c.PropertyTransactions.SingleOrDefaultAsync(x => x.Id == id));
    }

    [Fact]
    public async Task Post_AddsTransactionToOwnProperty()
    {
        var response = await User.PostAsJsonAsync(Url, new
        {
            propertyId = _flat, categoryId = _income, date = "2022-02-01", value = 2500.75m, details = "February rent"
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await QueryAsync(c => c.PropertyTransactions.SingleAsync(x => x.Details == "February rent")))
            .Should().BeEquivalentTo(new
            {
                PropertyId = _flat, CategoryId = _income, Date = new DateTime(2022, 2, 1), Value = 2500.75m
            });
    }

    [Fact]
    public async Task Post_ReturnsNotFound_ForForeignProperty()
    {
        (await User.PostAsJsonAsync(Url, new { propertyId = _foreign, categoryId = _rent, date = "2022-02-01", value = 1 }))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await QueryAsync(c => c.PropertyTransactions.CountAsync(x => x.PropertyId == _foreign))).Should().Be(1);
    }

    [Fact]
    public async Task Post_RejectsInvalidTransaction()
    {
        await (await User.PostAsJsonAsync(Url, new { propertyId = _flat, categoryId = Guid.NewGuid(), date = "2022-02-01", value = 1 }))
            .ShouldBeValidationProblemAsync("CategoryId");
        await (await User.PostAsJsonAsync(Url, new { propertyId = _flat, date = "2022-02-01", value = 1 }))
            .ShouldBeValidationProblemAsync("CategoryId");
        await (await User.PostAsJsonAsync(Url, new { categoryId = _rent, date = "2022-02-01", value = 1 }))
            .ShouldBeValidationProblemAsync("PropertyId");
        await (await User.PostAsJsonAsync(Url, new { propertyId = _flat, categoryId = _rent, value = 1 }))
            .ShouldBeValidationProblemAsync("Date");
        await (await User.PostAsJsonAsync(Url, new { propertyId = _flat, categoryId = _rent, date = "2022-02-01", value = 10_000_001 }))
            .ShouldBeValidationProblemAsync("Value");
        await (await User.PostAsJsonAsync(Url, new
        {
            propertyId = _flat, categoryId = _rent, date = "2022-02-01", value = 1, details = new string('x', 51)
        })).ShouldBeValidationProblemAsync("Details");

        (await QueryAsync(c => c.PropertyTransactions.CountAsync())).Should().Be(2);
    }

    [Fact]
    public async Task Put_UpdatesOwnTransaction()
    {
        var response = await User.PutAsJsonAsync(Url, new
        {
            id = _transaction, propertyId = _flat, categoryId = _income, date = "2022-03-05T13:45:00", value = 300, details = "Changed"
        });

        await response.ShouldHaveStatusAsync(HttpStatusCode.OK);
        (await TransactionAsync(_transaction)).Should().BeEquivalentTo(new
        {
            CategoryId = _income, Date = new DateTime(2022, 3, 5), Value = 300m, Details = "Changed"
        });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForForeignPropertyOrTransaction()
    {
        (await User.PutAsJsonAsync(Url, new
        {
            id = _foreignTransaction, propertyId = _foreign, categoryId = _rent, date = "2022-03-05", value = 9
        })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.PutAsJsonAsync(Url, new
        {
            id = _foreignTransaction, propertyId = _flat, categoryId = _rent, date = "2022-03-05", value = 9
        })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        await (await User.PutAsJsonAsync(Url, new { propertyId = _flat, categoryId = _rent, date = "2022-03-05", value = 9 }))
            .ShouldBeValidationProblemAsync("Id");

        (await TransactionAsync(_foreignTransaction))!.Value.Should().Be(1);
    }

    [Fact]
    public async Task Delete_RemovesOwnTransaction()
    {
        await (await User.DeleteAsync($"{Url}?propertyId={_flat}&transactionId={_transaction}"))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await TransactionAsync(_transaction)).Should().BeNull();
    }

    [Fact]
    public async Task Delete_ReturnsNotFound_ForForeignPropertyOrMismatchedTransaction()
    {
        (await User.DeleteAsync($"{Url}?propertyId={_foreign}&transactionId={_foreignTransaction}"))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.DeleteAsync($"{Url}?propertyId={_flat}&transactionId={_foreignTransaction}"))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await TransactionAsync(_foreignTransaction)).Should().NotBeNull();
    }
}

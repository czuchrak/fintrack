using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Fintrack.App.Features.Property.Models;
using Fintrack.Database.Entities;
using Fintrack.IntegrationTests.Infrastructure;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fintrack.IntegrationTests.Property;

public class PropertyControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/property";

    private readonly Guid _flat = Guid.NewGuid();
    private readonly Guid _house = Guid.NewGuid();
    private readonly Guid _foreign = Guid.NewGuid();
    private readonly Guid _rent = Guid.NewGuid();
    private readonly Guid _income = Guid.NewGuid();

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
                new Database.Entities.Property { Id = _house, UserId = UserId, Name = "Cottage", IsActive = false },
                new Database.Entities.Property { Id = _foreign, UserId = OtherUserId, Name = "Foreign", IsActive = true });
            c.PropertyTransactions.AddRange(
                new PropertyTransaction { PropertyId = _flat, CategoryId = _rent, Date = new DateTime(2022, 1, 10), Value = -500, Details = "January" },
                new PropertyTransaction { PropertyId = _flat, CategoryId = _income, Date = new DateTime(2022, 1, 15), Value = 2500 },
                new PropertyTransaction { PropertyId = _foreign, CategoryId = _income, Date = new DateTime(2022, 1, 15), Value = 1 });
        });
    }

    [Fact]
    public async Task Get_ReturnsOwnPropertiesSortedByName()
    {
        var result = await GetAsync<List<PropertyModel>>(User, Url);

        result.Select(x => (x.Id, x.Name, x.IsActive)).Should().Equal((_house, "Cottage", false), (_flat, "Flat", true));
    }

    [Fact]
    public async Task Details_ReturnsTransactionsAndAllCategories()
    {
        var result = await GetAsync<PropertyDetailsModel>(User, $"{Url}/details?id={_flat}");

        result.Id.Should().Be(_flat);
        result.Name.Should().Be("Flat");
        result.IsActive.Should().BeTrue();
        result.Transactions.Select(x => (x.CategoryId, x.Value, x.Details)).Should()
            .BeEquivalentTo([(_rent, -500m, "January"), (_income, 2500m, (string?)null)]);
        result.Categories.Select(x => x.Name).Should().BeEquivalentTo("Rent", "Income");
    }

    [Fact]
    public async Task Details_ReturnsNotFound_ForForeignOrUnknownProperty()
    {
        (await User.GetAsync($"{Url}/details?id={_foreign}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.GetAsync($"{Url}/details?id={Guid.NewGuid()}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Post_CreatesProperty()
    {
        await (await User.PostAsJsonAsync(Url, new { name = "Garage", isActive = true }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        var result = await GetAsync<List<PropertyModel>>(User, Url);
        result.Should().ContainSingle(x => x.Name == "Garage" && x.IsActive);
        (await QueryAsync(c => c.Properties.SingleAsync(x => x.Name == "Garage"))).UserId.Should().Be(UserId);
    }

    [Theory]
    [InlineData("")]
    [InlineData("This name is definitely longer than forty chars")]
    public async Task Post_RejectsInvalidName(string name)
    {
        await (await User.PostAsJsonAsync(Url, new { name, isActive = true })).ShouldBeValidationProblemAsync("Name");

        (await QueryAsync(c => c.Properties.CountAsync())).Should().Be(3);
    }

    [Fact]
    public async Task Put_UpdatesOwnProperty()
    {
        await (await User.PutAsJsonAsync(Url, new { id = _flat, name = "Flat in Warsaw", isActive = false }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.Properties.SingleAsync(x => x.Id == _flat)))
            .Should().BeEquivalentTo(new { Name = "Flat in Warsaw", IsActive = false });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForForeignProperty_AndRequiresId()
    {
        (await User.PutAsJsonAsync(Url, new { id = _foreign, name = "Hacked", isActive = false })).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
        await (await User.PutAsJsonAsync(Url, new { name = "No id" })).ShouldBeValidationProblemAsync("Id");

        (await QueryAsync(c => c.Properties.SingleAsync(x => x.Id == _foreign))).Name.Should().Be("Foreign");
    }

    [Fact]
    public async Task Delete_RemovesOwnPropertyWithTransactions()
    {
        await (await User.DeleteAsync($"{Url}?id={_flat}")).ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.Properties.AnyAsync(x => x.Id == _flat))).Should().BeFalse();
        (await QueryAsync(c => c.PropertyTransactions.AnyAsync(x => x.PropertyId == _flat))).Should().BeFalse();
        (await QueryAsync(c => c.PropertyCategories.CountAsync())).Should().Be(2);
    }

    [Fact]
    public async Task Delete_ReturnsNotFound_ForForeignOrUnknownProperty()
    {
        (await User.DeleteAsync($"{Url}?id={_foreign}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await User.DeleteAsync($"{Url}?id={Guid.NewGuid()}")).StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await QueryAsync(c => c.Properties.CountAsync())).Should().Be(3);
    }
}

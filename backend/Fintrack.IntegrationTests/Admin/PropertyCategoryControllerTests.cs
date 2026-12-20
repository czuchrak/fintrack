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

public class PropertyCategoryControllerTests(DatabaseFixture database) : ApiTestBase(database)
{
    private const string Url = "api/admin/propertycategory";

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
            c.Properties.Add(new Database.Entities.Property
            {
                UserId = UserId, Name = "Flat", IsActive = true,
                Transactions =
                [
                    new PropertyTransaction { CategoryId = _rent, Date = new DateTime(2022, 1, 1), Value = -1 },
                    new PropertyTransaction { CategoryId = _rent, Date = new DateTime(2022, 2, 1), Value = -1 }
                ]
            });
        });
    }

    private Task<PropertyCategory> CategoryAsync(Guid id)
    {
        return QueryAsync(c => c.PropertyCategories.SingleAsync(x => x.Id == id));
    }

    [Fact]
    public async Task Get_ReturnsCategoriesSortedByName_WithUsageCount()
    {
        var result = await GetAsync<List<PropertyCategoryModel>>(Admin, Url);

        result.Select(x => (x.Id, x.Name, x.Type, x.IsCost, x.Count)).Should().Equal(
            (_income, "Income", "rentalIncome", false, 0),
            (_rent, "Rent", "rent", true, 2));
    }

    [Fact]
    public async Task Post_CreatesCategory()
    {
        await (await Admin.PostAsJsonAsync(Url, new { name = "Electricity", type = "electricity", isCost = true }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await QueryAsync(c => c.PropertyCategories.SingleAsync(x => x.Name == "Electricity")))
            .Should().BeEquivalentTo(new { Type = "electricity", IsCost = true });
    }

    [Theory]
    [InlineData("", "type", "Name")]
    [InlineData("A category name that is longer than fifty characters", "type", "Name")]
    [InlineData("Name", "", "Type")]
    [InlineData("Name", "type-longer-than-20-c", "Type")]
    public async Task Post_RejectsInvalidCategory(string name, string type, string property)
    {
        await (await Admin.PostAsJsonAsync(Url, new { name, type, isCost = true })).ShouldBeValidationProblemAsync(property);

        (await QueryAsync(c => c.PropertyCategories.CountAsync())).Should().Be(2);
    }

    [Fact]
    public async Task Put_UpdatesCategory()
    {
        await (await Admin.PutAsJsonAsync(Url, new { id = _rent, name = "Monthly rent", type = "rent2", isCost = false }))
            .ShouldHaveStatusAsync(HttpStatusCode.OK);

        (await CategoryAsync(_rent)).Should().BeEquivalentTo(new { Name = "Monthly rent", Type = "rent2", IsCost = false });
    }

    [Fact]
    public async Task Put_ReturnsNotFound_ForUnknownCategory_AndRequiresId()
    {
        (await Admin.PutAsJsonAsync(Url, new { id = Guid.NewGuid(), name = "Ghost", type = "ghost" })).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
        await (await Admin.PutAsJsonAsync(Url, new { name = "No id", type = "x" })).ShouldBeValidationProblemAsync("Id");
    }

    [Fact]
    public async Task Mutations_AreForbiddenForRegularUser()
    {
        (await User.PostAsJsonAsync(Url, new { name = "Hack", type = "hack" })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await User.PutAsJsonAsync(Url, new { id = _rent, name = "Hack", type = "hack" })).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        (await CategoryAsync(_rent)).Name.Should().Be("Rent");
    }
}

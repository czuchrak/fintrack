using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fintrack.Database.Migrations;

/// <inheritdoc />
public partial class PartIconAndUserLanguage : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Language",
            schema: "dbo",
            table: "Users",
            type: "nvarchar(5)",
            maxLength: 5,
            nullable: false,
            defaultValue: "pl");

        migrationBuilder.AddColumn<string>(
            name: "Icon",
            schema: "dbo",
            table: "NetWorthParts",
            type: "nvarchar(30)",
            maxLength: 30,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Language",
            schema: "dbo",
            table: "Users");

        migrationBuilder.DropColumn(
            name: "Icon",
            schema: "dbo",
            table: "NetWorthParts");
    }
}

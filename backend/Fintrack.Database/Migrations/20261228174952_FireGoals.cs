using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fintrack.Database.Migrations;

/// <inheritdoc />
public partial class FireGoals : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<DateTime>(
            name: "Deadline",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "datetime2",
            nullable: true,
            oldClrType: typeof(DateTime),
            oldType: "datetime2");

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_FatPercent",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(6,2)",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "Fire_LastsUntilYear",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_LeanPercent",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(6,2)",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "Fire_MainTarget",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "nvarchar(10)",
            maxLength: 10,
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_MonthlyDeposit",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(18,2)",
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_MonthlyNeed",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(18,2)",
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_PartTimeIncome",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(18,2)",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "Fire_PartTimeUntilYear",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_RetirementReturnRate",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(5,2)",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "Fire_RetirementYear",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<decimal>(
            name: "Fire_WithdrawalRate",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "decimal(5,2)",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Fire_FatPercent",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_LastsUntilYear",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_LeanPercent",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_MainTarget",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_MonthlyDeposit",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_MonthlyNeed",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_PartTimeIncome",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_PartTimeUntilYear",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_RetirementReturnRate",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_RetirementYear",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.DropColumn(
            name: "Fire_WithdrawalRate",
            schema: "dbo",
            table: "NetWorthGoals");

        migrationBuilder.AlterColumn<DateTime>(
            name: "Deadline",
            schema: "dbo",
            table: "NetWorthGoals",
            type: "datetime2",
            nullable: false,
            defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified),
            oldClrType: typeof(DateTime),
            oldType: "datetime2",
            oldNullable: true);
    }
}

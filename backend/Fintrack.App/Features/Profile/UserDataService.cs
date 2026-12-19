using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Fintrack.App.Common;
using Fintrack.App.Features.NetWorth;
using Fintrack.App.Features.Profile.Models;
using Fintrack.App.Models;
using Fintrack.Database;
using Fintrack.Database.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fintrack.App.Features.Profile;

public interface IUserDataService
{
    Task<FileModel> ExportAsync(string userId, CancellationToken cancellationToken = default);
    Task<ImportUserDataResult> ImportAsync(string userId, byte[] fileContent,
        CancellationToken cancellationToken = default);
}

public partial class UserDataService(DatabaseContext context, ILogger<UserDataService> logger) : IUserDataService
{
    public const int MaxFileSize = 1024 * 1024;
    public const int MaxLines = 20_000;
    private const int MaxNameLength = 50;
    private const int MaxDetailsLength = 50;
    private const decimal MaxEntryValue = 10_000_000;
    private static readonly DateTime MinDate = new(2020, 1, 1);
    private static readonly char[] FormulaPrefixes = ['=', '+', '-', '@', '\t', '\r'];

    public async Task<FileModel> ExportAsync(string userId, CancellationToken cancellationToken = default)
    {
        var sb = new StringBuilder();

        await AppendNetWorthData(sb, userId, cancellationToken);
        sb.AppendLine();
        await AppendPropertyData(sb, userId, cancellationToken);

        return new FileModel
        {
            Content = Encoding.UTF8.GetBytes(sb.ToString()),
            ContentType = "text/csv",
            FileName = $"fintrack_export_{DateTime.UtcNow:yyyyMMdd}.csv"
        };
    }

    public async Task<ImportUserDataResult> ImportAsync(string userId, byte[] fileContent,
        CancellationToken cancellationToken = default)
    {
        var result = new ImportUserDataResult();

        if (fileContent == null || fileContent.Length == 0)
        {
            result.Errors.Add("Plik jest pusty.");
            return result;
        }

        if (fileContent.Length > MaxFileSize)
        {
            result.Errors.Add($"Plik jest za duży. Maksymalny rozmiar to {MaxFileSize / 1024} KB.");
            return result;
        }

        try
        {
            var lines = Encoding.UTF8.GetString(fileContent)
                .Split('\n')
                .Select(x => x.TrimEnd('\r'))
                .ToList();

            if (lines.Count > MaxLines)
            {
                result.Errors.Add($"Plik zawiera za dużo wierszy. Maksymalna liczba to {MaxLines}.");
                return result;
            }

            await ClearUserData(userId, cancellationToken);

            var reader = new LineReader(lines);
            var import = new ImportContext(
                userId,
                await context.Currencies.Select(c => c.Code).ToListAsync(cancellationToken),
                await context.PropertyCategories.ToDictionaryAsync(c => c.Type, c => c,
                    StringComparer.OrdinalIgnoreCase, cancellationToken),
                await context.ExchangeRates.Select(x => x.Date).Distinct().OrderBy(x => x)
                    .ToListAsync(cancellationToken));

            string currentSection = null;
            while (reader.ReadLine() is { } line && result.Errors.Count == 0)
            {
                if (string.IsNullOrWhiteSpace(line))
                {
                    currentSection = null;
                    continue;
                }

                if (line.StartsWith("## ")) currentSection = line[3..].Trim();

                if (currentSection == "Net Worth")
                {
                    ProcessNetWorthData(reader, import, result);
                    currentSection = null;
                }
                else if (currentSection == "Properties")
                {
                    ProcessPropertyData(reader, import, result);
                    currentSection = null;
                }
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Błąd podczas importu danych użytkownika {UserId}",
                userId?[..Math.Min(10, userId.Length)]);
            result.Errors.Add("Błąd podczas importu danych.");
        }

        if (result.Errors.Count != 0)
        {
            context.ChangeTracker.Clear();
            result.PartsAdded = result.EntriesAdded = result.PropertiesAdded = result.PropertyTransactionsAdded = 0;
            result.Errors.Add("Import został przerwany - Twoje dane nie zostały zmienione.");
            return result;
        }

        await context.SaveChangesAsync(cancellationToken);
        return result;
    }

    private async Task ClearUserData(string userId, CancellationToken cancellationToken)
    {
        context.NetWorthEntries.RemoveRange(await context.NetWorthEntries
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken));

        context.NetWorthParts.RemoveRange(await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .ToListAsync(cancellationToken));

        var properties = await context.Properties
            .Where(x => x.UserId == userId)
            .Include(p => p.Transactions)
            .ToListAsync(cancellationToken);

        foreach (var property in properties) context.PropertyTransactions.RemoveRange(property.Transactions);
        context.Properties.RemoveRange(properties);
    }

    private void ProcessNetWorthData(LineReader reader, ImportContext import, ImportUserDataResult result)
    {
        var headerLine = reader.ReadLine();
        if (string.IsNullOrEmpty(headerLine))
        {
            result.Errors.Add("Brak składników");
            return;
        }

        var headers = ParseCsvLine(headerLine);
        var newParts = new List<NetWorthPart>();

        for (var i = 1; i < headers.Count; i++)
        {
            var header = headers[i];
            var match = PartHeaderRegex().Match(header);
            if (!match.Success)
            {
                result.Errors.Add($"Nieprawidłowy format składnika: {header}. Oczekiwano 'Nazwa (Waluta|Typ)' lub 'Nazwa (Waluta|Typ|Ikona)'.");
                return;
            }

            var name = UnescapeFormula(match.Groups[1].Value.Trim());
            var currency = match.Groups[2].Value.Trim();
            var type = match.Groups[3].Value.Trim();
            var icon = match.Groups[4].Success ? match.Groups[4].Value.Trim() : null;

            if (string.IsNullOrEmpty(name) || name.Length > MaxNameLength)
            {
                result.Errors.Add($"Nieprawidłowa nazwa składnika: {header}. Maksymalna długość to {MaxNameLength}.");
                return;
            }

            if (!new[] { "asset", "liability" }.Contains(type.ToLower()))
            {
                result.Errors.Add(
                    $"Nieprawidłowy typ składnika: {type}: {header}. Użyj 'asset' (aktywo) lub 'liability' (zobowiązanie).");
                return;
            }

            if (icon != null && !Regex.IsMatch(icon, NetWorthPartModelValidator.IconPattern))
            {
                result.Errors.Add($"Nieprawidłowa ikona składnika: {icon}: {header}.");
                return;
            }

            if (!import.Currencies.Contains(currency))
            {
                result.Errors.Add(
                    $"Nieobsługiwana waluta: {currency}. Obsługiwane waluty: {string.Join(", ", import.Currencies)}");
                return;
            }

            newParts.Add(new NetWorthPart
            {
                Id = Guid.NewGuid(),
                Name = name,
                Currency = currency,
                Type = type,
                UserId = import.UserId,
                Order = i,
                IsVisible = true,
                Icon = icon
            });
        }

        result.PartsAdded = newParts.Count;
        context.NetWorthParts.AddRange(newParts);

        var fileEntries = new HashSet<(int Year, int Month)>();

        while (reader.ReadLine() is { } line && !string.IsNullOrWhiteSpace(line))
        {
            var values = ParseCsvLine(line);
            if (values.Count != headers.Count)
            {
                result.Errors.Add($"Nieprawidłowa liczba kolumn w: {line}");
                return;
            }

            if (!TryParseDate(values[0], result, out var date)) return;

            var entry = new NetWorthEntry
            {
                Id = Guid.NewGuid(),
                UserId = import.UserId,
                Date = date,
                ExchangeRateDate = import.GetExchangeRateDate(date),
                EntryParts = new List<NetWorthEntryPart>()
            };

            if (!fileEntries.Add((entry.Date.Year, entry.Date.Month)))
            {
                result.Errors.Add($"Duplikat dla roku {entry.Date.Year} i miesiąca {entry.Date.Month}.");
                return;
            }

            for (var i = 1; i < values.Count; i++)
                if (decimal.TryParse(values[i], NumberStyles.Any, CultureInfo.InvariantCulture, out var value))
                {
                    if (value > MaxEntryValue || value < -MaxEntryValue)
                    {
                        result.Errors.Add($"Nieprawidłowa kwota: {value}. Wartość nie może być większa niż 10 mln.");
                        return;
                    }

                    if (value != 0)
                        entry.EntryParts.Add(new NetWorthEntryPart
                        {
                            NetWorthPartId = newParts[i - 1].Id,
                            Value = value
                        });
                }

            context.NetWorthEntries.Add(entry);
            result.EntriesAdded++;
        }
    }

    private void ProcessPropertyData(LineReader reader, ImportContext import, ImportUserDataResult result)
    {
        reader.ReadLine();

        var properties = new Dictionary<string, Database.Entities.Property>();

        while (reader.ReadLine() is { } line && !string.IsNullOrWhiteSpace(line))
        {
            var values = ParseCsvLine(line);
            if (values.Count != 5)
            {
                result.Errors.Add($"Nieprawidłowa liczba kolumn: {line}");
                return;
            }

            var propertyName = UnescapeFormula(values[0].Trim());
            var categoryType = values[1].Trim();
            var details = UnescapeFormula(values[4]);

            if (string.IsNullOrEmpty(propertyName) || propertyName.Length > MaxNameLength)
            {
                result.Errors.Add(
                    $"Nieprawidłowa nazwa nieruchomości: {propertyName}. Maksymalna długość to {MaxNameLength}.");
                return;
            }

            if (details.Length > MaxDetailsLength)
            {
                result.Errors.Add($"Opis jest za długi: {details}. Maksymalna długość to {MaxDetailsLength}.");
                return;
            }

            if (!import.Categories.TryGetValue(categoryType, out var category))
            {
                result.Errors.Add(
                    $"Nieznany typ kategorii: {categoryType}. Dostępne typy: {string.Join(", ", import.Categories.Keys)}");
                return;
            }

            if (!decimal.TryParse(values[2], NumberStyles.Any, CultureInfo.InvariantCulture, out var value) ||
                value > MaxEntryValue || value < -MaxEntryValue)
            {
                result.Errors.Add($"Nieprawidłowa kwota: {values[2]}.");
                return;
            }

            if (!TryParseDate(values[3], result, out var date)) return;

            if (!properties.TryGetValue(propertyName, out var property))
            {
                property = new Database.Entities.Property
                {
                    Id = Guid.NewGuid(),
                    Name = propertyName,
                    UserId = import.UserId,
                    IsActive = true
                };
                context.Properties.Add(property);
                properties[propertyName] = property;
                result.PropertiesAdded++;
            }

            context.PropertyTransactions.Add(new PropertyTransaction
            {
                PropertyId = property.Id,
                CategoryId = category.Id,
                Value = value,
                Date = date,
                Details = details
            });
            result.PropertyTransactionsAdded++;
        }
    }

    private static bool TryParseDate(string value, ImportUserDataResult result, out DateTime date)
    {
        if (!DateTime.TryParse(value, CultureInfo.InvariantCulture, out date))
        {
            result.Errors.Add($"Nieprawidłowa data: {value}.");
            return false;
        }

        if (date < MinDate)
        {
            result.Errors.Add($"Nieprawidłowa data: {date:yyyy-MM-dd}. Minimalna data to 1 stycznia 2020.");
            return false;
        }

        var firstDayOfNextMonth = new DateTime(DateTime.Now.Year, DateTime.Now.Month, 1).AddMonths(1);
        if (date > firstDayOfNextMonth)
        {
            result.Errors.Add(
                $"Nieprawidłowa data: {date:yyyy-MM-dd}. Data nie może być większa niż ({firstDayOfNextMonth:yyyy-MM-dd}).");
            return false;
        }

        return true;
    }

    private async Task AppendNetWorthData(StringBuilder sb, string userId, CancellationToken cancellationToken)
    {
        sb.AppendLine("## Net Worth");

        var parts = await context.NetWorthParts
            .Where(x => x.UserId == userId)
            .OrderBy(x => x.Order)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        if (parts.Count == 0) return;

        var headers = new List<string> { "Date" };
        headers.AddRange(parts.Select(p =>
            Escape($"{EscapeFormula(p.Name)} ({p.Currency}|{p.Type}{(p.Icon == null ? "" : $"|{p.Icon}")})")));
        sb.AppendLine(string.Join(",", headers));

        var entries = await context.NetWorthEntries
            .Include(e => e.EntryParts)
            .Where(e => e.UserId == userId)
            .OrderBy(e => e.Date)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        if (entries.Count == 0) return;

        var partIdToIndex = parts.Select((p, i) => new { p.Id, Index = i + 1 })
            .ToDictionary(p => p.Id, p => p.Index);

        foreach (var entry in entries)
        {
            var row = new string[headers.Count];
            row[0] = entry.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            for (var i = 1; i < row.Length; i++) row[i] = "0";

            foreach (var entryPart in entry.EntryParts)
                if (partIdToIndex.TryGetValue(entryPart.NetWorthPartId, out var index))
                    row[index] = entryPart.Value.ToString(CultureInfo.InvariantCulture);

            sb.AppendLine(string.Join(",", row));
        }
    }

    private async Task AppendPropertyData(StringBuilder sb, string userId, CancellationToken cancellationToken)
    {
        sb.AppendLine("## Properties");

        var categories = await context.PropertyCategories
            .ToDictionaryAsync(c => c.Id, c => c, cancellationToken);

        var transactions = await context.PropertyTransactions
            .Include(t => t.Property)
            .Where(t => t.Property.UserId == userId)
            .OrderBy(t => t.Date)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        if (transactions.Count == 0) return;

        sb.AppendLine("Property Name,Category Type,Value,Date,Description");

        foreach (var t in transactions)
        {
            var row = new[]
            {
                Escape(EscapeFormula(t.Property.Name)),
                Escape(EscapeFormula(categories.TryGetValue(t.CategoryId, out var category) ? category.Type : "")),
                t.Value.ToString(CultureInfo.InvariantCulture),
                t.Date.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                Escape(EscapeFormula(t.Details))
            };
            sb.AppendLine(string.Join(",", row));
        }
    }

    private static string Escape(string s)
    {
        if (string.IsNullOrEmpty(s)) return "";
        if (!s.Contains(',') && !s.Contains('"') && !s.Contains('\n') && !s.Contains('\r')) return s;
        return $"\"{s.Replace("\"", "\"\"")}\"";
    }

    // Prevents spreadsheet applications from interpreting user text as a formula (CSV injection).
    private static string EscapeFormula(string s)
    {
        if (string.IsNullOrEmpty(s)) return s;
        return FormulaPrefixes.Contains(s[0]) ? "'" + s : s;
    }

    private static string UnescapeFormula(string s)
    {
        if (string.IsNullOrEmpty(s)) return s ?? "";
        return s.Length > 1 && s[0] == '\'' && FormulaPrefixes.Contains(s[1]) ? s[1..] : s;
    }

    private static List<string> ParseCsvLine(string line)
    {
        var values = new List<string>();
        var current = new StringBuilder();
        var inQuotes = false;

        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (inQuotes)
            {
                if (c == '"' && i + 1 < line.Length && line[i + 1] == '"')
                {
                    current.Append('"');
                    i++;
                }
                else if (c == '"')
                {
                    inQuotes = false;
                }
                else
                {
                    current.Append(c);
                }
            }
            else if (c == '"' && current.Length == 0)
            {
                inQuotes = true;
            }
            else if (c == ',')
            {
                values.Add(current.ToString());
                current.Clear();
            }
            else
            {
                current.Append(c);
            }
        }

        values.Add(current.ToString());
        return values;
    }

    [GeneratedRegex(@"^(.*) \(([^|()]*)\|([^|()]*)(?:\|([^|()]*))?\)$")]
    private static partial Regex PartHeaderRegex();

    private sealed class LineReader(List<string> lines)
    {
        private int _index;

        public string ReadLine()
        {
            return _index < lines.Count ? lines[_index++] : null;
        }
    }

    private sealed class ImportContext(
        string userId,
        List<string> currencies,
        Dictionary<string, PropertyCategory> categories,
        List<DateTime> rateDates)
    {
        public string UserId { get; } = userId;
        public List<string> Currencies { get; } = currencies;
        public Dictionary<string, PropertyCategory> Categories { get; } = categories;

        public DateTime GetExchangeRateDate(DateTime date)
        {
            var lastDate = DatabaseContextExtensions.GetLastRateDate(date);
            var index = rateDates.BinarySearch(lastDate);
            if (index < 0) index = ~index - 1;
            if (index < 0) throw new InvalidOperationException("No exchange rates available.");
            return rateDates[index];
        }
    }
}

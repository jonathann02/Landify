using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace Landify.Api.Validation;

public sealed class SectionContentAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context)
    {
        if (value is not string json || json.Length > 16384)
            return Invalid();

        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 8 });
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !OptionalText(root, "heading", 500) || !OptionalText(root, "subheading", 4000) ||
                !OptionalText(root, "ctaLabel", 250) || !OptionalText(root, "ctaUrl", 2048))
                return Invalid();

            if (root.TryGetProperty("ctaUrl", out var url) && !IsSafeLink(url.GetString()!))
                return Invalid();

            if (root.TryGetProperty("items", out var items) && (items.ValueKind != JsonValueKind.Array ||
                items.GetArrayLength() > 25 ||
                items.EnumerateArray().Any(item => item.ValueKind != JsonValueKind.Object ||
                    !OptionalText(item, "title", 500) || !OptionalText(item, "description", 4000))))
                return Invalid();

            return ValidationResult.Success;
        }
        catch (JsonException)
        {
            return Invalid();
        }
    }

    private static ValidationResult Invalid() => new("Section content is invalid.");

    private static bool OptionalText(JsonElement element, string property, int limit) =>
        !element.TryGetProperty(property, out var value) ||
        value.ValueKind == JsonValueKind.String && value.GetString()!.Length <= limit;

    private static bool IsSafeLink(string url)
    {
        if (url.Any(char.IsControl)) return false;
        url = url.Trim();
        if (url.Length == 0) return true;
        if (url.Any(char.IsWhiteSpace) || url.Contains('\\') || url.StartsWith("//", StringComparison.Ordinal))
            return false;

        var firstPart = url.Split(['/', '?', '#'], 2)[0];
        if (!firstPart.Contains(':')) return true;
        if (!Uri.TryCreate(url, UriKind.Absolute, out var absolute)) return false;
        return absolute.Scheme switch
        {
            "http" or "https" => absolute.Host.Length > 0 && absolute.UserInfo.Length == 0 &&
                url.StartsWith(absolute.Scheme + "://", StringComparison.OrdinalIgnoreCase),
            "mailto" or "tel" => url.Length > absolute.Scheme.Length + 1,
            _ => false
        };
    }
}

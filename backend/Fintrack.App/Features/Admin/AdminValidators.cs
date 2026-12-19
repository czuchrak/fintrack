using Fintrack.App.Features.Admin.Models;
using FluentValidation;

namespace Fintrack.App.Features.Admin;

public sealed class NotificationModelValidator : AbstractValidator<NotificationModel>
{
    public NotificationModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Type).NotEmpty().MaximumLength(20);
        RuleFor(x => x.Message).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Url).MaximumLength(100)
            .Must(BeSafeUrl)
            .WithMessage("Url must be a relative path starting with '/' or an absolute https:// address.");
        RuleFor(x => x.ValidUntil).GreaterThanOrEqualTo(x => x.ValidFrom);
    }

    private static bool BeSafeUrl(string url)
    {
        if (string.IsNullOrEmpty(url)) return true;
        if (url.StartsWith('/') && !url.StartsWith("//")) return true;
        return Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
    }
}

public sealed class PropertyCategoryModelValidator : AbstractValidator<PropertyCategoryModel>
{
    public PropertyCategoryModelValidator(bool isUpdate)
    {
        if (isUpdate) RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Type).NotEmpty().MaximumLength(20);
    }
}

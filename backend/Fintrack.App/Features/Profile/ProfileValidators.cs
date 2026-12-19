using Fintrack.App.Models;
using FluentValidation;

namespace Fintrack.App.Features.Profile;

public sealed class MessageModelValidator : AbstractValidator<MessageModel>
{
    public MessageModelValidator()
    {
        RuleFor(x => x.Topic).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Message).NotEmpty().MaximumLength(5000);
    }
}

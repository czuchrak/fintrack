using Fintrack.App.Features.Rates;
using Quartz;

namespace Fintrack.App.Jobs;

public class RemoveUnnecessaryRatesJob(IExchangeRateService exchangeRateService) : IJob
{
    public async ValueTask Execute(IJobExecutionContext context, CancellationToken cancellationToken)
    {
        await exchangeRateService.RemoveUnnecessaryRatesAsync(cancellationToken);
    }
}

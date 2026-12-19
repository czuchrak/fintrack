using Fintrack.App.Features.Worker;
using Quartz;

namespace Fintrack.App.Jobs;

public class FillEntryNotificationsJob(IWorkerService workerService) : IJob
{
    public async ValueTask Execute(IJobExecutionContext context, CancellationToken cancellationToken)
    {
        await workerService.FillEntryNotificationsAsync(cancellationToken);
    }
}

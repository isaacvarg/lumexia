export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {

    const cron = await import('node-cron');
    const { evaluateReorderingRules } = await import('./actions/scheduled/evaluateReorderingRules');
    const { evaluateInventoryAuditTriggers } = await import('./actions/scheduled/evaluateInventoryAuditTriggers');
    const { evaluateMaterialSwitches } = await import('./actions/scheduled/evaluateMaterialSwitches');

    cron.schedule('0 6 * * *', async () => {
      await evaluateReorderingRules();
    });

    cron.schedule('30 6 * * *', async () => {
      await evaluateMaterialSwitches();
    });

    cron.schedule('0 4 * * 1', async () => {
      await evaluateInventoryAuditTriggers();
    });
  }
}

// Starts the background jobs (daily LINE summary, pre-trip reminders) once the server is up
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build')
    return
  const { startJobs } = await import('./lib/jobs')
  startJobs()
}

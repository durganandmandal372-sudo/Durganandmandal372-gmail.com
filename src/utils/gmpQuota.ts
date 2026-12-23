/**
 * Inspects an error or API response for Google Maps Platform quota exhaustion
 * and dispatches the global 'gmp-quota-exceeded' event handled by App.tsx.
 * Intentionally avoids false positives for empty results or generic network issues.
 */
export function notifyIfGmpQuotaError(err: unknown): boolean {
  if (!err) return false;
  const raw =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
      ? JSON.stringify(err)
      : String(err);

  const upper = raw.toUpperCase();
  const isQuotaError =
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDEDERROR') ||
    upper.includes('QUOTA_EXCEEDED') ||
    /\b429\b/.test(upper);

  if (isQuotaError) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

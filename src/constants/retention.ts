/** Published third-party policies, checked against these URLs on 2026-12-23.
 * Informational only: these values do not configure either provider's retention.
 */
export const externalRetention = {
  transportPrivacyUrl: 'https://transport.opendata.ch/privacy.html',
  transportRequestDays: 30,
  transportPublicationDays: 35,
  analyticsRetentionUrl: 'https://developers.cloudflare.com/analytics/analytics-engine/limits/',
  analyticsRetentionMonths: 3,
} as const;

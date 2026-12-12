import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';
import type { ComponentType } from 'react';

import { env } from './env';
import { setFailureSink } from './logCode';
import { scrubText, scrubValue } from './telemetryScrub';

// The only file that imports Sentry (crash reports). What goes out: the error, its stack, device model / OS / app
// version, the release channel and breadcrumbs of screens and failed requests with their query strings removed. What
// never goes out: PII (no IP or user), screenshots, view trees, console output, request bodies, performance traces,
// coordinates (scrubbed by telemetryScrub.ts). Off in development and in builds without a DSN.

export const telemetryEnabled = env.EXPO_PUBLIC_SENTRY_DSN !== undefined && !__DEV__;

if (telemetryEnabled) {
  Sentry.init({
    dsn: env.EXPO_PUBLIC_SENTRY_DSN,
    // Each EAS Update channel (development / preview / production) is its own Sentry environment.
    environment: Updates.channel ?? 'unknown',
    // sendDefaultPii stays at its default (false): no IP, user, cookies or headers. The RN SDK has no dataCollection.
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    // No screen recordings (privacy): the native replay integration loads, so say so instead of trusting the default.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    maxBreadcrumbs: 50,
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb.category === 'console') return null;
      return scrubValue(breadcrumb);
    },
    beforeSend(event) {
      // A request body or user is never needed to read a crash; the rest is walked and scrubbed.
      delete event.user;
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        if (event.request.url) event.request.url = scrubText(event.request.url);
      }
      return scrubValue(event);
    },
  });
  setFailureSink(noteFailure);
}

/** Preview builds only: lets the owner check that a crash reaches Sentry with a readable stack (step 26b-3). */
export const canSendTestCrash = telemetryEnabled && Updates.channel === 'preview';

/** Throws from an event handler, so the report takes the same path as a real uncaught crash. */
export function sendTestCrash(): never {
  throw new Error('Qabza test crash (preview build)');
}

/** A crash the app caught itself (CrashBoundary, the fatal handler): reported like an uncaught one. */
export function reportCrash(error: unknown): void {
  if (telemetryEnabled) Sentry.captureException(error, { level: 'fatal' });
}

/** Wraps the root component (error boundary + touch breadcrumbs) only when reports are on. */
export function withTelemetry<P extends Record<string, unknown>>(
  Root: ComponentType<P>,
): ComponentType<P> {
  return telemetryEnabled ? Sentry.wrap(Root) : Root;
}

/** A failure worth knowing about, as a breadcrumb with its error code only (logCode.ts), never the payload. */
function noteFailure(message: string, code: unknown): void {
  Sentry.addBreadcrumb({
    category: 'failure',
    level: 'warning',
    message,
    data: { code: typeof code === 'string' || typeof code === 'number' ? code : null },
  });
}

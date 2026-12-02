// Sentry's Metro config adds debug ids to bundles so crash stacks map back to source (src/lib/telemetry.ts).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);

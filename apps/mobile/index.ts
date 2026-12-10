// App entry. The recorder module defines the background location task, so it must load before the router: when
// Android restarts the app headless to deliver fixes, the task has to exist before any screen does.
// iPhone builds without APNs define their background notification check the same way (step 53).
// Crash reports start first so a failure while loading the rest is caught (src/lib/telemetry.ts).
import './src/lib/telemetry';
import './src/features/activity/recorder';
import './src/features/notifications/localPushRunner';
import 'expo-router/entry';

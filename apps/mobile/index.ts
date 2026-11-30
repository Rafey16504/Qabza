// App entry. The recorder module defines the background location task, so it must load before the router: when
// Android restarts the app headless to deliver fixes, the task has to exist before any screen does.
import './src/features/activity/recorder';
import 'expo-router/entry';

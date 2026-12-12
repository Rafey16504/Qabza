# Architecture Map

Update this whenever folders or key files are added, moved, or removed.

---

## Current Structure

```
Qabza/
├── .claude/                 # Claude docs, hooks, settings
│   ├── hooks/
│   │   ├── graphify-nudge.js # SessionStart: suggests /update-graphify once the graph is 10+ commits behind
│   │   └── package.json     # "type": "commonjs" so hooks can use require() under an ESM root
│   ├── skills/              # combined skills route to guides/<original-skill>/GUIDE.md
│   │   ├── ios-sync/        # /ios-sync only: iOS parity + Apple rules check, then iPhone install steps (xtool); reference/
│   │   ├── ios-install/     # /ios-install only: iPhone install steps; uses ios-sync/reference/
│   │   ├── animation/       # Build/fix/audit/review motion, web + Expo (7 guides)
│   │   ├── ui-design/       # Visual direction, styles, redesign, native app rules, design-md refs (10 guides)
│   │   ├── ui-polish/       # Craft details, Apple-style feel, worst-case stress test, concentric corners (4 guides)
│   │   ├── pick-library/    # Library picker + Sonner toasts (2 guides)
│   │   ├── self-review/     # /self-review: local gates + Qabza checklist before a push/PR; updates itself
│   │   ├── launch-check/    # /launch-check: pre-launch audit (surprise bills, RLS, a11y, SMS consent, device matrix)
│   │   ├── update-graphify/ # /update-graphify: code-only graph refresh in docs/graphify, its own commit
│   │   └── prototype/ mobile-web/ write-swift/ full-output/
│   ├── settings.json        # Hook registration + GRAPHIFY_OUT env
│   ├── skill-guide.md       # Every skill + guide, when to use each, and by project phase (read on demand)
│   ├── FEATURE_RULES.md     # Per-feature coding rules split from CODING_PRACTICES.md (read on demand)
│   ├── settings.local.json  # personal, gitignored: skillOverrides that hide unused skills
│   └── WORK_LOG.md          # Completed work, newest first (for the owner)
├── .github/workflows/
│   ├── ci.yml               # PRs (not docs/marketing-only) + manual: checks job (typecheck, lint, format, test) + database job (supabase start with Storage, pgTAP, integration tests, types drift)
│   └── ios-unsigned.yml     # fallback for the EAS ios-unsigned build: macOS runner prebuild + xcodebuild, signing off, push/Apple sign-in entitlements cut → .ipa for xtool
├── apps/
│   └── mobile/              # @qabza/mobile: Expo SDK 58 dev build (Expo Router, NativeTabs), com.qabza.app
│       ├── index.ts         #   entry: loads features/activity/recorder (defines the background task) before expo-router/entry
│       ├── app.config.ts    #   app config; validates EXPO_PUBLIC_* env via src/lib/env.ts (tsx/cjs loader; loose only for
│       │                    #   the EAS CLI's own reads); EAS projectId + owner, updates url, runtimeVersion appVersion
│       ├── eas.json         #   EAS build profiles development / preview (APK) / ios-unsigned / production, each with its channel + environment
│       ├── .eas/build/ios-unsigned.yml # EAS custom build: prebuild, xcodebuild signing off, entitlements cut, Payload → .ipa for xtool
│       ├── metro.config.js  #   Sentry's Metro config (debug ids for source maps)
│       ├── modules/qabza-live-activity/ # local Expo module (iOS): start / update / end the recording Live Activity
│       │                    #   (ActivityKit); QabzaRecordingAttributes.swift is duplicated in targets/live-activity
│       ├── targets/live-activity/ # iOS WidgetKit extension (SwiftUI Live Activity: Lock Screen + Dynamic Island), added at
│       │                    #   prebuild by @bacons/apple-targets (expo-target.config.js: dark palette colours, no entitlements)
│       ├── modules/qabza-health-intent/ # local Android-only package: turns Health Connect's privacy-policy and
│       │                    #   permission-usage intents into qabza://legal/privacy (ReactActivityLifecycleListener)
│       ├── modules/qabza-recording-notice/ # local Expo module (Android): re-posts expo-location's recording notification
│       │                    #   on our quiet channel (shade + lock screen, no sound), tap → qabza://record
│       ├── modules/qabza-motion/ # local Expo module: background motion samples (Android Activity Recognition receiver →
│       │                    #   SharedPreferences; iOS CoreMotion history query) + steps (step 48: Android StepListener →
│       │                    #   StepStore readings, iOS CMPedometer; stepCountsAsync per range); permission via expo-location
│       ├── modules/qabza-voice/ # local Expo module (step 50): speaks route directions over other audio (Android TTS
│       │                    #   + transient may-duck focus, navigation-guidance usage; iOS AVSpeechSynthesizer, session ducks)
│       ├── plugins/         #   our config plugins (applied by wrapping in app.config.ts): withAndroidDialogTheme (Alert accent +
│       │                    #   surface per scheme), withLocalCleartext (http only when the Supabase URL is http: field-test APKs),
│       │                    #   withoutAppleSignIn (drops the entitlement Expo adds for expo-apple-authentication unless sign-in is on);
│       │                    #   withVoiceAudioMode (iOS "audio" background mode for voice directions);
│       │                    #   withHeldIntent (Android: a push tapped while the app is rebuilt opens its screen);
│       │                    #   app.config also applies react-native-health-connect + expo-build-properties (minSdk 26) and
│       │                    #   @kingstinct/react-native-healthkit (read-only, NSHealthShareUsageDescription)
│       ├── archive/urdu/    #   ur.ts (last Urdu strings, owner: English only; not built, linted or tested) + README (revive steps)
│       ├── .env.example     #   app env names (Supabase URL + key, Mapbox public token); copy to apps/mobile/.env
│       ├── assets/          #   icon, adaptive icon layers, splash, expo.icon (iOS): rendered by scripts/brand_icons.py;
│       │                    #   skins/<skin>-<dark|light>[@2x|@3x].png territory skin tiles (scripts/skin_patterns.py)
│       ├── vitest.config.ts #   unit tests for plain TS (src/**/*.test.ts), no RN runtime
│       ├── vitest.integration.config.mts # *.integration.test.ts against the local stack (keys from `supabase status`)
│       └── src/
│           ├── expo-types.d.ts # committed twin of the generated expo-env.d.ts (CI has no `expo start`)
│           ├── assets.d.ts  #   `*.png` imports → ImageSourcePropType
│           ├── app/         #   routes only. _layout.tsx: fonts → I18nProvider → theme → AuthProvider + SessionGate
│           │                #   (Stack.Protected per auth status) → (auth)/ welcome (initial), sign-in (?mode=join|signIn),
│           │                #   verify · loading · account-error · onboarding · (app)/ (signed in; _layout holds the recorder):
│           │                #   (tabs)/ Me · Capture · Social (NativeTabs on iOS, FloatingTabBar on Android): index (Capture map),
│           │                #   profile/ (Stack: index = Me, activity/[id], account, app-version, privacy, privacy-zone, battery,
│           │                #   competitions, badges, watch-sync), social/ (Stack: index = Feed / Boards / Friends,
│           │                #   leaderboards, place/[id], friends = invite-link target) · record (full screen, above the tabs)
│           │                #   · tour (full-screen modal) · record-options (form sheet) · routes/ (Stack: index = My routes,
│           │                #   draw, auto) · notifications/ (Stack: index = the bell's list, settings = Account → Notifications)
│           │                #   · legal/[doc] (terms | privacy, any status, modal)
│           ├── features/
│           │   ├── app-update/ # step 56: updateCheck.ts (version compare, fail-open resolve, gateState; + test),
│           │   │            #   minVersionApi.ts (app_min_version RPC), appBuild.ts (platform + config version),
│           │   │            #   useUpdateGate (open/foreground check, qabza.minAppVersion, waits for a recording),
│           │   │            #   UpdateGate (root: replaces the app) + UpdateRequiredScreen
│           │   ├── crash/   # step 36: crashState.ts (fatal global handler → crash screen, + test), CrashBoundary (root,
│           │   │            #   render errors), CrashScreen ("Something went wrong", Restart = reloadAppAsync)
│           │   ├── app-version/ # B9: releases.ts (versions newest first; notes in en.ts appVersion.notes; + test),
│           │   │            #   bundle.ts (update / as installed / dev; + test), runningBuild.ts (expo-updates +
│           │   │            #   config version), VersionRow (Account) → AppVersionScreen + ReleaseCard
│           │   └── activity/ #  recorder: engine/RecorderEngine.ts (interface) + expoLocationEngine.ts (expo-location task,
│           │                #   Android foreground service) + engine/recordingNotice.ts (the only qabza-recording-notice binding) + engine/fixTiming.ts
│           │                #   (once a minute logs `[qabza-fixes]`: batch sizes and gaps, no positions, + test);
│           │                #   startSteps.ts (start-flow order, + test), NotificationRationale (Android, once); recorder.ts (engine singleton, lifecycle, launch recovery);
│           │                #   activityDb.ts + activityStore.ts (expo-sqlite: activities, points); recorderConfig.ts (tuning);
│           │                #   stats / gapDetector / format (+ tests); ActivityProvider + activityContext (useActivity),
│           │                #   useLiveTrail; RecordScreen, ActivityControls, LiveStats, ActivityTypePicker, GpsLostBanner,
│           │                #   BackgroundRationale, ActivitySummary; trailJoin.ts (pause/gap join rule: estimate + drawn
│           │                #   trail lines, + test); upload: uploadStore.ts (queue in SQLite), uploadPayload.ts
│           │                #   (local fixes → shared TrailUpload) + uploadPolicy.ts (backoff, permanent errors) (+ test),
│           │                #   activityApi.ts (upload_activity RPC, + .integration.test.ts), uploadQueue.ts (runner, statuses),
│           │                #   useUploadStatus, UploadStatusLine; capture result: captureApi.ts (fetch + Realtime watch,
│           │                #   + test + .integration.test.ts), useCaptureResult, CaptureResultLine (summary sheet);
│           │                #   activityFlags.ts (anti-cheat flags + player-facing reasons, + test);
│           │                #   batteryGuide.ts (OEM battery-saver steps + dontkillmyapp links, + test), BatteryGuideScreen (screen-off guide, both OSes);
│           │                #   ClaimMoment (the claim: stamp + rise + Success haptic, reduced-motion aware);
│           │                #   recording v2: PrestartPanel (type, RouteSlot, notice slot, Start) + useStartFlow (rationales via StartRationale →
│           │                #   StartCountdown), RecordingPanel (ClaimEstimateHero, LiveStats row, Pause / Resume +
│           │                #   HoldToFinish), StartMovingChip (stationary.ts), SaveActivityScreen (autoName.ts, name + note),
│           │                #   RecordOptionsScreen + OptionToggleRow + recordOptions.ts (qabza.recordOptions + every *Asked flag);
│           │                #   step 46: recordingAccess.ts (ask once + pre-start notice, + test), useBackgroundAccess,
│           │                #   screenOffAccess.ts (path to Settings), ScreenOffAccessRow, PrestartNoticeLine,
│           │                #   KeepScreenAwake; claimEstimate.ts (live estimate: corridor + loops, zones out;
│           │                #   claimGrid.ts grid maths, loopDetect.ts band holes = loops, closingLinks.ts (dashed link where a trail end closed a loop, + test), trailTouch.ts when a
│           │                #   loop is closed for the player (back within 5 m of the line); + tests incl. claimEstimateLoops.test.ts
│           │                #   on fixtures/gpx; landFence.ts = step 44's land fence, fed by useLiveClaimLand + landApi.ts
│           │                #   (my_cells_near), + tests), liveClaim.ts (one estimate per runtime, fed by the recorder sink + screen; loop
│           │                #   alerts: haptic + LoopClosedChip via useRecentLoop, or a local notice),  motionSensor.ts (qabza-motion binding,
│           │                #   expo-location permission) + motionHints.ts (samples → spans → per-segment hints) +
│           │                #   steps: stepHints.ts (pure: stretches, 30 s buckets, total, cadence foot/vehicle spans, + test),
│           │                #   stepCount.ts (live / save reads), useLiveSteps (recorder, save, summary) +
│           │                #   MotionRationale + useMotionAccess (all pure modules with tests); Live Activity (iOS):
│           │                #   liveActivityContent.ts (pure: show / labels / content / throttle, + test), liveActivity.ts
│           │                #   (the only qabza-live-activity binding), liveReadout.ts (sends both that and Android's notice, from the open
│           │                #   app via useLiveActivity and from the location task in the background, + test)
│           │   └── auth/    #   api.ts (Supabase calls, client as param; signInWithGoogle / signInWithApple id tokens),
│           │                #   googleAuth.ts (the ONLY google-signin import), appleAuth.ts (the ONLY expo-apple-authentication
│           │                #   import, nonce), googleBrowserAuth.ts + googleRedirect.ts (iOS without an iOS client id: Supabase's Google page
│           │                #   in the auth sheet, PKCE code, + test), SocialSignIn (Google + Apple buttons, optional divider), AuthProvider.tsx + authContext.ts (useAuth,
│           │                #   status), schemas.ts / errors.ts (+ tests), SignInScreen (Join | Sign in layouts), AuthSwitchLink,
│           │                #   EmailSignInForm, VerifyCodeForm, OnboardingForm, AccountActions (sign out + delete),
│           │                #   AccountHeaderButton, SessionGate
│           │   └── navigation/ # tabItems.ts (the three tabs, both bars read it), FloatingTabBar (Android pill, hidden on pushed
│           │                #   screens + keyboard), useTabBarInset (scroll padding that clears the bar; 0 on iOS),
│           │                #   NativeTabInsetProbe (iOS: measures the system bar for views floating over the map)
│           │   └── language/ #  LanguagePicker (English / اردو radio pills; Welcome + Account)
│           │   └── legal/   #   legalDocs.ts (terms | privacy), LegalLinks (sign-up + onboarding), LegalScreen (placeholder pages)
│           │   └── tour/    #   tourCards.ts (6 cards, qabza.tourSeen, nextStep, + test), TourScreen (Back/Next/Skip, RTL-aware slide)
│           │   └── welcome/ #   WelcomeScreen (hero, Join / Sign in, language), ClaimGrid (animated claimed-cells motif)
│           │   └── progress/ #  progressApi.ts (my_progress / my_rivals, levelFraction, + test + .integration.test.ts),
│           │                #   avatarApi.ts (avatars bucket: upload / remove / signed URL), pickAvatar.ts (library → 512 px JPEG),
│           │                #   progressConfig.ts, useProgress (progress + rivals + picture), ProgressSegment, LevelHero (picture,
│           │                #   level, XP bar, streak), PersonalBests, ChallengeList, RivalList, ProfileAvatar, MeButton (Capture
│           │                #   top bar → Me) + useMyAvatarUrl
│           │   └── social/  #   friendsApi.ts (my_friend_code / request_friend / accept_friend / my_friends, RLS delete,
│           │                #   + test + .integration.test.ts), leaderboardApi.ts (leaderboard / leaderboard_regions, + test),
│           │                #   useFriends, useAvatarUrls (batched signed URLs),
│           │                #   LeaderboardScreen (week / season / all time × everyone / friends / by place), PlaceLeaderboardScreen,
│           │                #   LeaderboardList + LeaderboardRow, PlaceList, PlayerAvatar, FriendsScreen (code + share invite),
│           │                #   AddFriendForm, FriendRow; SocialScreen (Social tab: Feed | Boards | Friends segments);
│           │                #   feed: feedApi.ts (feed / set_feed_public, + test + .integration.test.ts), useFeed (offset paging),
│           │                #   FeedSegment (friends / everyone, period, search), FeedRow, FeedPublicToggle (Privacy and data)
│           │   └── seasons/ #   seasonsApi.ts (competitions / my_badges / my_skins / set_territory_skin, badge ids + measures,
│           │                #   + .integration.test.ts), timeLeft.ts + seasonFormat.ts (season name, time left, badge units),
│           │                #   seasons.test.ts, useBadges; SeasonCard (Progress: season, time left, rank, links),
│           │                #   CompetitionsScreen + CompetitionRow, BadgesScreen + BadgeTile + SkinOption (skin radio list)
│           │   └── sync/    #   watch imports: workoutSource.ts (WorkoutSource interface), healthConnect.ts (the ONLY
│           │                #   react-native-health-connect import; Zod-parsed sessions), healthKit.ts (the ONLY
│           │                #   @kingstinct/react-native-healthkit import; workouts + routes), workoutImport.ts (pure: decide,
│           │                #   routeToPoints, importUpload, healthKitAppId, skip reasons, + test), importStore.ts (SQLite log),
│           │                #   syncSettings.ts (qabza.workoutSync, per source), syncApi.ts (import_apps, + .integration.test.ts),
│           │                #   workoutSync.ts (workoutSource = this phone's store; runner: quiet on foreground, interactive Sync
│           │                #   now), useWorkoutAutoSync (tabs), useWorkoutSync, WatchSyncScreen + WorkoutSourceCard (Account →
│           │                #   Watches and apps, both platforms); Health write (29b, iOS): healthWorkout.ts (pure: recording →
│           │                #   workout, canWriteToHealth, + test), healthExport.ts (at Save), useSaveToHealth + SaveToHealthCard
│           │   └── notifications/ # pushClient.ts (the ONLY expo-notifications import: permission, channels, token,
│           │                #   tap / arrival listeners), pushData.ts (push data → kind, target route), notificationsApi.ts
│           │                #   (my_notifications / unread / mark read / types + quiet hours / push tokens, + .integration.test.ts),
│           │                #   notificationText.ts, pushRegistration.ts (apply settings → prompt → token; refresh; forget on
│           │                #   sign out; qabza.pushToken), notifications.test.ts, useNotifications (unread count, paged list),
│           │                #   localPushes.ts (iPhone without APNs: which new rows to show, + .test.ts), localPushRunner.ts
│           │                #   (fetch → show local; iOS background task, imported by index.ts; qabza.localPushes),
│           │                #   useNotificationSettings, usePushSetup (tabs: token refresh, local polling, tapped push → route),
│           │                #   NotificationBell (map header), NotificationsScreen + NotificationRow, NotificationSettingsScreen
│           │   └── history/ #   historyApi.ts (my_activities with filters / my_activity / my_stats / rename_activity, + test +
│           │                #   .integration.test.ts), historyPaging.ts (merge a reloaded first page, + test), historyFormat.ts +
│           │                #   activityStatusText.ts (+ tests), activityPeriod.ts (When chips → range, + test),
│           │                #   useActivityHistory(filter) / useActivityFilter (debounced search) / useActivityDetail / useProfileStats,
│           │                #   ProfileScreen (picture + name + SegmentedControl: ProgressSegment | ActivitiesSegment | InboxSegment),
│           │                #   ActivityFilters (search + type + When chips), ProfileStats, ActivityRow, ActivityDetailScreen
│           │                #   (route map over today's territory, RenameField), ActivityDetailStats, ActivityFlagNotice
│           │   └── inbox/   #   inboxApi.ts (my_inbox / dismiss_inbox, + test + .integration.test.ts), inboxReasonText.ts (+ test),
│           │                #   useInbox (server items + phone's waiting uploads + skipped watch workouts, optimistic dismiss), InboxSegment, InboxCard
│           │                #   (type + when, Tag, ✕, reason, distance + time), InboxRow, SkippedImportRow,
│           │                #   WaitingUploadRow (Upload now / Remove from phone)
│           │   └── map/     #   QabzaMap.tsx (with LiveTrailLayers.tsx the ONLY @rnmapbox/maps imports; ESLint enforces it;
│           │                #   territory, zones, planned routes, onPress), LiveTrailLayers.tsx (trail, waypoints slot, recording dot gliding
│           │                #   from fix to fix) + trailGlide.ts (the glide, + test), mapShapes.ts (LatLng → GeoJSON), geoJson.ts (MultiLineString → LatLng[][]),
│           │                #   qabzaMapStyle.ts (qabzaNightStyle + qabzaDayStyle: Mapbox style spec over Streets v8),
│           │                #   types.ts (LatLng, Basemap, MapBounds, MapViewport, MapTerritory + skin, MapPlannedRoute), mapConfig.ts,
│           │                #   skins.ts (skin ids, pattern image names) + skinImages.ts (tiles; skin fill-pattern layer under outlines),
│           │                #   mapBounds.ts (boundsOf, + test), currentPosition.ts (one-off fix), circle.ts (circleRing, centerOf, + test), territoryStyle.ts (territoryStyleFor: mine/others),
│           │                #   MapScreen (Capture tab: TopBar, area chip, first-visit tour), CaptureDock (Routes + Start), AreaChip,
│           │                #   LocationRationale, RecenterButton,
│           │                #   useLocationAccess + locationAccess.ts (foreground permission state, + test), locationServices.ts (the phone's own Location
│           │                #   switch: check, turn on, watch, + test); zones layer
│           │   └── privacy/ #   privacyApi.ts (privacy_zones + add_privacy_zone / export_my_data, + test + .integration.test.ts),
│           │                #   usePrivacyZones, zoneFormat.ts (+ test), shareExport.ts (expo-file-system cache file → expo-sharing),
│           │                #   PrivacyScreen (zones, export), AddZoneScreen (place on map), RadiusPicker, ZoneRow, ExportDataButton
│           │   └── routes/  #   routeDraft.ts (tap / undo / redo / clear, legs, distance, + test), routing.ts (RoutingProvider) +
│           │                #   mapboxDirections.ts (Directions API, the only caller, + test), routesConfig.ts, routesApi.ts
│           │                #   (my_routes / save_route / rename_route / delete / project_route_capture, + test + .integration.test.ts),
│           │                #   followedRoute.ts (qabza.followRoute store), useMyRoutes, useRouteDrawing, useRouteProjection,
│           │                #   RoutesScreen (map + list, show toggle), RouteRow (Follow / Rename / Delete), DrawRouteScreen,
│           │                #   DrawToolbar, SaveRouteForm, useSaveRoute; planning screens: PlanningLayout (map + TopBar + MapPanel),
│           │                #   RouteStatsBar, ProjectionLine + projectionSummary.ts, RouteTypePicker;
│           │                #   auto loops: autoLoop.ts (waypoints, candidates, pickLoop, buildLoop, + test), useAutoLoop,
│           │                #   AutoLoopScreen, TargetDistanceStepper (routing.ts `path` = multi-point request)
│           │                #   voice/ (step 50): routePath.ts (local-metre path, matchOnPath), routeTurns.ts (+ test),
│           │                #   routeGuide.ts (what to say per fix, + test), voicePhrases.ts (+ test), routeVoice.ts (fed by
│           │                #   recorder.ts), voiceOutput.ts (qabza-voice binding), VoiceMuteButton, testRoutes.ts (test helper)
│           │   └── territory/ # territoryApi.ts (territories_in_view RPC + own-capture Realtime, + test + .integration.test.ts),
│           │                #   territoryViewport.ts (needsRefetch, prefetchViewport, + test), territoryConfig.ts, useTerritories, useOwnCaptures (capture-finished hook, reopened by keepWatching.ts + test after a channel error), TerritoryCard
│           ├── i18n/        #   strings/en.ts (every user-facing string, `Strings` type; English only);
│           │                #   language.ts (en|ur, 'ur' reads English, device default, RTL reload guard, currentStrings for plain modules, + test),
│           │                #   I18nProvider (qabza.language, forceRTL + reloadAppAsync) + i18nContext (useStrings, useLanguage),
│           │                #   validation.ts (issueMessage); strings.test.ts (no empty strings), sourceChecks.test.ts
│           │                #   (no hard-coded UI text, start/end only, no raw Text, no directional icons); index.ts barrel
│           ├── theme/       #   design tokens (docs/DESIGN.md): colors.ts (brand, colors.dark/light, mapColors, + contrast/CVD test),
│           │                #   typography.ts (typeFor(colors, script): Big Shoulders + Space Grotesk + system; Noto Nastaliq Urdu), tokens.ts (spacing, radius,
│           │                #   touch, motion), navigationTheme.ts (per scheme), contrast.ts (WCAG + CVD distance),
│           │                #   useTheme.ts (useTheme, makeStyles: system scheme × language script); index.ts = the one entry
│           ├── components/ui/ # generic UI: AppText, Button (pill), PressableScale, Card, StatTile, TextField, Checkbox, ChipGroup, SegmentedControl,
│           │                #   FormError (announced), FormScreen, RenameField, BulletList, Wordmark, Icon (expo-symbols, fixed size at any font scale),
│           │                #   ToggleRow (label + body + system switch); R3: TopBar, BarButton, BackButton (the one back control,
│           │                #   RTL-flipped), RoundButton, MapPanel, StatusChip, InlineToggle, Tag, TextLink, SectionHeader;
│           │                #   step 36: OfflineBanner (inside TopBar: offline / server down), LoadProblem (offline state + Try again)
│           └── lib/         #   telemetry.ts (the ONLY Sentry import: init, wrap, failure breadcrumbs) + telemetryScrub.ts
│                            #   (coordinates + query strings out of every event, + test), useRemote.ts (focus load, newest answer only), preferences.ts (qabza.* AsyncStorage prefs via Zod), formatArea.ts (+ formatAreaParts) + formatNumber.ts (+ tests), useScaledBasis.ts (tile flexBasis × font scale), useLargeText.ts (font scale ≥ 1.3: stack rows) + tileBasis.ts (tile basis that takes the whole row at large text, + test), logCode.ts, env.ts (reads EXPO_PUBLIC_*) + publicEnv.ts (Zod schema, + .test.ts), supabase.ts
│                            #   (typed client, AppState auto-refresh, readStoredSession), largeSecureStore.ts (encrypted session storage);
│                            #   step 36: network.ts (expo-network + Supabase fetch → online / offline / serverDown, onReconnect, + test),
│                            #   storedSession.ts (offline launch keeps the stored session, + test), ownCache.ts (qabza.cache.* per player,
│                            #   cleared on sign out, + test); feature copies: auth/profileCache.ts, history/historyCache.ts,
│                            #   progress/progressCache.ts, territory/territoryCache.ts
│                            #   android/ ios/ are generated by `expo run:*` (CNG) and gitignored
├── cloudflare/api-proxy/worker.js # Worker forwarding the app's API traffic to Supabase (Jazz blocks supabase.co)
├── docs/
│   ├── game-design.md       # Plan of record: capture mechanics, ownership, PostGIS, privacy, open questions
│   ├── DESIGN.md            # Visual identity + design system: palette, territory colours, map style, type, motion
│   ├── build-plan.md        # Finished steps 1–29b: prompts + Progress handoffs
│   ├── build-plan-2.md      # Open steps in order (one chat per step), "After launch" steps + Progress handoffs
│   ├── decisions.md         # Big owner decisions (scope, order, moved past launch), dated, with pointers
│   └── redesign-prompts.md  # "Truck Art" redesign: decided colours/logo + ready-to-paste prompts for chats R1, R2
├── packages/
│   └── shared/              # @qabza/shared: Zod schemas + types for app and server (exports TS source)
│       └── src/             #   index.ts (barrel), trailPoint.ts, trailUpload.ts, profile.ts (+ tests): activity type, GPS point,
│                            #   trail upload (clientId, segments, maxUploadPoints, motion hints, name, note), display name,
│                            #   activityDetails.ts (name / note limits, motion kinds), privacyZone.ts (zone input + limits),
│                            #   route.ts (route input, path, name, limits), friendCode.ts (invite code schema + format),
│                            #   database.types.ts (generated by `npm run db:types`; don't edit)
├── supabase/                # Supabase CLI v3 project (project_id "qabza")
│   ├── config.jsonc         #   local stack config (CLI-generated; Prettier skips it)
│   ├── migrations/          #   timestamped SQL (never edit a merged one): 1 private schema, postgis, pgtap, profiles;
│   │                        #   2 account deletion (public.delete_account → private.delete_current_user);
│   │                        #   3 activities (public.upload_activity → private.insert_activity, owner-only trails);
│   │                        #   4 corridor capture (grid fns, capture_config, public.cells, clean_trail, trail_corridor);
│   │                        #   5 loop capture (trail_loops, activities.loop_area_m2, private.capture_activity);
│   │                        #   6 capture worker (capture_jobs queue, pg_cron run_capture_worker x2, public.capture_results)
│   │                        #   7 contest rules (most recent claim wins: claim_unclaimed/keep_own/contest_cells; results taken/too_late)
│   │                        #   8 territories (per-tile smoothed shapes rebuilt by capture_activity; territories_in_view RPC)
│   │                        #   9 activity history (invoker my_activities / my_activity / my_stats, moving_seconds)
│   │                        #   10 privacy + retention (privacy_zones, zone stripping trigger, routes, expire_raw_trails cron, export_my_data)
│   │                        #   11 anti-cheat (activity_flag, activities/capture_results.flags, mocked fixes dropped at upload,
│   │                        #      trail_motion: vehicle speed + impossible acceleration in prepare_activity and clean_trail)
│   │                        #   12 recording v2 (activities.name / note, phone_vehicle flag: upload_activity drops segments the
│   │                        #      phone hints were in a vehicle; my_activities / my_activity / export return name + note)
│   │                        #   13 activities inbox (my_activities search filters, rename_activity, inbox_reason + my_inbox,
│   │                        #      dismiss_inbox, activities.inbox_dismissed_at)
│   │                        #   14 routes (public.routes owner-only, save_route / rename_route / my_routes, prepare_route +
│   │                        #      privacy_zones trigger cut zones, project_route_capture; line_corridor / line_loops shared
│   │                        #      with capture; export includes routes)
│   │                        #   15 progress (progress_config, activity_captures.from_owner_id, activity_xp + level_for_xp,
│   │                        #      area_held_bests trigger, my_progress / my_rivals definer behind invoker, avatars bucket)
│   │                        #   16 social (social_config, regions = city/country cell boxes, friend_codes, public.friendships,
│   │                        #      request/accept_friend, my_friends, leaderboard + leaderboard_regions, avatars readable by all
│   │                        #      signed-in players, activities.ended_at index, export includes friendships)
│   │                        #   17 seasons + competitions (gained_cells / board_cells, 'season' board, season_config,
│   │                        #      season_results + competition_results by finalize_contests cron, competitions(), badges +
│   │                        #      my_badges, skins + territory_skins + my_skins / set_territory_skin, territories_in_view.skin)
│   │                        #   18 watch imports (activity_source, activities.source / source_app, trusted_import_apps +
│   │                        #      import_apps, import_activity: trusted app + no overlap (23P01), upload_activity gains
│   │                        #      source / source_app, export includes them)
│   │                        #   19 notifications (pg_net; notification_config, public.notification_settings / push_tokens /
│   │                        #      notifications, capture_results trigger + progress_seen / progress_checks for badges + levels,
│   │                        #      due_pushes / send_pushes / read_push_responses, run_notifications cron, client RPCs, export)
│   │                        #   20 feed (R3: feed_config, public.feed_settings opt-in, feed / set_feed_public definer behind
│   │                        #      invoker, export includes feed_settings)
│   │                        #   21 inbox stats (R3: my_inbox recreated with distance_m + moving_s)
│   │                        #   22 healthkit source (activity_source + 'healthkit'); 23 trusted HealthKit bundle ids (+ Strava)
│   │                        #   24 disk io (one capture worker, cron_config + nightly prune of cron.job_run_details,
│   │                        #      idle notification passes skip the push steps)
│   │                        #   25 pause joins (step 40: capture_config.pause_join_distance_m, activities.trail_cuts_ms
│   │                        #      set at upload, clean_trail joins a pause/gap resumed close by, expire clears cuts)
│   │                        #   26 stationary jitter (26b-4 item 10: capture_config.jitter_min/max_radius_m +
│   │                        #      min_capture_distance_m, jitter_kept; clean_trail drops jitter, nothing under 50 m)
│   │                        #   27 loop without padding (step 41: capture_area = loops + corridor of trail off any loop,
│   │                        #      trail_capture, capture_cells + project_route_capture use it; projection 50 m minimum)
│   │                        #   28 narrow corridor (step 54: corridor_half_width_m 5.5; capture_area gains p_on_loop_m =
│   │                        #      loop_close_distance_m / 2 and links tail ends to the loop)
│   │                        #   29 territory borders (step 43: rebuild_territory_tiles shapes a tile's owners together;
│   │                        #      cell_shape + closed_shape replace smooth_cells; neighbours never overlap)
│   │                        #   30 land fence (step 44: land_enclosure + polygon_holes, fence_reach_m; trail_capture adds
│   │                        #      what a trail encloses with the owner's cells; worker locks/defers over the reach;
│   │                        #      public.my_cells_near for the phone's estimate)
│   │                        #   31 gps jump (Phase A review: clean_trail drops one fix whose step in is too fast when the
│   │                        #      next fix is a plausible step from the one before; two in a row still split)
│   │                        #   32 hybrid type (step 47: activity_type 'hybrid', alone so the next one can use it)
│   │                        #   33 sprint limits (step 47: on-foot max_speed 12.5, 60 s vehicle 8.5 / 9.5 with
│   │                        #      activities.motion_on_foot, 5 min long_vehicle 7 m/s; hybrid = run's capture_config)
│   │                        #   34 app min version (step 56: private.app_min_versions per platform + store link; anon may
│   │                        #      call public.app_min_version; upload_activity takes app_platform/app_version, QB426 under it)
│   │                        #   35 step count (step 48: activities.steps, upload_activity `steps` via private.set_upload_steps
│   │                        #      (phone, on foot, once, ≤ 9/s); my_activity, my_stats and the export return it)
│   │                        #   36 loop quarter cells (Phase B: private.loop_cells, a loop takes squares ≥ 25 % inside it, centre never
│   │                        #      in a zone; capture_cells + project_route_capture use it; loop_area_m2 = those squares)
│   │                        #   37 push receipts (private.push_receipts + check_push_receipts: uninstalled phones' tokens go)
│   │                        #   38 quiet hours opt-in (notification_settings.quiet_hours off by default, set_quiet_hours RPC; due_pushes
│   │                        #      holds only for players who turned them on; export)
│   ├── templates/otp-code.html #   auth email (confirmation + magic_link) showing the 6-digit {{ .Token }}
│   └── tests/database/      #   pgTAP tests (*.test.sql), run by `npm run test:db`
├── marketing/               # build in public: linkedin/ + instagram/, each a README (posts so far, rules) +
│                            #   posts/NN-*.md (+ .txt to paste) + media/<post>/ (carousel script, out/ slides)
├── fixtures/gpx/            # synthetic Lahore routes (straight line, closed loop, figure-eight), from scripts/gpx_fixtures.py
├── scripts/                 # Python (stdlib) scripts for repeated chores (CLAUDE.md rule 5): emu_ui.py, gpx_fixtures.py, gpx_playback.py, phone_mock.py,
│                            #   seed_territories.py (local fake city), seed_history.py (Profile worst-case data),
│                            #   brand_icons.py (app icon, adaptive layers, splash, iOS icon from one geometry),
│                            #   field_report.py (field-test recording quality + capture per activity, no coordinates),
│                            #   gps_rest_check.py (resting-phone GPS wander per source, metres only),
│                            #   skin_patterns.py (territory skin tiles, dark + light ink, 1x/2x/3x),
│                            #   eas_env_sync.py (public env → EAS environments, or --github repo variables for ios-unsigned; values never printed),
│                            #   eas_ios_download.py (newest EAS ios-unsigned .ipa → .ios-build/ for xtool),
│                            #   graphify_fix.py (repairs docs/graphify after a graphify run),
│                            #   device_check_gpx.py (extra emulator routes for a phase device check, into example/),
│                            #   unicode_bold.py (LinkedIn post text: **marked** parts → Unicode bold),
│                            #   set_min_app_version.py (step 56: lowest app version + store link per platform, local or --cloud)
├── .graphifyignore          # kept out of the knowledge graph: .claude/skills/
├── package.json             # npm workspaces (apps/*, packages/*), root scripts, Node 26 pin (volta + engines)
├── tsconfig.base.json       # strict compiler options every workspace extends
├── tsconfig.json            # typechecks the root config files only
├── eslint.config.js         # flat config: typescript-eslint strictTypeChecked + @eslint-react + react-hooks (app) + prettier
├── prettier.config.js       # .prettierignore skips *.md and .claude/
├── vitest.config.ts         # test.projects: packages/*, apps/* (each has its own vitest.config.ts)
├── .nvmrc / .gitattributes / .editorconfig
├── CLAUDE.md                # Project overview + rules
└── README.md
```

## Planned structure (not created yet; confirm when scaffolding)

```
apps/server/       # Hono API, only if capture processing outgrows Postgres functions
```

---

**Last Updated**: 2026-12-13

# Graph Report - Qabza  (2026-12-09)

## Corpus Check
- 557 files · ~481,295 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 20 file(s) not represented in the graph (top: (none) 11, .gpx 3, .xml 2)

## Summary
- 3517 nodes · 10127 edges · 185 communities (154 shown, 31 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 118 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `24ac80a2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- theme/index.ts
- uploadQueue.ts
- InboxSegment.tsx
- 20261202182907_notifications.sql
- Button
- i18n/index.ts
- dependencies
- ActivityDetailStats.tsx
- AutoLoopScreen.tsx
- ActivityFilters.tsx
- progressApi.integration.test.ts
- QabzaMap.tsx
- pushRegistration.ts
- LeaderboardScreen.tsx
- src/index.ts
- recorder.ts
- ActivityType
- 20261202070533_seasons_competitions.sql
- routesApi.integration.test.ts
- captureApi.integration.test.ts
- vitest
- recordOptions.ts
- mobile/package.json
- 20261202015445_social.sql
- useStrings
- AppText
- historyApi.ts
- math
- historyFormat.ts
- Post 2 Carousel PDF: How Do You Turn a Walk Into a Game?
- QabzaRecordingNoticeModule.kt
- trailUpload.ts
- MapScreen.tsx
- QABZA build plan 2
- feedApi.integration.test.ts
- 02-architecture/make_carousel.py
- 20261201012558_privacy_retention.sql
- 20261202001917_routes.sql
- claimEstimate.ts
- map/types.ts
- seasonFormat.ts
- argparse
- useTheme
- typography.ts
- autoLoop.ts
- packages_shared_src_index_activitytype
- feedApi.ts
- 20261202012142_progress.sql
- workoutImport.ts
- routeDraft.ts
- brand_icons.py
- SocialSignIn.tsx
- useAutoLoop.ts
- healthKit.ts
- logCode
- 20261130234400_territories.sql
- authContext.ts
- 20261201023856_anti_cheat.sql
- language.ts
- subprocess
- compilerOptions
- telemetry.ts
- leaderboardApi.ts
- healthConnect.ts
- emu_ui.py
- (tabs)/_layout.tsx
- inboxApi.ts
- sys
- 20261130225210_capture_worker.sql
- routesApi.ts
- expoLocationEngine.ts
- package.json
- public.export_my_data
- colors.ts
- motionHints.ts
- database.types.ts
- QabzaLiveActivity.swift
- 20261130215239_corridor_capture.sql
- app.config.ts
- Architecture Map
- anti_cheat.test.sql
- scripts
- OnboardingForm.tsx
- QabzaMotionModule
- workoutSync.ts
- 20261201181912_recording_v2.sql
- public.export_my_data
- capture_worker.test.sql
- contest_rules.test.sql
- loop_capture.test.sql
- notifications.test.sql
- ContentState
- LiveActivityContent
- sourceChecks.test.ts
- devDependencies
- QABZA Build Plan
- liveClaim.ts
- useStartFlow.ts
- batteryGuide.ts
- make_banner.py
- territories.test.sql
- 20261130232704_contest_rules.sql
- syncSettings.ts
- seasonsApi.ts
- ActivityDetailScreen.tsx
- QABZA build plan
- shared/package.json
- 20261130212025_activities.sql
- 20261201222205_activities_inbox.sql
- progress.test.sql
- seasons.test.sql
- social.test.sql
- QABZA design system
- route.ts
- graphify_fix.py
- Coding Practices
- corridor_capture.test.sql
- circle.ts
- Rules
- 20261201004734_activity_history.sql
- routes.test.sql
- Anti-Cheat (drop and flag)
- followedRoute.ts
- supabase.ts
- QABZA game design
- Skill Guide
- QABZA Design System
- privacy_zones.test.sql
- tsconfig.json
- mobile/tsconfig.json
- pause_joins.test.sql
- Quick Start Commands
- QabzaRecordingLiveActivity
- Colour-Blind Safe Territory Palette
- LinkedIn journey: Qabza
- private.capture_activity
- friendCode.ts
- Profile banner (3 pinned posts)
- Post 1: the idea
- 20261130174302_baseline_profiles.sql
- schemas.ts
- ActivityKit
- graphify-nudge.js
- allowScripts
- shared/tsconfig.json
- public.my_inbox
- 20261206213516_disk_io.sql
- activities_inbox.test.sql
- engines
- recording_v2.test.sql
- watch_imports.test.sql
- hooks/package.json
- activities.test.sql
- Post 2: the thinking behind it
- stationary_jitter.test.sql
- Post 3: the first look
- Post 3: the first look
- WatchSyncScreen.tsx
- Instagram journey: Qabza
- 20261209020312_loop_without_padding.sql
- narrow_corridor.test.sql
- tourCards.ts
- Post 1: the idea
- Post 2: the thinking behind it
- 20261209002053_pause_joins.sql
- 20261209094312_narrow_corridor.sql
- Planned Routes and Auto-Built Loops
- private.jitter_free_line
- Work Log

## God Nodes (most connected - your core abstractions)
1. `useStrings()` - 243 edges
2. `AppText()` - 191 edges
3. `react-native` - 137 edges
4. `useTheme()` - 124 edges
5. `spacing` - 110 edges
6. `logCode()` - 103 edges
7. `Button()` - 100 edges
8. `makeStyles()` - 96 edges
9. `react` - 95 edges
10. `vitest` - 78 edges

## Surprising Connections (you probably didn't know these)
- `Feature Rules` --references--> `HoldToFinish()`  [INFERRED]
  .claude/FEATURE_RULES.md → apps/mobile/src/features/activity/HoldToFinish.tsx
- `Feature Rules` --references--> `LoopClosedChip()`  [INFERRED]
  .claude/FEATURE_RULES.md → apps/mobile/src/features/activity/LoopClosedChip.tsx
- `Progress` --references--> `LoopClosedChip()`  [INFERRED]
  docs/build-plan-2.md → apps/mobile/src/features/activity/LoopClosedChip.tsx
- `Feature Rules` --references--> `recoverActivity()`  [INFERRED]
  .claude/FEATURE_RULES.md → apps/mobile/src/features/activity/recorder.ts
- `Feature Rules` --references--> `useLiveActivity()`  [INFERRED]
  .claude/FEATURE_RULES.md → apps/mobile/src/features/activity/useLiveActivity.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **One walk from Start to claim to territory map** — marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_press_start_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_claim_estimate_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_hold_to_finish, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_claim_result_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_territory_map [EXTRACTED 1.00]
- **Qabza capture, contest and trust design principles** — marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_path_based_capture, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_trail_and_loop_capture, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_cell_grid_ownership, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_most_recent_claim_wins, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_server_decides, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_bad_gps_earns_less, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_route_privacy [EXTRACTED 1.00]
- **Recording to territory pipeline** — claude_coding_practices_recorder_engine, claude_coding_practices_upload_activity, claude_coding_practices_capture_worker, claude_coding_practices_derived_territory_shapes [EXTRACTED 1.00]
- **Location privacy protections** — docs_game_design_privacy_zones, docs_game_design_trail_retention, claude_coding_practices_telemetry_scrubbing, claude_coding_practices_rls [INFERRED 0.85]

## Communities (185 total, 31 thin omitted)

### Community 0 - "theme/index.ts"
Cohesion: 0.07
Nodes (67): TourRoute(), *.png, AppTextProps, styles, BackButton(), BackButtonProps, styles, BarButton() (+59 more)

### Community 1 - "uploadQueue.ts"
Cohesion: 0.09
Nodes (45): applyMotionHints(), MotionSpan, buildTrailUpload(), activity, UploadPayload, isPermanentUploadError(), permanentCodes, retryDelayMs() (+37 more)

### Community 2 - "InboxSegment.tsx"
Cohesion: 0.11
Nodes (25): ProfileTab(), SegmentedControl(), useStyles, AccountHeaderButton(), useStyles, ActivitiesSegment(), useStyles, ActivityFilters() (+17 more)

### Community 3 - "20261202182907_notifications.sql"
Cohesion: 0.05
Nodes (31): capture_results_notify, competition_results_progress_check, due, notifications_activity_id_idx, notifications_activity_once_idx, notifications_created_at_idx, notifications_owner_id_idx, notifications_pending_idx (+23 more)

### Community 4 - "Button"
Cohesion: 0.06
Nodes (65): NotificationsRoute(), NotificationSettingsRoute(), RoutesRoute(), Button(), ButtonProps, ButtonSize, ButtonVariant, styles (+57 more)

### Community 5 - "i18n/index.ts"
Cohesion: 0.12
Nodes (26): AccountRoute(), useStyles, SignInRoute(), WelcomeRoute(), LegalRoute(), TextLink(), useStyles, useStyles (+18 more)

### Community 6 - "dependencies"
Cohesion: 0.04
Nodes (51): dependencies, aes-js, expo, expo-apple-authentication, expo-build-properties, expo-constants, expo-crypto, expo-dev-client (+43 more)

### Community 7 - "ActivityDetailStats.tsx"
Cohesion: 0.19
Nodes (18): formatDistance(), formatDuration(), formatPace(), formatSpeed(), LiveStats(), LiveStatsProps, useStyles, paceSPerKm() (+10 more)

### Community 8 - "AutoLoopScreen.tsx"
Cohesion: 0.10
Nodes (36): AutoLoopRoute(), DrawRouteRoute(), InlineToggle(), useStyles, activityTypeIcons, currentPosition(), LocationAccess, PermissionSnapshot (+28 more)

### Community 9 - "ActivityFilters.tsx"
Cohesion: 0.16
Nodes (12): ActivityFilterInput, ActivityFiltersProps, emptyFilterInput, styles, ActivityPeriod, activityPeriods, daysBack, periodRange() (+4 more)

### Community 10 - "progressApi.integration.test.ts"
Cohesion: 0.10
Nodes (31): avatarBucket, avatarPath(), avatarUrl(), removeAvatar(), uploadAvatar(), ChallengeListProps, pickAvatar(), area (+23 more)

### Community 11 - "QabzaMap.tsx"
Cohesion: 0.06
Nodes (34): mapConfig, basemapJson, hasPattern, isDraft, isMine, isSegmented(), isSelected, patternImages() (+26 more)

### Community 12 - "pushRegistration.ts"
Cohesion: 0.08
Nodes (51): NotificationRowProps, anyOn(), fetchNotifications(), fetchNotificationSettings(), fetchUnreadCount(), markNotificationsRead(), NotificationItem, notificationRow (+43 more)

### Community 13 - "LeaderboardScreen.tsx"
Cohesion: 0.07
Nodes (40): FriendsRoute(), SocialTab(), LeaderboardsRoute(), ChipGroup(), useStyles, MeButton(), AddFriendForm(), goodResults (+32 more)

### Community 14 - "src/index.ts"
Cohesion: 0.05
Nodes (53): admin, env(), newClient(), options, signedInPlayer(), url, userIds, UploadedActivity (+45 more)

### Community 15 - "recorder.ts"
Cohesion: 0.12
Nodes (37): getActivityDb(), migrate(), migrations, ActivityRow, appendPoints(), clearLocalActivities(), createActivity(), deletePointsAfter() (+29 more)

### Community 16 - "ActivityType"
Cohesion: 0.13
Nodes (31): SignedInLayout(), ActivityContext, ActivityState, RecorderPhase, ActivityProvider(), ActivityTypePickerProps, liveActivity, native (+23 more)

### Community 17 - "20261202070533_seasons_competitions.sql"
Cohesion: 0.07
Nodes (16): competition_results_owner_idx, private.badges, private.calendar_shift(), private.competition_results, private.competitions(), private.export_contests(), private.finalize_contests(), private.finalized_contests (+8 more)

### Community 18 - "routesApi.integration.test.ts"
Cohesion: 0.18
Nodes (10): deleteRoute(), admin, env(), line, options, signedInPlayer(), square, url (+2 more)

### Community 19 - "captureApi.integration.test.ts"
Cohesion: 0.12
Nodes (20): ActivityFlag, CaptureResult, captureRowSchema, fetchCaptureResult(), admin, env(), options, signedInPlayer() (+12 more)

### Community 20 - "vitest"
Cohesion: 0.16
Nodes (13): activityFlags, activityFlagsSchema, flagReason(), isActivityFlag(), partOfDay, inboxReasonText(), row, en (+5 more)

### Community 21 - "recordOptions.ts"
Cohesion: 0.15
Nodes (21): RecordOptionsRoute(), getMotionAccess(), MotionAccess, requestMotionAccess(), OptionToggleRow(), OptionToggleRowProps, defaults, emit() (+13 more)

### Community 22 - "mobile/package.json"
Cohesion: 0.04
Nodes (45): devDependencies, @bacons/apple-targets, tsx, @types/aes-js, @types/react, zod, main, name (+37 more)

### Community 23 - "20261202015445_social.sql"
Cohesion: 0.09
Nodes (17): activities_ended_at_idx, friendships_addressee_idx, friendships_pair_idx, private.avatar_path(), private.friend_codes, private.friend_ids(), private.held_cells(), private.leaderboard() (+9 more)

### Community 24 - "useStrings"
Cohesion: 0.10
Nodes (37): RecordRoute(), BatteryRoute(), VerifyScreen(), BulletList(), useStyles, FormScreen(), FormScreenProps, useStyles (+29 more)

### Community 25 - "AppText"
Cohesion: 0.09
Nodes (50): AppText(), Card(), CardProps, cardStyle(), useStyles, SectionHeader(), useStyles, StatTile() (+42 more)

### Community 26 - "historyApi.ts"
Cohesion: 0.11
Nodes (25): ActivityRowProps, ActivitySummaryRow, area, baseRow, detailRow, fetchActivityPage(), fetchProfileStats(), filterArgs() (+17 more)

### Community 27 - "math"
Cohesion: 0.10
Nodes (17): ll(), arc_length(), closed_loop(), figure_eight(), main(), offset(), reparametrise(), sample_path() (+9 more)

### Community 28 - "historyFormat.ts"
Cohesion: 0.14
Nodes (12): sameDay(), RadiusPickerProps, formatZoneRadius(), zoneName(), Units, ParsedPrivacyZoneInput, PrivacyZoneInput, privacyZoneInputSchema (+4 more)

### Community 29 - "Post 2 Carousel PDF: How Do You Turn a Walk Into a Game?"
Cohesion: 0.12
Nodes (17): Instagram Profile Banner (3 pinned posts), Instagram Post 1: The Idea, Instagram Post 2: The Thinking Behind It, Instagram Post 3: The First Look, Instagram Journey (build in public), Post 2 Carousel PDF: How Do You Turn a Walk Into a Game?, Post 3 Carousel PDF: Go for a Walk, Here's What Becomes Yours, Live Claim Estimate Recording Screen (+9 more)

### Community 30 - "QabzaRecordingNoticeModule.kt"
Cohesion: 0.06
Nodes (7): PrivacyIntentListener, QabzaHealthIntentPackage, MotionReceiver, MotionStore, QabzaMotionModule, QabzaRecordingNoticeModule, Runnable

### Community 31 - "trailUpload.ts"
Cohesion: 0.13
Nodes (16): activityNameSchema, activityNoteMaxLength, activityNoteSchema, MotionKind, motionKindSchema, SegmentMotion, segmentMotionSchema, activityTypeSchema (+8 more)

### Community 32 - "MapScreen.tsx"
Cohesion: 0.08
Nodes (35): MapTab(), MapPanel(), mapPanelOverlapPt, MapPanelProps, useStyles, RoundButton(), roundButtonSizePt, useStyles (+27 more)

### Community 33 - "QABZA build plan 2"
Cohesion: 0.05
Nodes (40): Deferred (not planned for now), Order, Phase A: Capture correctness, Phase A device check (after its last step), Phase B: Recording, Phase C: Offline and failure screens, Phase D: Players, Phase E: Owner ideas (release + pricing stay on hold) (+32 more)

### Community 34 - "feedApi.integration.test.ts"
Cohesion: 0.09
Nodes (32): avatarUrls(), AddFriendFormProps, admin, env(), everyoneToday, friendsToday, options, signedInPlayer() (+24 more)

### Community 35 - "02-architecture/make_carousel.py"
Cohesion: 0.19
Nodes (27): cell(), chrome(), d_cover(), d_end(), d_gps(), d_newest(), kind(), d_privacy() (+19 more)

### Community 36 - "20261201012558_privacy_retention.sql"
Cohesion: 0.11
Nodes (16): activities_prepare, activities_raw_trail_ended_idx, privacy_zones_owner_id_idx, private.apply_privacy_zone(), private.prepare_activity(), private.privacy_config, private.requeue_capture(), private.simplify_route() (+8 more)

### Community 37 - "20261202001917_routes.sql"
Cohesion: 0.10
Nodes (14): privacy_zones_clip_routes, private.clip_routes_to_zones(), private.prepare_route(), private.raw_trail_corridor(), private.raw_trail_loops(), private.route_config, private.route_line(), private.route_loop_closed() (+6 more)

### Community 38 - "claimEstimate.ts"
Cohesion: 0.11
Nodes (21): ClosedLoop, createClaimEstimator(), jitterRadiusM(), Piece, eight, laps, line, loop (+13 more)

### Community 39 - "map/types.ts"
Cohesion: 0.11
Nodes (25): QabzaMapProps, SkinId, Basemap, MapBounds, MapPlannedRoute, MapTerritory, MapViewport, MapZone (+17 more)

### Community 40 - "seasonFormat.ts"
Cohesion: 0.28
Nodes (11): competitionTitle(), formatMeasure(), formatProgress(), formatTimeLeft(), seasonName(), SeasonStrings, now, badgeMeasure (+3 more)

### Community 41 - "argparse"
Cohesion: 0.11
Nodes (10): d_take_back(), main(), slide_html(), main(), main(), page(), shot(), slide_html() (+2 more)

### Community 42 - "useTheme"
Cohesion: 0.11
Nodes (19): NotificationsLayout(), RoutesLayout(), BadgesRoute(), CompetitionsRoute(), ProfileLayout(), unstable_settings, SocialLayout(), unstable_settings (+11 more)

### Community 43 - "typography.ts"
Cohesion: 0.14
Nodes (21): colors, navigationThemeFor(), stackScreenOptionsFor(), caps, font(), FontFamily, latinTypeFor(), numbers (+13 more)

### Community 44 - "autoLoop.ts"
Cohesion: 0.12
Nodes (24): LatLng, buildLoop(), BuildLoopDeps, BuildLoopOptions, candidateBearings(), gainM2(), LoopCandidate, loopWaypoints() (+16 more)

### Community 45 - "packages_shared_src_index_activitytype"
Cohesion: 0.16
Nodes (14): findGaps(), GpsWatch, interruptedAt(), isGpsLost(), RuntimeHandover, TrailGap, recorderConfig, isStationary() (+6 more)

### Community 46 - "feedApi.ts"
Cohesion: 0.16
Nodes (21): appendFeedPage(), FeedEntry, feedMaxOffset, feedPageSize, FeedPeriod, feedPeriods, feedQueryMaxLength, FeedRequest (+13 more)

### Community 47 - "20261202012142_progress.sql"
Cohesion: 0.13
Nodes (11): activity_captures_from_owner_idx, capture_results_area_held_best, private.activity_base_xp(), private.activity_xp(), private.area_held_bests, private.contest_cells(), private.my_progress(), private.my_rivals() (+3 more)

### Community 48 - "workoutImport.ts"
Cohesion: 0.24
Nodes (10): decideWorkout(), healthKitAppId(), overlaps(), routeToPoints(), fix(), fixes, trusted, RouteFix (+2 more)

### Community 49 - "routeDraft.ts"
Cohesion: 0.21
Nodes (17): addPoint(), AddRefusal, clear(), commit(), DraftHistory, draftLine(), emptyDraft, emptyHistory (+9 more)

### Community 50 - "brand_icons.py"
Cohesion: 0.14
Nodes (13): @/assets/*, cover(), hexc(), layers(), main(), outputs(), png(), polygon_dist() (+5 more)

### Community 51 - "SocialSignIn.tsx"
Cohesion: 0.10
Nodes (29): finishGoogleRedirect(), googleSignInUrl(), signInWithApple(), signInWithGoogle(), AppleButton, appleButtonStyle(), appleButtonType, AppleIdTokenResult (+21 more)

### Community 52 - "useAutoLoop.ts"
Cohesion: 0.19
Nodes (16): directionsUrl(), mapboxDirections(), parseDirections(), request(), responseSchema, from, to, routesConfig (+8 more)

### Community 53 - "healthKit.ts"
Cohesion: 0.11
Nodes (21): forgetPushToken(), access, activityTypes, canWrite(), healthKitSource, HealthWriter, locationSchema, readRoute() (+13 more)

### Community 54 - "logCode"
Cohesion: 0.11
Nodes (26): PrivacyRoute(), PrivacyZoneRoute(), open(), ActivityDetailState, AddZoneScreen(), useStyles, ExportDataButton(), styles (+18 more)

### Community 55 - "20261130234400_territories.sql"
Cohesion: 0.14
Nodes (12): private.capture_activity(), private.rebuild_all_territories(), private.rebuild_territory_tiles(), private.smooth_cells(), private.territories, private.territories_in_view(), private.territory_config, private.territory_margin_cells() (+4 more)

### Community 56 - "authContext.ts"
Cohesion: 0.20
Nodes (15): RootLayout(), ThemedRoot(), fetchProfile(), Profile, updateDisplayName(), AuthContext, AuthState, AuthStatus (+7 more)

### Community 57 - "20261201023856_anti_cheat.sql"
Cohesion: 0.14
Nodes (9): capture_results_flags, private.capture_result_flags(), private.clean_trail(), private.insert_activity(), private.prepare_activity(), private.trail_motion_checks(), public.export_my_data(), public.my_activities() (+1 more)

### Community 58 - "language.ts"
Cohesion: 0.25
Nodes (17): I18nContext, I18nState, I18nProvider(), syncDirection(), deviceLanguage(), directionReloadGuardMs, isRtl(), Language (+9 more)

### Community 59 - "subprocess"
Cohesion: 0.14
Nodes (14): main(), report_sql(), sql_literal(), clear_sql(), main(), seed_sql(), sql_literal(), build_seed_sql() (+6 more)

### Community 60 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleDetection, moduleResolution (+11 more)

### Community 61 - "telemetry.ts"
Cohesion: 0.16
Nodes (13): { getSentryExpoConfig }, setFailureSink(), beforeBreadcrumb(), beforeSend(), canSendTestCrash, sendTestCrash(), telemetryEnabled, KEEP_NUMBERS (+5 more)

### Community 62 - "leaderboardApi.ts"
Cohesion: 0.19
Nodes (12): PlaceRoute(), entryRow, fetchLeaderboard(), fetchPlaces(), isDetachedRow(), parseLeaderboard(), parsePlaces(), Place (+4 more)

### Community 63 - "healthConnect.ts"
Cohesion: 0.16
Nodes (15): askForRoute(), exerciseTypes, healthConnectSource, locationSchema, readExercise, ready(), requestAccess(), sessionSchema (+7 more)

### Community 64 - "emu_ui.py"
Cohesion: 0.26
Nodes (10): adb(), dump_xml(), elements(), latest_code(), main(), parse_time(), sign_in(), tap() (+2 more)

### Community 65 - "(tabs)/_layout.tsx"
Cohesion: 0.24
Nodes (10): FloatingTabs(), IosTabs(), TabsLayout(), unstable_settings, TabItem, tabItems, TabName, tabNames (+2 more)

### Community 66 - "inboxApi.ts"
Cohesion: 0.32
Nodes (6): InboxReason, inboxReasons, inboxRow, isKnownReason(), parseInboxRows(), row

### Community 67 - "sys"
Cohesion: 0.26
Nodes (10): main(), npx(), read_dotenv(), run(), supabase_values(), sync_github(), main(), prep() (+2 more)

### Community 68 - "20261130225210_capture_worker.sql"
Cohesion: 0.22
Nodes (13): activities_enqueue_capture, capture_jobs_order_idx, capture_results_owner_id_idx, private.capture_jobs, private.capture_worker_config, private.claim_capture_job(), private.enqueue_capture(), private.fail_capture_job() (+5 more)

### Community 69 - "routesApi.ts"
Cohesion: 0.12
Nodes (15): MultiLineStringJson, multiLineStringSchema, positionSchema, toLines(), RouteRowProps, area, fetchMyRoutes(), parseProjection() (+7 more)

### Community 70 - "expoLocationEngine.ts"
Cohesion: 0.13
Nodes (15): createExpoLocationEngine(), known(), showNotice(), toBackgroundAccess(), toTrailPoint(), BackgroundAccess, PointSink, RecorderEngine (+7 more)

### Community 71 - "package.json"
Cohesion: 0.16
Nodes (15): name, private, type, workspaces, eslint, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+7 more)

### Community 72 - "public.export_my_data"
Cohesion: 0.17
Nodes (4): private.feed(), private.feed_config, public.export_my_data(), public.feed_settings

### Community 73 - "colors.ts"
Cohesion: 0.12
Nodes (20): brand, ColorScheme, ColorToken, dark, dayMap, light, mapColors, mapFills() (+12 more)

### Community 74 - "motionHints.ts"
Cohesion: 0.21
Nodes (6): MotionSample, motionSampleSchema, motionSpanSchema, motionSpansSchema, at(), points()

### Community 75 - "database.types.ts"
Cohesion: 0.20
Nodes (9): CompositeTypes, Constants, DatabaseWithoutInternals, DefaultSchema, Enums, Json, Tables, TablesInsert (+1 more)

### Community 76 - "QabzaLiveActivity.swift"
Cohesion: 0.23
Nodes (11): Estimate, .body, LockScreenView, .body, MovingTime, .body, .body, Stat (+3 more)

### Community 77 - "20261130215239_corridor_capture.sql"
Cohesion: 0.19
Nodes (8): cells_activity_id_idx, cells_owner_id_idx, private.activity_captures, private.capture_config, private.capture_corridor(), private.clean_trail(), private.trail_corridor(), public.cells

### Community 78 - "app.config.ts"
Cohesion: 0.12
Nodes (16): googleIosUrlScheme, sentryPlugin, DialogColors, DialogThemeProps, setColors(), withAndroidDialogTheme(), withLocalCleartext(), withoutAppleSignIn() (+8 more)

### Community 79 - "Architecture Map"
Cohesion: 0.13
Nodes (14): CLAUDE.md Project Instructions, Cloudflare Worker API Proxy, Architecture Map, Current Structure, apps/mobile Expo Dev Build, Planned structure (not created yet; confirm when scaffolding), @qabza/shared Zod Schemas and DB Types, Supabase Migrations 1-24 (+6 more)

### Community 80 - "anti_cheat.test.sql"
Cohesion: 0.15
Nodes (9): acts, pg_temp.covers(), pg_temp.payload(), pg_temp.route(), pg_temp.store(), pts, results, uploaded (+1 more)

### Community 81 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, android, db:reset, db:start, db:stop, db:types, dev:mobile, format (+7 more)

### Community 82 - "OnboardingForm.tsx"
Cohesion: 0.10
Nodes (30): AccountErrorScreen(), OnboardingScreen(), Checkbox(), useStyles, TextField(), TextFieldProps, useStyles, AccountActions() (+22 more)

### Community 83 - "QabzaMotionModule"
Cohesion: 0.16
Nodes (3): QabzaMotionModule, CoreMotion, ExpoModulesCore

### Community 84 - "workoutSync.ts"
Cohesion: 0.11
Nodes (35): autoName(), countWaitingRoutes(), ImportRow, ImportState, knownImports(), listSkippedImports(), localActivityRanges(), Row (+27 more)

### Community 85 - "20261201181912_recording_v2.sql"
Cohesion: 0.20
Nodes (5): private.insert_activity(), private.prepare_activity(), public.export_my_data(), public.my_activities(), public.my_activity()

### Community 86 - "public.export_my_data"
Cohesion: 0.18
Nodes (4): private.import_activity(), private.import_apps(), private.trusted_import_apps, public.export_my_data()

### Community 87 - "capture_worker.test.sql"
Cohesion: 0.16
Nodes (7): acts, before, pg_temp.cells(), pg_temp.id(), pg_temp.job(), pg_temp.result(), pg_temp.status()

### Community 88 - "contest_rules.test.sql"
Cohesion: 0.18
Nodes (8): acts, before_b1, pg_temp.n(), pg_temp.owners(), pg_temp.result(), pg_temp.walk(), results, snap

### Community 89 - "loop_capture.test.sql"
Cohesion: 0.19
Nodes (8): acts, pg_temp.covers(), pg_temp.id(), pg_temp.leg(), pg_temp.loop_area(), pg_temp.store(), pts, results

### Community 90 - "notifications.test.sql"
Cohesion: 0.15
Nodes (7): acts, ids, our_requests, ours, pg_temp.capture(), pg_temp.walk(), players

### Community 91 - "ContentState"
Cohesion: 0.21
Nodes (4): ContentState, QabzaRecordingAttributes, ContentState, QabzaRecordingAttributes

### Community 92 - "LiveActivityContent"
Cohesion: 0.22
Nodes (3): LiveActivityContent, LiveActivityLabels, QabzaLiveActivityModule

### Community 93 - "sourceChecks.test.ts"
Cohesion: 0.15
Nodes (4): files, sourceFiles(), srcDir, repoRoot

### Community 94 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, eslint, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks, @eslint-react/eslint-plugin, globals, prettier (+5 more)

### Community 95 - "QABZA Build Plan"
Cohesion: 0.12
Nodes (19): Capture Worker (capture_jobs + pg_cron), Derived Territory Shapes (private.territories), QABZA Project Overview and Status, Push Notification Owner Setup (FCM, Expo token), QABZA Build Plan, Bug: Keyboard Hides Fields (edge-to-edge), Supabase Disk IO Usage Concern, Step 26b-4 Real-Phone Improvements (+11 more)

### Community 96 - "liveClaim.ts"
Cohesion: 0.18
Nodes (17): getPointsAfter(), toPoint(), ClaimEstimator, EstimateZone, announceLoop(), Current, feed(), feedLiveClaim() (+9 more)

### Community 97 - "useStartFlow.ts"
Cohesion: 0.23
Nodes (13): readMotionAsked(), readNotificationsAsked(), nextStartStep(), order, StartNeeds, StartStep, none, needsBackgroundRationale() (+5 more)

### Community 98 - "batteryGuide.ts"
Cohesion: 0.33
Nodes (5): BatteryGuide, batteryGuides, BatteryVendor, batteryVendorFor(), vendorByMaker

### Community 99 - "make_banner.py"
Cohesion: 0.27
Nodes (8): cells(), inside(), kind(), main(), near(), page(), seg_dist(), shoot()

### Community 100 - "territories.test.sql"
Cohesion: 0.17
Nodes (7): acts, before_bob, pg_temp.near_seam(), pg_temp.territory_cells(), pg_temp.walk(), snap, view_box

### Community 101 - "20261130232704_contest_rules.sql"
Cohesion: 0.24
Nodes (4): private.claim_unclaimed_cells(), private.fail_capture_job(), private.keep_own_cells(), private.process_capture_job()

### Community 102 - "syncSettings.ts"
Cohesion: 0.23
Nodes (11): healthKitWriter, fields, off, readSaveToHealth(), settingsSchema, sourceSettingsSchema, SyncSettings, writeSaveToHealth() (+3 more)

### Community 103 - "seasonsApi.ts"
Cohesion: 0.11
Nodes (27): allOff, isBadgeId(), notificationText(), load(), Badge, badgeFraction(), BadgeId, badgeIds (+19 more)

### Community 104 - "ActivityDetailScreen.tsx"
Cohesion: 0.26
Nodes (10): ActivityRoute(), ActivityDetailContent(), ActivityDetailScreen(), useStyles, ActivityFlagNotice(), useStyles, ActivityDetail, renameActivity() (+2 more)

### Community 105 - "QABZA build plan"
Cohesion: 0.04
Nodes (45): Phase 0: Foundations, Phase 1: Accounts and map, Phase 2: Recording (reliability first), Phase 3: Capture engine (server), Phase 4: Seeing territory, Phase 5: Trust and safety, Phase 6: Make it feel like a product, Phase 6b: Redesign (Truck Art) (+37 more)

### Community 106 - "shared/package.json"
Cohesion: 0.18
Nodes (10): dependencies, zod, exports, zod, name, private, scripts, typecheck (+2 more)

### Community 107 - "20261130212025_activities.sql"
Cohesion: 0.20
Nodes (3): activities_trail_idx, private.insert_activity(), public.activities

### Community 108 - "20261201222205_activities_inbox.sql"
Cohesion: 0.25
Nodes (4): private.dismiss_inbox(), private.requeue_capture(), public.my_activities(), public.my_inbox()

### Community 109 - "progress.test.sql"
Cohesion: 0.20
Nodes (6): acts, b1_before, expected, expected_level, pg_temp.finish(), pg_temp.walk()

### Community 110 - "seasons.test.sql"
Cohesion: 0.20
Nodes (5): acts, codes, pg_temp.capture(), pg_temp.walk(), week_end

### Community 111 - "social.test.sql"
Cohesion: 0.20
Nodes (5): acts, bob_gain, codes, pg_temp.capture(), pg_temp.walk()

### Community 112 - "QABZA design system"
Cohesion: 0.17
Nodes (12): 1. Direction: "Truck Art", 2. Colour (`theme/colors.ts`), 3. The map: "Qabza Night" and "Qabza Day" (`features/map/qabzaMapStyle.ts`), 4. Type (`theme/typography.ts`), 5. Space, shape, touch (`theme/tokens.ts`), 6. Components (`components/ui/`), 7. Motion and haptics (`motion` tokens), 8. Brand marks (`scripts/brand_icons.py`) (+4 more)

### Community 113 - "route.ts"
Cohesion: 0.24
Nodes (8): RouteInput, routeInputSchema, routeNameMaxLength, routeNameSchema, routePathSchema, RoutePosition, routePositionSchema, base

### Community 114 - "graphify_fix.py"
Cohesion: 0.27
Nodes (6): headings(), main(), project_docs(), repoint_shared(), slug(), sync_headings()

### Community 115 - "Coding Practices"
Cohesion: 0.12
Nodes (11): Code Quality, Coding Practices, Data, Privacy & Security, Geometry & Capture (from `docs/game-design.md`), Typed i18n Strings (en.ts / ur.ts), Refactoring, Reusing Components & Code, Structure & Folders (+3 more)

### Community 116 - "corridor_capture.test.sql"
Cohesion: 0.27
Nodes (7): acts, pg_temp.covers(), pg_temp.shift(), pg_temp.store(), pts, results, snapshot

### Community 117 - "circle.ts"
Cohesion: 0.43
Nodes (5): centerOf(), circleRing(), destination(), toDeg(), toRad()

### Community 118 - "Rules"
Cohesion: 0.25
Nodes (7): 1. Keep the docs in sync with the code (mandatory), 2. Work log, 3. Git, 4. Knowledge graph, 5. Scripts for repeated work (save tokens), Docs, Rules

### Community 119 - "20261201004734_activity_history.sql"
Cohesion: 0.33
Nodes (4): activities_owner_started_idx, public.my_activities(), public.my_activity(), public.my_stats()

### Community 120 - "routes.test.sql"
Cohesion: 0.22
Nodes (4): alice_route, before_zone, bob_view, cells_before

### Community 121 - "Anti-Cheat (drop and flag)"
Cohesion: 0.25
Nodes (7): RecorderEngine (SQLite-first recording), upload_activity RPC and Upload Queue, Step 26b-2 Real-Phone Field Test, Step 36: Works Offline, Notifications (opt-in, batched, quiet hours), Progression (XP, levels, streaks, rivals), Watch Imports (Health Connect / HealthKit)

### Community 122 - "followedRoute.ts"
Cohesion: 0.33
Nodes (6): emit(), FollowedRoute, followedRouteSchema, latLngSchema, listeners, load()

### Community 123 - "supabase.ts"
Cohesion: 0.36
Nodes (3): fetchWithTimeout(), requestTimeoutMs, fetch()

### Community 124 - "QABZA game design"
Cohesion: 0.12
Nodes (17): 1. Concept, 2. Capture mechanics (decided), 3. Ownership and contests (decided, step 11), 4. Architecture (decided), 5. Privacy (decided, step 14), 6. Name and brand checks, 7. Open questions, GPS quality (+9 more)

### Community 125 - "Skill Guide"
Cohesion: 0.11
Nodes (17): animation Skill, animation: all motion, web and Expo, Built-in commands (not in `.claude/skills/`), By project phase (Qabza), Catalog, /ios-sync and /ios-install Skills, Optional plugins (install per project; see the setup README), pick-library: choosing libraries (+9 more)

### Community 126 - "QABZA Design System"
Cohesion: 0.14
Nodes (12): QABZA Design System, The Claim Moment (stamp + haptic), Compass Q Brand Mark, Qabza Night and Day Map Styles, R3 Layout: Me, Capture, Social, Typography (Big Shoulders, Space Grotesk, Nastaliq), components/ui Primitives, Truck Art Redesign Prompts (R1, R2) (+4 more)

### Community 127 - "privacy_zones.test.sql"
Cohesion: 0.32
Nodes (6): before, export, ids, pg_temp.cells_near(), pg_temp.walk(), place

### Community 128 - "tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, allowJs, checkJs, types, extends, include, ./tsconfig.base.json

### Community 129 - "mobile/tsconfig.json"
Cohesion: 0.29
Nodes (6): compilerOptions, paths, extends, include, ../../tsconfig.base.json, expo/tsconfig.base

### Community 130 - "pause_joins.test.sql"
Cohesion: 0.23
Nodes (7): acts, pg_temp.id(), pg_temp.leg(), pg_temp.resume(), pg_temp.store(), pts, uploaded

### Community 131 - "Quick Start Commands"
Cohesion: 0.14
Nodes (13): Android emulator, Checks (same as CI), Cloud (step 27), Database (local Supabase, Docker Desktop running), Real Dev Phone Testing (S22), Emulator GPS Testing with GPX Fixtures, iPhone (no Mac), Mobile app (Expo dev build, not Expo Go) (+5 more)

### Community 132 - "QabzaRecordingLiveActivity"
Cohesion: 0.40
Nodes (3): QabzaRecordingLiveActivity, QabzaWidgets, .body

### Community 133 - "Colour-Blind Safe Territory Palette"
Cohesion: 0.40
Nodes (4): Step 32: INTVL Reference Study, Step 33: Player Territory Colours, Seasons, City Competitions, Badges and Skins, Social: Friends, Leaderboards, Feed

### Community 134 - "LinkedIn journey: Qabza"
Cohesion: 0.33
Nodes (5): Held back for later posts (already built), LinkedIn journey: Qabza, Posts so far, Rules for every post, What post 3 shows

### Community 136 - "friendCode.ts"
Cohesion: 0.53
Nodes (4): formatFriendCode(), friendCodeLength, friendCodeSchema, normalizeFriendCode()

### Community 137 - "Profile banner (3 pinned posts)"
Cohesion: 0.40
Nodes (4): Alt text, Captions, Order, Profile banner (3 pinned posts)

### Community 138 - "Post 1: the idea"
Cohesion: 0.40
Nodes (4): Alt text (Advanced settings → Accessibility, per slide), Caption, How it did, Post 1: the idea

### Community 139 - "20261130174302_baseline_profiles.sql"
Cohesion: 0.60
Nodes (3): on_auth_user_created, private.handle_new_user(), public.profiles

### Community 140 - "schemas.ts"
Cohesion: 0.19
Nodes (8): emailSchema, onboardingSchema, OTP_LENGTH, otpCodeSchema, ValidatedField, DISPLAY_NAME_MAX_LENGTH, DisplayName, displayNameSchema

### Community 143 - "allowScripts"
Cohesion: 0.33
Nodes (4): allowScripts, supabase@3.4.0, volta, node

### Community 144 - "shared/tsconfig.json"
Cohesion: 0.50
Nodes (3): extends, include, ../../tsconfig.base.json

### Community 148 - "engines"
Cohesion: 0.67
Nodes (3): engines, node, npm

### Community 168 - "Post 2: the thinking behind it"
Cohesion: 0.40
Nodes (4): Alt text (per slide), Caption, How it did, Post 2: the thinking behind it

### Community 169 - "stationary_jitter.test.sql"
Cohesion: 0.27
Nodes (7): acts, pg_temp.id(), pg_temp.leg(), pg_temp.pause(), pg_temp.stand(), pg_temp.store(), pts

### Community 170 - "Post 3: the first look"
Cohesion: 0.40
Nodes (4): Alt text, How it did, Post 3: the first look, Text

### Community 171 - "Post 3: the first look"
Cohesion: 0.40
Nodes (4): Alt text, How it did, Post 3: the first look, Text

### Community 172 - "WatchSyncScreen.tsx"
Cohesion: 0.26
Nodes (11): WatchSyncRoute(), fetchImportApps(), SyncMessage, logAppsError(), useStyles, WatchSyncScreen(), Body(), messageText() (+3 more)

### Community 173 - "Instagram journey: Qabza"
Cohesion: 0.50
Nodes (3): Instagram journey: Qabza, Posts so far, Rules for every post

### Community 175 - "narrow_corridor.test.sql"
Cohesion: 0.33
Nodes (3): legs, pg_temp.ha(), pg_temp.track()

### Community 176 - "tourCards.ts"
Cohesion: 0.47
Nodes (4): nextStep(), TourCardId, tourCards, tourSeenSchema

### Community 177 - "Post 1: the idea"
Cohesion: 0.50
Nodes (3): How it did, Post 1: the idea, Text

### Community 178 - "Post 2: the thinking behind it"
Cohesion: 0.50
Nodes (3): Notes, Post 2: the thinking behind it, Text

### Community 201 - "Work Log"
Cohesion: 0.50
Nodes (3): 2026-11, 2026-12, Work Log

## Knowledge Gaps
- **170 isolated node(s):** `CoreMotion`, `@expo/ui`, `@qabza/shared`, `expo-build-properties`, `expo-dev-client` (+165 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1186 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `uploadQueue.ts`, `ActivityDetailStats.tsx`, `AutoLoopScreen.tsx`, `ActivityFilters.tsx`, `progressApi.integration.test.ts`, `friendCode.ts`, `schemas.ts`, `src/index.ts`, `ActivityType`, `routesApi.integration.test.ts`, `captureApi.integration.test.ts`, `AppText`, `historyApi.ts`, `historyFormat.ts`, `trailUpload.ts`, `feedApi.integration.test.ts`, `claimEstimate.ts`, `map/types.ts`, `seasonFormat.ts`, `autoLoop.ts`, `packages_shared_src_index_activitytype`, `feedApi.ts`, `workoutImport.ts`, `routeDraft.ts`, `tourCards.ts`, `SocialSignIn.tsx`, `useAutoLoop.ts`, `language.ts`, `telemetry.ts`, `leaderboardApi.ts`, `inboxApi.ts`, `package.json`, `colors.ts`, `motionHints.ts`, `app.config.ts`, `sourceChecks.test.ts`, `useStartFlow.ts`, `seasonsApi.ts`, `ActivityDetailScreen.tsx`, `route.ts`, `circle.ts`, `supabase.ts`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **What connects `CoreMotion`, `@expo/ui`, `@qabza/shared` to the rest of the system?**
  _170 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `theme/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07076167076167077 - nodes in this community are weakly interconnected._
- **Why does `react-native` connect `theme/index.ts` to `uploadQueue.ts`, `InboxSegment.tsx`, `Button`, `i18n/index.ts`, `ActivityDetailStats.tsx`, `AutoLoopScreen.tsx`, `ActivityFilters.tsx`, `QabzaMap.tsx`, `LeaderboardScreen.tsx`, `ActivityType`, `recordOptions.ts`, `mobile/package.json`, `useStrings`, `AppText`, `MapScreen.tsx`, `useTheme`, `typography.ts`, `autoLoop.ts`, `WatchSyncScreen.tsx`, `SocialSignIn.tsx`, `healthKit.ts`, `logCode`, `language.ts`, `OnboardingForm.tsx`, `workoutSync.ts`, `liveClaim.ts`, `ActivityDetailScreen.tsx`, `supabase.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `uploadQueue.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08672699849170437 - nodes in this community are weakly interconnected._
- **Why does `useStrings()` connect `useStrings` to `theme/index.ts`, `InboxSegment.tsx`, `Button`, `i18n/index.ts`, `ActivityDetailStats.tsx`, `AutoLoopScreen.tsx`, `ActivityFilters.tsx`, `QabzaMap.tsx`, `pushRegistration.ts`, `LeaderboardScreen.tsx`, `ActivityType`, `recordOptions.ts`, `AppText`, `historyFormat.ts`, `MapScreen.tsx`, `useTheme`, `autoLoop.ts`, `WatchSyncScreen.tsx`, `SocialSignIn.tsx`, `logCode`, `language.ts`, `(tabs)/_layout.tsx`, `OnboardingForm.tsx`, `ActivityDetailScreen.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `InboxSegment.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11174242424242424 - nodes in this community are weakly interconnected._
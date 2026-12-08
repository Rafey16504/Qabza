# Graph Report - Qabza  (2026-12-09)

## Corpus Check
- Large corpus: 811 files · ~817,061 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 3159 nodes · 9566 edges · 168 communities (142 shown, 26 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 98 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- UI Theme and Primitives
- Upload Queue and Motion Hints
- Inbox and Save Screens
- Notifications Migration
- Buttons and Profile Sections
- Auth and Welcome Screens
- Mobile Dependencies
- Activity and Feed Rows
- Route Planning Screens
- Forms and Filters
- Progress and Avatar API
- Map Wrapper
- Push Notifications
- Leaderboards
- Integration Test Clients
- Recorder Lifecycle and Storage
- Live Activity State
- Seasons Migration
- Saved Routes API
- Failure Logging and Hooks
- Strings and Tour
- Device Preferences
- Secure Storage and Sharing
- Social Migration
- Record Screen Layout
- Area Formatting and Claim Result
- Activity History API
- GPX and Skin Scripts
- Privacy Zones UI
- Marketing Journey and Carousels
- Motion Module Android
- Shared Trail Schemas
- Capture Map Screen
- Capture Result API
- Friends API
- Architecture Carousel Script
- Privacy and Retention Migration
- Routes Migration
- Activity Controls and Summary
- Territory Layer
- Seasons Formatting
- Marketing Carousel Scripts
- Theme Hook and Badges
- Profile and Tab Bar
- Auto Loop Builder
- Live Stats and Claim Estimate
- Social Feed
- Progress Migration
- Workout Import Sync
- Route Drawing Draft
- Brand Icon Rendering
- Google and Apple Sign-in
- Routing Provider
- HealthKit Source
- Privacy and Data Screen
- Territories Migration
- Auth Provider and Session
- Anti-cheat Migration
- Language and RTL
- Seed Data Scripts
- TypeScript Base Config
- Crash Report Scrubbing
- History and Seasons Tests
- Health Connect Source
- Emulator UI Script
- Tabs Layout
- Inbox API
- Env Sync and Phone Mock
- Capture Worker Migration
- Routes Screen
- Recorder Engine
- Root Lint Tooling
- Feed Migration
- Colour Tokens
- Motion Permission and Start
- Shared Package Exports
- Live Activity Widget
- Corridor Capture Migration
- App Config Plugins
- Project Docs and CI
- Anti-cheat Tests
- Root npm Scripts
- Health Intent Module
- Motion Module iOS
- Workout Sync Settings
- Recording v2 Migration
- Watch Imports Migration
- Capture Worker Tests
- Contest Rules Tests
- Loop Capture Tests
- Notification Tests
- Recording Attributes Swift
- Live Activity Module
- Source Checks and Test Config
- Root Dev Dependencies
- Activity Flags and Reasons
- Save to Apple Health
- Workout Import Log
- Typography
- Profile Banner Script
- Territory Tests
- Contest Rules Migration
- Google Browser Sign-in
- Badges and Skins Data
- Navigation Theme
- Capture Worker and Phone Findings
- Shared Package Manifest
- Activities Migration
- Inbox Migration
- Progress Tests
- Season Tests
- Social Tests
- Map Basemap Styles
- Public Env Validation
- Contrast Maths
- Coding Practices Principles
- Corridor Capture Tests
- Map Circles and Zones
- Game Design Core
- History Migration
- Route Tests
- Notifications Screen
- Competitions Screen
- Fetch Timeout and Supabase Client
- Recording and Progression Design
- Skills and iOS Build
- Design System
- Privacy Zone Tests
- Root TSConfig
- Community 129
- Community 130
- Community 131
- Community 132
- Community 133
- Community 134
- Community 135
- Community 136
- Community 137
- Community 138
- Community 139
- Community 140
- Community 141
- Community 142
- Community 143
- Community 144
- Community 145
- Community 146
- Community 147
- Community 148
- Community 151
- Community 152
- Community 153
- Community 155

## God Nodes (most connected - your core abstractions)
1. `useStrings()` - 239 edges
2. `AppText()` - 191 edges
3. `react-native` - 136 edges
4. `useTheme()` - 124 edges
5. `spacing` - 110 edges
6. `logCode()` - 99 edges
7. `Button()` - 98 edges
8. `makeStyles()` - 96 edges
9. `react` - 94 edges
10. `vitest` - 75 edges

## Surprising Connections (you probably didn't know these)
- `LiveStatsProps` --references--> `ActivityType`  [EXTRACTED]
  apps/mobile/src/features/activity/LiveStats.tsx → packages/shared/src/trailPoint.ts
- `PendingStart` --references--> `ActivityType`  [EXTRACTED]
  apps/mobile/src/features/activity/useStartFlow.ts → packages/shared/src/trailPoint.ts
- `Theme Tokens and makeStyles Convention` --cites--> `QABZA Design System`  [EXTRACTED]
  .claude/CODING_PRACTICES.md → docs/DESIGN.md
- `ui-design Skill` --references--> `QABZA Design System`  [EXTRACTED]
  .claude/skill-guide.md → docs/DESIGN.md
- `QABZA README` --references--> `QABZA Game Design (plan of record)`  [EXTRACTED]
  README.md → docs/game-design.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Recording to territory pipeline** — claude_coding_practices_recorder_engine, claude_coding_practices_upload_activity, claude_coding_practices_capture_worker, claude_coding_practices_derived_territory_shapes [EXTRACTED 1.00]
- **Location privacy protections** — docs_game_design_privacy_zones, docs_game_design_trail_retention, claude_coding_practices_telemetry_scrubbing, claude_coding_practices_rls [INFERRED 0.85]
- **Qabza capture, contest and trust design principles** — marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_path_based_capture, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_trail_and_loop_capture, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_cell_grid_ownership, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_most_recent_claim_wins, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_server_decides, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_bad_gps_earns_less, marketing_linkedin_media_02_architecture_out_qabza_post_2_carousel_route_privacy [EXTRACTED 1.00]
- **One walk from Start to claim to territory map** — marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_press_start_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_claim_estimate_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_hold_to_finish, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_claim_result_screen, marketing_linkedin_media_03_first_look_out_qabza_post_3_carousel_territory_map [EXTRACTED 1.00]

## Communities (168 total, 26 thin omitted)

### Community 0 - "UI Theme and Primitives"
Cohesion: 0.10
Nodes (49): TourRoute(), *.png, AppTextProps, styles, BarButtonProps, CheckboxProps, ChipGroupProps, ChipOption (+41 more)

### Community 1 - "Upload Queue and Motion Hints"
Cohesion: 0.06
Nodes (53): applyMotionHints(), MotionSample, MotionSpan, motionSpans(), motionSpanSchema, motionSpansSchema, at(), points() (+45 more)

### Community 2 - "Inbox and Save Screens"
Cohesion: 0.08
Nodes (43): NotificationSettingsRoute(), ActivityRoute(), FormError(), FormErrorProps, useStyles, RenameField(), ClaimEstimateHero(), ClaimEstimateHeroProps (+35 more)

### Community 3 - "Notifications Migration"
Cohesion: 0.05
Nodes (31): capture_results_notify, competition_results_progress_check, due, notifications_activity_id_idx, notifications_activity_once_idx, notifications_created_at_idx, notifications_owner_id_idx, notifications_pending_idx (+23 more)

### Community 4 - "Buttons and Profile Sections"
Cohesion: 0.09
Nodes (39): BatteryRoute(), FriendsRoute(), AppText(), Button(), ButtonProps, ButtonSize, ButtonVariant, styles (+31 more)

### Community 5 - "Auth and Welcome Screens"
Cohesion: 0.08
Nodes (36): AccountRoute(), useStyles, SignInRoute(), WelcomeRoute(), LegalRoute(), Checkbox(), useStyles, TextLink() (+28 more)

### Community 6 - "Mobile Dependencies"
Cohesion: 0.04
Nodes (51): dependencies, aes-js, expo, expo-apple-authentication, expo-build-properties, expo-constants, expo-crypto, expo-dev-client (+43 more)

### Community 7 - "Activity and Feed Rows"
Cohesion: 0.10
Nodes (36): CardProps, cardStyle(), useStyles, StatTile(), StatTileProps, useStyles, Tag(), useStyles (+28 more)

### Community 8 - "Route Planning Screens"
Cohesion: 0.10
Nodes (36): AutoLoopRoute(), DrawRouteRoute(), InlineToggle(), useStyles, mapPanelOverlapPt, StatusChip(), useStyles, activityTypeIcons (+28 more)

### Community 9 - "Forms and Filters"
Cohesion: 0.08
Nodes (34): VerifyScreen(), ChipGroup(), useStyles, RenameError, RenameFieldProps, styles, TextField(), useStyles (+26 more)

### Community 10 - "Progress and Avatar API"
Cohesion: 0.08
Nodes (40): useAuth(), avatarBucket, avatarPath(), avatarUrl(), removeAvatar(), uploadAvatar(), ChallengeListProps, pickAvatar() (+32 more)

### Community 11 - "Map Wrapper"
Cohesion: 0.08
Nodes (31): mapConfig, basemapJson, hasPattern, isDraft, isMine, isSegmented(), isSelected, patternImages() (+23 more)

### Community 12 - "Push Notifications"
Cohesion: 0.10
Nodes (39): NotificationRowProps, allOff, anyOn(), fetchNotifications(), fetchNotificationSettings(), NotificationItem, notificationRow, NotificationSettings (+31 more)

### Community 13 - "Leaderboards"
Cohesion: 0.10
Nodes (35): SocialTab(), LeaderboardsRoute(), PlaceRoute(), SegmentedControl(), useStyles, Board, boards, entryRow (+27 more)

### Community 14 - "Integration Test Clients"
Cohesion: 0.08
Nodes (29): admin, env(), newClient(), options, signedInPlayer(), url, userIds, UploadedActivity (+21 more)

### Community 15 - "Recorder Lifecycle and Storage"
Cohesion: 0.12
Nodes (37): SignedInLayout(), getActivityDb(), migrate(), migrations, ActivityProvider(), ActivityRow, appendPoints(), clearLocalActivities() (+29 more)

### Community 16 - "Live Activity State"
Cohesion: 0.14
Nodes (29): ActivityContext, ActivityState, RecorderPhase, getPointsAfter(), liveActivity, native, QabzaLiveActivityNative, liveActivityContent (+21 more)

### Community 17 - "Seasons Migration"
Cohesion: 0.07
Nodes (16): competition_results_owner_idx, private.badges, private.calendar_shift(), private.competition_results, private.competitions(), private.export_contests(), private.finalize_contests(), private.finalized_contests (+8 more)

### Community 18 - "Saved Routes API"
Cohesion: 0.07
Nodes (30): MultiLineStringJson, multiLineStringSchema, positionSchema, toLines(), RouteRowProps, area, deleteRoute(), admin (+22 more)

### Community 19 - "Failure Logging and Hooks"
Cohesion: 0.11
Nodes (30): WatchSyncRoute(), open(), ActivityDetailState, fetchUnreadCount(), markNotificationsRead(), notificationsPageSize, onPushReceived(), logUnreadError() (+22 more)

### Community 20 - "Strings and Tour"
Cohesion: 0.12
Nodes (18): partOfDay, BatteryGuide, batteryGuides, BatteryVendor, batteryVendorFor(), guidesFor(), vendorByMaker, row (+10 more)

### Community 21 - "Device Preferences"
Cohesion: 0.10
Nodes (30): RecordOptionsRoute(), OptionToggleRow(), OptionToggleRowProps, defaults, emit(), listeners, load(), RecordOptions (+22 more)

### Community 22 - "Secure Storage and Sharing"
Cohesion: 0.06
Nodes (32): zod, main, name, private, version, styles, decrypt(), encrypt() (+24 more)

### Community 23 - "Social Migration"
Cohesion: 0.09
Nodes (17): activities_ended_at_idx, friendships_addressee_idx, friendships_pair_idx, private.avatar_path(), private.friend_codes, private.friend_ids(), private.held_cells(), private.leaderboard() (+9 more)

### Community 24 - "Record Screen Layout"
Cohesion: 0.13
Nodes (23): AccountErrorScreen(), RecordRoute(), OnboardingScreen(), BulletList(), useStyles, FormScreen(), FormScreenProps, useStyles (+15 more)

### Community 25 - "Area Formatting and Claim Result"
Cohesion: 0.15
Nodes (23): styles, ClaimMoment(), ClaimMomentProps, easeOut, useStyles, territoryStyleFor(), LevelHero(), useStyles (+15 more)

### Community 26 - "Activity History API"
Cohesion: 0.10
Nodes (26): ActivityRowProps, ActivityDetail, ActivitySummaryRow, area, baseRow, detailRow, fetchProfileStats(), filterArgs() (+18 more)

### Community 27 - "GPX and Skin Scripts"
Cohesion: 0.10
Nodes (17): ll(), arc_length(), closed_loop(), figure_eight(), main(), offset(), reparametrise(), sample_path() (+9 more)

### Community 28 - "Privacy Zones UI"
Cohesion: 0.11
Nodes (21): PrivacyZoneRoute(), AddZoneScreen(), useStyles, addZone(), fetchZones(), messages, parseZoneRows(), PrivacyZone (+13 more)

### Community 29 - "Marketing Journey and Carousels"
Cohesion: 0.10
Nodes (21): main(), page(), shot(), slide_html(), Instagram Profile Banner (3 pinned posts), Instagram Post 1: The Idea, Instagram Post 2: The Thinking Behind It, Instagram Post 3: The First Look (+13 more)

### Community 30 - "Motion Module Android"
Cohesion: 0.11
Nodes (3): MotionReceiver, MotionStore, QabzaMotionModule

### Community 31 - "Shared Trail Schemas"
Cohesion: 0.10
Nodes (23): activityNameMaxLength, activityNameSchema, activityNoteMaxLength, activityNoteSchema, MotionKind, motionKindSchema, SegmentMotion, segmentMotionSchema (+15 more)

### Community 32 - "Capture Map Screen"
Cohesion: 0.11
Nodes (24): MapTab(), RoundButton(), roundButtonSizePt, useStyles, AreaChip(), useStyles, CaptureDock(), useStyles (+16 more)

### Community 33 - "Capture Result API"
Cohesion: 0.11
Nodes (22): ActivityFlag, CaptureResult, captureRowSchema, fetchCaptureResult(), admin, env(), options, signedInPlayer() (+14 more)

### Community 34 - "Friends API"
Cohesion: 0.12
Nodes (25): AddFriendFormProps, admin, env(), everyoneToday, friendsToday, options, signedInPlayer(), url (+17 more)

### Community 35 - "Architecture Carousel Script"
Cohesion: 0.19
Nodes (27): cell(), chrome(), d_cover(), d_end(), d_gps(), d_newest(), kind(), d_privacy() (+19 more)

### Community 36 - "Privacy and Retention Migration"
Cohesion: 0.11
Nodes (16): activities_prepare, activities_raw_trail_ended_idx, privacy_zones_owner_id_idx, private.apply_privacy_zone(), private.prepare_activity(), private.privacy_config, private.requeue_capture(), private.simplify_route() (+8 more)

### Community 37 - "Routes Migration"
Cohesion: 0.10
Nodes (14): privacy_zones_clip_routes, private.clip_routes_to_zones(), private.prepare_route(), private.raw_trail_corridor(), private.raw_trail_loops(), private.route_config, private.route_line(), private.route_loop_closed() (+6 more)

### Community 38 - "Activity Controls and Summary"
Cohesion: 0.13
Nodes (22): useActivity(), ActivityControls(), ActivityControlsProps, ActivitySummary(), styles, ActivityTypePickerProps, CaptureResultLine(), claimedArea() (+14 more)

### Community 39 - "Territory Layer"
Cohesion: 0.11
Nodes (19): isSkinId(), toSkinId(), parseSkins(), doneRowSchema, fetchTerritories(), parseTerritoryRows(), positionSchema, rowSchema (+11 more)

### Community 40 - "Seasons Formatting"
Cohesion: 0.14
Nodes (22): competitionTitle(), formatMeasure(), formatProgress(), formatTimeLeft(), seasonName(), SeasonStrings, now, badgeFraction() (+14 more)

### Community 41 - "Marketing Carousel Scripts"
Cohesion: 0.11
Nodes (9): d_take_back(), main(), slide_html(), main(), main(), report_sql(), sql_literal(), main() (+1 more)

### Community 42 - "Theme Hook and Badges"
Cohesion: 0.13
Nodes (17): NotificationsLayout(), RoutesLayout(), BadgesRoute(), ProfileLayout(), unstable_settings, SocialLayout(), unstable_settings, AuthLayout() (+9 more)

### Community 43 - "Profile and Tab Bar"
Cohesion: 0.14
Nodes (20): ProfileTab(), TopBar(), TopBarProps, useStyles, AccountHeaderButton(), useStyles, ActivitiesSegment(), useStyles (+12 more)

### Community 44 - "Auto Loop Builder"
Cohesion: 0.17
Nodes (20): LatLng, buildLoop(), BuildLoopDeps, BuildLoopOptions, candidateBearings(), gainM2(), LoopCandidate, loopWaypoints() (+12 more)

### Community 45 - "Live Stats and Claim Estimate"
Cohesion: 0.15
Nodes (16): ClaimEstimator, cos30, createClaimEstimator(), distanceToSegment(), project(), toRad(), isStationary(), recording (+8 more)

### Community 46 - "Social Feed"
Cohesion: 0.15
Nodes (21): appendFeedPage(), FeedEntry, feedMaxOffset, feedPageSize, FeedPeriod, feedPeriods, feedQueryMaxLength, FeedRequest (+13 more)

### Community 47 - "Progress Migration"
Cohesion: 0.13
Nodes (11): activity_captures_from_owner_idx, capture_results_area_held_best, private.activity_base_xp(), private.activity_xp(), private.area_held_bests, private.contest_cells(), private.my_progress(), private.my_rivals() (+3 more)

### Community 48 - "Workout Import Sync"
Cohesion: 0.17
Nodes (19): autoName(), saveImport(), decideWorkout(), importName(), importUpload(), overlaps(), routeToPoints(), skipReasonForError() (+11 more)

### Community 49 - "Route Drawing Draft"
Cohesion: 0.19
Nodes (19): addPoint(), AddRefusal, clear(), commit(), DraftHistory, draftLine(), emptyDraft, emptyHistory (+11 more)

### Community 50 - "Brand Icon Rendering"
Cohesion: 0.14
Nodes (13): @/assets/*, cover(), hexc(), layers(), main(), outputs(), png(), polygon_dist() (+5 more)

### Community 51 - "Google and Apple Sign-in"
Cohesion: 0.16
Nodes (20): signInWithApple(), signInWithGoogle(), AppleButton, appleButtonStyle(), appleButtonType, AppleIdTokenResult, appleSignInAvailable(), appleSignInConfigured (+12 more)

### Community 52 - "Routing Provider"
Cohesion: 0.16
Nodes (16): directionsUrl(), mapboxDirections(), parseDirections(), request(), responseSchema, from, to, maxPathPoints (+8 more)

### Community 53 - "HealthKit Source"
Cohesion: 0.12
Nodes (20): access, activityTypes, canWrite(), healthKitSource, HealthWriter, locationSchema, readRoute(), requestWrite() (+12 more)

### Community 54 - "Privacy and Data Screen"
Cohesion: 0.16
Nodes (16): PrivacyRoute(), ToggleRow(), useStyles, ExportDataButton(), styles, deleteZone(), exportMyData(), privacyErrorMessage() (+8 more)

### Community 55 - "Territories Migration"
Cohesion: 0.14
Nodes (12): private.capture_activity(), private.rebuild_all_territories(), private.rebuild_territory_tiles(), private.smooth_cells(), private.territories, private.territories_in_view(), private.territory_config, private.territory_margin_cells() (+4 more)

### Community 56 - "Auth Provider and Session"
Cohesion: 0.19
Nodes (16): RootLayout(), ThemedRoot(), fetchProfile(), Profile, updateDisplayName(), AuthContext, AuthState, AuthStatus (+8 more)

### Community 57 - "Anti-cheat Migration"
Cohesion: 0.14
Nodes (9): capture_results_flags, private.capture_result_flags(), private.clean_trail(), private.insert_activity(), private.prepare_activity(), private.trail_motion_checks(), public.export_my_data(), public.my_activities() (+1 more)

### Community 58 - "Language and RTL"
Cohesion: 0.26
Nodes (16): I18nContext, I18nState, I18nProvider(), syncDirection(), deviceLanguage(), directionReloadGuardMs, isRtl(), Language (+8 more)

### Community 59 - "Seed Data Scripts"
Cohesion: 0.18
Nodes (11): clear_sql(), main(), seed_sql(), sql_literal(), build_seed_sql(), main(), offset(), random_loop() (+3 more)

### Community 60 - "TypeScript Base Config"
Cohesion: 0.10
Nodes (19): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleDetection, moduleResolution (+11 more)

### Community 61 - "Crash Report Scrubbing"
Cohesion: 0.16
Nodes (13): { getSentryExpoConfig }, setFailureSink(), beforeBreadcrumb(), beforeSend(), canSendTestCrash, sendTestCrash(), telemetryEnabled, KEEP_NUMBERS (+5 more)

### Community 62 - "History and Seasons Tests"
Cohesion: 0.12
Nodes (15): fetchActivityDetail(), admin, env(), options, signedInPlayer(), url, userIds, waitForResult() (+7 more)

### Community 63 - "Health Connect Source"
Cohesion: 0.16
Nodes (16): askForRoute(), exerciseTypes, healthConnectSource, locationSchema, readExercise, ready(), requestAccess(), sessionSchema (+8 more)

### Community 64 - "Emulator UI Script"
Cohesion: 0.25
Nodes (10): adb(), dump_xml(), elements(), latest_code(), main(), parse_time(), sign_in(), tap() (+2 more)

### Community 65 - "Tabs Layout"
Cohesion: 0.16
Nodes (14): FloatingTabs(), IosTabs(), TabsLayout(), unstable_settings, AuthMessage, byCode, ErrorLike, TabItem (+6 more)

### Community 66 - "Inbox API"
Cohesion: 0.13
Nodes (14): fetchActivityPage(), InboxReason, inboxReasons, inboxRow, admin, env(), options, signedInPlayer() (+6 more)

### Community 67 - "Env Sync and Phone Mock"
Cohesion: 0.26
Nodes (10): main(), npx(), read_dotenv(), run(), supabase_values(), sync_github(), main(), prep() (+2 more)

### Community 68 - "Capture Worker Migration"
Cohesion: 0.22
Nodes (13): activities_enqueue_capture, capture_jobs_order_idx, capture_results_owner_id_idx, private.capture_jobs, private.capture_worker_config, private.claim_capture_job(), private.enqueue_capture(), private.fail_capture_job() (+5 more)

### Community 69 - "Routes Screen"
Cohesion: 0.20
Nodes (13): RoutesRoute(), BackButton(), BackButtonProps, styles, BarButton(), useStyles, RouteSlot(), useStyles (+5 more)

### Community 70 - "Recorder Engine"
Cohesion: 0.18
Nodes (9): createExpoLocationEngine(), known(), toBackgroundAccess(), toTrailPoint(), BackgroundAccess, PointSink, RecorderEngine, TrailPoint (+1 more)

### Community 71 - "Root Lint Tooling"
Cohesion: 0.16
Nodes (15): name, private, type, workspaces, eslint, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+7 more)

### Community 72 - "Feed Migration"
Cohesion: 0.17
Nodes (4): private.feed(), private.feed_config, public.export_my_data(), public.feed_settings

### Community 73 - "Colour Tokens"
Cohesion: 0.17
Nodes (12): brand, colors, ColorScheme, ColorToken, dark, dayMap, light, mapColors (+4 more)

### Community 74 - "Motion Permission and Start"
Cohesion: 0.22
Nodes (13): motionSampleSchema, getMotionAccess(), MotionAccess, native, QabzaMotionNative, requestMotionAccess(), readMotionAsked(), useMotionAccess() (+5 more)

### Community 75 - "Shared Package Exports"
Cohesion: 0.12
Nodes (12): goodResults, Outcome, styles, CompositeTypes, Constants, DatabaseWithoutInternals, DefaultSchema, Enums (+4 more)

### Community 76 - "Live Activity Widget"
Cohesion: 0.23
Nodes (11): Estimate, .body, LockScreenView, .body, MovingTime, .body, .body, Stat (+3 more)

### Community 77 - "Corridor Capture Migration"
Cohesion: 0.19
Nodes (8): cells_activity_id_idx, cells_owner_id_idx, private.activity_captures, private.capture_config, private.capture_corridor(), private.clean_trail(), private.trail_corridor(), public.cells

### Community 78 - "App Config Plugins"
Cohesion: 0.20
Nodes (10): googleIosUrlScheme, sentryPlugin, DialogColors, DialogThemeProps, setColors(), withAndroidDialogTheme(), withLocalCleartext(), withoutAppleSignIn() (+2 more)

### Community 79 - "Project Docs and CI"
Cohesion: 0.16
Nodes (12): CLAUDE.md Project Instructions, Architecture Map, Cloudflare Worker API Proxy, apps/mobile Expo Dev Build, @qabza/shared Zod Schemas and DB Types, Supabase Migrations 1-24, Cloud Setup (Supabase Mumbai + EAS), Local Supabase Stack Commands (+4 more)

### Community 80 - "Anti-cheat Tests"
Cohesion: 0.15
Nodes (9): acts, pg_temp.covers(), pg_temp.payload(), pg_temp.route(), pg_temp.store(), pts, results, uploaded (+1 more)

### Community 81 - "Root npm Scripts"
Cohesion: 0.13
Nodes (15): scripts, android, db:reset, db:start, db:stop, db:types, dev:mobile, format (+7 more)

### Community 83 - "Motion Module iOS"
Cohesion: 0.16
Nodes (3): QabzaMotionModule, CoreMotion, ExpoModulesCore

### Community 84 - "Workout Sync Settings"
Cohesion: 0.23
Nodes (13): countWaitingRoutes(), readSourceSettings(), SourceSettings, writeSourceSettings(), SyncMessage, useWorkoutSync(), WorkoutSyncState, SourceStatus (+5 more)

### Community 85 - "Recording v2 Migration"
Cohesion: 0.20
Nodes (5): private.insert_activity(), private.prepare_activity(), public.export_my_data(), public.my_activities(), public.my_activity()

### Community 86 - "Watch Imports Migration"
Cohesion: 0.18
Nodes (4): private.import_activity(), private.import_apps(), private.trusted_import_apps, public.export_my_data()

### Community 87 - "Capture Worker Tests"
Cohesion: 0.16
Nodes (7): acts, before, pg_temp.cells(), pg_temp.id(), pg_temp.job(), pg_temp.result(), pg_temp.status()

### Community 88 - "Contest Rules Tests"
Cohesion: 0.18
Nodes (8): acts, before_b1, pg_temp.n(), pg_temp.owners(), pg_temp.result(), pg_temp.walk(), results, snap

### Community 89 - "Loop Capture Tests"
Cohesion: 0.19
Nodes (8): acts, pg_temp.covers(), pg_temp.id(), pg_temp.leg(), pg_temp.loop_area(), pg_temp.store(), pts, results

### Community 90 - "Notification Tests"
Cohesion: 0.15
Nodes (7): acts, ids, our_requests, ours, pg_temp.capture(), pg_temp.walk(), players

### Community 91 - "Recording Attributes Swift"
Cohesion: 0.21
Nodes (4): ContentState, QabzaRecordingAttributes, ContentState, QabzaRecordingAttributes

### Community 92 - "Live Activity Module"
Cohesion: 0.22
Nodes (3): LiveActivityContent, LiveActivityLabels, QabzaLiveActivityModule

### Community 93 - "Source Checks and Test Config"
Cohesion: 0.15
Nodes (4): files, sourceFiles(), srcDir, repoRoot

### Community 94 - "Root Dev Dependencies"
Cohesion: 0.15
Nodes (13): devDependencies, eslint, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks, @eslint-react/eslint-plugin, globals, prettier (+5 more)

### Community 95 - "Activity Flags and Reasons"
Cohesion: 0.26
Nodes (9): activityFlags, activityFlagsSchema, flagReason(), isActivityFlag(), describe(), InboxItem, InboxStat, inboxReasonText() (+1 more)

### Community 96 - "Save to Apple Health"
Cohesion: 0.23
Nodes (10): healthKitWriter, fields, off, readSaveToHealth(), settingsSchema, sourceSettingsSchema, SyncSettings, writeSaveToHealth() (+2 more)

### Community 97 - "Workout Import Log"
Cohesion: 0.26
Nodes (11): ImportRow, ImportState, knownImports(), listSkippedImports(), localActivityRanges(), Row, toImport(), ImportApp (+3 more)

### Community 98 - "Typography"
Cohesion: 0.23
Nodes (11): caps, font(), FontFamily, latinTypeFor(), numbers, typeFor(), TypeStyle, urduWordsFor() (+3 more)

### Community 99 - "Profile Banner Script"
Cohesion: 0.27
Nodes (8): cells(), inside(), kind(), main(), near(), page(), seg_dist(), shoot()

### Community 100 - "Territory Tests"
Cohesion: 0.17
Nodes (7): acts, before_bob, pg_temp.near_seam(), pg_temp.territory_cells(), pg_temp.walk(), snap, view_box

### Community 101 - "Contest Rules Migration"
Cohesion: 0.24
Nodes (4): private.claim_unclaimed_cells(), private.fail_capture_job(), private.keep_own_cells(), private.process_capture_job()

### Community 102 - "Google Browser Sign-in"
Cohesion: 0.27
Nodes (8): finishGoogleRedirect(), googleSignInUrl(), GoogleBrowserOutcome, signInWithGoogleBrowser(), GoogleRedirect, parseGoogleRedirect(), expo-linking, expo-web-browser

### Community 103 - "Badges and Skins Data"
Cohesion: 0.31
Nodes (10): Badge, fetchBadges(), fetchSkins(), setTerritorySkin(), Skin, SkinOptionProps, BadgesState, load() (+2 more)

### Community 104 - "Navigation Theme"
Cohesion: 0.25
Nodes (9): navigationThemeFor(), stackScreenOptionsFor(), Script, TypeScale, schemeOf(), Theme, themeFor(), ThemeKey (+1 more)

### Community 105 - "Capture Worker and Phone Findings"
Cohesion: 0.20
Nodes (10): Capture Worker (capture_jobs + pg_cron), Derived Territory Shapes (private.territories), Bug: Keyboard Hides Fields (edge-to-edge), Supabase Disk IO Usage Concern, Step 26b-4 Real-Phone Improvements, Bug: Standing Still Claims Land, Step 34: Territory at Every Zoom + Globe, Step 37: Patch Territory Card and Player Profiles (+2 more)

### Community 106 - "Shared Package Manifest"
Cohesion: 0.18
Nodes (10): dependencies, zod, exports, zod, name, private, scripts, typecheck (+2 more)

### Community 107 - "Activities Migration"
Cohesion: 0.20
Nodes (3): activities_trail_idx, private.insert_activity(), public.activities

### Community 108 - "Inbox Migration"
Cohesion: 0.25
Nodes (4): private.dismiss_inbox(), private.requeue_capture(), public.my_activities(), public.my_inbox()

### Community 109 - "Progress Tests"
Cohesion: 0.20
Nodes (6): acts, b1_before, expected, expected_level, pg_temp.finish(), pg_temp.walk()

### Community 110 - "Season Tests"
Cohesion: 0.20
Nodes (5): acts, codes, pg_temp.capture(), pg_temp.walk(), week_end

### Community 111 - "Social Tests"
Cohesion: 0.20
Nodes (5): acts, bob_gain, codes, pg_temp.capture(), pg_temp.walk()

### Community 112 - "Map Basemap Styles"
Cohesion: 0.22
Nodes (9): byZoom(), firstLabelLayerId, greenClasses, labelFont, mapStyle(), name, qabzaDayStyle, qabzaNightStyle (+1 more)

### Community 113 - "Public Env Validation"
Cohesion: 0.29
Nodes (6): optional(), parsePublicEnv(), parsePublicEnvLoosely(), PublicEnv, publicEnvSchema, valid

### Community 114 - "Contrast Maths"
Cohesion: 0.33
Nodes (9): channel(), contrastRatio(), Cvd, cvdDistance(), cvdMatrices, linearRgb(), luminance(), oklab() (+1 more)

### Community 115 - "Coding Practices Principles"
Cohesion: 0.20
Nodes (4): Coding Practices, Sentry via lib/telemetry.ts with Scrubbing, Qabza Night and Day Map Styles, Server-Side PostGIS Capture Architecture

### Community 116 - "Corridor Capture Tests"
Cohesion: 0.27
Nodes (7): acts, pg_temp.covers(), pg_temp.shift(), pg_temp.store(), pts, results, snapshot

### Community 117 - "Map Circles and Zones"
Cohesion: 0.36
Nodes (6): centerOf(), circleRing(), destination(), toDeg(), toRad(), zoneCollection()

### Community 118 - "Game Design Core"
Cohesion: 0.31
Nodes (4): QABZA Project Overview and Status, Step 35: Free-hand Drawing and Walking Snap, QABZA Game Design (plan of record), Planned Routes and Auto-Built Loops

### Community 119 - "History Migration"
Cohesion: 0.33
Nodes (4): activities_owner_started_idx, public.my_activities(), public.my_activity(), public.my_stats()

### Community 120 - "Route Tests"
Cohesion: 0.22
Nodes (4): alice_route, before_zone, bob_view, cells_before

### Community 121 - "Notifications Screen"
Cohesion: 0.39
Nodes (6): NotificationsRoute(), NotificationRow(), targetOf(), useStyles, NotificationsScreen(), useStyles

### Community 122 - "Competitions Screen"
Cohesion: 0.46
Nodes (6): CompetitionsRoute(), CompetitionsScreen(), load(), logLoadFailed(), useStyles, fetchCompetitions()

### Community 123 - "Fetch Timeout and Supabase Client"
Cohesion: 0.36
Nodes (3): fetchWithTimeout(), requestTimeoutMs, fetch()

### Community 124 - "Recording and Progression Design"
Cohesion: 0.25
Nodes (7): RecorderEngine (SQLite-first recording), upload_activity RPC and Upload Queue, Step 26b-2 Real-Phone Field Test, Step 36: Works Offline, Notifications (opt-in, batched, quiet hours), Progression (XP, levels, streaks, rivals), Watch Imports (Health Connect / HealthKit)

### Community 125 - "Skills and iOS Build"
Cohesion: 0.25
Nodes (8): Skill Guide, animation Skill, /ios-sync and /ios-install Skills, /self-review Skill, ui-design Skill, ui-polish Skill, iOS Unsigned Build Workflow, Free-Apple-ID Entitlement Stripping

### Community 126 - "Design System"
Cohesion: 0.32
Nodes (7): QABZA Design System, The Claim Moment (stamp + haptic), Compass Q Brand Mark, R3 Layout: Me, Capture, Social, Typography (Big Shoulders, Space Grotesk, Nastaliq), components/ui Primitives, Truck Art Redesign Prompts (R1, R2)

### Community 127 - "Privacy Zone Tests"
Cohesion: 0.32
Nodes (6): before, export, ids, pg_temp.cells_near(), pg_temp.walk(), place

### Community 128 - "Root TSConfig"
Cohesion: 0.25
Nodes (7): compilerOptions, allowJs, checkJs, types, extends, include, ./tsconfig.base.json

### Community 129 - "Community 129"
Cohesion: 0.29
Nodes (6): compilerOptions, paths, extends, include, ../../tsconfig.base.json, expo/tsconfig.base

### Community 130 - "Community 130"
Cohesion: 0.29
Nodes (5): Typed i18n Strings (en.ts / ur.ts), QABZA Build Plan, Progress Handoffs, Step 30: Pro Tier (deferred), Step 38: km2 Default Area Units

### Community 131 - "Community 131"
Cohesion: 0.29
Nodes (7): Quick Start Commands, Real Dev Phone Testing (S22), Emulator GPS Testing with GPX Fixtures, Push Notification Owner Setup (FCM, Expo token), Step 31: Store Release and Push Delivery (deferred), QABZA Name and Trademark Check, QABZA README

### Community 132 - "Community 132"
Cohesion: 0.40
Nodes (3): QabzaRecordingLiveActivity, QabzaWidgets, .body

### Community 133 - "Community 133"
Cohesion: 0.40
Nodes (4): Step 32: INTVL Reference Study, Step 33: Player Territory Colours, Seasons, City Competitions, Badges and Skins, Social: Friends, Leaderboards, Feed

### Community 134 - "Community 134"
Cohesion: 0.53
Nodes (4): formatFriendCode(), friendCodeLength, friendCodeSchema, normalizeFriendCode()

### Community 136 - "Community 136"
Cohesion: 0.40
Nodes (5): devDependencies, @bacons/apple-targets, tsx, @types/aes-js, @types/react

### Community 137 - "Community 137"
Cohesion: 0.40
Nodes (5): scripts, android, ios, start, typecheck

### Community 138 - "Community 138"
Cohesion: 0.50
Nodes (3): progressConfig, expo-image-manipulator, expo-image-picker

### Community 139 - "Community 139"
Cohesion: 0.60
Nodes (3): on_auth_user_created, private.handle_new_user(), public.profiles

### Community 140 - "Community 140"
Cohesion: 0.50
Nodes (3): DISPLAY_NAME_MAX_LENGTH, DisplayName, displayNameSchema

### Community 143 - "Community 143"
Cohesion: 0.33
Nodes (4): allowScripts, supabase@3.4.0, volta, node

### Community 144 - "Community 144"
Cohesion: 0.50
Nodes (3): extends, include, ../../tsconfig.base.json

### Community 148 - "Community 148"
Cohesion: 0.67
Nodes (3): engines, node, npm

## Knowledge Gaps
- **50 isolated node(s):** `CoreMotion`, `@expo/ui`, `@qabza/shared`, `expo-build-properties`, `expo-dev-client` (+45 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 967 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react-native` connect `UI Theme and Primitives` to `Upload Queue and Motion Hints`, `Inbox and Save Screens`, `Buttons and Profile Sections`, `Auth and Welcome Screens`, `Activity and Feed Rows`, `Route Planning Screens`, `Forms and Filters`, `Map Wrapper`, `Leaderboards`, `Live Activity State`, `Saved Routes API`, `Failure Logging and Hooks`, `Device Preferences`, `Secure Storage and Sharing`, `Record Screen Layout`, `Area Formatting and Claim Result`, `Privacy Zones UI`, `Capture Map Screen`, `Activity Controls and Summary`, `Theme Hook and Badges`, `Profile and Tab Bar`, `Workout Import Sync`, `Google and Apple Sign-in`, `HealthKit Source`, `Privacy and Data Screen`, `Language and RTL`, `Routes Screen`, `Motion Permission and Start`, `Shared Package Exports`, `Typography`, `Navigation Theme`, `Notifications Screen`, `Competitions Screen`, `Fetch Timeout and Supabase Client`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **What connects `CoreMotion`, `@expo/ui`, `@qabza/shared` to the rest of the system?**
  _50 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UI Theme and Primitives` be split into smaller, more focused modules?**
  _Cohesion score 0.09747899159663866 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Strings and Tour` to `Upload Queue and Motion Hints`, `Inbox and Save Screens`, `Community 134`, `Activity and Feed Rows`, `Route Planning Screens`, `Forms and Filters`, `Progress and Avatar API`, `Push Notifications`, `Leaderboards`, `Integration Test Clients`, `Community 140`, `Live Activity State`, `Saved Routes API`, `Area Formatting and Claim Result`, `Activity History API`, `Privacy Zones UI`, `Shared Trail Schemas`, `Capture Result API`, `Friends API`, `Activity Controls and Summary`, `Territory Layer`, `Seasons Formatting`, `Auto Loop Builder`, `Live Stats and Claim Estimate`, `Social Feed`, `Workout Import Sync`, `Route Drawing Draft`, `Routing Provider`, `Language and RTL`, `Crash Report Scrubbing`, `History and Seasons Tests`, `Inbox API`, `Root Lint Tooling`, `Colour Tokens`, `Source Checks and Test Config`, `Google Browser Sign-in`, `Public Env Validation`, `Map Circles and Zones`, `Fetch Timeout and Supabase Client`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `Upload Queue and Motion Hints` be split into smaller, more focused modules?**
  _Cohesion score 0.06467661691542288 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `Mobile Dependencies` to `Secure Storage and Sharing`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `Inbox and Save Screens` be split into smaller, more focused modules?**
  _Cohesion score 0.08196721311475409 - nodes in this community are weakly interconnected._
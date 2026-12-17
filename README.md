# Expo store release pipeline

How I take an Expo app from a merged pull request to TestFlight and Google Play, and how I ship a fix to people who already have it, without anyone typing passwords or answering prompts on release day.

It is a public sample I wrote. The app is a tiny screen called Shipshape that shows which build, channel and over-the-air update a phone is running. The pipeline around it is the point.

![Shipshape on a store binary, with an update ready, and on an OTA update in dark mode](docs/media/screens.png)

## The flow

```mermaid
flowchart LR
  PR["Pull request"] --> CI["CI<br/>typecheck · lint · Jest<br/>expo-doctor · release doctor"]
  PR --> PV["Preview<br/>EAS Update branch pr-N<br/>QR code comment"]
  CI --> M["main"]
  M --> B["npm run version:bump<br/>npm run release-notes -- --write"]
  B --> T["git tag v1.5.0"]
  T --> G["Release gate<br/>tag = package.json<br/>tests · release doctor"]
  G --> E["eas build --auto-submit"]
  E --> TF["TestFlight"]
  E --> PI["Play internal track<br/>draft"]
  TF & PI --> H["Promote to production<br/>by a person"]
  M -.-> HF["Hotfix workflow<br/>eas update, 10% rollout"]
```

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` | every pull request and push to main | Typecheck, lint, Jest, `expo-doctor`, then the release doctor with findings shown as annotations on the PR. |
| `preview.yml` | pull request from this repo | Publishes the PR to EAS Update branch `pr-<number>` and comments a QR code to open it in a development build. |
| `release.yml` | tag `v*.*.*`, or by hand | Checks the tag matches `package.json`, runs tests and the doctor, then builds both platforms on EAS and submits each build when it finishes. |
| `hotfix.yml` | by hand | Publishes a JavaScript fix to the production channel at 10, 50 or 100 percent. |

## The release doctor

`npm run doctor` reads the app config after plugins have run (`expo config --type introspect`), `eas.json`, the store listings and the privacy manifests of every native module that will be linked. Then it reports anything that would get an upload rejected or a review bounced. Every rule is a pure function with its own tests.

Here it is run against a deliberately broken copy of this project (some fix lines and the two notes trimmed):

```text
ERROR  Android  targetSdkVersion is 35. Google Play rejects new apps and updates below API 36.
                  Raise android.targetSdkVersion in the expo-build-properties plugin to 36.
ERROR  iOS      Bundle ID "com.example.shipshape" is still a placeholder.
                  Replace it before the first upload. It cannot be changed after release.
WARN   Android  READ_MEDIA_IMAGES needs the "Photo and video permissions" declaration in Play Console, with a video if Play asks for one.
WARN   iOS      ITSAppUsesNonExemptEncryption is not declared, so App Store Connect asks the export compliance question on every build and TestFlight waits for an answer.
WARN   iOS      NSPrivacyAccessedAPICategoryDiskSpace with reason 85F4.1, E174.1 is used by expo-file-system but not declared in ios.privacyManifests.
                  Add it to ios.privacyManifests.NSPrivacyAccessedAPITypes, or Apple may email ITMS-91053 after upload.
WARN   iOS      NSCameraUsageDescription reads "Allow $(PRODUCT_NAME) to access your camera". App Review rejects purpose strings that do not explain why access is needed (guideline 5.1.1).

2 problems would block the upload. 4 warnings.
```

What it checks:

| Area | Rules |
| --- | --- |
| Identity | Bundle ID and package present, valid for each store, not a `com.example` placeholder in production. |
| Versions | Plain `MAJOR.MINOR.PATCH`, never lower than the last `v*` tag. Build numbers either managed by EAS (`appVersionSource: remote`) or set locally, not both. |
| eas.json | A store profile with `autoIncrement` and a channel, no APK for Play, a submit profile with `ascAppId` so CI never stops to ask, a known Play track, and a warning before a 100% production rollout. |
| iOS purpose strings | Every plugin that needs one has it (ITMS-90683 otherwise), none are empty, and the generic "Allow $(PRODUCT_NAME) to access your camera" default is flagged. |
| Export compliance | `ITSAppUsesNonExemptEncryption` answered once in config instead of on every build. |
| Privacy manifest | Required-reason APIs declared by linked native modules, including transitive ones such as `expo-file-system`, are repeated in the app's own manifest. Expo recommends this because Apple does not reliably read manifests inside static CocoaPods. |
| Android | Target API 36 or higher. Permissions that need a Play Console declaration (photos and videos, background location, foreground service types, exact alarms, all files access and others) are grouped by the form you will fill in. |
| Updates | With `expo-updates`, a runtime version policy and an update URL are set, so an update never lands on a binary it cannot run on. |
| Store listings | App Store name, subtitle, promotional text, description and release notes, plus the 100 character keyword field counted as a whole. Play title, short and full description, and 500 characters of release notes. A privacy policy URL, review contact details and a demo account when review needs one. |

Flags: `--profile <name>` (default `production`), `--github` for annotations, `--strict` to fail on warnings too.

## Versions and release notes

`package.json` holds the marketing version and `app.config.ts` reads it, so there is one place to change it. Build numbers are assigned by EAS on every store build (`cli.appVersionSource: remote` with `autoIncrement`), which removes the "build 57 already exists" failure entirely.

```bash
npm run version:bump -- minor          # 1.4.0 -> 1.5.0
npm run release-notes -- --write       # from feat/fix/perf commits since the last tag
git commit -am "Release 1.5.0" && git tag v1.5.0 && git push --follow-tags
```

Release notes come from Conventional Commit subjects. Only `feat`, `fix` and `perf` reach users, scopes and PR numbers are stripped, duplicates are dropped, and the Play copy is cut at a line boundary to fit 500 characters. They are written to `store.config.json` (EAS Metadata, App Store) and to `fastlane/metadata/android/en-US/changelogs/default.txt` (the fastlane supply layout for Play).

## Store listings in git

The App Store listing lives in `store.config.json` and is pushed with `eas metadata:push`. EAS Metadata only covers the App Store, so the Play listing lives in `fastlane/metadata/android/<locale>/` in the layout `fastlane supply` reads. Both are checked by the doctor on every pull request, so a 31 character subtitle fails in review of the code and not in App Store Connect.

## Hotfixes

`runtimeVersion` uses the fingerprint policy: any change to native code or config produces a new runtime, and EAS Update only serves an update to binaries with the same runtime. So the hotfix workflow can never push JavaScript onto a binary that lacks the native code it needs. Rollouts start at 10%. Only one rollout can be in progress per branch and runtime, so it has to be finished with `eas update:edit` or reverted with `eas update:revert-update-rollout` before the next hotfix.

## Setup

1. `npm install`, then `eas init` (replaces the sample project ID in `app.config.ts`).
2. Replace the sample identifiers: `ios.bundleIdentifier` and `android.package` in `app.config.ts`, `ascAppId` and `appleTeamId` in `eas.json`.
3. Upload store credentials once with `eas credentials`: an App Store Connect API key, and a Google service account with release access. Nothing secret is stored in the repository.
4. Add an `EXPO_TOKEN` secret to GitHub (an Expo robot token).
5. For a new personal Google Play account, production stays locked until a closed test has had at least 12 opted-in testers for 14 days in a row. The `closed-testing` submit profile targets Play's `alpha` track for that.

## Tests

```bash
npm run check    # typecheck, lint, Jest, release doctor
```

57 Jest tests: every doctor rule against a known-good fixture with one thing broken, the output formats, version and release note tools, and the build screen with React Native Testing Library.

## Layout

```
.github/workflows/   ci, preview, release, hotfix
tools/
  release-doctor/    checks/ (pure rules), collect.ts (reads the project), cli.ts
  release/           semver, version bump, release notes
src/                 the Shipshape screen and its update checker
app.config.ts        identifiers, version from package.json, privacy manifest, runtime policy
eas.json             development, preview and production builds, production and closed-testing submits
store.config.json    App Store listing (EAS Metadata)
fastlane/metadata/   Google Play listing
```

## License

MIT

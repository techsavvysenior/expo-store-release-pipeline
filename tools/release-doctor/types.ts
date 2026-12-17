/**
 * Inputs and outputs of the release doctor.
 *
 * Every check is a pure function of `DoctorInput`, so each rule is tested
 * with a small fixture and the CLI is the only part that touches the disk.
 */

export type Severity = 'error' | 'warning' | 'info';
export type Platform = 'ios' | 'android' | 'both';

export interface Finding {
  id: string;
  severity: Severity;
  platform: Platform;
  message: string;
  /** What to change, in one sentence. */
  fix?: string;
  /** File the finding points at, for CI annotations. */
  file?: string;
}

export interface AccessedApi {
  type: string;
  reasons: string[];
}

/** The parts of `expo config --type introspect` the checks read. */
export interface AppConfig {
  name?: string;
  version?: string;
  runtimeVersion?: string | { policy: string };
  updates?: { url?: string; enabled?: boolean };
  plugins?: (string | [string, unknown])[];
  ios?: {
    bundleIdentifier?: string;
    buildNumber?: string;
    infoPlist?: Record<string, unknown>;
    privacyManifests?: {
      NSPrivacyAccessedAPITypes?: { NSPrivacyAccessedAPIType: string; NSPrivacyAccessedAPITypeReasons: string[] }[];
    };
  };
  android?: {
    package?: string;
    versionCode?: number;
    permissions?: string[];
    blockedPermissions?: string[];
  };
}

export interface EasJson {
  cli?: { appVersionSource?: 'local' | 'remote' };
  build?: Record<
    string,
    {
      distribution?: string;
      autoIncrement?: boolean | string;
      channel?: string;
      extends?: string;
      android?: { buildType?: string };
    }
  >;
  submit?: Record<
    string,
    {
      ios?: { ascAppId?: string; appleTeamId?: string; ascApiKeyPath?: string; ascApiKeyId?: string };
      android?: { serviceAccountKeyPath?: string; track?: string; releaseStatus?: string };
    }
  >;
}

export interface AppleListing {
  title?: string;
  subtitle?: string;
  description?: string;
  keywords?: string[];
  releaseNotes?: string;
  promoText?: string;
  privacyPolicyUrl?: string;
  supportUrl?: string;
}

export interface StoreInput {
  /** EAS Metadata store.config.json, apple.info by locale. */
  apple: Record<string, AppleListing> | null;
  appleReview: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    demoRequired?: boolean;
    demoUsername?: string;
  } | null;
  /** fastlane supply layout: fastlane/metadata/android/<locale>/*.txt */
  play: Record<
    string,
    { title?: string; shortDescription?: string; fullDescription?: string; changelog?: string }
  > | null;
}

export interface DoctorInput {
  config: AppConfig;
  eas: EasJson | null;
  /** Required-reason APIs declared by native dependencies in their own PrivacyInfo.xcprivacy. */
  dependencyManifests: { packageName: string; accessed: AccessedApi[] }[];
  store: StoreInput;
  /** Android targetSdkVersion from expo-build-properties, or the SDK default. */
  androidTargetSdk: number | null;
  /** Marketing version of the last release tag, if any. */
  previousVersion: string | null;
  installedPackages: string[];
  profile: string;
}

export type Check = (input: DoctorInput) => Finding[];

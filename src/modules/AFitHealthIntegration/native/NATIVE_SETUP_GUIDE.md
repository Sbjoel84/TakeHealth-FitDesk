# Wellness_OS — Native Mobile Setup Guide (Capacitor + HealthKit + Health Connect)

This guide enables native **iOS Apple HealthKit** and **Android Health Connect** reads for the isolated `AFitHealthIntegration` module **without modifying the existing Wellness_OS Vite web build or deployment**.

---

## 1. Incremental Capacitor Installation (Only When Packaging Native Mobile Apps)

```bash
npm install @capacitor/core @capgo/capacitor-health
npm install -D @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "Wellness_OS" "com.takehealth.wellnessos" --web-dir dist
```

Add `capacitor.config.ts` at the project root (does not affect `npm run build` or port `3000`):

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.takehealth.wellnessos',
  appName: 'Wellness_OS',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
```

Build the existing web bundle and sync into native shells:

```bash
npm run build
npx cap add ios
npx cap add android
npx cap sync
```

---

## 2. iOS Apple HealthKit Configuration (`ios/App/App/Info.plist`)

1. Open the Xcode project (`npx cap open ios`).
2. Under **Target → Signing & Capabilities**, click **+ Capability** and add **HealthKit** (enable **Background Delivery** only if you plan to use background sync).
3. Add the required usage description to `ios/App/App/Info.plist`:

```xml
<key>NSHealthShareUsageDescription</key>
<string>Wellness_OS reads authorized body composition measurements synced from your AFit Smart Scale via Apple Health to display your personal health record.</string>
```

*(Note: Wellness_OS requests read-only permissions; `NSHealthUpdateUsageDescription` is not required unless write-back is enabled later.)*

### iOS Hardware Verification Checklist (AFit Health)
- Pair AFit Smart Scale in **AFit Health** on iPhone.
- Open **AFit Health → Me → Sync health report** and enable **Apple Health**.
- Verify write permissions under **iPhone Settings → Health → Data Access & Devices → AFit Health**.
- Take one weigh-in and inspect **Apple Health → Browse → Body Measurements → Show All Data** to confirm which metrics AFit wrote.

---

## 3. Android Health Connect Configuration (`android/app/src/main/AndroidManifest.xml`)

1. Declare **read-only** Health Connect permissions inside `<manifest>`:

```xml
<uses-permission android:name="android.permission.health.READ_WEIGHT" />
<uses-permission android:name="android.permission.health.READ_BODY_FAT" />
<uses-permission android:name="android.permission.health.READ_LEAN_BODY_MASS" />
<uses-permission android:name="android.permission.health.READ_BONE_MASS" />
<uses-permission android:name="android.permission.health.READ_BODY_WATER_MASS" />
<uses-permission android:name="android.permission.health.READ_BASAL_METABOLIC_RATE" />
```

*(Optional — requires Google Play approval: `<uses-permission android:name="android.permission.health.READ_HEALTH_DATA_HISTORY" />` for >30 days historical reads, and `<uses-permission android:name="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND" />` for background sync.)*

2. Add the Health Connect package query inside `<manifest>`:

```xml
<queries>
  <package android:name="com.google.android.apps.healthdata" />
</queries>
```

3. Add the Health Connect rationale intent filter to your main `<activity>`:

```xml
<intent-filter>
  <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
</intent-filter>
```

### Android Compatibility Verification Checklist (CRITICAL)
Before relying on Android Health Connect in production:
- Install **AFit Health** and **Health Connect** on a physical Android test device.
- Check **Android Settings → Health Connect → App permissions → AFit Health**.
- Confirm whether your AFit build writes Weight, Body Fat, Lean Mass, Bone Mass, Body Water, and BMR.
- If AFit does not reliably export to Health Connect on a user's Android device, direct them to the built-in **AFit Export Upload Fallback (CSV / JSON)**.

---

## 4. Direct Vendor SDK Option
For an official Bluetooth SDK or developer API from the AFit Health publisher, contact **Shenzhen Elink Things** at `app@elinkthings.com`. Do not reverse-engineer private BLE protocols or undocumented APIs.

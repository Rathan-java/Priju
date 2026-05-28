# Priju Fancy — mobile app (Flutter)

Cross-platform app for browsing new arrivals and uploading products from the
shop owner's phone. Talks to the same backend the web frontend uses.

## What's inside

```
mobile/
├── pubspec.yaml
├── analysis_options.yaml
├── lib/
│   ├── main.dart                       App entry + Material 3 theme
│   ├── config.dart                     API base URL (override with --dart-define)
│   ├── models/product.dart
│   ├── api/
│   │   ├── api_client.dart             list / upload-url / create / delete
│   │   └── token_store.dart            secure storage for ADMIN_TOKEN
│   ├── widgets/product_card.dart
│   └── screens/
│       ├── home_screen.dart            Grid of latest products (customers)
│       ├── product_detail_screen.dart  Full image + description
│       ├── admin_login_screen.dart     Token entry + auto-resume
│       └── admin_screen.dart           Camera/gallery upload + manage list
```

State management is plain `setState` + `FutureBuilder` — matches the "simple
over scalable" constraint. No Provider/Riverpod/Bloc.

## First-time setup

You need Flutter 3.19+ and the Android toolchain (or Xcode for iOS).

```bash
cd mobile

# Generate the platform folders (android/, ios/, web/, etc.).
# This won't touch lib/ or pubspec.yaml since they already exist.
flutter create . --org com.priju.fancy --project-name priju_fancy

# Pull packages
flutter pub get
```

### Android permissions

After `flutter create .`, open `android/app/src/main/AndroidManifest.xml` and
add inside `<manifest>`:

```xml
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.CAMERA"/>
```

`image_picker` handles its own gallery permission flow on modern Android.

### iOS permissions

Open `ios/Runner/Info.plist` and add:

```xml
<key>NSCameraUsageDescription</key>
<string>Used to photograph products for the shop.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>Used to pick product images from your library.</string>
```

## Running on a device

Plug in an Android phone (USB debugging on) **or** connect via wireless ADB,
then point the app at your live API:

```bash
flutter run --dart-define=API_BASE_URL=https://api.prijufancy.example.com
```

For local-only backend testing on the same Wi-Fi (no HTTPS), use your dev
machine's LAN IP and add `usesCleartextTraffic="true"` to the
`<application>` tag in `AndroidManifest.xml`. Ship-quality builds must use
HTTPS.

## Building a release APK (Android)

```bash
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.prijufancy.example.com
# output: build/app/outputs/flutter-apk/app-release.apk
```

Sideload steps for the shop owner's Android phone:

1. Send the `.apk` (email, Drive, USB).
2. Open Settings → Apps → Special access → **Install unknown apps** → enable
   for the app you're opening the APK from (e.g. Files, Drive).
3. Tap the APK to install.

For signed release builds destined for Play Store later, follow the standard
Flutter guide: https://docs.flutter.dev/deployment/android#signing-the-app

## iOS distribution

There's no free public-distribution path for iOS:

- **Personal**: `flutter run` from a Mac with Xcode against your own iPhone
  using a free Apple ID — works but the cert expires every 7 days.
- **Public** (TestFlight or App Store): requires the **Apple Developer
  Program ($99/year)**.

If iOS distribution becomes a need, set up an EAS-equivalent in
`ios/fastlane/` or use Codemagic's free CI tier.

## Admin token flow

1. Tap the lock icon on the home screen.
2. Paste the same `ADMIN_TOKEN` that the backend `.env` uses.
3. The token is stored via `flutter_secure_storage` (Android EncryptedSharedPreferences;
   iOS Keychain).
4. Subsequent app opens take you straight to the admin screen until you
   sign out.

The app verifies the token by calling `POST /api/products/upload-url` with a
throwaway filename — if the server returns 200 the token is valid.

## Notes / caveats

- Image uploads bypass the API. The app gets a 15-min PAR URL from the
  backend, `PUT`s the file bytes directly to OCI Object Storage, then tells
  the API about the metadata.
- The pull-to-refresh on the home grid hits `GET /api/products` (no cache).
  If your VM gets reclaimed by Oracle, the home screen will show an error
  with a retry button.
- The 50-product rolling-queue rule is enforced server-side, not in the app.

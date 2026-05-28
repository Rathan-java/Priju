// Compile-time config. Override at build/run time with --dart-define:
//   flutter run --dart-define=API_BASE_URL=https://api.prijufancy.example.com
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.prijufancy.example.com',
  );
}

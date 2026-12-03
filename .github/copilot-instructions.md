- [x] Verify that the copilot-instructions.md file in the .github directory is created.
- [x] Clarify Project Requirements
- [x] Scaffold the Project — Expo SDK 58 dependencies installed; manual scaffold preserved setup records.
- [x] Customize the Project — offline repositories, screens, forms, charts and shared month selection.
- [x] Install Required Extensions — none required.
- [x] Compile the Project — TypeScript, 28 tests and Android/iOS Metro exports passed.
- [x] Create and Run Task — validation build task completed successfully.
- [ ] Launch the Project — only on user confirmation.
- [x] Ensure Documentation is Complete — installation, privacy and device test checklist in README.

## Project constraints
- Expo Router, React Native, TypeScript. Android/iOS app plus user-authorized localhost browser preview.
- All financial data stays in expo-sqlite on device or in local browser storage for preview. No backend, cloud, accounts, API calls, sync or remote assets.
- Browser preview must stay localhost/offline, use fictitious TEST records for verification, and preserve native behavior. Clearing site data removes preview records; browser storage is separate from phone storage.
- SQL belongs in repositories, never screens. Parameterize values.
- Preserve foreign keys, protected default categories, positive amounts and valid date/month keys.
- Verify with TypeScript, tests and native Metro export.
- Node 24 is required for the test suite's native SQLite adapter.
- Physical-device tests remain manual; Metro export is not an APK/IPA build.
- Current npm audit reports a moderate transitive minimatch advisory through Expo fingerprint. Do not force-downgrade Expo to resolve it.
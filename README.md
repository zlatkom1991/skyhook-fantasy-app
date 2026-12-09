# SkyHook Fantasy app

The iOS and Android app for SkyHook Fantasy, built with Expo (SDK 58) and
Expo Router. It talks to the same Laravel API as the site
(`skyhook-fantasy-api`), signed in with a Sanctum token. The plan is in
`docs/PLAN.md` of the API and web repos ("Mobilna aplikacija").

## Run locally

With the API running on `localhost:8090`:

```
npm install
npx expo start --port 8083
```

Press `i` for the iOS simulator (use iOS 18 or later). A phone or the
Android emulator needs `EXPO_PUBLIC_API_URL`, for example
`http://10.0.2.2:8090/api`.

## Copy

Shared copy comes from `skyhook-fantasy-web/messages`. Run `npm run messages`
after it changes. The app's own copy is in `messages/`.

## Checks

```
npm run typecheck
npx expo lint
npx expo-doctor
```

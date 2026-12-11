// The API the app talks to. Locally the iOS simulator reaches the Mac's
// localhost; a phone or the Android emulator needs EXPO_PUBLIC_API_URL
// (e.g. http://192.168.1.20:8090/api or http://10.0.2.2:8090/api).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8090/api';

// The API's origin, for the routes outside /api (the OAuth sign-in).
export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// The site, for what the app doesn't show itself (a notification's way on
// to the Cup, a mini league, the wallet).
export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? 'http://localhost:3210';

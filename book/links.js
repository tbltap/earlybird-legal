// App download links, set in one place for every page.
// app-store-live-01 (owner 8 Dec 2026): the iPhone app is on the App Store; appstore is the link, testflight kept as an alias for
// older pages and the puck page. android = empty until Google Play is live; the badge hides.
// waitlist-only-01 (owner 17 Dec 2026): the store link is off; both open the Coming soon page (waitlist-off-01). Store page: apps.apple.com/app/ + eat-early-bird/ + id6837489878
// guest-paths-01 (owner 25 Dec 2026, "i like all of them build then get live"): both open the App Store, the same link as About › For guests
window.EB_LINKS = { appstore: "https://apps.apple.com/app/eat-early-bird/id6837489878", testflight: "https://apps.apple.com/app/eat-early-bird/id6837489878", android: "" };

// Features that need a server change not yet on live (GO-LIVE.md). Turn on after the migration is applied there.
// emailChange: migration 0402 (api.email_change_*), live since 29 Nov 2026 (owner yes, email-change-02). Off: the "Change my email" button is hidden.
// membership: the Venuu Club page (#/membership). ON since 30 Nov 2026 (coordinator: Venuu Club on live Stripe 10:28,
// web prices from the server (eb-club: $24.99 a month, $107.88 a year; the app's Apple prices differ and are never shown here)). A purchase charges a real card: no test buys on live.
// (0368's credit conversion is still held; the page doesn't use it.) Off: #/membership shows "Page not found".
// billing: the restaurant Billing tab. On since the `billing` edge function went live (29 Nov 2026). Off: no tab,
// no link to it; the price still shows before agreeing (terms step, listing card, /h sign-off).
// messages: restaurant messages (0438, live 30 Nov 2026 01:28): /biz "Message your guests" + Guest chats, and the two Join
// boxes on the table puck page ("Get messages" ticked, texts unticked). Off: none of it shows.
// passkeys: "Sign in with Face ID" and the "Keep your account safe" step (account-safe-01). Off until checked on a real
// device against live (local passkeys are off). Off: no button, no step; sign-in works as before.
window.EB_FEATURES = Object.assign({ ending: false, guided: false, emailChange: true, membership: true, billing: true, messages: true, passkeys: false, retention: true, weekCard: true }, window.EB_FEATURES || {});   // weekCard: weekcard01, the restaurant's "Last week" card on Today

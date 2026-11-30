// App download links, set in one place for every page (owner: badges link to the beta until the stores are live).
// The PM swaps these placeholders for the real TestFlight and Android testers links. Not config.js: that stays a copy of live.
// 29 Nov (coordinator via venuu-menu): testflight = Early Bird's existing public beta link (counts the click, then opens
// https://testflight.apple.com/join/YBDjS7rX). android = empty until the owner opens a public test track; the badge hides.
window.EB_LINKS = { testflight: "https://xopcdblqmmrvyocqomqz.supabase.co/functions/v1/beta-join", android: "" };

// Features that need a server change not yet on live (GO-LIVE.md). Turn on after the migration is applied there.
// emailChange: migration 0402 (api.email_change_*), live since 29 Nov 2026 (owner yes, email-change-02). Off: the "Change my email" button is hidden.
// membership: the Venuu Club page (#/membership). Live has no such page today and Venuu Club isn't for sale (owner rule); its
// credit box needs 0368 (held). Off: #/membership shows "Page not found", like any unknown address.
// billing: the restaurant Billing tab. On since the `billing` edge function went live (29 Nov 2026). Off: no tab,
// no link to it; the price still shows before agreeing (terms step, listing card, /h sign-off).
window.EB_FEATURES = Object.assign({ emailChange: true, membership: false, billing: true }, window.EB_FEATURES || {});

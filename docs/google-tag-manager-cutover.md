# 1Muslim Google Tag Manager cutover

Container: `GTM-5TSQ8DGT`. Previous direct GA4 measurement ID: `G-DSLVB0HSGV`.

The root layout now has a single consent-gated GTM loader rather than the previous unconditional gtag script. The site pushes one custom event, `one_muslim_page_view`, for an exact allowlist of clean public page URLs. There is no app-side event containing a chat message, prompt, voice recording, religious activity, profile identifier, payment detail, query string, or full referrer. No GTM request is made before adult session opt-in. Ads storage, ad user data and personalized ads are denied. The preference is available in Privacy and Settings; public informational pages display a compact optional choice. The main Iris Gate is unchanged.

## Required GTM-side configuration before production

1. In Google Tag Manager, open the named container and review all existing tags. Do not enable advertising, remarketing, Google Signals, session replay, custom HTML tags, or automatic DOM/URL/form/search capture. Restrict publishing permissions to authorized operators.
2. Create or select a **Google tag** with the intended GA4 measurement ID. To preserve the existing property's reporting, use the previous ID listed above if it is the desired destination. Set `send_page_view=false`, `allow_google_signals=false`, and `allow_ad_personalization_signals=false`. Require analytics consent. Do not add a second Google tag for the same destination.
3. Create a Custom Event trigger for `one_muslim_page_view` and a GA4 Event tag named `page_view`. Set `page_location`, `page_title`, and `page_referrer` from the corresponding Data Layer Variables. Require analytics consent. Do not use the raw Page URL, Page Path, Referrer, User ID, or click text variables.
4. In the GA4 web data stream, disable Enhanced Measurement features (including history-based page views and site search); disable Google Signals and ad personalization. Review all other destinations, automatic events, retention and data-sharing settings.
5. Preview the container in Tag Assistant; confirm a declined or unknown consent state produces no load on a fresh page, an adult opt-in on a clean public page loads the container only once, exactly one sanitized page-view event is forwarded, and no private routes or query strings are forwarded. Test revocation, Global Privacy Control, browser navigation and shared-device scenarios. Publish only after this review and verify GA4 Realtime/DebugView.

Consent state is updated on route changes. A third-party script loaded into an SPA cannot be unloaded merely by removing its script element, and a container can execute code configured in its own workspace. Consequently site-side restrictions alone do not guarantee that a misconfigured container cannot access browser data. A trusted, reviewed, analytics-only container with the restrictions above is a release requirement; otherwise leave the draft unmerged. Do not enable on children's flows. An adult self-attestation is not verified age and is not a substitute for any required child-privacy assessment.

Official consent documentation: https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic

# ThinkAttic website

Official informational website source for ThinkAttic, an independent Windows development preview by Devansh Dubey. Only reviewed static public website assets are stored here. App source and authentication configuration are separate and private.


## Optional website account activation

The marketing site and sample workspace work without any authentication. The separate account page is disabled by default. To activate only after provider-side configuration and account identity QA:

1. Register or verify a **Web application** OAuth client in Google Cloud / Auth Platform, using the exact authorized JavaScript origin `https://devanshd07o.github.io`. GIS popup/One Tap uses the credential callback, not an OAuth token URL redirect. Verify the OAuth brand and allowed audience before opening access. Do not add extra Google permissions; website sign-in uses basic identity only.
2. Configure the existing ThinkAttic Supabase project's Google provider to accept the website OAuth client ID as an allowed audience while preserving the app's existing client configuration. Keep nonce verification enabled.
3. Set `googleClientId`, exact HTTPS `supabaseOrigin` and `publicKey` in `account-config.js`. Use the project's public publishable key or legacy anon key, never a Google client secret, Supabase secret/service-role key, or user token. Keep the exact allowed origin. Set `enabled: true` only once provider settings are confirmed. If possible narrow the account page CSP's Supabase connection rule to that exact project origin.
4. Verify one consented sign-in against the existing ThinkAttic account identity and local-scope sign-out. Favor separate test accounts during rollout. This preview does not issue any table/storage requests. No local workspace, Vault, Drive, or hosted team-content access is implemented by the website account page.

The account page uses Google's officially hosted GIS client (Google requires that client to be loaded from its service), and the documented Supabase Auth token exchange without bundling a third-party SDK. A fresh random raw nonce is hashed for Google and submitted raw to Supabase for server verification. The browser only retains the short-lived access token in memory to support this page's sign-out, discards refresh/provider tokens, and does not persist credentials. See [Google Identity Services reference](https://developers.google.com/identity/gsi/web/reference/js-reference) and [Supabase Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

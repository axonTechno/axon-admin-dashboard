# AXON Analytics Dashboard

A standalone, mobile-friendly analytics dashboard for AXON. It is intentionally separate from the AXON chat frontend and contains analytics views only.

## Dashboard sections
- Active users (last 5 minutes)
- Today's unique visitors (Asia/Kolkata)
- All-time unique visitors
- Total registered accounts
- Daily visitors/accounts growth
- Registered account email list
- Users by country
- Traffic sources

## Backend dependency
The interface expects these endpoints on the AXON Worker:
- `POST /admin/auth/otp` with `{ "email": "..." }`
- `POST /admin/auth/verify` with `{ "email": "...", "code": "..." }`, returning `{ "access_token": "..." }`
- `GET /admin/analytics/overview`, returning `active_users_5m`, `today_users`, `all_time_users`, `total_accounts`, `growth[]`, `countries[]`, and `sources[]`
- `GET /admin/analytics/accounts?page=0&limit=25`, returning `accounts[]` and `total`

**Important:** The dashboard frontend does not implement these backend endpoints or collect analytics events. Until server-side admin authentication, visitor tracking, attribution, and daily history are implemented and deployed, live data will not be available. Do not expose admin secrets in this frontend. The Worker must enforce a server-side admin allowlist and issue admin-scoped tokens.

## Privacy expectations
Use a pseudonymous visitor identifier, approximate country from Cloudflare request metadata, and referrer/UTM attribution. Avoid GPS and device fingerprinting. Display a clear privacy notice wherever visitor tracking is enabled.

## GitHub Pages
Enable Pages in repository Settings → Pages → Deploy from a branch → `main` → `/(root)`. The site will then be available at the repository's GitHub Pages URL.

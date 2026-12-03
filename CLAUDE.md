# Integrated Self

Expo (SDK 58) + TypeScript strict + Expo Router. iOS first; Android must keep building but is not polished.

## Sources of truth

- `docs/spec.md` is the source of truth for every scoring rule and number. Never invent or tweak a threshold, cap, weight or formula; if the spec is silent, ask.
- `docs/mockups/*.png` are the source of truth for layout and copy. Build each screen from its mockup.
- Never invent copy. Every user-facing string must come from a mockup or the spec. If a string is missing, ask.

## UI rules

- Every tap target is at least 44pt (`minTapTarget` in `src/theme.ts`).
- Text contrast is at least 4.5:1 against its background.
- No em dashes in UI copy.
- Use tokens from `src/theme.ts`; do not hard-code colours or fonts. Headings use Source Serif 4, body uses Inter.

## Layout

- `app/` routes (Expo Router). `(onboarding)`, `(tabs)` (today, wheel, reflect, progress), and root modals: experiment, log-try, reset, check-in, test, settings.
- `src/theme.ts` design tokens. `src/components/` shared components.
- `ios/` and `android/` are generated (CNG). Configure native behaviour through `app.json` and config plugins, never by hand.

## Commands

- `npx expo install <pkg>` to add packages (picks SDK-compatible versions).
- `npm run typecheck` before calling anything done.
- `npm start` runs Metro for the development build.
- `npm run build:dev:ios` builds the development client with EAS.
- Content: `content/schema.md` is the file format. `npm run content:validate` checks `content/final/`; `npm run content:import -- --confirm-import` validates, imports, then removes the sample content.

## Backend (Supabase)

- Schema and RLS live in `supabase/migrations`; push with `supabase db push --remote`. Never edit the remote schema by hand.
- Clients use only the publishable key (`.env`). The secret key lives in `supabase/.env.local` and Edge Functions only. Never import it into app code.
- Edge Functions: apple-exchange, delete-account, export-data, peer-submit. Deploy with `supabase functions deploy <name> --use-api --no-verify-jwt` (each function checks the caller itself).
- After any migration: `npm run db:types`, then `npm run test:rls` must pass.

## Scoring engine

- `src/engine/` is pure TypeScript (no I/O except `loadConfig`, which takes an injected client). It is the only implementation of the spec's rules; the `score-session` Edge Function imports it directly. Never duplicate a rule elsewhere.
- Every number lives in `public.app_config` (seeded from `FALLBACK_CONFIG` in `src/engine/config.ts`; a test keeps them identical). Change numbers on the server, not in code.
- Imports inside `src/engine` use explicit `.ts` extensions so Deno can bundle them.
- `npm test` (Vitest) must pass; after backend changes also `npm run test:rls` and `npm run test:e2e`.

## Crash reports and usage data

- `src/telemetry/`: Sentry (`crash.ts`, always on, every event cleaned by `scrub.ts`) and PostHog (`analytics.ts`, off until "Share anonymous usage data" is turned on). Rules in docs/spec.md "Privacy: crash reports and usage data".
- Send usage data only with `track()` and an event from `AnalyticsEvents`; properties are fixed values, never text a person wrote. Never call Sentry or PostHog directly elsewhere.
- Public values live in `app.json` (`extra.sentryDsn`, `extra.posthogKey`, `extra.posthogHost`, and the Sentry plugin's `organization`). `SENTRY_AUTH_TOKEN` is an EAS secret, used only for the source map upload during builds.
- Local native builds (xcodebuild, `expo run:ios`) have no auth token: set `SENTRY_DISABLE_AUTO_UPLOAD=true`.

## Release

- `eas.json` production: `environment: production`, remote build numbers with auto-increment. EAS cloud builds do not get `.env`: the `EXPO_PUBLIC_` values live in the EAS production environment (`eas env:list --environment production`); when `.env` changes, update them there too.
- App Review demo accounts: demo+review@ and demo2+review@integratedself.app, seeded with `npm run seed:demo -- --confirm-demo`; passwords in `supabase/.env.local`. Only these two emails get a password field (`src/auth/review.ts`).
- Dev-only screens (`app/dev/`) must redirect away unless `__DEV__`.

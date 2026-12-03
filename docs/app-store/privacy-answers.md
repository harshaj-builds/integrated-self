# App Store Connect: App Privacy answers (draft)

Draft, Dec 2, 2026. Built from docs/spec.md "Third parties", "Inputs and data model" and "Privacy: crash reports and usage data". Enter these in App Store Connect > App Privacy at submission (Step 9). Keep them in step with privacy.html and with `ios.privacyManifests` in app.json, which declares the same collected types.

Apple counts data as "collected" when it leaves the phone and is kept longer than needed to handle the request in real time, including data collected by third-party SDKs. Data collected only when a person opts in (usage data, AI reads) still counts.

## Opening questions

- Do you or your third-party partners collect data from this app? **Yes**
- Privacy Policy URL: **https://integratedself.app/privacy.html**
- Tracking (used to track across other companies' apps or websites, or shared with data brokers): **No, for every type below**. No ATT prompt is needed

## Data types

| Apple category | Data type | Collected | Linked to user | Tracking | Purposes | What it is |
| --- | --- | --- | --- | --- | --- | --- |
| Contact Info | Name | Yes | Yes | No | App Functionality | The name the app calls you; name from Apple or Google sign-in |
| Contact Info | Email Address | Yes | Yes | No | App Functionality | Sign-in email (Apple may give a relay address) |
| Contact Info | Phone Number | No | | | | |
| Contact Info | Physical Address | No | | | | |
| Contact Info | Other User Contact Info | No | | | | See note 1 |
| Health & Fitness | Health | No | | | | See note 2 |
| Health & Fitness | Fitness | No | | | | |
| Financial Info | Payment Info, Credit Info, Other Financial Info | No | | | | App is free, no purchases |
| Location | Precise Location | No | | | | |
| Location | Coarse Location | No | | | | Time zone only; GeoIP off in PostHog. See note 3 |
| Sensitive Info | Sensitive Info | No | | | | See note 2 |
| Contacts | Contacts | No | | | | |
| User Content | Emails or Text Messages | No | | | | |
| User Content | Photos or Videos | No | | | | |
| User Content | Audio Data | No | | | | |
| User Content | Gameplay Content | No | | | | |
| User Content | Customer Support | Yes | Yes | No | App Functionality | Feedback email opened from the app (Settings, long press on the version line): the message, the sender's email address, app version, build, device model and iOS version |
| User Content | Other User Content | Yes | Yes | No | App Functionality | Type and answers (finder, baseline, tests, check-ins), tries and notes, reset answers, saved moments and AI reads, fit answers, invites (invitee first name, relationship) and peer answers |
| Browsing History | Browsing History | No | | | | |
| Search History | Search History | No | | | | |
| Identifiers | User ID | Yes | Yes | No | App Functionality, Analytics | Internal random user id (Supabase), also sent to Sentry and, if opted in, PostHog |
| Identifiers | Device ID | No | | | | No IDFA or IDFV used by our code. See note 4 |
| Purchases | Purchase History | No | | | | |
| Usage Data | Product Interaction | Yes | Yes | No | Analytics | The 11 opt-in PostHog events (off by default) |
| Usage Data | Advertising Data | No | | | | |
| Usage Data | Other Usage Data | No | | | | |
| Diagnostics | Crash Data | Yes | Yes | No | App Functionality | Sentry crash and error reports, with the internal user id |
| Diagnostics | Performance Data | No | | | | Sentry tracing is off |
| Diagnostics | Other Diagnostic Data | Yes | Yes | No | App Functionality | App version and build, device model, OS and version in Sentry reports |
| Surroundings | Environment Scanning | No | | | | |
| Body | Hands, Head | No | | | | |
| Other Data | Other Data Types | No | | | | |

Resulting label on the App Store: **Data Linked to You**: Contact Info, User Content, Identifiers, Usage Data, Diagnostics. **Data Used to Track You**: none. **Data Not Linked to You**: none.

## Notes and judgement calls (check with the lawyer)

1. **Invitee first name.** The person types an invitee's first name. Apple's "Other User Contact Info" means contact details for the user; a first name with no contact details is filed under Other User Content here
2. **Health and Sensitive Info.** The app is a self-reflection tool, not health data: no symptoms, conditions or medical records are asked for. Moments are free text, so a person could write anything; that is still disclosed as Other User Content. If the lawyer reads stress resets or moments as health data, change Health to Yes, Linked, App Functionality
3. **IP addresses.** Supabase, GitHub Pages and Google Fonts see IP addresses in request logs, but nothing derives location from them and the app does not store them. Apple asks about location derived from IP only if it is collected for that use
4. **Device ID.** PostHog's analytics id and Sentry's installation id are random app-scoped ids, not device identifiers. If the lawyer prefers the conservative reading, add Device ID: Linked, Analytics (PostHog) and App Functionality (Sentry)
5. **Purposes.** Answers also pick the weekly focus and experiments, which could be read as Product Personalization. Adding it to Other User Content is harmless if preferred
6. **AI reads.** Moment text sent to Anthropic is Other User Content, App Functionality, not tracking. Anthropic is a service provider processing it on our behalf

## Age rating

Answer the questionnaire honestly (no violence, sexual content, gambling, etc.; no user-to-user messaging; no unrestricted web access). Then set the age rating override to **18+** to match the app's "I am 18 or older" gate.

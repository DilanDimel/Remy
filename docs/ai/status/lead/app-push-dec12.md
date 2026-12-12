# App push (Dec 12, devices thread)

Dilan approved building the whole combined proposal owners-only (Dec 12, 4:51 PM UTC). This is the app push part (proposal #14), behind the `push` switch.

- Server: `server/notify/push.ts` sends through Expo's free push service; `sendPushes` runs in the hourly sweep, 8am-10pm Central, one deadline push a day (today/tomorrow), honours deadline reminders off and "Not now". Tokens live on the workspace (`push.tokens`, server-written only). Routes: `POST/DELETE /api/push/token`, `POST /api/push/later`, owners `POST /api/push/test`. Other systems (the arbiter) call `sendPush(tokens, { title, body, url })`.
- App (native/, noted here per CLAUDE.md): `expo-notifications` added; `lib/push.ts` checks for the native module first (older builds get nothing); Home asks once beside a real deadline (no face, one face per screen); Account has the switch and an owners' test send. A tapped push opens its page.
- Needs before it reaches a real phone: a new store build (native module), and the Expo project's Apple push key (Apple Developer account) and Firebase (FCM) key for Android. Expo's API was probed: the request shape is accepted and unknown tokens come back as DeviceNotRegistered, which the server drops.

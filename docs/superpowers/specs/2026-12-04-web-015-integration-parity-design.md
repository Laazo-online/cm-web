# WEB-015 integration parity QA

The base is cm-web `dev` at `9fb8194`. The reference revisions are cm-server `origin/dev` at `fb2e261` and cm-app `origin/dev` at `b13c020`.

| Journey | Contract and native reference | Acceptance evidence |
| --- | --- | --- |
| Entry, auth and onboarding | Server `auth.routes.ts`, `onboarding.routes.ts`; native `app/(auth)/onboarding/` and `friends-onboarding/` | Public entry and support, login with a pending destination, refresh of a protected route, partial onboarding resume, existing signup/trait/Friends regression tests. |
| Dating, Friends and account | Server `matches.routes.ts`, `friend-matches.routes.ts`, `users.routes.ts`; native tabs, chat routes and You screen | Render signed-in mode lists, Dating conversation, settings and unavailable-conversation recovery. Verify access controls, private caching and existing lifecycle, history and mutation tests. |
| Explore, weekly event and activity | Server `explore.routes.ts`, `event-week.routes.ts`, and realtime events; native Explore, weekly event and layout notification handling | Navigate to the web screens, verify supported empty states and notification destinations, and retain existing contracts for pagination, event answers and activity recovery. |

Use real Next pages and route handlers with loopback HTTP and Socket.IO fixtures. Verify desktop and phone viewport behavior, keyboard navigation, and automated accessibility checks. Use the existing automated regression suite for broader state transitions and failures. Record coverage by environment and retain outstanding live service and hosting gaps in the ledger.

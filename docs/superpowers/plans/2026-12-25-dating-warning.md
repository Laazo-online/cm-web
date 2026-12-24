# Dating warning plan

1. Record validated warnings on the existing JSON socket and clear them with the session and match lifecycle.
2. Subscribe in the Dating thread. Show the app copy once history loads. Verify confirmed messages clear it and failed or pending drafts do not.
3. Test event isolation, navigation, recovery, cleanup and layout. Run typecheck, changed-file lint, tests and a production build. Record results and limitations in WEB_PARITY.md.

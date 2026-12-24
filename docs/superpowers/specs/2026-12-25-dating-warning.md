# Dating chat warning

Follow the cm-app Dating chat and the server's DeadMatchRepository. A valid JSON match:dead_warning event carries a match ID and grace period. Only that Dating thread shows the notice below its header, including an empty conversation. There is no exact expiry timestamp in this event. Never infer expiry from silence. Leave Friends and existing error, loading and ended states intact.

Keep warnings in the authenticated browser session in memory across route changes. Clear them on confirmed replies, match end or account transition. Reconcile restored history from GET /matches/:matchId/messages against the server's 48-hour inactivity rule. An event missed while disconnected cannot be reconstructed from this API.

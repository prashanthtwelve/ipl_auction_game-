# Redesign verification checkpoint

Branch: ui-redesign. Preserve data commit d0d12f1.

The production-preview timeout was reproduced across separate sandbox commands. Both /health and / returned HTTP 200 when server and request ran in the same execution context. An approved unsandboxed server on port 3102 responded to an approved unsandboxed health request and opened successfully in the in-app browser. No application-level startup change was necessary. Sandbox network isolation explains the failed separate sandbox probes.

Latest checks: 126 tests passed, zero failures; production Vite build passed. No lint script is configured. A browser screenshot of Start was inspected, but a full two-browser game and all-screen mobile/desktop checks remain outstanding. UI fidelity is not certified.

Security: the earlier signature scan covered 151 historical blobs and found no matching credentials. Reconnection now requires a separate browser proof, hashed server-side and never included in room snapshots; a regression test rejects client-ID impersonation. This proof is a local session credential, not a service API key. Deployment secrets are not required by the current game. Final source/bundle scanning remains outstanding.

Local production verification in PowerShell:

~~~powershell
npm ci
npm test
npm run build
$env:NODE_ENV='production'
$env:PORT='3000'
$env:TEST_POOL='4'
$env:FAST='1'
npm start
~~~

In another PowerShell window run Invoke-RestMethod http://localhost:3000/health. Open http://localhost:3000 in Chrome and a separate Incognito session. Create a room, follow its invite link, claim two teams, ready both, and start. Verify bids and clocks agree, pause blocks both clients, only its owner resumes, refresh restores a seat, host removal resets a leading lot, and results agree. Test guest exit and host exit in separate games. Check all screens at 390x844 and 1280x800. Unset TEST_POOL and FAST before deployment.

Render: existing free Node service configuration and Dockerfile are preserved. Use one instance because rooms are process-local. Restarts/redeployments lose all rooms; no database exists to back up or migrate. Keep Git source and player JSON as portable backups. Set private service keys only through Render Environment if integrations are added later; never use VITE_ for secrets. Inspect the live service's linked branch and Auto-Deploy setting before merging; this dashboard configuration has not been verified. Do not publicly deploy until the user approves.

Remaining: complete catalogue fidelity, final security scan, full browser multiplayer verification, Render configuration review, verified commits, push and draft PR. GitHub CLI was unavailable in this environment at this checkpoint.

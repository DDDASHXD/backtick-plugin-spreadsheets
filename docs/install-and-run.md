# Install, activate and recover

Use Backtick 0.0.3 or newer for this starter. Test on a separate instance with disposable data.

1. As an instance administrator, open **Admin settings → Plugin store**. Upload plugin.zip, supply a public HTTPS ZIP or use a GitHub repository with a release asset.
2. Check identity, source, digest, version and public mounts. Review the actual code. Acknowledge trust, install and enable. The server entry can run immediately.
3. In **Settings → Plugins**, activate personal features for yourself or workspace features as the owner. Instance features follow the administrator’s enable switch.
4. Choose replacements explicitly. Personal selection has priority over workspace, then instance. Authentication and collaboration require a restart.
5. For this template, open **Hello** from Library. Check its displayed version and run **Show workspace summary** in the command palette. Disable the extension and confirm the command and view disappear.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing view | Correct workspace, grant for this hash, instance enablement, presentation scope, safe mode |
| Replacement never appears | Matching replaces name, selected implementation, active scope and third register argument |
| Server request returns 403 | Signed-in session and host request headers. Use app.fetch or api.fetch |
| Public route returns 404 | Prefix, publicRoute registration, instance scope, competing mounts and active server version |
| Settings or action stops working after upgrade | Field names, scope and renewed approvals |
| Old code still appears | Bump the version, rebuild, inspect the ZIP digest, update and reload |

## Recovery

Disable the package in the store if available. If the shell is unusable, open `/api/extension-recovery` with a built-in administrator session. Disable or roll back the package and restart. For startup failures set `BACKTICK_SAFE_MODE=true` on the application process and recreate the containers. Confirm the faulty extension is disabled before clearing safe mode.

A rollback changes code. Restore backups separately for lost or incompatible data. Trusted native code can interfere with recovery, so keep deployment access independent of the app.

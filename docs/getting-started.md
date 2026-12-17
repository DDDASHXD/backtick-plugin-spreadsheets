# Build and change the starter

Create a repository from this template and clone your copy. From its root, run `npm ci` and `npm test` with Node 22. The lockfile pins the SDK 1.2.0 tarball from the project’s GitHub release and verifies its integrity. No Backtick checkout is needed to compile.

## Trace one interaction

1. [src/main.tsx](../src/main.tsx) mounts a React root. Its effect sends a GET through `app.fetch`. It aborts pending requests on retry and unmount.
2. [src/server.ts](../src/server.ts) registers an authenticated handler. It returns JSON from the parsed manifest. Other methods get a 405.
3. The view displays the returned version. Change the message in the view, rebuild and [install](install-and-run.md) a higher version.
4. Run the command in [src/client.ts](../src/client.ts) from another page. It reads the current workspace at invocation and uses Backtick’s toast UI.

## Start smaller

For a standalone client, keep `client: true`, remove `server`, `view` and `presentation`, and delete the unused source files. Update the smoke test to match. For a service, keep just `server: true` and the metadata. For a view without a server, remove its fetch effect and server registration.

Run `npm run typecheck` for fast feedback and `npm run build` to recreate the ZIP. A source change has no effect on a previously installed archive.

## Local reload loop

Use a disposable instance with a fresh extension ID. Set `BACKTICK_EXTENSION_DIR` on the web process to the absolute path of this checkout. For containers, mount the checkout read-only into the container and set the variable to the container path. Restart once to enable the loader. Run `npm run watch` in your checkout.

The CLI rebuilds plugin.zip when src, manifest.json, background.js, LICENSE or README.md changes. A failed build leaves the last successful ZIP in place. Check the build output after each change. The host checks for a new archive about once a second. The browser polls the active package list every 1.5 seconds in this mode. Refresh the current page to rerun server-rendered queries.

**This directory is trusted.** Its archive runs instance-wide, bypassing normal installation and consent. An installed package with the same ID takes priority. Use a regular installation for restart providers. Keep secrets out of the directory, use safe mode for recovery and remove the variable when finished.

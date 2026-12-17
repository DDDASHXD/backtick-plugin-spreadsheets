# Test and publish

## Build a release candidate

Update the manifest version before changing a distributed archive. From the repository root run these commands.

```sh
npm ci
npm test
unzip -l plugin.zip
unzip -p plugin.zip manifest.json
shasum -a 256 plugin.zip
```

The test script builds the starter and document example. The starter test reads the ZIP, checks view assets and executes the packaged command and endpoint against small fixtures. Adjust [test.mjs](../test.mjs) when changing the entries. Also test real installation, activation, shutdown, upgrades and recovery. Include two workspaces and a non-admin account for access checks.

## What ships

The SDK CLI bundles enabled src entries with esbuild. It prefers a .ts file when both .ts and .tsx exist. The view and custom settings use browser bundles. Client and server entries use CommonJS. Native clients share React, its JSX runtime and Yjs with Backtick. Server dependencies must work in the deployed Node environment.

CSS imports emit main.css, settings.css or client.css. Server CSS is rejected. Imported SVG, PNG, JPG, WebP, GIF and WOFF fonts can be embedded as data URLs. WASM imports yield bytes. The CLI includes the parsed manifest, enabled bundles, optional background.js, README.md and LICENSE. Inspect the ZIP for secrets and unexpected content. Keep within [package limits](limits.md).

## Distribute the tested bytes

1. Commit and push the source. Tag that commit with the manifest version prefixed by v.
2. Create a GitHub release on that tag and attach the tested archive as **plugin.zip**. A GitHub repository install resolves the latest release asset. A direct HTTPS install needs a public ZIP URL.
3. Download the asset and compare its SHA-256 with the tested copy. Keep the exact archive for reproducibility. Rebuilding can change ZIP metadata.
4. For optional catalog distribution, follow the [registry contribution guide](https://github.com/DDDASHXD/backtick-plugin-registry). The release tag, manifest and pinned digest must agree.

Never replace an existing release with different bytes. Publish a new version. Tell operators about required restarts, migrations, public paths and newly requested approvals.

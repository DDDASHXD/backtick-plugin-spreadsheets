# Backtick extension starter

Build a native extension for [Backtick](https://github.com/DDDASHXD/Backtick). This starter targets **Backtick 0.0.3+, API 3 and SDK 1.2.0**. Its three entries can run independently.

| Entry | Where it runs | What you can try |
| --- | --- | --- |
| [View](src/main.tsx) | A React root in a shadow DOM | Open **Hello** from the workspace. Check the connection to the server. |
| [Client](src/client.ts) | The signed-in app shell | Run **Show workspace summary** in the command palette. The command reads current state each time. |
| [Server](src/server.ts) | Backtick’s Node process | The authenticated GET handler returns the installed version. It writes no data. |

## Build your first ZIP

Use this repository as a template. Install Node 22 and npm, then run these commands from your copy.

```sh
npm ci
npm test
```

The test script typechecks, builds and exercises the packaged entries. Upload **plugin.zip** in **Admin settings → Plugin store**, review it and enable it on a disposable instance. Activate **Hello** under **Settings → Plugins**. The view should show the same version as [manifest.json](manifest.json).

**Only install trusted archives.** Native client code runs in your session. Server code runs with Backtick’s privileges as soon as the administrator enables it. Personal activation controls when the UI appears. It does not isolate code.

## Try a typed document

The [separate document example](examples/document) uses its own manifest. Install examples/document/plugin.zip to try an editor, title renderer, validation and public output. The starter and example use distinct IDs. Each can be installed on its own.

For fast iteration use `npm run watch` with the [local loader](docs/getting-started.md). That mode grants instance-wide trust to the configured directory.

## Make it yours

Change the manifest ID, name, author, license and repository before distribution. Keep the ID stable after release. Remove entries you don’t use along with their manifest switches and corresponding tests. No separate frontend server is required.

- [Choose an entry and learn the lifecycle](docs/README.md)
- [Build a document provider](docs/documents.md)
- [Extend or replace the interface](docs/client.md)
- [Use native services and handle HTTP](docs/server.md)
- [Test, publish and recover](docs/packaging-and-publishing.md)

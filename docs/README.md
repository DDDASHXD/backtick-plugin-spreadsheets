# Extension author guide

Start with the behavior you want to own. A package can combine any of these entries. The SDK CLI uses the manifest to decide which sources to bundle.

| Goal | Start here | Source |
| --- | --- | --- |
| Define a document type with its own data, editor and renderer | [Documents](documents.md) | Client and server |
| Add a screen inside Backtick | [Views](views.md) | `src/main.tsx` |
| Change live UI, compose the original components or replace the shell | [Native client](client.md) | `src/client.tsx` or `.ts` |
| Run Node code, use host modules, handle requests or serve a site | [Native server](server.md) | `src/server.ts` or `.tsx` |
| Work with open documents and saved records | [Editor and notes](editor-and-notes.md) | Client, view or server |
| Configure the extension | [Settings](settings.md) | Manifest and optional `src/settings.tsx` |
| Persist data and transfer bytes | [Storage](storage.md) · [Files and streams](files.md) | View or server |
| Connect a service or run recurring work | [Network and jobs](network-and-jobs.md) | Actions, server or `background.js` |
| Customize appearance and shortcuts | [Theme, commands and syntax](themes-commands-syntax.md) | Manifest or client |
| Replace identity or collaboration | [Core providers](providers.md) | Server and optional client |

## From source to runtime

1. [Build the starter](getting-started.md) and check the [manifest contract](manifest.md).
2. [Install and activate](install-and-run.md). Instance enablement starts server code. Client activation starts a lifetime in the signed-in shell. Opening a view creates its own root. Closing that view leaves the client and server running.
3. Pick the right API. Import `app` in views and custom settings. The default exports of client and server bundles receive an API object. Node jobs receive a separate input object. These contexts have different lifetimes.
4. Review [limits and trust](limits.md), then [test and publish](packaging-and-publishing.md).

The [SDK source](https://github.com/DDDASHXD/backtick-plugin-sdk/tree/v1.2.0) defines the TypeScript surface. For native modules, check the [matching Backtick source](https://github.com/DDDASHXD/Backtick/tree/v0.0.3/lib) for return shapes, required permissions and side effects. Keep these versions in your compatibility matrix.

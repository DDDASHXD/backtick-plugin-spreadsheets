# Limits and trust

Backtick 0.0.3 runs trusted code. A client can access the page and act with the user’s session. A server entry can access environment variables, storage, network and other workspaces. Review dependencies, generated bundles, public routes and the exact ZIP hash. Use a disposable instance for evaluation.

## Which limits apply?

| Surface | Bound in this release |
| --- | --- |
| Distribution | 32 MiB for the ZIP and 32 MiB for total expanded entries |
| Plugin JSON bridge | 3,000,000 bytes per request for members, 45 MiB for instance administrators |
| View note helper | Up to 2,000 candidate records before access filtering |
| Editor helper | Up to 1,000 changes per edit |
| Shared collections | 12 collections, five indexes each, 100 newest matches per query |
| Interactive data | Flat strings, numbers and booleans. 8,000 characters per string, 16,000 serialized per row |
| Attachment helper | 10 extensions, 1,400,000 base64 characters per file, 25 results per list |
| Generated settings | One group per scope, 32 fields per group, text up to 4,096 characters |
| Declared actions | 24 actions, body up to 64,000 serialized characters, response below 256,000 bytes |
| Jobs | Timer from 1 to 10,080 minutes, up to 25 output rows per run |
| Declarative UI | 20 insertion commands of up to 2,048 characters each and 10 syntax rules |

These constraints apply to specific helpers. The [native client](client.md) can render its own interface. [Native handlers](server.md) use the HTTP stack directly. Deployment request sizes, storage quotas, database document limits and process resources still apply. The host’s Next proxy is configured for approximately 50 MiB request bodies. Check the reverse proxy too.

## Before enabling

Back up the database, uploads, plugin archives, configuration and secrets. Confirm a tested restore procedure. Review unauthenticated paths separately. Activation scopes and shadow DOM are not security boundaries. Disconnecting the catalog does not disable arbitrary network access. See [recovery](install-and-run.md).

Document providers use MongoDB’s document size limit across payload, serialized text, search projection, metadata and shared state. Keep large binary values outside the document. The opt-in local loader has the same archive size checks as installed packages.

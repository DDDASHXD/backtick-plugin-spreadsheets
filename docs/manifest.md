# Manifest reference

The CLI parses [manifest.json](../manifest.json) with the same [strict schema](https://github.com/DDDASHXD/backtick-plugin-sdk/blob/v1.2.0/manifest.ts) as the host. Unknown fields fail validation. To check a generated manifest, import `manifest` from `@backticknotes/plugin-sdk/manifest` and call `manifest.parse(value)`.

## Minimum native client

```json
{
  "apiVersion": 3,
  "id": "local.studio",
  "name": "Studio",
  "author": "Local team",
  "version": "1.0.0",
  "description": "Workspace tools",
  "license": "MIT",
  "scopes": ["personal"],
  "client": true
}
```

IDs contain two lowercase segments separated by a dot. Each starts with a letter and may include digits and hyphens. Versions have three numeric parts. The optional repository must use HTTPS. The ID owns stored data and upgrade history. Version and archive digest identify the release.

| Field | Effect |
| --- | --- |
| `scopes` | Any combination of personal, workspace and instance. Defaults to workspace. |
| `view`, `presentation` | Palette label and optional title, scope (workspace or note) and icon. Use board, calendar, chat, tasks, theme or plugin. |
| `client`, `server` | Bundle native entries. Each defaults to false. |
| `replaces` | Names available for explicit selection. Register matching implementations at runtime. |
| `mounts` | Public path prefixes. Requires server and instance scope. Read [routing](server.md) before use. |
| `restart` | Queue lifecycle changes until a restart. Required for [core providers](providers.md). |
| `settings`, `actions`, `collections`, `extensions` | Configure the optional host helpers for settings, HTTP, records and attachments. |
| `commands`, `syntax`, `theme` | Declarative editor and appearance contributions. |
| `jobs` | Include background.js and define a timer or event connections. |

Logical names such as collection keys start with a lowercase letter followed by up to 40 lowercase letters, digits or hyphens. Use unique setting scopes, field names and action IDs. Select an entry by enabling it in the manifest. Placing a source file in src alone has no effect.

## Document ownership and route exceptions

Declare `documents` as an array of objects with a unique local id and label. The [provider guide](documents.md) covers the client and server entries. Include instance scope for durable document types.

Use `passThrough` to leave space inside a public mount. For example, `"mounts": ["/"], "passThrough": ["/w", "/sign-in"]` lets other matching extensions or the host handle those subtrees. Prefix exclusions apply before dispatch. Returning 404 from an already selected handler ends the request.

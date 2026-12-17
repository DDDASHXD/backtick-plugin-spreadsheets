# Storage and upgrades

For simple shared data, declare logical collections in the manifest.

```json
{ "collections": [{ "name": "entries", "indexes": ["category"] }] }
```

In a view, the SDK supplies a scoped API.

```ts
const entries = app.db.collection<{ category: string, value: string }>("entries")
const id = await entries.insert({ category: "draft", value: "First" })
const rows = await entries.find({ category: "draft" })
await entries.update(id, { category: "ready", value: "First" })
await entries.delete(id)
```

Queries use exact field matches and return the newest matching rows first. Updates replace the entire data object. Check the boolean result of update and delete. The host scopes records by workspace and plugin. Members can see interactive rows. Only the original author can change them through this helper. Job results have different visibility and identifiers.

## Native persistence

Use `api.db.collection(...)` in a server entry for MongoDB queries, indexes, transactions supported by your deployment and custom data models. Choose a stable namespace derived from the extension ID. Include workspace and owner fields where required. Enforce those constraints in every query, including searches and aggregates.

Plan schema changes before shipping. Apply idempotent migrations, record a schema version and test rollback with old code. Backtick cannot infer ownership of arbitrary collections or external resources. Provide export and removal procedures. Uninstalling or rolling back code cannot undo custom writes.

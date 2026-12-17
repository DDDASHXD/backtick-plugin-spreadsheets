# Document providers

A typed document has a workspace ID, folder, creator, title, tags, permissions, revision and trash state. Its provider owns a JSON payload. Existing Markdown records need no migration.

## Try a complete provider

From the repository root run `npm ci`, then `npm run example:document`. Install **examples/document/plugin.zip** on a test instance. The example uses instance scope. Select **New → New Entry**, enter a value and save. Check the library title, search, trash and restore. The example deliberately keeps its interface small. Use the normal host patch API to configure sharing or publishing.

- [Manifest](../examples/document/manifest.json) declares a local ID and label once. The durable key is `template.records:entry`. Changing either ID orphans existing records.
- [Client](../examples/document/src/client.tsx) registers an editor and an inline title renderer. The host chooses them by type. The editor receives note, writable, manageable and the active workspace context.
- [Server](../examples/document/src/server.ts) validates the payload and supplies searchable text, public output and an export response. It relies on the default JSON codec.

## Data flow

1. Enable instance scope, client and server entries and declare documents. Register the same local ID in both entries. The host adds New and palette actions. Programmatic creation uses `await api.documents.create("template.records:entry", {value:"Hello"}, folderId, tag)`. Check result.ok before using result.id.
2. The server calls create with data, id, type, workspaceId and actor. The actor is an object containing id for an authenticated request, or null for anonymous reads. Store a portable JSON value. Keep large blobs in dedicated storage.
3. Read the full document with `api.documents.read(id)`. For list metadata use summary to override the title. Full reads use resolve to override title, content or documentData. Return immutable values. Keep both titles consistent when overriding them.
4. Save using `api.documents.patch(id, {revision, documentData})`. The server validates access and revision before passing data and previous to patch. Return the complete next payload. Conflicts reject with status 409. Preserve the draft, reread and reconcile. Passing content instead invokes the import codec. Never send both fields.
5. The host stores serialized text for Git and versions. Implement serialize and deserialize together for a custom text format. Test a round trip. A pull into an existing typed record passes through deserialize and patch. New files imported without type metadata still use the host default. The search callback builds searchable text on writes. Use the [search result hook](server.md) to adjust display at query time.
6. Share and publication surfaces call renderPublic with the resolved note and a surface of share or publish. Return a React node or text suitable for that audience. Avoid exposing hidden fields. The host displays an availability message when the renderer is absent.
7. For downloads use `/api/notes/<id>/state?export`. The export callback returns a Web Response. By default the host returns the text projection. The authenticated document endpoint is `/api/notes/<id>/state?document`. The MCP tools expose document_type and document_data inputs. The host still checks permissions.

Disabling the extension preserves payloads, tags and folder placement. The workspace falls back to a download link. Payload changes require the provider. Keep a migration and recovery path before changing a codec.

## Live collaboration

Subscribe inside a React effect. The listener receives the current room, then updates on attach or detach. Use a unique map name and remove observers when the room changes.

```tsx
useEffect(() => {
  let detach: (() => void) | undefined
  const stop = api.room(note.id, room => {
    detach?.()
    detach = undefined
    if (!room) return
    const values = room.doc.getMap("template.records:live")
    const sync = () => setLiveValues(values.toJSON())
    values.observe(sync)
    sync()
    detach = () => values.unobserve(sync)
  })
  return () => { stop(); detach?.() }
}, [note.id])
```

The default provider exposes the same Y.Doc and awareness as the live Markdown editor, or a dedicated room on a typed document page. Check room.canWrite before writing. Use room.awareness for transient presence and keep its existing user field intact. The SDK CLI uses the host’s Yjs module for native clients. Avoid bundling another copy.

The room persists CRDT state separately. It does not automatically infer your canonical payload. Save a snapshot through the revisioned patch API when search, publishing, export or Git should reflect a change. Decide how to coordinate snapshots between peers. Custom collaboration providers must implement their own integration.

# Documents and the editor

Choose an API according to the state you need. A saved record and a collaborative editor buffer can differ.

| Context | Read | Write |
| --- | --- | --- |
| View | `app.notes()` for visible summaries, `app.editor.read()` for the open buffer | `app.editor.edit(base, changes)` |
| Native client | `api.context().shellData`, `api.editor.getEditorBridge(id)`, `api.editor.getNoteUi(id)` | Bridge methods for live changes, `api.mutations` for built-in actions |
| Server handler | `core.queries` and `core.permissions` | `core.store` for validated writes |

## Apply a live edit

Use a note view and invoke this from a user action.

```ts
import { app } from "@backticknotes/plugin-sdk"

async function append(text: string) {
  const base = await app.editor.read()
  await app.editor.edit(base, [
    { from: base.length, to: base.length, insert: text },
  ])
}
```

Use sorted, non-overlapping offsets into the exact base string. A missing editor, lost access or concurrent change can reject the edit. Read again and recompute the operation before retrying. Never replay offsets against changed content.

Native clients can subscribe with `api.editor.subscribeNoteActions`. Register the unsubscribe function with `api.onUnload`. The bridge may be null while the editor mounts or after navigation. Read it again for the current ID.

## Persist changes

Review the [store](https://github.com/DDDASHXD/Backtick/blob/v0.0.3/lib/server/store.ts) and [queries](https://github.com/DDDASHXD/Backtick/blob/v0.0.3/lib/server/queries.ts). For example, `core.store.patchNoteFor(user, id, patch)` expects the current revision. Inspect the returned success flag and handle conflicts. Direct database writes can leave collaboration state and revisions inconsistent. A shell transform changes presentation only.

For typed records, follow the [document guide](documents.md). The editor and title can be registered per type, and live room data is available alongside the Markdown buffer.

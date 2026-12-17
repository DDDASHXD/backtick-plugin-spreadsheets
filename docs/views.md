# Views and rendering

Set `view` to a command label and choose `presentation.scope` explicitly. A workspace view appears under Library at `/w/<slug>/plugins/<id>`. A note view opens against a saved document. Keep [editor integration](editor-and-notes.md) separate from rendering.

## Mount a view

```tsx
import { app, mount } from "@backticknotes/plugin-sdk"
import { createRoot } from "react-dom/client"
import "@backticknotes/plugin-sdk/ui.css"

mount(element => {
  const root = createRoot(element)
  root.render(<p>Workspace {app.workspace}</p>)
  return root
})
```

The host provides an element in an open shadow root. The SDK calls the returned object's unmount method on teardown. You can render with any framework that supplies cleanup. For React, release resources in effect cleanups. Navigation can create a new root. Persist drafts before leaving.

## Styles and interaction

Import CSS from the entry. The packer emits main.css for views and settings.css for custom settings. Use host variables such as `--background`, `--foreground`, `--card` and `--border` for light and dark themes. SDK UI exports Button, Card and Input. The starter shows scoped styles and an accessible status message.

Shadow DOM isolates most selectors. It offers no security isolation. Portals outside the root need their own styling and cleanup. To change the surrounding interface, use the [client entry](client.md). Client CSS is global.

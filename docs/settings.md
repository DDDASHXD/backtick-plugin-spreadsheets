# Settings

Use generated fields for simple preferences. The following manifest fragment creates a personal text field in each workspace.

```json
{
  "settings": [{
    "scope": "personal",
    "fields": [{ "name": "greeting", "label": "Greeting", "type": "text", "maxLength": 80 }]
  }]
}
```

In a view, call `await app.settings.read<{ greeting: string }>("personal")`. Missing values are absent. Provide defaults in your UI. A native client can use `api.request("readSettings", { scope: "personal" })`.

| Scope | Stored for | Who can edit |
| --- | --- | --- |
| personal | One user in one workspace | That user |
| workspace | One workspace | Workspace owner |
| instance | The installation | Instance administrator |

## Custom controls

Set `custom: true` on a settings group. Supply `src/settings.tsx` and mount it like a [view](views.md). All custom groups use this entry. Read `app.settings.scope` to decide which form to show. Use `app.settings.read()` and `await app.settings.save(data)` inside that form. Save the complete desired object. A save replaces the previous object.

Fields can be text, number or boolean. Convert numeric inputs before saving. Keep each field name stable across upgrades. The server validates keys, types and text length. Instance settings can be readable from workspace views. Never use ordinary settings for secrets. For approved bearer tokens see [network actions](network-and-jobs.md).

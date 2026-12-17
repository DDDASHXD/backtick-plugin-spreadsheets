# Themes, commands and syntax

These manifest contributions work without a JavaScript entry.

```json
{
  "theme": { "background": "#faf9f5", "foreground": "#252822", "primary": "#315943" },
  "commands": [{ "name": "Insert prompt", "insert": "Question: ", "shortcut": "q" }],
  "syntax": [{ "prefix": "Question:", "color": "#315943" }]
}
```

The theme takes effect when the user selects it. Supported keys are background, foreground, primary, sidebar, border, card, muted, popover, editor and text. Choose six-digit hex values. Test contrast in dialogs, navigation, editor selections and controls. A client stylesheet can target the wider document. A view stylesheet stays inside the shadow root.

Declarative commands insert literal text through the saved note’s editor bridge. A shortcut adds the platform primary modifier and Shift to a lowercase letter. Check collisions with browser commands. For logic, register `api.command(label, callback)` in a [native client](client.md) and fetch fresh context inside the callback.

Syntax decorations match the beginning of each line. The first matching prefix applies a color and heavier weight. The Markdown text and serialized document are unchanged. For interactive rendering, build a [view](views.md) or compose the editor boundary.

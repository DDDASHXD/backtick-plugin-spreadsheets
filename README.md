# Spreadsheets for Backtick

A document type for [Backtick](https://github.com/DDDASHXD/Backtick) 0.0.3 or newer (API 3, SDK 1.2.0). Spreadsheets are notes: they show up in the library, take tags and folders, and open in the same content view as the markdown editor. The grid fills that view. The name, tags and share link live in the top bar.

Choose **New → New Spreadsheet**. Cells accept text, numbers and formulas (`=A1+B1`, `=SUM(A1:A4)`, plus `AVERAGE`, `MIN`, `MAX` and `COUNT`). Arrow keys move the selection, and the sheet saves on its own.

## Build

Use Node 22 and npm from this directory.

```sh
npm ci
npm test
```

`npm test` typechecks, builds **plugin.zip** and checks the document provider. Install that archive from **Admin settings → Plugin store** and enable it on the instance. The durable type is `notes.spreadsheet:sheet`. Keep that id stable after release.

For a reload loop on a disposable instance, set `BACKTICK_EXTENSION_DIR` to this checkout and run `npm run watch`. See [docs/getting-started.md](docs/getting-started.md). That directory is trusted.

Shared and published links render the calculated sheet. Editing still happens in the workspace.

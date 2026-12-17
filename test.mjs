import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { test } from "node:test"
import { unzipSync, strFromU8 } from "fflate"
import { manifest } from "@backticknotes/plugin-sdk/manifest"

const require = createRequire(import.meta.url)
const files = unzipSync(readFileSync("plugin.zip"))
const config = manifest.parse(JSON.parse(strFromU8(files["manifest.json"])))

function load(name, sandboxRequire = require) {
  const mod = { exports: {} }
  Function("module", "exports", "require", strFromU8(files[name]))(
    mod,
    mod.exports,
    sandboxRequire,
  )
  return mod.exports
}

test("spreadsheet manifest and bundles are packaged", () => {
  assert.equal(config.id, "notes.spreadsheet")
  assert.deepEqual(config.documents, [{ id: "sheet", label: "Spreadsheet" }])
  assert.equal(config.client, true)
  assert.equal(config.server, true)
  assert.equal(config.view, undefined)
  assert.ok(files["client.js"].length)
  assert.ok(files["client.css"].length)
  assert.ok(files["server.js"].length)
  assert.equal(files["main.js"], undefined)
})

test("client registers the spreadsheet editor and card icon", () => {
  let registered
  let card
  const type = "notes.spreadsheet:sheet"
  load("client.js", (id) => {
    if (id === "react" || id === "react/jsx-runtime") {
      return { jsx: () => null, jsxs: () => null, Fragment: Symbol.for("react.fragment") }
    }
    throw Error("Unexpected import " + id)
  }).default({
    manifest: { id: "notes.spreadsheet" },
    document(name, views) {
      registered = { name, views }
    },
    wrap(name, component, match) {
      card = { name, component, match }
    },
  })
  assert.equal(registered.name, "sheet")
  assert.equal(typeof registered.views.editor, "function")
  assert.equal(registered.views.row, undefined)
  assert.equal(card.name, "note-card")
  assert.equal(card.match({ note: { documentType: type } }), true)
  assert.equal(card.match({ note: {} }), false)
})

test("server validates sheets, formulas, search, public text and csv", async () => {
  let provider
  load("server.js").default({
    document(name, hooks) {
      assert.equal(name, "sheet")
      provider = hooks
    },
  })
  const initial = provider.create({})
  assert.equal(initial.columns, 12)
  assert.equal(initial.rows, 28)
  assert.deepEqual(initial.cells, {})
  assert.throws(() => provider.patch({ data: { columns: 0, rows: 1, cells: {} } }))
  const data = provider.patch({
    data: {
      columns: 3,
      rows: 3,
      cells: {
        A1: "2",
        A2: "3",
        B1: "=1+2*3",
        B2: "=SUM(A1:A2)",
        C1: "Hello, world",
        C2: "=A1&\"x\"",
        A3: "=B3",
        B3: "=A3",
      },
    },
  })
  const note = { documentData: data }
  const rendered = provider.renderPublic({ note })
  assert.match(rendered, /7/)
  assert.match(rendered, /\t5/)
  assert.match(rendered, /Hello, world/)
  assert.match(rendered, /2x/)
  assert.match(rendered, /#CYCLE/)
  assert.match(provider.search({ data }), /Hello, world/)
  assert.match(provider.search({ data }), /\n5/)
  const exported = await provider.export({ note })
  assert.match(exported.headers.get("Content-Type"), /text\/csv/)
  assert.match(await exported.text(), /Hello, world/)
  const content = await provider.serialize({ data })
  assert.deepEqual(await provider.deserialize({ content }), data)
  assert.throws(() => provider.deserialize({ content: "not a sheet" }))
})

test("document example supplies a validated payload, search, public output and export", async () => {
  const bundle = unzipSync(readFileSync("examples/document/plugin.zip"))
  const metadata = manifest.parse(JSON.parse(strFromU8(bundle["manifest.json"])))
  const mod = { exports: {} }
  Function("module", "exports", strFromU8(bundle["server.js"]))(mod, mod.exports)
  let provider
  mod.exports.default({
    document(name, hooks) {
      assert.equal(name, metadata.documents[0].id)
      provider = hooks
    },
  })
  const initial = provider.create({})
  assert.deepEqual(initial, { value: "" })
  assert.throws(() => provider.patch({ data: { value: 42 } }))
  const data = provider.patch({ data: { value: "Stored" } })
  const note = { documentData: data }
  assert.equal(provider.search({ data }), "Stored")
  assert.equal(provider.renderPublic({ note }), "Stored")
  assert.deepEqual(await provider.export({ note }).json(), data)
  assert.ok(bundle["client.js"].length)
})

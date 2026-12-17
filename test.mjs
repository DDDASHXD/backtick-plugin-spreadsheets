import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { unzipSync, strFromU8 } from "fflate"
import { manifest } from "@backticknotes/plugin-sdk/manifest"

const files = unzipSync(readFileSync("plugin.zip"))
const config = manifest.parse(JSON.parse(strFromU8(files["manifest.json"])))

function activate(name, api) {
  // Execute only the bundles just built from this checkout.
  const mod = { exports: {} }
  Function("module", "exports", strFromU8(files[name]))(mod, mod.exports)
  return mod.exports.default(api)
}

test("view assets and manifest survive packaging", () => {
  assert.deepEqual(
    config,
    manifest.parse(JSON.parse(readFileSync("manifest.json", "utf8"))),
  )
  assert.ok(files["main.js"].length)
  assert.ok(files["main.css"].length)
})

test("client command reads fresh context", () => {
  let run, message
  const notes = []
  activate("client.js", {
    command(name, callback) {
      assert.equal(name, "Show workspace summary")
      run = callback
    },
    context: () => ({ name: "Studio", notes }),
    actions: {
      getActionHost: () => ({
        ui: {
          toast(value) {
            message = value
          },
        },
      }),
    },
  })
  notes.push({ deletedAt: null }, { deletedAt: "yesterday" })
  run()
  assert.equal(message, "Studio · 1 note")
})

test("endpoint reports the installed version and rejects writes", async () => {
  let handle
  activate("server.js", {
    manifest: config,
    route(fn) {
      handle = fn
    },
  })
  const url = "https://example.test/api/extensions/" + config.id
  const response = await handle(new Request(url))
  assert.deepEqual(await response.json(), { version: config.version })
  assert.equal((await handle(new Request(url, { method: "POST" }))).status, 405)
})

test("document example supplies a validated payload, search, public output and export", async () => {
  const bundle = unzipSync(readFileSync("examples/document/plugin.zip"))
  const metadata = manifest.parse(
    JSON.parse(strFromU8(bundle["manifest.json"])),
  )
  const mod = { exports: {} }
  Function(
    "module",
    "exports",
    strFromU8(bundle["server.js"]),
  )(mod, mod.exports)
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

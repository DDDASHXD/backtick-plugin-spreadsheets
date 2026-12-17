import type { Server } from "@backticknotes/plugin-sdk"

function read(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("value" in value) ||
    typeof value.value !== "string"
  )
    throw Error("Expected a text value")
  return { value: value.value }
}

export default function activate(api: Server) {
  api.document<{ value: string }>("entry", {
    create: ({ data }) => read(data ?? { value: "" }),
    patch: ({ data }) => read(data),
    search: ({ data }) => data.value,
    renderPublic: ({ note }) => read(note.documentData).value,
    export: ({ note }) => Response.json(read(note.documentData)),
  })
}

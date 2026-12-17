import type { Server } from "@backticknotes/plugin-sdk"
import {
  deserializeSheet,
  exportCsv,
  normalizeSheet,
  renderSheet,
  searchSheet,
  serializeSheet,
  type Sheet,
} from "./sheet"

const read = (value: unknown, create: boolean) => normalizeSheet(value, create)

const safe = (value: unknown): Sheet => {
  try {
    return normalizeSheet(value)
  } catch {
    return normalizeSheet(undefined, true)
  }
}

export default function activate(api: Server) {
  api.document<Sheet>("sheet", {
    create: ({ data }) => read(data, true),
    patch: ({ data }) => read(data, false),
    serialize: ({ data }) => serializeSheet(data),
    deserialize: ({ content }) => deserializeSheet(content),
    search: ({ data }) => searchSheet(safe(data)),
    renderPublic: ({ note }) => renderSheet(safe(note.documentData)),
    export: ({ note }) => {
      const sheet = safe(note.documentData)
      return new Response(exportCsv(sheet), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="spreadsheet.csv"',
        },
      })
    },
  })
}

import type { Client, DocumentProps } from "@backticknotes/plugin-sdk"
import * as React from "react"
import { SheetEditor } from "./sheet-editor"
import "./sheet.css"

export default function activate(api: Client) {
  const type = api.manifest.id + ":sheet"
  const Editor = (props: DocumentProps) => <SheetEditor api={api} {...props} />
  api.document("sheet", { editor: Editor })
  api.wrap(
    "note-card",
    ({ children }: { children?: React.ReactNode }) => (
      <div className="bt-sheet-card">{children}</div>
    ),
    (props) =>
      (props.note as { documentType?: string } | undefined)?.documentType === type,
  )
}

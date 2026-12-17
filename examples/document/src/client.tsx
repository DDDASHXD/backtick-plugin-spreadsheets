import { useState } from "react"
import type { Client, DocumentProps } from "@backticknotes/plugin-sdk"

export default function activate(api: Client) {
  const { Input, Button } = api.ui
  function Editor({ note, writable }: DocumentProps) {
    const [value, setValue] = useState(
      (note.documentData as { value: string }).value,
    )
    const [revision, setRevision] = useState(note.revision)
    const [saving, setSaving] = useState(false)
    const [status, setStatus] = useState("")
    async function save() {
      setSaving(true)
      try {
        const saved = await api.documents.patch(note.id, {
          revision,
          title: value.slice(0, 100) || "Entry",
          documentData: { value },
        })
        setRevision(saved.revision)
        setStatus("Saved")
        api.router.refresh()
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Save failed")
      } finally {
        setSaving(false)
      }
    }
    return (
      <section style={{ padding: 24 }}>
        <h1>Entry</h1>
        <Input
          aria-label="Value"
          readOnly={!writable || saving}
          value={value}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            setValue(event.target.value)
            setStatus("")
          }}
        />
        {writable && (
          <Button disabled={saving} onClick={save}>
            Save
          </Button>
        )}
        <span role="status">{status}</span>
      </section>
    )
  }
  api.document("entry", {
    editor: Editor,
    row: ({ children }) => <span>Entry · {children}</span>,
  })
}

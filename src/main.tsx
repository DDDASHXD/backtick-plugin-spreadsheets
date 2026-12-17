import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { app, mount } from "@backticknotes/plugin-sdk"
import { Button, Card } from "@backticknotes/plugin-sdk/ui"
import "@backticknotes/plugin-sdk/ui.css"
import "./view.css"

function Hello() {
  const [attempt, retry] = useState(0)
  const [status, setStatus] = useState("Connecting…")

  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      const response = await app.fetch({ signal: controller.signal })
      if (!response.ok) throw Error(String(response.status))
      const { version } = await response.json()
      if (!controller.signal.aborted)
        setStatus("Connected to version " + version)
    }
    check().catch(() => {
      if (!controller.signal.aborted) setStatus("Couldn’t reach the extension.")
    })
    return () => controller.abort()
  }, [attempt])

  return (
    <main>
      <Card>
        <h1>Hello, Backtick</h1>
        <p>
          Open the command palette and run{" "}
          <strong>Show workspace summary</strong> to count the notes in your
          workspace.
        </p>
        <footer>
          <span role="status">{status}</span>
          <Button
            variant="outline"
            onClick={() => {
              setStatus("Connecting…")
              retry((n) => n + 1)
            }}
          >
            Check connection
          </Button>
        </footer>
      </Card>
    </main>
  )
}

mount((element) => {
  const root = createRoot(element)
  root.render(<Hello />)
  return root
})

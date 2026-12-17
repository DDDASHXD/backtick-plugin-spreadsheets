import type { Client } from "@backticknotes/plugin-sdk"

export default function activate(api: Client) {
  api.command("Show workspace summary", () => {
    const { name, notes } = api.context()
    const count = notes.filter((note) => !note.deletedAt).length
    api.actions
      .getActionHost()
      ?.ui.toast(name + " · " + count + (count === 1 ? " note" : " notes"))
  })
}

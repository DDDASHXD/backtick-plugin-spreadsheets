import type { Client, DocumentProps, FolderRecord, NotePatch } from "@backticknotes/plugin-sdk"
import * as React from "react"
import {
  addColumn,
  addRow,
  cellAddress,
  columnName,
  columnWidths,
  defaultWidth,
  deleteColumn,
  deleteRow,
  maxColumns,
  maxRows,
  normalizeSheet,
  presentation,
  selectionStats,
  writeBlock,
  writeCell,
  type CellValue,
  type Sheet,
} from "./sheet"

type Point = { c: number; r: number }
type Fields = Omit<NotePatch, "revision">

const sameSheet = (left: Sheet, right: Sheet) =>
  JSON.stringify(left) === JSON.stringify(right)

const bounds = (anchor: Point, focus: Point) => ({
  c1: Math.min(anchor.c, focus.c),
  r1: Math.min(anchor.r, focus.r),
  c2: Math.max(anchor.c, focus.c),
  r2: Math.max(anchor.r, focus.r),
})

const rangeLabel = (anchor: Point, focus: Point) => {
  const box = bounds(anchor, focus)
  const start = cellAddress(box.c1, box.r1)
  const end = cellAddress(box.c2, box.r2)
  return start === end ? start : start + ":" + end
}

const folderChain = (folders: FolderRecord[], folderId: string | null) => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  const chain: FolderRecord[] = []
  const seen = new Set<string>()
  let current = folderId ? byId.get(folderId) : undefined
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    chain.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return chain
}

const shareAddress = (title: string) => {
  const base =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sheet"
  const suffix = Math.random().toString(36).slice(2, 6)
  return base + "-" + suffix
}

const normalizeTag = (value: string) => value.trim().toLowerCase().slice(0, 40)

const readFailure = (error: unknown) => {
  const status =
    error && typeof error === "object" && "status" in error
      ? Number((error as { status?: number }).status)
      : 0
  return {
    status,
    message: error instanceof Error ? error.message : "Not saved",
  }
}

const Grid = ({
  sheet,
  writable,
  onChange,
}: {
  sheet: Sheet
  writable: boolean
  onChange: (sheet: Sheet) => void
}) => {
  const [anchor, setAnchor] = React.useState<Point>({ c: 0, r: 0 })
  const [focus, setFocus] = React.useState<Point>({ c: 0, r: 0 })
  const [draft, setDraft] = React.useState<string | null>(null)
  const [origin, setOrigin] = React.useState<"cell" | "bar" | null>(null)
  const [session, setSession] = React.useState(0)
  const [menu, setMenu] = React.useState<{ x: number; y: number; c: number; r: number } | null>(null)
  const sheetRef = React.useRef(sheet)
  const focusRef = React.useRef(focus)
  const anchorRef = React.useRef(anchor)
  const draftRef = React.useRef(draft)
  const history = React.useRef<{ past: Sheet[]; future: Sheet[] }>({ past: [], future: [] })
  const selectAll = React.useRef(false)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const cellInput = React.useRef<HTMLInputElement>(null)
  const barInput = React.useRef<HTMLInputElement>(null)
  sheetRef.current = sheet
  focusRef.current = focus
  anchorRef.current = anchor
  draftRef.current = draft

  React.useEffect(() => {
    setAnchor((point) => ({
      c: Math.min(point.c, sheet.columns - 1),
      r: Math.min(point.r, sheet.rows - 1),
    }))
    setFocus((point) => ({
      c: Math.min(point.c, sheet.columns - 1),
      r: Math.min(point.r, sheet.rows - 1),
    }))
  }, [sheet.columns, sheet.rows])

  React.useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null)
    }
    const timer = window.setTimeout(() => window.addEventListener("pointerdown", close), 0)
    window.addEventListener("keydown", onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("pointerdown", close)
      window.removeEventListener("keydown", onKey)
    }
  }, [menu])

  React.useEffect(() => {
    if (draftRef.current === null) return
    const node = origin === "bar" ? barInput.current : cellInput.current
    node?.focus()
    if (selectAll.current) {
      node?.select()
      selectAll.current = false
    }
  }, [session, origin])

  React.useEffect(() => {
    const root = scrollRef.current
    const cell = root?.querySelector(`[data-c="${focus.c}"][data-r="${focus.r}"]`)
    if (!root || !(cell instanceof HTMLElement)) return
    const rootBox = root.getBoundingClientRect()
    const box = cell.getBoundingClientRect()
    if (box.right > rootBox.right) root.scrollLeft += box.right - rootBox.right + 8
    if (box.left < rootBox.left + 48) root.scrollLeft -= rootBox.left + 48 - box.left
    if (box.bottom > rootBox.bottom - 28) root.scrollTop += box.bottom - (rootBox.bottom - 28)
    if (box.top < rootBox.top + 32) root.scrollTop -= rootBox.top + 32 - box.top
  }, [focus.c, focus.r])

  const publish = (next: Sheet, record = true) => {
    const current = sheetRef.current
    if (sameSheet(current, next)) return
    if (record) {
      history.current.past.push(current)
      if (history.current.past.length > 80) history.current.past.shift()
      history.current.future = []
    }
    sheetRef.current = next
    onChange(next)
  }

  const commitDraft = () => {
    if (draftRef.current === null) return
    const value = draftRef.current
    const at = focusRef.current
    draftRef.current = null
    setDraft(null)
    setOrigin(null)
    publish(writeCell(sheetRef.current, at.c, at.r, value))
  }

  const begin = (value: string, nextOrigin: "cell" | "bar", select = false) => {
    selectAll.current = select
    draftRef.current = value
    setDraft(value)
    setOrigin(nextOrigin)
    setSession((item) => item + 1)
  }

  const moveTo = (next: Point, extend = false) => {
    commitDraft()
    const point = {
      c: Math.min(sheetRef.current.columns - 1, Math.max(0, next.c)),
      r: Math.min(sheetRef.current.rows - 1, Math.max(0, next.r)),
    }
    if (!extend) setAnchor(point)
    setFocus(point)
    scrollRef.current?.focus()
  }

  const undo = () => {
    const previous = history.current.past.pop()
    if (!previous) return
    history.current.future.push(sheetRef.current)
    sheetRef.current = previous
    onChange(previous)
  }

  const redo = () => {
    const next = history.current.future.pop()
    if (!next) return
    history.current.past.push(sheetRef.current)
    sheetRef.current = next
    onChange(next)
  }

  const clearSelection = () => {
    const box = bounds(anchorRef.current, focusRef.current)
    let next = sheetRef.current
    for (let row = box.r1; row <= box.r2; row += 1) {
      for (let column = box.c1; column <= box.c2; column += 1) {
        next = writeCell(next, column, row, "")
      }
    }
    publish(next)
  }

  const onGridKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement) return
    const at = focusRef.current
    const command = event.metaKey || event.ctrlKey
    if (command && event.key.toLowerCase() === "z") {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }
    if (command && event.key.toLowerCase() === "y") {
      event.preventDefault()
      redo()
      return
    }
    if (!writable) return
    if (event.key === "Enter") {
      event.preventDefault()
      begin(sheetRef.current.cells[cellAddress(at.c, at.r)] ?? "", "cell", true)
      return
    }
    if (event.key === "Tab") {
      event.preventDefault()
      moveTo({ c: at.c + (event.shiftKey ? -1 : 1), r: at.r })
      return
    }
    if (event.key === "ArrowUp") {
      event.preventDefault()
      moveTo({ c: at.c, r: at.r - 1 }, event.shiftKey)
    } else if (event.key === "ArrowDown") {
      event.preventDefault()
      moveTo({ c: at.c, r: at.r + 1 }, event.shiftKey)
    } else if (event.key === "ArrowLeft") {
      event.preventDefault()
      moveTo({ c: at.c - 1, r: at.r }, event.shiftKey)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      moveTo({ c: at.c + 1, r: at.r }, event.shiftKey)
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault()
      clearSelection()
    } else if (event.key === "F2") {
      event.preventDefault()
      begin(sheetRef.current.cells[cellAddress(at.c, at.r)] ?? "", "cell", true)
    } else if (
      event.key.length === 1 &&
      !command &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault()
      begin(event.key, "cell")
    }
  }

  const onEditKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault()
      const at = focusRef.current
      moveTo({ c: at.c, r: at.r + (event.shiftKey ? -1 : 1) })
    } else if (event.key === "Tab") {
      event.preventDefault()
      const at = focusRef.current
      moveTo({ c: at.c + (event.shiftKey ? -1 : 1), r: at.r })
    } else if (event.key === "Escape") {
      event.preventDefault()
      draftRef.current = null
      setDraft(null)
      setOrigin(null)
      scrollRef.current?.focus()
    }
  }

  const onCopy = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement || draftRef.current !== null) return
    const box = bounds(anchorRef.current, focusRef.current)
    const lines: string[] = []
    for (let row = box.r1; row <= box.r2; row += 1) {
      const values: string[] = []
      for (let column = box.c1; column <= box.c2; column += 1) {
        values.push(sheetRef.current.cells[cellAddress(column, row)] ?? "")
      }
      lines.push(values.join("\t"))
    }
    event.clipboardData.setData("text/plain", lines.join("\n"))
    event.preventDefault()
  }

  const onPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (!writable || event.target instanceof HTMLInputElement) return
    const text = event.clipboardData.getData("text/plain")
    if (!text) return
    event.preventDefault()
    const block = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")
    if (block.at(-1) === "") block.pop()
    const at = focusRef.current
    publish(writeBlock(sheetRef.current, at.c, at.r, block.map((line) => line.split("\t"))))
  }

  const pointFrom = (event: React.PointerEvent | PointerEvent) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)
    const cell = target instanceof Element ? target.closest("[data-cell]") : null
    if (!cell) return null
    return {
      c: Number(cell.getAttribute("data-c")),
      r: Number(cell.getAttribute("data-r")),
    }
  }

  const selectCell = (event: React.PointerEvent<HTMLTableCellElement>, point: Point) => {
    if (event.button !== 0 || event.target instanceof HTMLInputElement) return
    commitDraft()
    if (event.shiftKey) setFocus(point)
    else {
      setAnchor(point)
      setFocus(point)
    }
    scrollRef.current?.focus()
    const capture = event.currentTarget
    capture.setPointerCapture(event.pointerId)
    const move = (next: PointerEvent) => {
      const hit = pointFrom(next)
      if (hit) setFocus(hit)
    }
    const up = () => {
      capture.removeEventListener("pointermove", move)
      capture.removeEventListener("pointerup", up)
    }
    capture.addEventListener("pointermove", move)
    capture.addEventListener("pointerup", up)
  }

  const resizeColumn = (event: React.PointerEvent<HTMLSpanElement>, index: number) => {
    if (!writable) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const start = columnWidths(sheetRef.current)[index] ?? defaultWidth
    let recorded = false
    const move = (next: PointerEvent) => {
      const width = Math.min(480, Math.max(56, Math.round(start + next.clientX - startX)))
      const widths = columnWidths(sheetRef.current)
      widths[index] = width
      if (!recorded) {
        history.current.past.push(sheetRef.current)
        history.current.future = []
        recorded = true
      }
      const resized = normalizeSheet({ ...sheetRef.current, widths })
      sheetRef.current = resized
      onChange(resized)
    }
    const up = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
  }

  const box = bounds(anchor, focus)
  const cache = new Map<string, CellValue>()
  const widths = columnWidths(sheet)
  const raw = sheet.cells[cellAddress(focus.c, focus.r)] ?? ""
  const shownDraft = draft === null ? raw : draft
  const openMenu = (event: React.MouseEvent, point: Point) => {
    if (!writable) return
    event.preventDefault()
    setAnchor(point)
    setFocus(point)
    setMenu({
      x: Math.min(event.clientX, window.innerWidth - 180),
      y: Math.min(event.clientY, window.innerHeight - 220),
      ...point,
    })
  }

  return (
    <>
      <div className="bt-sheet-formula">
        <div className="bt-sheet-namebox">{rangeLabel(anchor, focus)}</div>
        <input
          ref={barInput}
          aria-label="Cell value"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          readOnly={!writable}
          title="Formulas start with =. SUM, AVERAGE, MIN, MAX and COUNT accept ranges."
          value={shownDraft}
          onFocus={() => {
            if (!writable) return
            if (draftRef.current === null) {
              const at = focusRef.current
              begin(sheetRef.current.cells[cellAddress(at.c, at.r)] ?? "", "bar", true)
            } else setOrigin("bar")
          }}
          onChange={(event) => {
            draftRef.current = event.target.value
            setDraft(event.target.value)
          }}
          onBlur={() => {
            if (origin === "bar") commitDraft()
          }}
          onKeyDown={onEditKey}
        />
      </div>
      <div
        ref={scrollRef}
        className="bt-sheet-scroll"
        tabIndex={0}
        role="grid"
        aria-label="Spreadsheet"
        aria-rowcount={sheet.rows}
        aria-colcount={sheet.columns}
        onKeyDown={onGridKey}
        onCopy={onCopy}
        onPaste={onPaste}
      >
        <table
          className="bt-sheet-grid"
          style={{ width: 48 + widths.reduce((sum, width) => sum + width, 0) + 36 }}
        >
          <colgroup>
            <col style={{ width: 48 }} />
            {widths.map((width, index) => (
              <col key={columnName(index)} style={{ width }} />
            ))}
            <col style={{ width: 36 }} />
          </colgroup>
          <thead>
            <tr>
              <th className="bt-sheet-corner" />
              {widths.map((width, column) => (
                <th
                  key={columnName(column)}
                  data-selected={column >= box.c1 && column <= box.c2 ? "true" : undefined}
                  className="bt-sheet-head"
                  style={{ width }}
                  onContextMenu={(event) => openMenu(event, { c: column, r: focus.r })}
                >
                  <button
                    type="button"
                    onClick={() => {
                      commitDraft()
                      setAnchor({ c: column, r: 0 })
                      setFocus({ c: column, r: sheet.rows - 1 })
                    }}
                  >
                    {columnName(column)}
                  </button>
                  <span
                    className="bt-sheet-resize"
                    onPointerDown={(event) => resizeColumn(event, column)}
                  />
                </th>
              ))}
              <th>
                <button
                  type="button"
                  className="bt-sheet-plus"
                  aria-label="Add column"
                  disabled={!writable || sheet.columns >= maxColumns}
                  onClick={() => publish(addColumn(sheet, focus.c + 1))}
                >
                  +
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: sheet.rows }, (_, row) => (
              <tr key={row}>
                <th
                  data-selected={row >= box.r1 && row <= box.r2 ? "true" : undefined}
                  onContextMenu={(event) => openMenu(event, { c: focus.c, r: row })}
                >
                  <button
                    type="button"
                    onClick={() => {
                      commitDraft()
                      setAnchor({ c: 0, r: row })
                      setFocus({ c: sheet.columns - 1, r: row })
                    }}
                  >
                    {row + 1}
                  </button>
                </th>
                {widths.map((_, column) => {
                  const active = focus.c === column && focus.r === row
                  const selected =
                    column >= box.c1 && column <= box.c2 && row >= box.r1 && row <= box.r2
                  const view = presentation(sheet, column, row, cache)
                  const editing = active && origin === "cell" && draft !== null
                  return (
                    <td
                      key={column}
                      role="gridcell"
                      data-cell="true"
                      data-c={column}
                      data-r={row}
                      aria-selected={selected}
                      data-active={active ? "true" : undefined}
                      data-numeric={view.numeric ? "true" : undefined}
                      data-error={view.error ? "true" : undefined}
                      className="bt-sheet-cell"
                      onPointerDown={(event) => selectCell(event, { c: column, r: row })}
                      onDoubleClick={() => {
                        if (!writable) return
                        begin(sheet.cells[cellAddress(column, row)] ?? "", "cell", true)
                      }}
                      onContextMenu={(event) => openMenu(event, { c: column, r: row })}
                    >
                      {editing ? (
                        <input
                          ref={cellInput}
                          aria-label={cellAddress(column, row)}
                          spellCheck={false}
                          value={draft}
                          onChange={(event) => {
                            draftRef.current = event.target.value
                            setDraft(event.target.value)
                          }}
                          onPointerDown={(event) => event.stopPropagation()}
                          onBlur={() => {
                            if (origin === "cell") commitDraft()
                          }}
                          onKeyDown={onEditKey}
                        />
                      ) : (
                        view.text
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr>
              <th>
                <button
                  type="button"
                  className="bt-sheet-plus"
                  aria-label="Add row"
                  disabled={!writable || sheet.rows >= maxRows}
                  onClick={() => publish(addRow(sheet, focus.r + 1))}
                >
                  +
                </button>
              </th>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="bt-sheet-footer">
        <span>{rangeLabel(anchor, focus)}</span>
        <span>{selectionStats(sheet, box.c1, box.r1, box.c2, box.r2)}</span>
      </div>
      {menu ? (
        <div
          className="bt-sheet-menu"
          style={{ left: menu.x, top: menu.y }}
          role="menu"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button type="button" onClick={() => { setMenu(null); publish(addRow(sheet, menu.r)) }}>
            Insert row above
          </button>
          <button type="button" onClick={() => { setMenu(null); publish(addRow(sheet, menu.r + 1)) }}>
            Insert row below
          </button>
          <button
            type="button"
            disabled={sheet.rows <= 1}
            onClick={() => { setMenu(null); publish(deleteRow(sheet, menu.r)) }}
          >
            Delete row
          </button>
          <button type="button" onClick={() => { setMenu(null); publish(addColumn(sheet, menu.c)) }}>
            Insert column left
          </button>
          <button type="button" onClick={() => { setMenu(null); publish(addColumn(sheet, menu.c + 1)) }}>
            Insert column right
          </button>
          <button
            type="button"
            disabled={sheet.columns <= 1}
            onClick={() => { setMenu(null); publish(deleteColumn(sheet, menu.c)) }}
          >
            Delete column
          </button>
          <button type="button" onClick={() => { setMenu(null); clearSelection() }}>
            Clear cells
          </button>
        </div>
      ) : null}
    </>
  )
}

export const SheetEditor = ({
  api,
  note,
  writable,
  manageable,
  slug,
  name,
  shellData,
}: DocumentProps & { api: Client }) => {
  const { Button, Input } = api.ui
  const initial = React.useMemo(() => {
    try {
      return normalizeSheet(note.documentData)
    } catch {
      return normalizeSheet(undefined, true)
    }
  }, [note.id])
  const [sheet, setSheet] = React.useState<Sheet>(initial)
  const [title, setTitle] = React.useState(note.title)
  const [titleEditing, setTitleEditing] = React.useState(false)
  const [tags, setTags] = React.useState(note.tags)
  const [shareSlug, setShareSlug] = React.useState(note.shareSlug)
  const [panel, setPanel] = React.useState<"tags" | "share" | null>(null)
  const [tagDraft, setTagDraft] = React.useState("")
  const [phase, setPhase] = React.useState<"idle" | "saving" | "error">("idle")
  const [problem, setProblem] = React.useState("")
  const [panelBox, setPanelBox] = React.useState<{ top: number; right: number } | null>(null)
  const sheetRef = React.useRef(sheet)
  const savedRef = React.useRef(sheet)
  const revisionRef = React.useRef(note.revision)
  const chain = React.useRef(Promise.resolve())
  const timer = React.useRef<number | null>(null)
  const armed = React.useRef(false)
  const titleInput = React.useRef<HTMLInputElement>(null)
  const panelAnchor = React.useRef<HTMLDivElement>(null)
  sheetRef.current = sheet

  const persist = React.useCallback(
    (fields: Fields) => {
      const task = chain.current.then(async () => {
        if (
          fields.documentData &&
          fields.title === undefined &&
          !fields.tags &&
          !fields.share &&
          sameSheet(fields.documentData as Sheet, savedRef.current)
        ) {
          return
        }
        setPhase("saving")
        setProblem("")
        const send = (revision: number) =>
          api.documents.patch(note.id, { ...fields, revision })
        try {
          let saved
          try {
            saved = await send(revisionRef.current)
          } catch (error) {
            const failure = readFailure(error)
            if (failure.status !== 409) throw error
            const fresh = await api.documents.read(note.id)
            revisionRef.current = fresh.revision
            saved = await send(fresh.revision)
          }
          revisionRef.current = saved.revision
          if (fields.documentData) savedRef.current = fields.documentData as Sheet
          if (fields.title !== undefined) setTitle(saved.title)
          setPhase("idle")
          if (fields.title !== undefined || fields.tags || fields.share) api.router.refresh()
        } catch (error) {
          setPhase("error")
          setProblem(readFailure(error).message)
        }
      })
      chain.current = task.then(
        () => undefined,
        () => undefined,
      )
      return task
    },
    [api, note.id],
  )

  const saveSheet = React.useCallback(() => {
    const current = sheetRef.current
    if (!writable || sameSheet(current, savedRef.current)) return
    return persist({ documentData: current })
  }, [persist, writable])

  React.useEffect(() => {
    if (!armed.current) {
      armed.current = true
      return
    }
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      void saveSheet()
    }, 400)
  }, [sheet, saveSheet])

  React.useEffect(() => {
    const flush = () => {
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = null
      void saveSheet()
    }
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [saveSheet])

  React.useEffect(() => {
    if (!titleEditing) return
    titleInput.current?.focus()
    titleInput.current?.select()
  }, [titleEditing])

  React.useEffect(() => {
    if (!panel) return
    const close = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && panelAnchor.current?.contains(target)) return
      setPanel(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null)
    }
    window.addEventListener("pointerdown", close)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("pointerdown", close)
      window.removeEventListener("keydown", onKey)
    }
  }, [panel])

  const openPanel = (next: "tags" | "share") => {
    const rect = panelAnchor.current?.getBoundingClientRect()
    if (rect) setPanelBox({ top: rect.bottom + 8, right: Math.max(8, window.innerWidth - rect.right) })
    setPanel((current) => (current === next ? null : next))
  }

  const commitTitle = () => {
    setTitleEditing(false)
    const next = title.trim().slice(0, 200)
    if (!next || next === note.title) {
      setTitle(note.title)
      return
    }
    void persist({ title: next })
  }

  const commitTags = (next: string[]) => {
    setTags(next)
    void persist({ tags: next })
  }

  const addTag = (value: string) => {
    const tag = normalizeTag(value)
    setTagDraft("")
    if (!tag || tags.includes(tag) || tags.length >= 20) return
    commitTags([...tags, tag])
  }

  const folders = (shellData.trees[slug]?.folders ?? []).filter((folder) => !folder.deletedAt)
  const crumbs = folderChain(folders, note.folderId)
  const home = "/w/" + slug
  const knownTags = [
    ...new Set(
      (shellData.trees[slug]?.notes ?? [])
        .filter((item) => !item.deletedAt)
        .flatMap((item) => item.tags),
    ),
  ].filter((tag) => !tags.includes(tag))
  const go =
    (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (event.metaKey || event.altKey || event.shiftKey || event.ctrlKey || event.button !== 0) return
      event.preventDefault()
      api.router.push(href)
    }

  return (
    <div data-slot="workspace-note-editor" className="bt-sheet">
      <header className="workspace-note-header-frame">
        <div className="workspace-note-header grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1 px-1.5 py-0 md:gap-x-2 md:px-2 md:py-1.5 md:min-h-11">
          <nav className="bt-sheet-crumb" aria-label="Breadcrumb">
            <a href={home} onClick={go(home)}>
              {name}
            </a>
            {note.quick ? (
              <>
                <span className="bt-sheet-sep" aria-hidden="true">/</span>
                <a className="bt-sheet-folder" href={home + "?view=quick-notes"} onClick={go(home + "?view=quick-notes")}>
                  Quick notes
                </a>
              </>
            ) : null}
            {crumbs.map((folder, index) => {
              const href =
                home + "/folder/" + crumbs.slice(0, index + 1).map((item) => item.id).join("/")
              return (
                <React.Fragment key={folder.id}>
                  <span className="bt-sheet-sep bt-sheet-folder" aria-hidden="true">/</span>
                  <a className="bt-sheet-folder" href={href} onClick={go(href)}>
                    {folder.name}
                  </a>
                </React.Fragment>
              )
            })}
            <span className="bt-sheet-sep" aria-hidden="true">/</span>
            {titleEditing ? (
              <input
                ref={titleInput}
                className="bt-sheet-title-input"
                aria-label="Title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault()
                    commitTitle()
                  }
                  if (event.key === "Escape") {
                    setTitle(note.title)
                    setTitleEditing(false)
                  }
                }}
              />
            ) : (
              <button
                type="button"
                className="bt-sheet-title"
                aria-label="Title"
                disabled={!writable}
                onClick={() => writable && setTitleEditing(true)}
              >
                {title.trim() || "Untitled"}
              </button>
            )}
          </nav>
          <div className="bt-sheet-actions" ref={panelAnchor}>
            <span className="bt-sheet-status" role="status">
              {phase === "saving" ? "Saving" : ""}
            </span>
            <div className="bt-sheet-tags">
              {tags.slice(0, 3).map((tag) => (
                <span key={tag} className="bt-sheet-tag" title={tag}>
                  <span>{tag}</span>
                  {writable ? (
                    <button
                      type="button"
                      aria-label={"Remove " + tag}
                      onClick={() => commitTags(tags.filter((item) => item !== tag))}
                    >
                      x
                    </button>
                  ) : null}
                </span>
              ))}
              {tags.length > 3 ? (
                <span className="bt-sheet-quiet">+{tags.length - 3}</span>
              ) : null}
              {writable ? (
                <button type="button" className="bt-sheet-quiet" onClick={() => openPanel("tags")}>
                  Tag
                </button>
              ) : null}
            </div>
            {manageable ? (
              <Button type="button" size="sm" className="rounded-full" onClick={() => openPanel("share")}>
                Share
              </Button>
            ) : null}
            {panel && panelBox ? (
        <div className="bt-sheet-popover" style={{ top: panelBox.top, right: panelBox.right }}>
          {panel === "tags" ? (
            <>
              <label htmlFor="bt-sheet-tag">Add a tag</label>
              <Input
                id="bt-sheet-tag"
                aria-label="Tag"
                value={tagDraft}
                placeholder="recipe"
                onChange={(event: React.ChangeEvent<HTMLInputElement>) => setTagDraft(event.target.value)}
                onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
                  if (event.key === "Enter") {
                    event.preventDefault()
                    addTag(tagDraft)
                  }
                }}
              />
              {knownTags.length ? (
                <div className="bt-sheet-suggestions">
                  {knownTags.slice(0, 12).map((tag) => (
                    <button key={tag} type="button" onClick={() => addTag(tag)}>
                      {tag}
                    </button>
                  ))}
                </div>
              ) : (
                <p>Tags show up in the library with your notes.</p>
              )}
            </>
          ) : (
            <>
              <p>
                <strong>Share link</strong>
              </p>
              {shareSlug ? (
                <div className="bt-sheet-link">{window.location.origin + "/s/" + shareSlug}</div>
              ) : (
                <p>Anyone with the link can view this spreadsheet.</p>
              )}
              <div className="bt-sheet-popover-actions">
                {shareSlug ? (
                  <>
                    <button
                      type="button"
                      className="bt-sheet-quiet"
                      onClick={() => {
                        void navigator.clipboard?.writeText(window.location.origin + "/s/" + shareSlug)
                      }}
                    >
                      Copy
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setShareSlug(null)
                        setPanel(null)
                        void persist({
                          share: {
                            slug: null,
                            view: note.shareView,
                            read: note.readPermission,
                            write: note.writePermission,
                            commentsEnabled: note.commentsEnabled,
                          },
                        })
                      }}
                    >
                      Stop sharing
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const slug = shareAddress(title)
                      setShareSlug(slug)
                      setPanel(null)
                      void persist({
                        share: {
                          slug,
                          view: "view",
                          read: "link",
                          write: "owner",
                          commentsEnabled: false,
                        },
                      })
                    }}
                  >
                    Create link
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="bt-sheet-stage">
        <div className="bt-sheet-paper">
          {problem ? (
            <p className="bt-sheet-alert" role="alert">
              {problem}
            </p>
          ) : null}
          <Grid sheet={sheet} writable={writable} onChange={setSheet} />
        </div>
      </div>
    </div>
  )
}

export const defaultColumns = 12
export const defaultRows = 28
export const maxColumns = 40
export const maxRows = 120
export const maxCellLength = 500
export const defaultWidth = 112
const minWidth = 56
const maxWidth = 480

export type Sheet = {
  columns: number
  rows: number
  cells: Record<string, string>
  widths?: number[]
}

export type CellValue = number | string | { error: string }

const header =
  /^# backtick-sheet (\d+) (\d+)(?: ([0-9,]+))?\r?\n?([\s\S]*)$/

export const blankSheet = (): Sheet => ({
  columns: defaultColumns,
  rows: defaultRows,
  cells: {},
})

export const columnName = (index: number) => {
  let n = index + 1
  let name = ""
  while (n > 0) {
    const rem = (n - 1) % 26
    name = String.fromCharCode(65 + rem) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

export const columnIndex = (label: string) => {
  if (!/^[A-Z]{1,3}$/.test(label)) return null
  let n = 0
  for (const char of label) n = n * 26 + char.charCodeAt(0) - 64
  return n - 1
}

export const cellAddress = (column: number, row: number) =>
  columnName(column) + String(row + 1)

export const parseAddress = (value: string) => {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(value.trim().toUpperCase())
  if (!match) return null
  const column = columnIndex(match[1])
  const row = Number(match[2]) - 1
  if (column === null || row < 0) return null
  return { c: column, r: row }
}

const clampCount = (value: unknown, max: number, fallback: number) => {
  const count = typeof value === "number" ? value : fallback
  if (!Number.isInteger(count) || count < 1 || count > max) {
    throw Error("Spreadsheet data is invalid.")
  }
  return count
}

const orderedCells = (
  cells: Record<string, string>,
  columns: number,
  rows: number,
) => {
  const next: Record<string, string> = {}
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const key = cellAddress(column, row)
      const value = cells[key]
      if (value) next[key] = value
    }
  }
  return next
}

export const normalizeSheet = (input: unknown, create = false): Sheet => {
  if (
    create &&
    (input == null ||
      (typeof input === "object" &&
        !Array.isArray(input) &&
        Object.keys(input).length === 0))
  ) {
    return blankSheet()
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw Error("Spreadsheet data is invalid.")
  }
  const record = input as Record<string, unknown>
  const columns = clampCount(record.columns, maxColumns, defaultColumns)
  const rows = clampCount(record.rows, maxRows, defaultRows)
  if (!record.cells || typeof record.cells !== "object" || Array.isArray(record.cells)) {
    throw Error("Spreadsheet data is invalid.")
  }
  const cells: Record<string, string> = {}
  for (const [key, value] of Object.entries(record.cells)) {
    const at = parseAddress(key)
    if (!at || at.c >= columns || at.r >= rows) continue
    if (typeof value !== "string") throw Error("Spreadsheet data is invalid.")
    const text = value.slice(0, maxCellLength).replace(/\u0000/g, "")
    if (text) cells[cellAddress(at.c, at.r)] = text
  }
  let widths: number[] | undefined
  if (Array.isArray(record.widths) && record.widths.length === columns) {
    const next = record.widths.map((width) => {
      const value = typeof width === "number" ? Math.round(width) : defaultWidth
      if (!Number.isFinite(value)) return defaultWidth
      return Math.min(maxWidth, Math.max(minWidth, value))
    })
    if (next.some((width) => width !== defaultWidth)) widths = next
  }
  return { columns, rows, cells: orderedCells(cells, columns, rows), ...(widths ? { widths } : {}) }
}

export const columnWidths = (sheet: Sheet) =>
  Array.from({ length: sheet.columns }, (_, index) => sheet.widths?.[index] ?? defaultWidth)

const rewriteFormula = (
  value: string,
  map: (column: number, row: number) => { c: number; r: number } | null,
) => {
  if (!value.startsWith("=")) return value
  let out = ""
  let index = 0
  while (index < value.length) {
    if (value[index] === '"') {
      const start = index
      index += 1
      while (index < value.length) {
        if (value[index] === '"') {
          index += 1
          if (value[index] === '"') index += 1
          else break
        } else index += 1
      }
      out += value.slice(start, index)
      continue
    }
    const match =
      index === 0 || !/[A-Za-z0-9_]/.test(value[index - 1])
        ? /^\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?/i.exec(value.slice(index))
        : null
    if (!match) {
      out += value[index]
      index += 1
      continue
    }
    const parts = match[0].split(":")
    const mapped = parts.map((part) => {
      const at = parseAddress(part)
      return at ? map(at.c, at.r) : null
    })
    if (mapped.some((item) => !item)) out += "#REF"
    else out += mapped.map((item) => cellAddress(item!.c, item!.r)).join(":")
    index += match[0].length
  }
  return out
}

const shiftCells = (
  cells: Record<string, string>,
  map: (column: number, row: number) => { c: number; r: number } | null,
) => {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(cells)) {
    const at = parseAddress(key)
    if (!at) continue
    const moved = map(at.c, at.r)
    if (!moved) continue
    next[cellAddress(moved.c, moved.r)] = rewriteFormula(value, map)
  }
  return next
}

export const addRow = (sheet: Sheet, index = sheet.rows) => {
  if (sheet.rows >= maxRows) return sheet
  const at = Math.min(sheet.rows, Math.max(0, index))
  return normalizeSheet({
    ...sheet,
    rows: sheet.rows + 1,
    cells: shiftCells(sheet.cells, (column, row) =>
      row >= at ? { c: column, r: row + 1 } : { c: column, r: row },
    ),
  })
}

export const deleteRow = (sheet: Sheet, index: number) => {
  if (sheet.rows <= 1 || index < 0 || index >= sheet.rows) return sheet
  return normalizeSheet({
    ...sheet,
    rows: sheet.rows - 1,
    cells: shiftCells(sheet.cells, (column, row) => {
      if (row === index) return null
      return { c: column, r: row > index ? row - 1 : row }
    }),
  })
}

export const addColumn = (sheet: Sheet, index = sheet.columns) => {
  if (sheet.columns >= maxColumns) return sheet
  const at = Math.min(sheet.columns, Math.max(0, index))
  const widths = columnWidths(sheet)
  widths.splice(at, 0, defaultWidth)
  return normalizeSheet({
    ...sheet,
    columns: sheet.columns + 1,
    widths,
    cells: shiftCells(sheet.cells, (column, row) =>
      column >= at ? { c: column + 1, r: row } : { c: column, r: row },
    ),
  })
}

export const deleteColumn = (sheet: Sheet, index: number) => {
  if (sheet.columns <= 1 || index < 0 || index >= sheet.columns) return sheet
  const widths = columnWidths(sheet)
  widths.splice(index, 1)
  return normalizeSheet({
    ...sheet,
    columns: sheet.columns - 1,
    widths,
    cells: shiftCells(sheet.cells, (column, row) => {
      if (column === index) return null
      return { c: column > index ? column - 1 : column, r: row }
    }),
  })
}

export const writeCell = (sheet: Sheet, column: number, row: number, value: string) => {
  const cells = { ...sheet.cells }
  const key = cellAddress(column, row)
  const text = value.slice(0, maxCellLength)
  if (text) cells[key] = text
  else delete cells[key]
  return normalizeSheet({ ...sheet, cells })
}

export const writeBlock = (
  sheet: Sheet,
  column: number,
  row: number,
  block: string[][],
) => {
  let next = sheet
  const height = block.length
  const width = block.reduce((max, line) => Math.max(max, line.length), 0)
  while (next.rows < row + height && next.rows < maxRows) next = addRow(next)
  while (next.columns < column + width && next.columns < maxColumns) next = addColumn(next)
  const cells = { ...next.cells }
  block.forEach((line, rowOffset) => {
    line.forEach((value, columnOffset) => {
      const c = column + columnOffset
      const r = row + rowOffset
      if (c >= next.columns || r >= next.rows) return
      const key = cellAddress(c, r)
      const text = value.slice(0, maxCellLength)
      if (text) cells[key] = text
      else delete cells[key]
    })
  })
  return normalizeSheet({ ...next, cells })
}

type Node =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "ref"; c: number; r: number }
  | { kind: "range"; c1: number; r1: number; c2: number; r2: number }
  | { kind: "call"; name: string; args: Node[] }
  | { kind: "neg"; value: Node }
  | { kind: "bin"; op: "+" | "-" | "*" | "/" | "&"; left: Node; right: Node }

const functions = new Set(["SUM", "AVERAGE", "MIN", "MAX", "COUNT"])

class FormulaError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

const parseFormula = (input: string) => {
  let index = 0
  const skip = () => {
    while (input[index] === " " || input[index] === "\t") index += 1
  }
  const parseConcat = (): Node => {
    let left = parseExpr()
    for (;;) {
      skip()
      if (input[index] !== "&") break
      index += 1
      left = { kind: "bin", op: "&", left, right: parseExpr() }
    }
    return left
  }
  const parseExpr = (): Node => {
    let left = parseTerm()
    for (;;) {
      skip()
      const op = input[index]
      if (op !== "+" && op !== "-") break
      index += 1
      left = { kind: "bin", op, left, right: parseTerm() }
    }
    return left
  }
  const parseTerm = (): Node => {
    let left = parseFactor()
    for (;;) {
      skip()
      const op = input[index]
      if (op !== "*" && op !== "/") break
      index += 1
      left = { kind: "bin", op, left, right: parseFactor() }
    }
    return left
  }
  const parseFactor = (): Node => {
    skip()
    if (input[index] === "+") {
      index += 1
      return parseFactor()
    }
    if (input[index] === "-") {
      index += 1
      return { kind: "neg", value: parseFactor() }
    }
    return parseAtom()
  }
  const parseAtom = (): Node => {
    skip()
    const char = input[index]
    if (input.slice(index, index + 4).toUpperCase() === "#REF") {
      index += 4
      throw new FormulaError("#REF")
    }
    if (char === "(") {
      index += 1
      const value = parseConcat()
      skip()
      if (input[index] !== ")") throw new FormulaError("#ERROR")
      index += 1
      return value
    }
    if (char === '"') {
      index += 1
      let value = ""
      while (index < input.length) {
        if (input[index] === '"') {
          if (input[index + 1] === '"') {
            value += '"'
            index += 2
            continue
          }
          index += 1
          return { kind: "str", value }
        }
        value += input[index]
        index += 1
      }
      throw new FormulaError("#ERROR")
    }
    if (char >= "0" && char <= "9" || char === ".") {
      const start = index
      index += 1
      while ((input[index] >= "0" && input[index] <= "9") || input[index] === ".") index += 1
      const value = Number(input.slice(start, index))
      if (!Number.isFinite(value)) throw new FormulaError("#ERROR")
      return { kind: "num", value }
    }
    if (char && /[A-Za-z_]/.test(char)) {
      const start = index
      index += 1
      while (input[index] && /[A-Za-z0-9_$.]/.test(input[index])) index += 1
      const name = input.slice(start, index).replace(/\$/g, "").toUpperCase()
      skip()
      if (input[index] === "(") {
        if (!functions.has(name)) throw new FormulaError("#NAME")
        index += 1
        const args: Node[] = []
        skip()
        if (input[index] !== ")") {
          for (;;) {
            args.push(parseConcat())
            skip()
            if (input[index] === ",") {
              index += 1
              continue
            }
            break
          }
        }
        if (input[index] !== ")") throw new FormulaError("#ERROR")
        index += 1
        return { kind: "call", name, args }
      }
      const at = parseAddress(name)
      if (!at) throw new FormulaError("#NAME")
      skip()
      if (input[index] === ":") {
        index += 1
        skip()
        const endStart = index
        while (input[index] && /[A-Za-z0-9$]/.test(input[index])) index += 1
        const end = parseAddress(input.slice(endStart, index))
        if (!end) throw new FormulaError("#ERROR")
        return {
          kind: "range",
          c1: Math.min(at.c, end.c),
          r1: Math.min(at.r, end.r),
          c2: Math.max(at.c, end.c),
          r2: Math.max(at.r, end.r),
        }
      }
      return { kind: "ref", ...at }
    }
    throw new FormulaError("#ERROR")
  }
  const tree = parseConcat()
  skip()
  if (index !== input.length) throw new FormulaError("#ERROR")
  return tree
}

const failure = (code: string): CellValue => ({ error: code })

const evaluateNode = (
  node: Node,
  sheet: Sheet,
  stack: string[],
  cache: Map<string, CellValue>,
): CellValue => {
  if (node.kind === "num") return node.value
  if (node.kind === "str") return node.value
  if (node.kind === "ref") return evaluateCell(sheet, node.c, node.r, stack, cache)
  if (node.kind === "range") return failure("#ERROR")
  if (node.kind === "neg") {
    const value = asNumber(evaluateNode(node.value, sheet, stack, cache))
    return typeof value === "number" ? -value : failure(value)
  }
  if (node.kind === "call") return callFunction(node, sheet, stack, cache)
  const left = evaluateNode(node.left, sheet, stack, cache)
  const right = evaluateNode(node.right, sheet, stack, cache)
  if (node.op === "&") {
    if (typeof left === "object" || typeof right === "object") {
      return typeof left === "object" ? left : right
    }
    return String(left) + String(right)
  }
  const a = asNumber(left)
  const b = asNumber(right)
  if (typeof a !== "number") return failure(a)
  if (typeof b !== "number") return failure(b)
  if (node.op === "+") return a + b
  if (node.op === "-") return a - b
  if (node.op === "*") return a * b
  if (b === 0) return failure("#DIV/0")
  return a / b
}

const asNumber = (value: CellValue): number | string => {
  if (typeof value === "number") return value
  if (typeof value === "object") return value.error
  if (value === "") return 0
  return "#VALUE"
}

const numbersIn = (
  node: Node,
  sheet: Sheet,
  stack: string[],
  cache: Map<string, CellValue>,
): number[] | CellValue => {
  if (node.kind === "range") {
    const values: number[] = []
    for (let row = node.r1; row <= node.r2; row += 1) {
      for (let column = node.c1; column <= node.c2; column += 1) {
        const value = evaluateCell(sheet, column, row, stack, cache)
        if (typeof value === "object") return value
        if (typeof value === "number") values.push(value)
      }
    }
    return values
  }
  const value = evaluateNode(node, sheet, stack, cache)
  if (typeof value === "object") return value
  if (typeof value === "number") return [value]
  if (value === "") return []
  return []
}

const callFunction = (
  node: Extract<Node, { kind: "call" }>,
  sheet: Sheet,
  stack: string[],
  cache: Map<string, CellValue>,
): CellValue => {
  const numbers: number[] = []
  for (const arg of node.args) {
    const part = numbersIn(arg, sheet, stack, cache)
    if (!Array.isArray(part)) return part
    numbers.push(...part)
  }
  if (node.name === "COUNT") return numbers.length
  if (numbers.length === 0) {
    if (node.name === "SUM") return 0
    if (node.name === "AVERAGE") return failure("#DIV/0")
    return failure("#ERROR")
  }
  if (node.name === "SUM") return numbers.reduce((sum, value) => sum + value, 0)
  if (node.name === "AVERAGE") return numbers.reduce((sum, value) => sum + value, 0) / numbers.length
  if (node.name === "MIN") return Math.min(...numbers)
  return Math.max(...numbers)
}

export const evaluateCell = (
  sheet: Sheet,
  column: number,
  row: number,
  stack: string[] = [],
  cache: Map<string, CellValue> = new Map(),
): CellValue => {
  if (column < 0 || row < 0 || column >= sheet.columns || row >= sheet.rows) {
    return failure("#REF")
  }
  const key = cellAddress(column, row)
  if (cache.has(key)) return cache.get(key) as CellValue
  if (stack.includes(key)) return failure("#CYCLE")
  const raw = sheet.cells[key] ?? ""
  if (!raw.startsWith("=")) {
    const trimmed = raw.trim()
    if (trimmed === "") return ""
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
      const value = Number(trimmed)
      if (Number.isFinite(value)) {
        cache.set(key, value)
        return value
      }
    }
    cache.set(key, raw)
    return raw
  }
  stack.push(key)
  let value: CellValue
  try {
    value = evaluateNode(parseFormula(raw.slice(1)), sheet, stack, cache)
    if (typeof value === "number" && !Number.isFinite(value)) value = failure("#ERROR")
    if (typeof value === "number") value = Math.round(value * 1e10) / 1e10
  } catch (error) {
    value = failure(error instanceof FormulaError ? error.code : "#ERROR")
  }
  stack.pop()
  cache.set(key, value)
  return value
}

export const formatValue = (value: CellValue) => {
  if (typeof value === "number") return String(value)
  if (typeof value === "object") return value.error
  return value
}

export const presentation = (sheet: Sheet, column: number, row: number, cache?: Map<string, CellValue>) => {
  const value = evaluateCell(sheet, column, row, [], cache)
  const text = formatValue(value)
  return {
    text,
    numeric: typeof value === "number",
    error: typeof value === "object",
  }
}

const csvField = (value: string) => {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

const parseCsv = (input: string) => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"'
          index += 1
        } else quoted = false
      } else field += char
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === ",") {
      row.push(field)
      field = ""
      continue
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ""
      continue
    }
    field += char
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

export const serializeSheet = (sheet: Sheet) => {
  const clean = normalizeSheet(sheet)
  const width = clean.widths?.join(",")
  const lines = Object.entries(clean.cells).map(
    ([key, value]) => csvField(key) + "," + csvField(value),
  )
  return (
    `# backtick-sheet ${clean.columns} ${clean.rows}` +
    (width ? " " + width : "") +
    "\n" +
    lines.join("\n")
  )
}

export const deserializeSheet = (content: string) => {
  const match = header.exec(content)
  if (!match) throw Error("Spreadsheet data is invalid.")
  const cells: Record<string, string> = {}
  for (const record of parseCsv(match[4].replace(/^\n/, ""))) {
    if (record.length === 1 && record[0] === "") continue
    if (record.length !== 2) throw Error("Spreadsheet data is invalid.")
    cells[record[0]] = record[1]
  }
  const widths = match[3]?.split(",").map(Number)
  return normalizeSheet({
    columns: Number(match[1]),
    rows: Number(match[2]),
    cells,
    ...(widths ? { widths } : {}),
  })
}

export const exportCsv = (sheet: Sheet) => {
  const lines: string[] = []
  for (let row = 0; row < sheet.rows; row += 1) {
    const values: string[] = []
    for (let column = 0; column < sheet.columns; column += 1) {
      values.push(csvField(sheet.cells[cellAddress(column, row)] ?? ""))
    }
    lines.push(values.join(","))
  }
  return lines.join("\n")
}

export const renderSheet = (sheet: Sheet) => {
  const cache = new Map<string, CellValue>()
  let lastRow = 0
  let lastColumn = 0
  let used = false
  for (let row = 0; row < sheet.rows; row += 1) {
    for (let column = 0; column < sheet.columns; column += 1) {
      if (!sheet.cells[cellAddress(column, row)]) continue
      used = true
      lastRow = Math.max(lastRow, row)
      lastColumn = Math.max(lastColumn, column)
    }
  }
  if (!used) return "Empty spreadsheet"
  const headerLine = ["   ", ...Array.from({ length: lastColumn + 1 }, (_, column) => columnName(column))].join("\t")
  const lines = [headerLine]
  for (let row = 0; row <= lastRow; row += 1) {
    const values = [String(row + 1)]
    for (let column = 0; column <= lastColumn; column += 1) {
      values.push(presentation(sheet, column, row, cache).text.replace(/[\t\n\r]/g, " "))
    }
    lines.push(values.join("\t"))
  }
  return lines.join("\n")
}

export const searchSheet = (sheet: Sheet) => {
  const cache = new Map<string, CellValue>()
  const parts: string[] = []
  for (const [key, value] of Object.entries(sheet.cells)) {
    parts.push(value)
    const at = parseAddress(key)
    if (!at) continue
    const shown = presentation(sheet, at.c, at.r, cache).text
    if (shown && shown !== value) parts.push(shown)
  }
  return parts.join("\n")
}

export const selectionStats = (
  sheet: Sheet,
  c1: number,
  r1: number,
  c2: number,
  r2: number,
) => {
  const cache = new Map<string, CellValue>()
  const numbers: number[] = []
  for (let row = Math.min(r1, r2); row <= Math.max(r1, r2); row += 1) {
    for (let column = Math.min(c1, c2); column <= Math.max(c1, c2); column += 1) {
      const value = evaluateCell(sheet, column, row, [], cache)
      if (typeof value === "number") numbers.push(value)
    }
  }
  if (numbers.length < 2) return ""
  const sum = Math.round(numbers.reduce((total, value) => total + value, 0) * 1e10) / 1e10
  const average = Math.round((sum / numbers.length) * 1e10) / 1e10
  return `Sum ${sum}   Average ${average}   Count ${numbers.length}`
}

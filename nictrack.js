// Year in Dots — Add to a small Scriptable Home Screen widget.

// Shared drawing and storage helpers. This code is included in your editable copy.
const example = {
  isPreview: typeof __galleryPreview !== "undefined" && __galleryPreview,
  actionID: args.widgetAction?.id || null,
  currentDate: new Date(),
  fileManager: FileManager.local(),
  identifier: "",
  makeColor(value) {
    return new Color(value)
  },
  addText(parent, value, size = 13, color = "ffffff", weight = "regular") {
    const item = parent.addText(String(value))
    item.font =
      weight === "bold"
        ? Font.boldSystemFont(size)
        : weight === "medium"
          ? Font.mediumSystemFont(size)
          : Font.systemFont(size)
    item.textColor = new Color(color)
    item.lineLimit = 1
    item.minimumScaleFactor = 0.7
    return item
  },
  addRow(parent, spacing = 8) {
    const stack = parent.addStack()
    stack.centerAlignContent()
    stack.spacing = spacing
    return stack
  },
  addColumn(parent, spacing = 0) {
    const stack = parent.addStack()
    stack.layoutVertically()
    stack.spacing = spacing
    return stack
  },
  addSymbol(parent, name, size = 16, color = "ffffff") {
    const symbol = SFSymbol.named(name) || SFSymbol.named("circle")
    symbol.applyFont(Font.systemFont(size))
    const image = parent.addImage(symbol.image)
    image.imageSize = new Size(size, size)
    image.tintColor = new Color(color)
    return image
  },
  addHeading(parent, title, symbol, color = "ffffff") {
    const row = this.addRow(parent, 6)
    if (symbol) {
      this.addSymbol(row, symbol, 14, color)
    }
    this.addText(row, title, 13, color, "medium")
    return row
  },
  addActionButton(parent, title, id, options = {}) {
    const box = this.addRow(parent, 4)
    const iconOnly = options.symbol && !title
    const symbolSize = options.size || 13
    const diameter = symbolSize + (options.padding ?? 6) * 2
    box.setPadding(
      options.padding ?? 6,
      options.padding ?? (iconOnly ? 6 : 10),
      options.padding ?? 6,
      options.padding ?? (iconOnly ? 6 : 10)
    )
    box.backgroundColor = new Color(
      options.background || "ffffff",
      options.opacity ?? 0.15
    )
    if (iconOnly) {
      box.size = new Size(diameter, diameter)
    }
    box.cornerRadius = options.radius ?? (iconOnly ? diameter / 2 : 12)
    if (options.symbol && options.symbolPosition !== "trailing") {
      this.addSymbol(box, options.symbol, symbolSize, options.color || "ffffff")
    }
    if (title) {
      this.addText(
        box,
        title,
        options.fontSize || 12,
        options.color || "ffffff",
        options.weight || "medium"
      )
    }
    if (options.symbol && options.symbolPosition === "trailing") {
      this.addSymbol(box, options.symbol, symbolSize, options.color || "ffffff")
    }
    box.setAction(options.label || title || id, { id })
    return box
  },
  createWidget(first, second) {
    const widget = new ListWidget()
    widget.setPadding(14, 16, 14, 16)
    if (second) {
      const gradient = new LinearGradient()
      gradient.colors = [new Color(first), new Color(second)]
      gradient.locations = [0, 1]
      widget.backgroundGradient = gradient
    } else {
      widget.backgroundColor = new Color(first)
    }
    widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)
    return widget
  },
  get isDarkAppearance() {
    return typeof __galleryDarkAppearance === "undefined"
      ? Device.isUsingDarkAppearance()
      : __galleryDarkAppearance
  },
  get primaryTextColor() {
    return this.isDarkAppearance ? "ffffff" : "111111"
  },
  get secondaryTextColor() {
    return this.isDarkAppearance ? "aaaaaa" : "707078"
  },
  get backgroundColorHex() {
    return this.isDarkAppearance ? "1c1c1e" : "ffffff"
  },
  get canvasWidth() {
    if (typeof __gallerySize !== "undefined") {
      return __gallerySize.width
    }
    // Conservative drawing canvases also fit smaller iPads and Display Zoom.
    // Full-width images scale to the available space; they never set the layout width.
    return config.widgetFamily === "small" ? 141 : 292
  },
  get canvasHeight() {
    if (typeof __gallerySize !== "undefined") {
      return __gallerySize.height
    }
    return config.widgetFamily === "large" ? 324 : 141
  },
  stateFilePath() {
    const directory = this.fileManager.joinPath(
      this.isPreview
        ? this.fileManager.temporaryDirectory()
        : this.fileManager.libraryDirectory(),
      this.isPreview
        ? "GalleryPreviews" +
            (typeof __gallerySession === "undefined" ? "" : "/" + __gallerySession)
        : "GalleryExamples"
    )
    if (!this.fileManager.fileExists(directory)) {
      this.fileManager.createDirectory(directory, true)
    }
    const name = this.isPreview ? this.identifier : Script.name()
    return this.fileManager.joinPath(directory, encodeURIComponent(name) + ".json")
  },
  readState(defaults) {
    const path = this.stateFilePath()
    if (!this.fileManager.fileExists(path)) {
      return JSON.parse(JSON.stringify(defaults))
    }
    try {
      const saved = JSON.parse(this.fileManager.readString(path))
      return { ...JSON.parse(JSON.stringify(defaults)), ...saved }
    } catch {
      // Keep malformed files available for recovery rather than silently overwriting them.
      throw new Error(
        "Could not read saved data. Run this script in Scriptable and check " + path
      )
    }
  },
  writeState(value) {
    this.fileManager.writeString(this.stateFilePath(), JSON.stringify(value))
  },
  readParameters(defaults) {
    if (!args.widgetParameter) {
      return defaults
    }
    try {
      const value = JSON.parse(args.widgetParameter)
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid object")
      }
      return { ...defaults, ...value }
    } catch {
      throw new Error("Widget Parameter must be a JSON object.")
    }
  },
  dateKey(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-")
  },
  async presentWidget(widget, family) {
    if (config.runsInWidget) {
      Script.setWidget(widget)
    } else if (family === "small") {
      await widget.presentSmall()
    } else if (family === "large") {
      await widget.presentLarge()
    } else {
      await widget.presentMedium()
    }
    Script.complete()
  },
  async promptFields(title, fields) {
    const alert = new Alert()
    alert.title = title
    for (const field of fields) {
      alert.addTextField(field[0], String(field[1] ?? ""))
    }
    alert.addAction("Save")
    alert.addCancelAction("Cancel")
    if ((await alert.presentAlert()) < 0) {
      return null
    }
    return fields.map((_, index) => alert.textFieldValue(index))
  },
  async presentMessage(title, message) {
    const alert = new Alert()
    alert.title = title
    alert.message = message
    alert.addAction("OK")
    await alert.presentAlert()
  },
  async chooseAction(title, choices) {
    const alert = new Alert()
    alert.title = title
    choices.forEach((choice) => alert.addAction(choice))
    alert.addCancelAction("Cancel")
    return alert.presentSheet()
  },
  createCanvas(width, height) {
    const canvas = new DrawContext()
    canvas.size = new Size(width, height)
    canvas.respectScreenScale = true
    canvas.opaque = false
    return canvas
  },
  addCanvasImage(parent, image, width, height) {
    const item = parent.addImage(image)
    // Full-width charts fit the available widget width, including iPad and Display Zoom.
    // Their canvas size controls drawing resolution, rather than imposing a fixed layout width.
    if (width < 100) {
      item.imageSize = new Size(width, height)
    }
    item.resizable = true
    return item
  },
  async presentTable(title, rows) {
    const table = new UITable()
    table.showSeparators = true
    const header = new UITableRow()
    header.isHeader = true
    header.addText(title)
    table.addRow(header)
    for (const item of rows) {
      const row = new UITableRow()
      row.height = 60
      row.addText(item.title, item.subtitle)
      if (item.select) {
        row.dismissOnSelect = false
        row.onSelect = item.select
      }
      table.addRow(row)
    }
    await table.present()
  },
  async loadEvents(days = 1) {
    if (this.isPreview) {
      const start = new Date()
      start.setHours(10, 0, 0, 0)
      return Array.from({ length: days }, (_, day) =>
        ["Design catch-up", "Lunch with Jo", "Project time"].map((title, index) => ({
          title,
          startDate: new Date(start.getTime() + (day * 1440 + index * 90) * 60000),
          endDate: new Date(start.getTime() + (day * 1440 + index * 90 + 30) * 60000),
          calendar: { color: new Color(index === 1 ? "ff9500" : "007aff") },
          location: index === 1 ? "Café" : "Studio",
          isAllDay: false
        }))
      ).flat()
    }
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(end.getDate() + days)
    return (await CalendarEvent.between(start, end, await Calendar.forEvents())).sort(
      (a, b) => a.startDate - b.startDate
    )
  },
  formatTime(date) {
    const formatter = new DateFormatter()
    formatter.useShortTimeStyle()
    return formatter.string(new Date(date))
  }
}


// Run example
let maxstreak = 0;
let currstreak = 0;
let isContinued = false;
let completed = false;


example.identifier = "year"
const now = new Date()
const year = now.getFullYear()
const month = now.getMonth()
const day = Math.floor(
  (Date.UTC(year, now.getMonth(), now.getDate()) - Date.UTC(year, 0, 1)) / 86400000
)
const periods = Math.ceil(
  (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000 / 7
)
const current = Math.floor(day / 7)
const widget = example.createWidget("151517")
widget.setPadding(12, 12, 12, 12)
const heading = example.addHeading(widget, String(month), null)
heading.addSpacer()
example.addText(heading, "Max Streak " + max(currstreak,maxstreak), 10, "a4a4ac")
widget.addSpacer()
example.addText(heading, "Current Streak " + currstreak, 10, "a4a4ac")
const width = example.canvasWidth - 24
const canvas = example.createCanvas(width, 50)
const columns = 13
const cell = width / columns
for (let index = 0; index < periods; index++) {
  canvas.setFillColor(
    example.makeColor(
      index < current ? "f2f2f7" : index === current && completed ? "0a84ff" : "3b3b40"
    )
  )
  canvas.fillEllipse(
    new Rect(
      (index % columns) * cell + 1,
      Math.floor(index / columns) * 10 + 1,
      Math.min(6, cell - 3),
      Math.min(6, cell - 3)
    )
  )
}
example.addCanvasImage(widget, canvas.getImage(), width, 50)
widget.addSpacer()
const header = example.addRow(widget, 5)
example.addText(footer, periods - current, 34, "ffffff", "medium")
example.addText(footer, "weeks to go", 10, "a4a4ac")
widget.refreshAfterDate = new Date(year, now.getMonth(), now.getDate() + 1)
await example.presentWidget(widget, "small")
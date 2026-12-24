"use strict"

const byId = id => document.getElementById(id)
const viewer = byId("lightbox")
const photo = byId("shot")
const scenes = new Map()
const historyStack = []
const file = id => config.folder + id + config.extension
const normal = id => id.startsWith(config.alternate) ? id.slice(config.alternate.length) : id
let current, custom, release

function control(parent, label, handler) {
  const button = document.createElement("button")
  button.type = "button"
  button.textContent = label
  button.onclick = handler
  parent.append(button)
  return button
}

function tab(label, group) {
  return control(byId("tabs"), label, event => {
    for (const button of byId("tabs").children) {
      button.setAttribute("aria-pressed", String(button === event.currentTarget))
    }
    for (const section of byId("boards").children) {
      section.hidden = group !== undefined && section !== group
    }
  })
}

tab("Все сцены").setAttribute("aria-pressed", "true")
for (const [label, heading, entries] of config.groups) {
  const section = document.createElement("section")
  tab(label, section).setAttribute("aria-pressed", "false")
  const title = document.createElement("h2")
  title.textContent = heading
  const grid = document.createElement("div")
  grid.className = "grid"
  section.append(title, grid)
  byId("boards").append(section)
  for (const [id, caption, hint] of entries) {
    scenes.set(id, {label, caption, hint})
    const tile = control(grid, caption, () => openScene(id))
    tile.className = "tile"
    const image = new Image()
    image.alt = ""
    image.loading = "lazy"
    image.src = file(id)
    const index = document.createElement("b")
    index.textContent = String(scenes.size).padStart(2, "0")
    tile.prepend(image, index)
  }
}

function openScene(id) {
  historyStack.length = 0
  custom = id !== normal(id)
  show(id)
  viewer.showModal()
  byId("next").focus({preventScroll:true})
}
function advance(id) {
  historyStack.push({current, custom})
  if (id === config.initial || id === "05-color") custom = false
  if (id !== normal(id)) custom = true
  const alt = config.alternate + id
  show(custom && scenes.has(alt) ? alt : id)
}
function previous() {
  const last = historyStack.pop()
  if (last) {
    custom = last.custom
    show(last.current)
  } else {
    const ids = [...scenes.keys()]
    const target = ids[ids.indexOf(current) - 1]
    if (target) {
      custom = target !== normal(target)
      show(target)
    }
  }
}

function area(key, id, label) {
  const [x,y,w,h] = config.areas[key]
  const button = control(byId("buttons"), "", () => advance(id))
  button.setAttribute("aria-label", label || scenes.get(id).caption)
  Object.assign(button.style, {
    left: x / config.width * 100 + "%", top: y / config.height * 100 + "%",
    width: w / config.width * 100 + "%", height: h / config.height * 100 + "%"
  })
  return button
}

function squeeze(base) {
  const pressed = (custom && scenes.has(config.alternate + config.hold[base]) ? config.alternate : "") + config.hold[base]
  const toy = area("toy", pressed, "Нажми и удерживай")
  const preload = new Image()
  preload.src = file(pressed)
  toy.onclick = null
  const press = () => { photo.src = preload.src }
  release = () => { photo.src = file(current) }
  toy.onpointerdown = event => {
    toy.setPointerCapture(event.pointerId)
    press()
  }
  toy.onlostpointercapture = toy.onpointerup = toy.onpointercancel = toy.onblur = release
  toy.onkeydown = event => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      press()
    }
  }
  toy.onkeyup = release
}

function show(id) {
  current = id
  release = null
  const base = normal(id)
  const {caption, hint, label} = scenes.get(id)
  const next = config.shortcuts[base] || config.route[config.route.indexOf(base) + 1]
  photo.src = file(id)
  photo.alt = caption
  byId("raw").href = file(id)
  byId("caption").textContent = caption
  byId("hint").textContent = hint
  byId("chapter").textContent = label
  byId("next").textContent = next === config.initial ? "Сначала ↻" : "Дальше →"
  byId("next").onclick = () => advance(next)
  byId("prev").disabled = !historyStack.length && id === config.initial
  byId("links").replaceChildren()
  byId("buttons").replaceChildren()
  viewer.scrollTop = 0

  const number = parseInt(base, 10)
  const [first, second, third] = config.homes
  const shop = number >= 24 || base === "album-4" ? third :
    number >= 13 || base === "album-3" || base === "preview-canopy" ? second : first
  if (config.homes.includes(base)) {
    const firstRoom = base === first
    if (base !== third) area("upgrades", firstRoom ? "preview-counter" : "preview-canopy")
    area("order", base === third ? first : next)
    area("shelf", firstRoom ? "album-2" : base === second ? "album-3" : "album-4")
    if (base !== third) area("toy", next)
  } else {
    const from = normal(historyStack.at(-1)?.current || "")
    area("home", base.startsWith("album-") && from.endsWith("-reward") ? from : shop)
    if (base.startsWith("album-") || base === "27-complete") {
      if (base !== "album-2") area("cloud", "25-detail")
      if (base === "album-4" || base === "27-complete") area("bat", "26-detail")
    } else if ((number >= 3 && number <= 9) || (number >= 15 && number <= 20)) {
      area("confirm", next)
      if (config.hold[base]) {
        squeeze(base)
        area("action", next)
      } else {
        area("toy", next)
        if (number === 5) area(custom ? "mint" : "violet", custom ? "05-color" : "alt-05-color")
        if ([4,15,16].includes(number)) area("sponge", next)
        if (base.endsWith("-pressed")) area("action", next)
      }
    } else {
      const source = normal(historyStack.at(-1)?.current || "")
      const album = source.startsWith("album-") || source === "27-complete" ? source : number === 25 ? "album-3" : "album-4"
      area("action", number === 25 || number === 26 ? album : next)
      if (number === 11 || number === 22) area("album", number === 11 ? "album-3" : "album-4")
    }
  }
  for (const destination of config.extra[base] || []) {
    const target = base === "05-color" && custom ? "05-color" : destination
    const text = target === "05-color" ? "Вернуть палитру Лизы" : target === "alt-05-color" ? "Сделать по-своему" : scenes.get(target).caption
    control(byId("links"), text, () => advance(target))
  }
}

byId("start").onclick = () => openScene(config.initial)
byId("close").onclick = () => viewer.close()
byId("prev").onclick = previous
viewer.addEventListener("click", event => {
  if (event.target === viewer) viewer.close()
})
document.addEventListener("keydown", event => {
  if (!viewer.open) return
  if (event.key === "ArrowRight") byId("next").click()
  if (event.key === "ArrowLeft") previous()
})
window.addEventListener("blur", () => release?.())

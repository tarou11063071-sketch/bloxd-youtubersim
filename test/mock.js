/* Bloxd API の厳しめの模擬環境。公式ドキュメントにない名前・型・引数はすべて違反として記録する */
"use strict"
const fs = require("fs"), path = require("path"), vm = require("vm")
const F = require("./fixtures.json")
const set = (a) => new Set(a)
const BLOCKS = set(F.blocks), ITEMS = set(F.items), SOUNDS = set(F.sounds), MUSIC = set(F.music), ICONS = set(F.icons), OPTS = set(F.clientOptions), ESET = set(F.entitySettings), SKINS = set(F.skins)
OPTS.add("canEditCode")   /* README.md に「canEditCode client option」と書かれているが一覧には載っていない */
const EMOJI = /[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\uFE0F\u25A0-\u25FF]/u
const JP = /[\u3040-\u30FF\u4E00-\u9FFF]/

function makeWorld(opts = {}) {
  const w = {
    now: opts.now || 1.8e12, tickNo: 0, blocks: new Map(), loaded: new Set(), pending: new Map(), players: {}, meshes: {}, nextId: 1, db: opts.db || {}, lobby: opts.lobby || {}, ownerDbId: "db_owner",
    violations: [], logs: [], msgs: {}, ctx: null, failDb: false, maxMesh: 400, budget: Infinity, calls: 0, autoLang: true, argMax: {}, texts: []
  }
  const bad = (m) => { w.violations.push(m); throw new Error("VIOLATION " + m) }
  const isEnt = (e) => w.players[e] || w.meshes[e]
  const needP = (id) => w.players[id] || bad("unknown player " + id)
  const n = (v, m) => (typeof v === "number" && isFinite(v) ? v : bad("not a number: " + m + " = " + v))
  const v3 = (a, m) => { if (!Array.isArray(a) || a.length !== 3) bad("not vec3: " + m); a.forEach((x) => n(x, m)) }
  const text = (id, t, m) => {
    const parts = typeof t === "string" ? [t] : Array.isArray(t) ? t : bad("bad text in " + m + ": " + JSON.stringify(t))
    let s = ""
    for (const q of parts) {
      if (typeof q === "string") { s += q; continue }
      if (q && q.icon) { icon(q.icon); if (!/^#[0-9A-Fa-f]{6}$/.test(q.style.color) || !/^\d+px$/.test(q.style.fontSize)) bad("icon style"); continue }
      if (!q || typeof q.str !== "string") bad("bad text part in " + m + ": " + JSON.stringify(q))
      for (const k in q) if (!["str", "style"].includes(k)) bad("bad text key " + k)
      for (const k in q.style || {}) if (!["color", "fontSize", "fontWeight", "opacity"].includes(k)) bad("bad style key " + k)
      if (q.style && !/^(#[0-9A-Fa-f]{6}|[a-z]+)$/.test(q.style.color)) bad("bad colour " + q.style.color)
      s += q.str
    }
    if (EMOJI.test(s)) bad("emoji/symbol in " + m + ": " + s)
    if (/undefined|NaN|\[object|null/.test(s)) bad("broken text in " + m + ": " + s)
    w.texts.push([id, m, s])
    const p = w.players[id]
    if (p && w.langOf && w.langOf(id) === "en" && JP.test(s.replace(/Language \/ 言語|日本語にする|日本語|表示を日本語にします/g, "").replace(p.allowJp || /(?!)/, ""))) bad("Japanese shown to an English player in " + m + ": " + s)
    return s
  }
  const icon = (s) => ICONS.has(s) || F.items.includes(s) || BLOCKS.has(s) || bad("unknown icon/image " + s)
  const chunk = (x, y, z) => [x, y, z].map((q) => Math.floor(q / 32)).join()
  const isLoaded = (x, y, z) => w.loaded.has(chunk(x, y, z))
  const block = (b) => BLOCKS.has(b) || b === "Air" || bad("unknown block " + b)
  const int = (v, m) => (Number.isInteger(v) ? v : bad("not an integer: " + m + " = " + v))
  const log = (id, t) => (w.msgs[id] || (w.msgs[id] = [])).push(t)
  const eSet = (viewer, eid, k, v) => {
    if (!isEnt(eid)) bad("setting on unknown entity " + eid)
    if (!ESET.has(k)) bad("unknown entity setting " + k)
    if (k === "nameTagInfo" && v !== null) { for (const q in v) if (!["content", "subtitle", "backgroundColor", "subtitleBackgroundColor", "minLighting"].includes(q)) bad("nameTag key " + q); text(viewer, v.content, "nameTag"); if (v.subtitle) text(viewer, v.subtitle, "nameTagSub") }
    if (k === "multilineTextBox" && v !== null) text(viewer, v.content, "textBox")
    if (k === "interactionPrompt") text(viewer, v, "prompt")
    const E = isEnt(eid);
    (E.seen[viewer] || (E.seen[viewer] = {}))[k] = v
  }
  const shopItem = (id, it) => {
    const ok = ["image", "cost", "currency", "customTitle", "description", "buyButtonText", "canBuy", "isSelected", "sortPriority", "redDot", "userInput"]
    for (const k in it) if (!ok.includes(k)) bad("shop item key " + k)
    icon(it.image)
    for (const k of ["customTitle", "description", "buyButtonText"]) text(id, it[k], "shop." + k)
    if (it.cost !== undefined) { n(it.cost, "cost"); if (needP(id).cur[it.currency] === undefined) bad("unknown currency") }
    const u = it.userInput
    if (u) {
      if (!["text", "dropdown", "player"].includes(u.type)) bad("userInput type")
      if (u.type === "dropdown") { if (!u.dropdownOptions.length) bad("empty dropdown"); u.dropdownOptions.forEach((o) => text(id, o, "dropdown")); if (new Set(u.dropdownOptions).size !== u.dropdownOptions.length) bad("duplicate dropdown options " + u.dropdownOptions) }
    }
  }
  const setOpt = (id, k, v) => {
    const p = needP(id)
    if (!OPTS.has(k)) bad("unknown client option " + k)
    if (["RightInfoText", "middleTextLower", "middleTextUpper", "middleTextTop"].includes(k)) text(id, v, k)
    if (k === "music" && v !== null && !MUSIC.has(v)) bad("unknown music " + v)
    if (/Colour(Override)?$/.test(k) && v !== null && !/^#[0-9a-f]{6}$/.test(v)) bad("bad colour " + k)
    if (k === "cameraTint" && v !== null && (v.length !== 4 || v.some((c) => c < 0 || c > 1))) bad("bad tint")
    if (k === "gameCamera") { if (!["default", "fixed"].includes(v.mode)) bad("camera mode"); if (v.mode === "fixed") { v3(v.position, "cam"); v3(v.lookDirection, "cam") } }
    if (k === "blockReach" && !(n(v, "reach") >= 0 && v <= 20)) bad("blockReach")
    if (k === "dialogue" && v !== null) { for (const q in v) if (!["line", "speakerName", "voice", "animateIn"].includes(q)) bad("dialogue key " + q); text(id, v.line, "dialogue"); text(id, v.speakerName, "dialogue"); if (!["soft", "regular", "dark", "high-pitched", "gruff", "lively", "posh", "mechanical"].includes(v.voice)) bad("voice") }
    if (k === "groundArrowPath" && v !== null) { v3(v.target, "path"); if (!/^#[0-9a-f]{6}$/.test(v.colour)) bad("path colour") }
    if (k === "customButtons") for (const b of v) { icon(b.icon); text(id, b.description, "button"); if (!/^Key[THJKLUYX]$/.test(b.keycode)) bad("keycode " + b.keycode + " は本体の操作と重なる") } if (k === "customButtons" && new Set(v.map((b) => b.keycode)).size !== v.length) bad("keycode が重複")
    if (k === "lobbyLeaderboardInfo") for (const c in v) { text(id, v[c].displayName, "lb"); n(v[c].sortPriority, "lb") }
    p.opt[k] = v
  }
  const meshOpts = (type, o) => {
    const need = { Box: ["width", "height", "depth"], BloxdBlock: ["blockName", "size"], Person: [] }[type] || bad("mesh type " + type)
    const allow = need.concat(["hideDist", "autoRotate"], { Box: ["diffuseColor", "emissiveColor", "texture"], BloxdBlock: [], Person: ["textures", "pose", "size"] }[type])
    for (const k of need) if (o[k] === undefined) bad("mesh opt missing " + k)
    for (const k in o) if (!allow.includes(k)) bad("mesh opt " + k)
    for (const k of ["width", "height", "depth"]) if (o[k] !== undefined && !(n(o[k], k) > 0)) bad("mesh size " + k)
    if (o.size !== undefined) (Array.isArray(o.size) ? (v3(o.size, "size"), o.size) : [o.size]).forEach((q) => { if (!(n(q, "size") > 0)) bad("mesh size") })
    if (o.blockName) block(o.blockName)
    if (o.texture) block(o.texture)
    if (o.textures && !SKINS.has(o.textures.head)) bad("skin " + o.textures.head)
    for (const k of ["diffuseColor", "emissiveColor"]) if (o[k] !== undefined && (o[k].length !== 3 || o[k].some((c) => !(c >= 0 && c <= 255)))) bad("mesh colour")
  }
  const impl = {
    now: () => w.now, log: (m) => { w.logs.push(String(m)) },
    isNearInterrupt: () => w.calls > w.budget,
    getPlayerIds: () => Object.keys(w.players), getPlayerDbId: (id) => needP(id).db, getEntityName: (id) => needP(id).name,
    getPosition: (id) => (w.players[id] ? w.players[id].pos.slice() : w.meshes[id] ? w.meshes[id].pos.slice() : bad("getPosition " + id)),
    setPosition: (id, x, y, z) => { [x, y, z].forEach((q) => n(q, "setPosition")); const e = isEnt(id) || bad("setPosition on unknown " + id); e.pos = [x, y, z] },
    setVelocity: (id, x, y, z) => { needP(id); [x, y, z].forEach((q) => n(q, "vel")) },
    setCameraDirection: (id, d) => { needP(id).look = d; v3(d, "look") },
    getPlayerDbValue: (id, k) => { needP(id); if (w.failDb) throw new Error("db down"); const v = (w.db[w.players[id].db] || {})[k]; return v === undefined ? null : v },
    setPlayerDbValue: (id, k, v) => { needP(id); if (w.failDb) throw new Error("db down"); if (typeof v !== "string" && typeof v !== "number") bad("db value type " + k); if (typeof v === "number") n(v, k); if (String(v).length > 1500) bad("db value too long " + k + " " + v.length); (w.db[w.players[id].db] || (w.db[w.players[id].db] = {}))[k] = v },
    getLobbyDbValue: (k) => { if (w.failDb) throw new Error("db down"); return w.lobby[k] === undefined ? null : w.lobby[k] },
    setLobbyDbValue: (k, v) => { if (typeof v !== "string") bad("lobby value"); if (v.length > 2500) bad("lobby value too long " + k); w.lobby[k] = v },
    deleteLobbyDbValue: (k) => { delete w.lobby[k] },
    getBlock: (x, y, z) => { [x, y, z].forEach((q) => int(q, "getBlock")); if (!isLoaded(x, y, z)) { const c = chunk(x, y, z); if (!w.pending.has(c)) w.pending.set(c, w.tickNo + 4); return "Unloaded" } return w.blocks.get(x + "," + y + "," + z) || "Air" },
    isBlockInLoadedChunk: (x, y, z) => isLoaded(x, y, z),
    setBlock: (x, y, z, b) => { [x, y, z].forEach((q) => int(q, "setBlock")); block(b); if (!isLoaded(x, y, z)) throw new Error("chunk not loaded"); w.put(x, y, z, b) },
    setBlockRect: (a, b, name) => {
      v3(a, "rect"); v3(b, "rect"); block(name)
      for (let i = 0; i < 3; i++) { int(a[i], "rect"); int(b[i], "rect"); if (a[i] > b[i]) bad("rect not ordered") }
      if (w.onRect) w.onRect(a, b, name)
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { if (!isLoaded(x, y, z)) throw new Error("chunk not loaded"); w.put(x, y, z, name) }
    },
    updateMeshEntity: (id, type, o) => { const m = w.meshes[id]; if (!m) bad("update unknown mesh " + id); if (m.type !== type) bad("mesh type changed"); meshOpts(type, o); m.o = o; m.updates = (m.updates || 0) + 1 },
    attemptCreateMeshEntity: (type, o, name) => {
      meshOpts(type, o)
      if (name !== undefined) text(null, name, "meshName")
      if (Object.keys(w.meshes).length >= w.maxMesh) return null
      const id = "m" + w.nextId++
      w.meshes[id] = { type, o, name, pos: [0, 0, 0], seen: {} }
      return id
    },
    deleteMeshEntity: (id) => { if (!w.meshes[id]) bad("delete unknown mesh " + id); delete w.meshes[id]; return true },
    getEntitiesInRect: (a, b) => Object.keys(w.meshes).concat(Object.keys(w.players)).filter((e) => isEnt(e).pos.every((q, i) => q >= a[i] && q <= b[i])),
    setTargetedPlayerSettingForEveryone: (e, k, v, inc) => { if (typeof inc !== "boolean") bad("includeNewJoiners"); for (const id in w.players) eSet(id, e, k, v); if (inc) isEnt(e).def = Object.assign(isEnt(e).def || {}, { [k]: v }) },
    setOtherEntitySetting: (id, e, k, v) => { needP(id); eSet(id, e, k, v) },
    setOtherEntitySettings: (id, e, o) => { needP(id); for (const k in o) eSet(id, e, k, o[k]) },
    setClientOption: setOpt, setClientOptions: (id, o) => { for (const k in o) setOpt(id, k, o[k]) },
    getClientOption: (id, k) => { if (!OPTS.has(k)) bad("option " + k); return needP(id).opt[k] },
    sendMessage: (id, t, s) => { needP(id); log(id, text(id, t, "chat")); if (s && s.color && !/^#[0-9A-Fa-f]{6}$/.test(s.color)) bad("message colour " + s.color) },
    queueMiddleTextUpper: (id, t, ms) => { needP(id); text(id, t, "middle"); n(ms, "ms") },
    sendFlyingMiddleMessage: (id, t, d, ms) => { needP(id); text(id, t, "fly"); n(d, "dist"); n(ms, "life") },
    playSound: (id, s, v, r) => { needP(id); if (!SOUNDS.has(s)) bad("unknown sound " + s); n(v, "vol"); n(r, "rate"); if (v > 1 || v < 0 || r <= 0) bad("sound range " + s) },
    shakePlayerCamera: (id, i, ms) => { needP(id); if (!(i >= 0 && i <= 1)) bad("shake"); n(ms, "ms") },
    applyEffect: (id, e, ms, info) => { needP(id); if (e !== "Slowness" || !info) bad("effect") },
    setDirectionArrow: (id, a, pos, t) => { needP(id).arrows[a] = pos; v3(pos, "arrow"); text(id, t, "arrow") },
    clearDirectionArrow: (id, a) => { delete needP(id).arrows[a] },
    addQTE: (id, q) => {
      const p = needP(id), keys = { progressBar: ["progressStartValue", "progressDecreasePerTick", "progressPerClick", "canFail", "description", "clickIcon", "scale", "rotation"], rhythmClick: ["requiredSuccesses", "shrinkDurationMs", "toleranceFraction", "maxMisses", "label", "icon"], precisionBar: ["speed", "successZoneSize", "label", "icon", "scale", "rotation"],
        timedClick: ["timeWindow", "icon", "label", "showTimer", "scale", "rotation", "breatheCenter"], gravityBar: ["progressStartValue", "catchZoneSize", "moverSpeed", "moverErraticness", "gravity", "riseSpeed", "progressGainPerSecond", "progressDrainPerSecond", "canFail", "description", "icon"] }[q.type] || bad("qte type")
      for (const k in q.parameters) if (!keys.includes(k)) bad("qte param " + k)
      for (const k of keys) if (q.parameters[k] === undefined) bad("qte param missing " + k)
      text(id, q.parameters.label || q.parameters.description, "qte")
      if (q.type === "precisionBar" && !(q.parameters.successZoneSize > 0 && q.parameters.successZoneSize < 1)) bad("zone")
      const qid = "q" + w.nextId++
      p.qte = { id: qid, type: q.type, p: q.parameters }
      return qid
    },
    deleteQTE: (id, q) => { const p = needP(id); if (p.qte && p.qte.id === q) p.qte = null },
    addUiRequest: (id, o, ms) => { const p = needP(id); if (o.type !== "standard") bad("ui type"); text(id, o.title, "ui"); n(ms, "ms"); const r = "u" + w.nextId++; p.ui[r] = o.title; return r },
    deleteUiRequest: (id, r) => { delete needP(id).ui[r] },
    setCurrency: (id, k, o) => { n(o.amount, "amount"); icon(o.icon); needP(id).cur[k] = o.amount },
    setCurrencyAmount: (id, k, a) => { if (needP(id).cur[k] === undefined) throw new Error("no currency"); n(a, "amount"); if (a < 0) bad("negative currency"); w.players[id].cur[k] = a },
    createShopItemForPlayer: (id, c, k, it) => { const p = needP(id); shopItem(id, it); (p.shop[c] || (p.shop[c] = {}))[k] = JSON.parse(JSON.stringify(it)); it.mutated = 1; if (Object.keys(p.shop).length > 12) bad("too many categories") },
    resetShopItemForPlayer: (id, c, k) => { const s = needP(id).shop[c]; if (!s || !s[k]) bad("reset missing item " + c + "." + k); delete s[k] },
    configureShopCategoryForPlayer: (id, c, o) => { const p = needP(id); if (!p.shop[c]) bad("configure missing category " + c); text(id, o.customTitle, "category"); p.cats[c] = o },
    openShop: (id, toggle, cat) => { const p = needP(id); if (cat && !p.shop[cat]) bad("open missing category " + cat); const was = p.open; p.open = toggle ? !p.open : true; if (cat) p.cat = cat; if (p.open !== was) w.later.push(() => w.cb("onPlayerToggledShopMenu", id, p.open)) },
    setMaxPlayers: (a, b) => { int(a, "max"); int(b, "max") }
  }
  w.later = []
  w.put = (x, y, z, b) => { const k = x + "," + y + "," + z; if (b === "Air") w.blocks.delete(k); else w.blocks.set(k, b) }
  w.api = new Proxy({}, {
    get: (_, k) => {
      if (k === "ownerDbId") return w.ownerDbId
      if (k !== "log" && !F.api[k]) return () => bad("API method does not exist: " + String(k))
      const f = impl[k]
      if (!f) return () => bad("mock has no " + String(k))
      return (...a) => { w.calls++; if (w.chaos && k !== "log" && w.random() < w.chaos) throw new Error("chaos"); if (k !== "log" && a.length > F.api[k].length) bad("too many args for " + k)
        /* 実機は大きすぎる引数で「InternalError: Argument too large」になる（try / catch で受けられない）。上限は非公開なので、動いていた大きさの内側で見張る */
        if (k !== "log") for (const x of a) if (x !== null && (typeof x === "object" || typeof x === "string")) { const n = Buffer.byteLength(JSON.stringify(x)); if (n > (w.argMax[k] || (w.argMax[k] = 0))) w.argMax[k] = n; if (n > 1600) bad("Argument too large: " + k + " " + n) }
        return f(...a) }
    }
  })
  w.boot = (seed = 1) => {
    let s = seed
    const M = {}
    for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]
    M.random = () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296 }
    w.random = M.random
    w.ctx = vm.createContext({ api: w.api, Math: M })
    const src = fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8")
    vm.runInContext(src + "\n;globalThis.__g = { CFG, P, rooms, W, AG, meshSet, MAZE, SLOTS, ITEMS, GENRES, RARES, AWARDS, FLAG, inter, stepPos, mazeCell, roomRel, trendAt, PLAY, SPOTS, GAMES, PRODUCTS, PAGES, VTABS, FEATS, DAILY, WEEKLY, RANKS, dailyOf, weeklyOf, dayOf, mastery, goalMul, colCount, featCount, count, tutGoal, navGoal, tutShow, newGoals, uiPad, vStat, vTitle, hotGame, saleGame, gamePrice, fatigue, homeFx, startHome, homeBlock, matList, deskShow, openDesk, closeDesk, matRow, xList, PARTS, THUMBS, pcModel, pcView, padPos, AREA, makeVideo, publish, gear, cantPlace, zoneSize, placeItem, plan, SHOP, videoLines, flush, abs, mid, footprint, priceOf, cleanName, agencyTop, agSum }", w.ctx, { filename: "index.js" })
    w.g = w.ctx.__g
    w.langOf = (id) => (w.g.P[id] ? w.g.P[id].lang : null)
    for (const k of Object.keys(w.ctx)) if (/^(on[A-Z]|tick$|doPer)/.test(k) && k !== "tick" && !F.callbacks.includes(k)) w.violations.push("unknown callback " + k)
  }
  w.cb = (name, ...a) => { const f = w.ctx[name]; return f ? f(...a) : undefined }
  w.tick = (times = 1) => {
    for (let i = 0; i < times; i++) {
      w.now += 50; w.tickNo++; w.calls = 0
      for (const [c, t] of w.pending) if (t <= w.tickNo) { w.loaded.add(c); w.pending.delete(c) }
      w.cb("tick", 50)
      /* 前にも来た人は、入った時の言語選択で前回と同じ言語を押す */
      if (w.autoLang) for (const id in w.players) { const p = w.g && w.g.P[id]; if (p && p.loaded && !p.lang && p.oldLang) w.cb("onPlayerPressedButton", id, "lang_" + p.oldLang) }
      const l = w.later; w.later = []; l.forEach((f) => f())
      if (w.auto) for (const id in w.players) { const p = w.players[id]; if (p.qte && w.tickNo % 4 === 0) { const q = p.qte, r = w.auto(q, id); if (r === null) continue; p.qte = null; w.cb("onPlayerFinishQTE", id, q.id, r) } }
    }
  }
  w.sec = (s) => w.tick(Math.round(s * 20))
  w.join = (name, o = {}) => {
    const id = "p" + w.nextId++
    w.players[id] = { id, name, db: o.db || "db_" + name, pos: o.pos || [0.5, 1, 0.5], opt: { canEditCode: false }, cur: {}, shop: {}, cats: {}, ui: {}, arrows: {}, seen: {}, open: false, qte: null }
    for (const m in w.meshes) if (w.meshes[m].def) w.meshes[m].seen[id] = Object.assign({}, w.meshes[m].def)
    w.cb("onPlayerJoin", id, false)
    return id
  }
  w.leave = (id) => { w.cb("onPlayerLeave", id, false); delete w.players[id] }
  w.chat = (id, m) => w.cb("onPlayerChat", id, m, "global")
  w.buy = (id, c, k, input) => {
    const p = w.players[id], it = p.shop[c] && p.shop[c][k]
    if (!it) throw new Error("no shop item " + c + "." + k)
    if (it.canBuy === false) return "cannot"
    if (it.cost) { if (p.cur[it.currency] < it.cost) return "poor"; p.cur[it.currency] -= it.cost }
    if (it.userInput && it.userInput.type === "dropdown" && input === undefined) input = it.userInput.dropdownOptions[0]
    w.cb("onPlayerBoughtShopItem", id, c, k, it, input)
    return "ok"
  }
  /* 近くにあるメッシュを操作する。実際の操作距離に近い 5 ブロック以内だけ許可 */
  w.use = (id, test, key = "onPlayerAltAction") => {
    const p = w.players[id]
    const e = Object.keys(w.g.inter).find((k) => test(w.g.inter[k]) && Math.hypot(...w.meshes[k].pos.map((q, i) => q - p.pos[i])) < 5)
    if (!e) return false
    if (key === "onPlayerAltAction") w.cb(key, id, undefined, undefined, undefined, "Air", e)
    else w.cb(key, id, false, undefined, undefined, undefined, "Air", e)
    return true
  }
  /* PCの画面の操作。sit で席に座り、click で名前の合うボタンを（ページを送りながら）押す */
  w.sit = (id) => {
    const p = w.g.P[id]
    if (p.desk) return true
    const it = p.items.find((i) => i.t === "pc"); w.chat(id, "!home"); w.at(id, w.g.roomRel(p.room, it.u, 1, Math.max(1, it.v - 2))); w.tick(12)
    w.use(id, (i) => i.k === "pc" && i.r === p.room)
    for (let i = 0; i < 200 && !p.desk; i++) w.tick()
    return !!p.desk
  }
  w.press = (id, x) => { const d = w.g.P[id].desk; w.tick(6); while (w.now < w.g.P[id].clickLock) w.tick(); if (w.g.P[id].desk !== d || !w.meshes[x.e]) return false; w.cb("onPlayerAltAction", id, undefined, undefined, undefined, "Air", x.e); return true }
  w.click = (id, re) => {
    const p = w.g.P[id], D = p.desk
    if (!D) throw new Error("席に座っていない: " + re)
    for (let k = 0; k < 12; k++) {
      if (D.per === 8 && D.items.length === 8 && re.test(D.items[7].t) && !D.items.slice(0, 7).some((q) => re.test(q.t))) { const off = !!D.items[7].off; w.press(id, D.ui.find((x) => x.k === "next")); return off ? "off" : "ok" }
      const i = D.items.findIndex((q) => re.test(q.t))
      if (i < 0) throw new Error("ボタンがない " + re + ": " + D.items.map((q) => q.t).join(" / "))
      const row = D.ui.find((x) => x.k === "row" && D.off + x.i === i)
      if (row) { const off = !!D.items[i].off; w.press(id, row); return off ? "off" : "ok" }
      w.press(id, D.ui.find((x) => x.k === "next"))
    }
    throw new Error("ページを送っても出ない " + re)
  }
  w.nav = (id, ...res) => { w.sit(id); w.tick(6); const p = w.g.P[id]; while (p.desk && p.desk.stack.length) w.press(id, p.desk.ui.find((x) => x.k === "back")); let r; for (const q of res) r = w.click(id, q); return r }
  w.lines = (id, e) => { const v = w.meshes[e].seen[id] && w.meshes[e].seen[id].multilineTextBox, L = [[]]; if (!v) return []; for (const q of v.content) { if (q.icon) { L[L.length - 1].push(q); continue } q.str.split("\n").forEach((x, i) => { if (i) L.push([]); if (x) L[L.length - 1].push(Object.assign({}, q, { str: x })) }) } return L }
  w.body = (id) => { const D = w.g.P[id].desk; w.g.deskShow(w.g.P[id]); return w.lines(id, D.fix.title.e).concat(w.lines(id, D.text.e)).map((l) => l.map((q) => q.str || "").join("").trim()).filter(Boolean).join("\n") }
  /* 本体の描き方をまねて、画面のどこに出るかを求める。値は、カメラの中心からの角度の正接（右と上が正）。
     箱は座標が底の中心。文字の板は見る人から見て右に 0.6 + 幅の半分ずれ、上端が +2.1、1px = 1/320 ブロック */
  const px = (q) => parseFloat(q.style.fontSize), em = (x) => [...x].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 0.6 : 1), 0)
  const seen = (id, x, y, z, a, b) => { const c = w.players[id].opt.gameCamera, f = c.lookDirection[2], d = (z - c.position[2]) * f, X = (x - c.position[0]) * f, Y = y - c.position[1]; if (d <= 0.05) bad("カメラの後ろに出ている"); return [(X + a[0]) / d, (X + a[1]) / d, (Y + b[0]) / d, (Y + b[1]) / d] }
  w.boxRect = (id, e) => { const m = w.meshes[e]; return seen(id, m.pos[0], m.pos[1], m.pos[2], [-m.o.width / 2, m.o.width / 2], [0, m.o.height]) }
  w.textRect = (id, e) => {
    const L = w.lines(id, e), c = w.players[id].opt.gameCamera.position, m = w.meshes[e].pos, big = (l) => Math.max(...l.map(px))
    const wide = L.map((l) => l.reduce((n, q) => n + px(q) * (q.icon ? 1 : em(q.str)), 0)), W = Math.max(...wide) + 90, H = L.reduce((n, l) => n + big(l) + 30, 22)
    for (const l of L) { const n = l.reduce((n, q) => n + (q.icon ? 1 : [...q.str].length), 0); if (n > 32) bad("32文字を超えて折り返される " + n + ": " + l.map((q) => q.str || "").join("")) }
    if (W > 2048 || H > 2048) bad("文字の画像が大きすぎる")
    const dx = c[0] - m[0], dz = c[2] - m[2], n = Math.hypot(dx, dz), k = W / 640 + 0.6, last = L[L.length - 1]
    if (!w.meshes[e].seen[id].multilineTextBox.backgroundColor.endsWith(" 0)") ? false : Math.abs(W - Math.round(W)) > 0.6 || [W, H].some((x) => { const q = Math.ceil(x - 0.05); return q <= 1024 ? (q & (q - 1)) !== 0 : q % 64 !== 0 })) bad("文字の板の大きさが半端 " + W + "x" + H)
    void last
    /* 板の大きさを合わせるための、空白だけの行は枠の判定に入れない */
    const blank = (l) => l.every((q) => q.str && !q.str.trim()); let end = L.length; while (end > 1 && blank(L[end - 1])) end--
    const pad = L.slice(end).reduce((n, l) => n + big(l) + 30, 0), V = L.slice(0, end), wide1 = wide.slice(0, end)
    const skip = (l) => { let n = 0; for (const q of l) { if (q.str && !q.str.trim()) n += px(q) * em(q.str); else break } return n }, left = Math.min(...V.map(skip))
    return seen(id, m[0] - k * dz / n, m[1] + 2.1 - H / 640, m[2] + k * dx / n, [(-W / 2 + 15 + left) / 320, (-W / 2 + 15 + Math.max(...wide1)) / 320], [(-H / 2 + 8 + 11 + pad) / 320, (H / 2 - 22) / 320])
  }
  /* 素材と種類を選んで編集を始める */
  w.make = (id, style, re) => { w.sit(id); w.nav(id, /^(動画編集|Video editor)$/); if (w.g.P[id].desk && !w.g.P[id].desk.items.length) return "cannot"; w.click(id, re || /./); return w.click(id, style === "short" ? /ショート動画を作る|Make a Short/ : /長尺動画を作る|Make a long/) }
  w.at = (id, rel, dy = 0) => { const m = w.g.mid(rel); w.players[id].pos = [m[0], m[1] + dy, m[2]] }
  w.last = (id, re) => (w.msgs[id] || []).slice().reverse().find((m) => re.test(m))
  return w
}
module.exports = { makeWorld, EMOJI, JP, BLOCKS }

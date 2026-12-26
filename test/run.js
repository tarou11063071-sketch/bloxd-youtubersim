"use strict"
const assert = require("assert"), fs = require("fs"), path = require("path"), cp = require("child_process")
const { makeWorld, EMOJI } = require("./mock.js")
let pass = 0, fail = 0
function test(name, fn) {
  try { fn(); pass++; console.log("ok    " + name) } catch (e) { fail++; console.log("FAIL  " + name + "\n      " + (e.stack || e).split("\n").slice(0, 5).join("\n      ")) }
}
const clean = (w) => { assert.deepStrictEqual(w.violations, [], "API違反"); assert.deepStrictEqual(w.logs, [], "実行時エラー") }

/* 完成済みの街と所有者1人の状態を作る */
function town(o = {}) {
  const w = makeWorld(o)
  w.boot(o.seed || 1)
  w.auto = () => true
  const a = w.join("Owner", { db: "db_owner" })
  w.tick(5)
  w.chat(a, "!lang jp")
  w.chat(a, "!buildworld")
  for (let i = 0; i < 4000 && (w.g.W.build || !w.g.W.ready); i++) w.tick()
  assert(w.g.W.ready, "街が完成しない")
  w.sec(8)
  return { w, a, g: w.g }
}
function player(w, name, lang = "jp") { const id = w.join(name); w.tick(3); w.chat(id, "!lang " + lang); w.sec(3); return id }
const PASS = (b) => b === "Air" || b === "Cobweb" || /^Invisible .* Light$/.test(b)
/* 街の相対座標で歩けるかを調べる。1段ジャンプと落下のみ */
function walker(w) {
  const at = (x, y, z) => w.blocks.get(w.g.abs([x, y, z]).join()) || "Air"
  const free = (x, y, z) => PASS(at(x, y, z)) && PASS(at(x, y + 1, z))
  return (from, max = 60000) => {
    const seen = new Map([[from.join(), 0]]), q = [from]
    while (q.length && seen.size < max) {
      const [x, y, z] = q.shift(), d = seen.get([x, y, z].join())
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz
        let ny = null
        if (free(nx, y, nz)) { ny = y; while (ny > -3 && PASS(at(nx, ny - 1, nz))) ny-- }
        else if (PASS(at(x, y + 2, z)) && free(nx, y + 1, nz) && !/Fence/.test(at(nx, y, nz))) ny = y + 1
        if (ny === null || ny < 0) continue
        const k = [nx, ny, nz].join()
        if (!seen.has(k)) { seen.set(k, d + 1); q.push([nx, ny, nz]) }
      }
    }
    return seen
  }
}

console.log("== 構文と文字 ==")
test("node --check index.js がエラーゼロ", () => { const r = cp.spawnSync(process.execPath, ["--check", path.join(__dirname, "..", "index.js")]); assert.strictEqual(r.status, 0, String(r.stderr)) })
test("コードに絵文字・記号アイコンがない", () => { const s = fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8"); s.split("\n").forEach((l, i) => assert(!EMOJI.test(l), "行 " + (i + 1) + ": " + l)) })
test("コード全体が World Code の上限 512000 文字以内", () => assert(fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8").length < 512000))

console.log("== 参加と言語選択 ==")
test("初回は言語選択だけが出て、選ぶまで他のUIは出ない", () => {
  const w = makeWorld(); w.boot(); const a = w.join("Owner", { db: "db_owner" }); w.sec(3)
  const p = w.players[a]
  assert.deepStrictEqual(Object.keys(p.shop), ["lang"]); assert(p.open && p.cat === "lang"); assert(/Language|language/.test(JSON.stringify(p.opt.middleTextUpper)))
  w.buy(a, "lang", "en"); w.sec(3)
  assert.strictEqual(w.db.db_owner.ytsim_lang, "en"); assert.strictEqual(Object.keys(p.shop).length, 6); assert(!p.open); assert(w.last(a, /!buildworld/)); clean(w)
})
test("前にも来た人にも、入るたびに言語選択が出る。前回の言語に印が付き、選び直せる。進行は残る", () => {
  const { w, g } = town(); w.autoLang = false; w.db.db_Re = { ytsim_lang: "jp", ytsim_subs: 777, ytsim_coins: 50, ytsim_misc: JSON.stringify({ tut: 4 }) }; let b = w.join("Re"); w.sec(4)
  let W = w.players[b]; assert(!g.P[b].lang && W.open && W.cat === "lang"); assert(/Language|language/.test(JSON.stringify(W.opt.middleTextUpper))); assert.strictEqual([...W.opt.customButtons].map((q) => q.description).join("|"), "日本語（前回）|English"); assert.strictEqual(W.shop.lang.jp.isSelected, true); assert.strictEqual(W.shop.lang.en.isSelected, false); assert.strictEqual(g.P[b].room, -1)
  w.cb("onPlayerPressedButton", b, "lang_en"); w.sec(3); assert.strictEqual(g.P[b].lang, "en"); assert.strictEqual(g.P[b].subs, 777); assert(!W.open && g.P[b].room >= 0); assert.strictEqual(w.db.db_Re.ytsim_lang, "en"); w.leave(b); w.tick(5)
  b = w.join("Re"); w.sec(3); W = w.players[b]; assert(!g.P[b].lang); assert.strictEqual([...W.opt.customButtons].map((q) => q.description).join("|"), "日本語|English (last used)"); w.leave(b); w.tick(5); assert.strictEqual(w.db.db_Re.ytsim_lang, "en", "選ばずに出ても消えない"); assert.strictEqual(w.db.db_Re.ytsim_subs, 777)
  b = w.join("Re"); w.sec(2); w.cb("onPlayerPressedButton", b, "lang_jp"); w.sec(2); w.cb("onPlayerJoin", b, true); w.sec(2); assert.strictEqual(g.P[b].lang, "jp", "リセットでは聞かない"); clean(w)
})
test("どれだけ進んだ人でも、1回に渡すデータが実機の上限を超えない", () => {
  for (const lang of ["jp", "en"]) {
    const { w, g } = town(); const b = player(w, "Abcdefghijklmnop", lang), p = g.P[b]; p.subs = 98765432; p.coins = 9e9; p.totalViews = 9e10; p.items[0].lv = 5; p.misc.tut = 4
    for (const q of g.PLAY) for (let r = 0; r < 4; r++) p.mats[q][r] = 99; p.misc.spon = { g: 3, r: 999999, c: 0, exp: w.now + 9e5 }; p.misc.flame = { lost: 999999, until: w.now + 9e5 }; p.misc.collab = { n: "Abcdefghijklmnop" }; p.gd.star = 10; p.gd.bank = 5
    for (let i = 1; i <= 10; i++) p.games[i] = [1, 1]; for (let i = 0; i < 30; i++) { const v = g.makeVideo(p, { g: 3, x: 1 + (i % 10), r: 3, s: i % 2 ? "long" : "short", hits: 3 }); v.n = 1e5 + i; v.v = 9e8; p.vids.push(v) } p.videos = 1e5 + 30
    w.chat(b, "!agency create " + (lang === "jp" ? "あいうえおかきくけこさしすせそた" : "Abcdefghijklmnop")); w.sec(4); const r = Object.values(g.AG.rec)[0]; if (r) { for (let i = 0; i < 7; i++) r.m["db_xxxxxxxxxxxxxxxxxxxxxxxx" + i] = { n: "Abcdefghijklmno" + i, s: 98765432 } }
    w.chat(b, "!lang " + lang); w.sec(2)
    for (const pg of Object.keys(g.PAGES)) for (const tut of [4, 0, 1, 10, 5, 12, 13, 14]) for (const arg of pg === "video" ? [0, 1, 2, 3, 4, 5, 6].map((k) => ({ n: p.vids[p.vids.length - 1].n, k })) : [null]) {
      if (/^(work|shoot|game|style|channel)$/.test(pg)) continue
      if (!p.desk) w.sit(b); const D = p.desk; D.stack = [["home", null, 0, 0]]; D.page = pg; D.arg = arg; D.sel = D.off = 0; p.misc.tut = tut; g.deskShow(p)
    }
    p.misc.tut = 4; p.gd.col = p.gd.col.map(() => 15); p.gd.xp = p.gd.xp.map(() => 99999); for (const q of g.PLAY) for (let i = 1; i <= 10; i++) if (g.GENRES[q].home) p.xm[q + ":" + i] = [99, 99, 99, 99]
    for (const k of ["vlog", "mats", "games", "xmats", "items", "goals", "misc"]) p.dirty.add(k); if (r) g.AG.dirty.add(r.id); w.sec(12); g.flush(p); const M = Object.entries(w.argMax).sort((x, y) => y[1] - x[1]).slice(0, 5); console.log("      " + lang + " 最大 " + M.map((q) => q.join(" ")).join(", ")); assert(M[0][1] < 1600); clean(w)
  }
})
test("ボタンでも選べ、閉じると再表示、!lang で切替", () => {
  const w = makeWorld(); w.boot(); const a = w.join("Bob"); w.sec(3)
  w.players[a].open = false; w.cb("onPlayerToggledShopMenu", a, false); w.sec(5); assert(w.players[a].open)
  w.cb("onPlayerPressedButton", a, "lang_jp"); w.sec(1); assert.strictEqual(w.db.db_Bob.ytsim_lang, "jp")
  w.chat(a, "!lang"); w.sec(2); assert.strictEqual(w.db.db_Bob.ytsim_lang, "en"); assert.strictEqual(w.players[a].cats.gear.customTitle, "Gear"); clean(w)
})
test("一般プレイヤーは建築・!buildworld・!dev ができない", () => {
  const { w, g } = town(); const b = player(w, "Bob")
  assert.strictEqual(w.players[b].opt.canChange, false); w.chat(b, "!buildworld"); assert(w.last(b, /管理者専用/)); w.chat(b, "!dev coins 999"); assert.strictEqual(g.P[b].coins, g.CFG.startCoins); clean(w)
})

console.log("== 自動建築 ==")
test("!buildworld が完了し 10部屋・8ロケ地を検証して報告", () => { const { w, a } = town(); const m = w.last(a, /建築完了/); assert(/部屋 10\/10、ロケ地 8\/8、失敗 0 件/.test(m), m); clean(w) })
test("手順が時間切れで中断され続けても、分割して同じ街が完成する", () => {
  const ref = town().w, w = makeWorld(); w.boot(); const a = w.join("Owner", { db: "db_owner" }); w.tick(5); w.chat(a, "!lang jp"); w.chat(a, "!buildworld")
  const b = w.g.W.build, n = b.ops.length
  /* 強制中断は catch できず tick ごと打ち切られるので「回数だけ増えて手順が残った」状態を作って再現する */
  for (let i = 0; i < 6000 && w.g.W.build; i++) { if (i % 7 === 0) b.tries = 2; w.tick() }
  w.sec(8); assert(b.ops.length > n, "分割されていない"); assert(/10\/10.*8\/8、失敗 0/.test(w.last(a, /建築完了/)))
  assert.strictEqual(w.blocks.size, ref.blocks.size); for (const [k, v] of ref.blocks) assert.strictEqual(w.blocks.get(k), v, k); clean(w)
})
test("建て直しは確認が必要、stop で中止、再建築後も部屋と家具が戻る", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"); const before = w.blocks.size
  w.chat(a, "!buildworld"); assert(!g.W.build); w.chat(a, "!accept"); assert(g.W.build); w.tick(20); w.chat(a, "!buildworld stop"); assert(!g.W.build)
  w.chat(a, "!buildworld"); if (!g.W.build) w.chat(a, "!accept"); for (let i = 0; i < 4000 && !g.W.ready; i++) w.tick(); w.sec(8)
  assert.strictEqual(w.blocks.size, before); assert(g.P[b].room >= 0); assert.strictEqual(Object.keys(w.meshes).length, g.meshSet.size); clean(w)
})
test("コード保存後は街を自動認識し、残ったメッシュを掃除して続行", () => {
  const { w, a } = town(); const old = Object.keys(w.meshes); w.boot(5); w.sec(10)
  assert(w.g.W.ready); assert(old.every((e) => !w.meshes[e])); assert.strictEqual(w.g.P[a].room, 0); assert.strictEqual(Object.keys(w.meshes).length, w.g.meshSet.size); clean(w)
})
test("全10部屋・広場・8ロケ地が歩いてつながっている", () => {
  const { w, g } = town(), seen = walker(w)(g.CFG.town.spawn), C = g.CFG.spots
  const need = { "horror cam": g.mazeCell(C.horror.camCell).map((v, i) => (i === 0 ? v + 1 : v)), "horror start": C.horror.start, "cook start": C.cooking.start, "obby start": C.challenge.start, arcade: [20, 1, -45] }
  for (let r = 0; r < 10; r++) need["room" + r] = g.roomRel(r, 6, 1, 2)
  for (const k in C) need["tp " + k] = C[k].tp
  C.cooking.points.forEach((p, i) => (need["food" + i] = p)); C.gaming.cabinets.forEach((x) => (need["cab" + x] = [x, 1, C.gaming.cabZ + 1]))
  need.rod = [C.travel.rod[0] + 1, 1, C.travel.rod[2]]; need.dance = C.music.start; need.race = C.sports.start; need.lab = C.science.start
  C.sports.gates.forEach((q, i) => (need["gate" + i] = q)); C.science.flaskX.forEach((x) => (need["flask" + x] = [x, 1, C.science.flaskZ + 1]))
  for (let i = 0; i < 9; i++) need["pad" + i] = [Math.floor(g.padPos(i)[0]), 2, Math.floor(g.padPos(i)[2])]
  for (const k in need) assert(seen.has(need[k].join()), k + " に歩いて行けない " + need[k])
  for (const k of seen.keys()) { const [x, , z] = k.split(",").map(Number); assert(Math.abs(x) <= 40 && z > g.AREA.z[0] && z <= 38, "場外に出られる " + k) }
})
test("アスレチックは全22段が跳べる間隔で、頭上も空いている", () => {
  const { w, g } = town(), C = g.CFG.spots.challenge, at = (x, y, z) => w.blocks.get(g.abs([x, y, z]).join()) || "Air"
  const cells = (i) => { const p = g.stepPos(i), y = p[1] - 1, a = []; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (at(p[0] + dx, y, p[2] + dz) !== "Air") a.push([p[0] + dx, p[2] + dz]); return a }
  let max = 0
  for (let i = 0; i < C.steps; i++) {
    const y = g.stepPos(i)[1]
    for (const c of cells(i)) if (!C.camSteps.includes(i)) for (let h = 0; h < 4; h++) assert.strictEqual(at(c[0], y + h, c[1]), "Air", "頭上 " + i)
    if (!i) continue
    const gap = Math.min(...cells(i - 1).flatMap((a) => cells(i).map((b) => Math.hypot(Math.max(0, Math.abs(a[0] - b[0]) - 1), Math.max(0, Math.abs(a[1] - b[1]) - 1)))))
    max = Math.max(max, gap)
  }
  console.log("      最大の隙間 " + max.toFixed(2) + " ブロック（高さ +1）"); assert(max <= 2.6, "隙間 " + max)
})
test("迷路は入口からカメラ、カメラから出口まで通れる", () => {
  const { w, g } = town(), C = g.CFG.spots.horror, cam = g.mazeCell(C.camCell), a = walker(w)([-17, 1, -31]), k = [cam[0] + 1, 1, cam[2]].join()
  console.log("      最短: 入口からカメラ " + a.get(k) + " 歩、カメラから出口 " + walker(w)([cam[0] + 1, 1, cam[2]]).get([-16, 1, -46].join()) + " 歩")
  assert(a.get(k) > 45 && a.get(k) < 140)
})

console.log("== 部屋と家具 ==")
test("10人に別々の部屋、11人目は待機、退出で解放して自動割当", () => {
  const { w, a, g } = town(); const ids = [a]; for (let i = 2; i <= 10; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en"))
  assert.strictEqual(new Set(ids.map((i) => g.P[i].room)).size, 10)
  const x = player(w, "Late"); assert.strictEqual(g.P[x].room, -1); assert(w.last(x, /満室/)); const r = g.P[ids[4]].room; w.leave(ids[4]); w.tick(5); assert.strictEqual(g.P[x].room, r); clean(w)
})
test("全家具を買って配置でき、効果が上がり、PCまで歩ける。退出で全て撤去", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b], base = w.blocks.size - 0, meshes0 = Object.keys(w.meshes).length - g.rooms[p.room].mesh["pc1x26@6,9"].length
  const g0 = g.gear(p); p.coins = 1e9; w.tick(25)
  for (const k in g.ITEMS) for (let i = 0; i < (k === "pc" ? 4 : g.ITEMS[k].max); i++) {
    w.chat(b, "!home"); w.cb("onPlayerBoughtShopItem", b, g.ITEMS[k].cat, k, {}, undefined); w.sec(1)
    if (k !== "pc") { const n = p.items.length - 1; assert.strictEqual(p.items[n].t, k, k); assert.strictEqual(w.buy(b, "place", "i" + n), "ok"); assert(p.items[n].u != null, k + " " + i + " が置けない: " + w.last(b, /./)) }
    w.sec(1)
  }
  const G = g.gear(p); for (const k in G) assert(G[k] > g0[k], k)
  assert.strictEqual(p.items[0].lv, 5); assert(g.zoneSize(p) > 0.3)
  p.shields = 7; w.chat(b, "!store 1"); w.chat(b, "!place 1 1"); w.sec(1); const n = Object.values(g.rooms[p.room].mesh).flat().length; console.log("      全家具+盾のメッシュ数 " + n + " / 部屋"); assert(n <= g.CFG.mesh.perRoom)
  const pc = p.items[0], seen = walker(w)(g.roomRel(p.room, 6, 1, 2)), near = [...seen.keys()].some((k) => { const c = k.split(",").map(Number), m = g.roomRel(p.room, pc.u, 1, pc.v); return Math.hypot(c[0] - m[0], c[2] - m[2]) < 3 }); assert(near, "PCに近づけない")
  const room = p.room; w.leave(b); w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, meshes0); assert.strictEqual(w.blocks.size, base - 3, "ブロックが残っている"); assert.strictEqual(g.rooms[room].owner, null)
  const c = w.join("Bob"); w.sec(2); assert.strictEqual(g.P[c].items.length, p.items.length); assert.deepStrictEqual(g.P[c].items.map((i) => i.u), p.items.map((i) => i.u)); void a; clean(w)
})
test("立ち位置への配置・入口や重なりの拒否・収納・スロット指定", () => {
  const { w, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b]; p.coins = 5000; w.tick(25); w.buy(b, "furn", "plant"); w.sec(1)
  w.at(b, g.roomRel(p.room, 6, 1, 2)); w.chat(b, "!place 2 here"); assert(w.last(b, /blocks the door/))
  w.at(b, g.roomRel(p.room, 3, 1, 5)); w.buy(b, "place", "i1", "Where I stand"); assert.deepStrictEqual([p.items[1].u, p.items[1].v], [3, 5]); assert.notStrictEqual(Math.floor(w.players[b].pos[0]), g.mid(g.roomRel(p.room, 3, 1, 5))[0] - 0.5)
  w.chat(b, "!place 2 1"); assert(w.last(b, /overlaps/)); w.sec(1); w.buy(b, "place", "i1", "3: back right"); assert.strictEqual(p.items[1].u, 10); w.sec(1); w.buy(b, "place", "i1", "Put away"); assert.strictEqual(p.items[1].u, null)
  const s = w.players[b].shop.place.i0.userInput.dropdownOptions; assert(s.length > 5); clean(w)
})
test("コイン不足・上限では買えず、画面の残高も正しく戻る", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.coins = 100; w.tick(25); w.cb("onPlayerBoughtShopItem", b, "gear", "camera", {}, undefined); assert.strictEqual(p.items.length, 1); assert.strictEqual(w.players[b].cur.ytcoins, 100)
  p.coins = 1e6; for (let i = 0; i < 3; i++) w.cb("onPlayerBoughtShopItem", b, "gear", "mic", {}, undefined); assert.strictEqual(p.items.filter((i) => i.t === "mic").length, 1); assert.strictEqual(w.players[b].cur.ytcoins, 1e6 - 500); clean(w)
})

console.log("== ロケ地のミニアクション ==")
const mats = (p, i) => p.mats[i].reduce((a, b) => a + b, 0)
test("アスレチック: 受付必須・高さ必須・各カメラ1回・頂上で終了", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.challenge
  w.at(b, g.stepPos(C.camSteps[0])); assert(w.use(b, (i) => i.k === "chcam" && i.i === 0)); assert.strictEqual(mats(p, 0), 0)
  w.sec(1); w.at(b, C.start); assert(w.use(b, (i) => i.k === "ch")); assert(p.run); assert(w.players[b].arrows.goal)
  for (let i = 0; i < 4; i++) { w.sec(1); w.at(b, g.stepPos(C.camSteps[i])); w.use(b, (q) => q.k === "chcam" && q.i === i); assert.strictEqual(mats(p, 0), i + 1); w.sec(1); w.use(b, (q) => q.k === "chcam" && q.i === i); assert.strictEqual(mats(p, 0), i + 1) }
  assert(!p.run && !w.players[b].arrows.goal); w.sec(2); w.at(b, C.start); w.use(b, (i) => i.k === "ch"); assert(!p.run, "クールダウン"); clean(w)
})
test("レストラン: 5個湧く・拾う・撮影台で獲得・時間切れで失敗", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.cooking; const vis = () => g.W.food.filter((e) => w.meshes[e].seen[b].canSee === true).length
  assert.strictEqual(vis(), 0); w.at(b, C.start); w.use(b, (i) => i.k === "ck"); assert.strictEqual(vis(), 5)
  for (const i of p.run.left.slice()) { w.at(b, C.points[i]); w.tick(5) }
  assert.strictEqual(p.run.got, 5); assert.strictEqual(vis(), 0); w.sec(1); w.at(b, C.cam); w.players[b].pos[2] += 1; w.use(b, (i) => i.k === "ckcam"); assert.strictEqual(mats(p, 1), 1); assert(!p.run)
  w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "ck"); w.sec(42); assert(!p.run); assert.strictEqual(mats(p, 1), 1); assert.strictEqual(vis(), 0); clean(w)
})
test("お化け屋敷: 奥で撮影し脱出で確定、演出は終了時に必ず解除", () => {
  const { w, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], C = g.CFG.spots.horror, o = w.players[b].opt
  w.at(b, C.start); w.use(b, (i) => i.k === "hr"); assert.strictEqual(o.fogBlockDistanceOverride, 11); w.sec(1)
  for (const c of g.MAZE.way) { w.at(b, g.mazeCell(c)); w.tick(6) }
  assert.strictEqual(Object.keys(p.run.scared).length, 2); w.at(b, g.mazeCell(C.camCell)); w.use(b, (i) => i.k === "hrcam"); assert(p.run.shot); assert.strictEqual(mats(p, 2), 0)
  for (const c of g.MAZE.out) { w.at(b, g.mazeCell(c)); w.tick(6) } w.at(b, [-15, 1, -46]); w.tick(6); assert.strictEqual(mats(p, 2), 1); w.sec(1)
  for (const k of ["fogBlockDistanceOverride", "fogColourOverride", "skyLightColourOverride", "ambientLightColourOverride", "cameraTint", "music"]) assert.strictEqual(o[k], null, k)
  w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "hr"); w.sec(2); w.chat(b, "!home"); assert(!p.run); assert.strictEqual(o.fogBlockDistanceOverride, null); clean(w)
})
test("ゲームセンター: 3ステージ突破数で素材が変わる", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; const types = []; w.auto = (q) => { types.push(q.type); return true }
  w.at(b, [20, 1, -45]); w.use(b, (i) => i.k === "gm"); w.sec(5); assert.deepStrictEqual(types, ["progressBar", "rhythmClick", "precisionBar"]); assert.strictEqual(mats(p, 3), 1); assert(p.mats[3][0] === 0, "全突破で N は出ない")
  w.auto = () => false; w.sec(6); w.use(b, (i) => i.k === "gm"); w.sec(2); assert.strictEqual(mats(p, 3), 2); w.auto = () => null; w.sec(6); w.use(b, (i) => i.k === "gm"); w.sec(16); assert(!p.qte && !p.run, "放置で終了"); assert.strictEqual(w.players[b].qte, null); clean(w)
})
test("釣り: アタリとやり取りの2段階。大物ほど高レア、離れると中止", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.travel, types = []; w.auto = (q) => { types.push(q.type); return true }
  w.at(b, [C.rod[0] + 1, 1, C.rod[2]]); assert(w.use(b, (i) => i.k === "fish")); assert(p.run); w.sec(10); assert.deepStrictEqual(types, ["timedClick", "gravityBar"]); assert(!p.run); assert.strictEqual(mats(p, 5), 1)
  w.auto = () => false; w.sec(5); w.use(b, (i) => i.k === "fish"); w.sec(8); assert(!p.run); assert.strictEqual(mats(p, 5), 2); assert(w.last(b, /アタリを逃した/))
  w.auto = () => null; w.sec(5); w.use(b, (i) => i.k === "fish"); w.sec(1); w.chat(b, "!town"); w.sec(1); assert(!p.run && !w.players[b].qte); w.sec(5); w.at(b, [C.rod[0] + 1, 1, C.rod[2]]); w.use(b, (i) => i.k === "fish"); w.sec(60); assert(!p.run && !p.qte, "放置で終了"); assert.strictEqual(w.players[b].qte, null); clean(w)
})
test("ライブステージ: 光るパネルは本人だけに見え、歩く速さで全部踏める", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.music, lit = (id) => g.W.pads.filter((e) => w.meshes[e].seen[id].canSee === true).length
  assert.strictEqual(g.W.pads.length, 9); w.at(b, C.start); assert(w.use(b, (i) => i.k === "dance")); assert.strictEqual(lit(b), 1); assert.strictEqual(lit(a), 0)
  const P0 = w.players[b]; P0.pos[1] = w.g.CFG.origin[1] + 2
  for (let i = 0; i < 2000 && p.run; i++) { const o = g.CFG.origin, q = g.padPos(p.run.pad), dx = q[0] + o[0] - P0.pos[0], dz = q[2] + o[2] - P0.pos[2], d = Math.hypot(dx, dz), v = 4 * 0.05; if (d > 0.1) { P0.pos[0] += dx / d * Math.min(v, d); P0.pos[2] += dz / d * Math.min(v, d) } w.tick() }
  assert(w.last(b, /ステージ成功 10\/10/), w.last(b, /ステージ成功|観客/)); assert.strictEqual(mats(p, 6), 1); assert.strictEqual(p.mats[6][0], 0); assert.strictEqual(lit(b), 0); assert.strictEqual(P0.opt.music, null)
  w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "dance"); assert(p.run); w.sec(35); assert(!p.run); assert.strictEqual(mats(p, 6), 1, "立っているだけでは素材なし"); assert.strictEqual(lit(b), 0); clean(w)
})
test("陸上トラック: 角を順番に回って計測、近道や逆走では進まない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.sports, G = C.gates, P0 = w.players[b]
  const lap = (speed) => { w.at(b, C.start); assert(w.use(b, (i) => i.k === "race")); for (let i = 0; i < 2000 && p.run; i++) { const m = g.mid(G[p.run.i]), dx = m[0] - P0.pos[0], dz = m[2] - P0.pos[2], d = Math.hypot(dx, dz), v = speed * 0.05; P0.pos[0] += dx / d * Math.min(v, d); P0.pos[2] += dz / d * Math.min(v, d); w.tick() } return Number(w.last(b, /記録/).match(/([\d.]+)秒/)[1]) }
  const fast = lap(5.6); w.sec(6); const slow = lap(2.5); console.log("      1周: 秒速5.6ブロックで " + fast + " 秒、2.5で " + slow + " 秒"); assert(fast < C.medals[0] && slow < C.medals[2]); assert.strictEqual(mats(p, 7), 2)
  w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "race"); w.at(b, G[0]); w.tick(6); assert.strictEqual(p.run.i, 1); w.at(b, G[3]); w.tick(6); w.at(b, G[5]); w.tick(6); assert.strictEqual(p.run.i, 1); w.sec(91); assert(!p.run, "時間切れ"); assert.strictEqual(mats(p, 7), 2); clean(w)
})
test("研究所: 3・4・5個の順番当て、間違えると爆発、表示中は選べない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], C = g.CFG.spots.science, at = (i) => w.at(b, [C.flaskX[i], 1, C.flaskZ + 1])
  at(0); w.use(b, (i) => i.k === "flask"); assert(w.last(b, /先に研究員/)); w.sec(1); w.at(b, C.start); assert(w.use(b, (i) => i.k === "lab")); const r = p.run; w.sec(1); at(r.seq[0]); w.use(b, (i) => i.k === "flask" && i.i === r.seq[0]); assert.strictEqual(r.i, 0)
  for (let k = 0; k < 3; k++) { const n = r.seq.length; assert.strictEqual(n, 3 + k); while (w.now < r.show) w.tick(); for (const c of r.seq.slice()) { at(c); w.tick(13); assert(w.use(b, (i) => i.k === "flask" && i.i === c)) } }
  assert(!p.run); assert.strictEqual(mats(p, 8), 1); assert.strictEqual(p.mats[8][0], 0); w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "lab"); w.sec(4); const c = (p.run.seq[0] + 1) % 4; at(c); w.use(b, (i) => i.k === "flask" && i.i === c); assert(!p.run); assert(w.last(b, /成功した調合 0\/3/)); assert.strictEqual(mats(p, 8), 2)
  w.sec(6); w.at(b, C.start); w.use(b, (i) => i.k === "lab"); w.sec(25); assert(!p.run, "時間切れ"); clean(w)
})
test("難しいルートほど平均レア度が高い", () => {
  const { w } = town(); const avg = [0, 1, 2, 3].map((t) => { let s = 0; for (let i = 0; i < 4000; i++) s += require("vm").runInContext("roll(" + t + ")", w.ctx); return s / 4000 }); console.log("      平均レア度 " + avg.map((x) => x.toFixed(2)).join(" -> ")); assert(avg.every((x, i) => !i || x > avg[i - 1] + 0.3))
})

console.log("== 動画の編集・投稿・個別データ ==")
function post(w, id, style = "short", hits = 3, re) {
  const p = w.g.P[id], old = w.auto; let n = 0
  for (let i = 0; i < 900 && p.job; i++) w.tick()
  w.auto = () => n++ < hits; const v0 = p.videos; assert.strictEqual(w.make(id, style, re), "ok"); for (let i = 0; i < 1200 && p.videos === v0; i++) w.tick(); w.auto = old; assert.strictEqual(p.videos, v0 + 1); return p.vids[p.vids.length - 1]
}
test("PCの前に座ると画面が開き、動画編集から3回勝負で C/B/A/S、素材を1つ消費", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(p.room, 6, 1, 7)); assert(w.use(b, (i) => i.k === "pc" && i.r === p.room)); assert.strictEqual(p.pc.st, "boot"); w.sec(7); assert(p.desk && !w.players[b].open); assert.strictEqual(w.players[b].opt.gameCamera.mode, "fixed"); assert.strictEqual(w.make(b, "short"), "cannot")
  for (let h = 0; h <= 3; h++) { p.mats[1][1] = 1; const v = post(w, b, h % 2 ? "long" : "short", h); assert.strictEqual(v.q, h); assert.strictEqual(p.mats[1][1], 0); w.sec(8) }
  assert.strictEqual(p.videos, 4); clean(w)
})
test("他人のPCは使えず、PCのブロックを直接クリックしても開ける", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(g.P[a].room, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); assert(w.last(b, /他の人のPC/)); w.sec(1); w.chat(b, "!home"); w.players[b].open = false
  const m = g.abs(g.roomRel(p.room, 6, 1, 9)); w.cb("onPlayerClick", b, false, m[0], m[1], m[2], "Maple Wood Planks", null); w.sec(7); assert(p.desk); clean(w)
})
test("素材の選択が反映され、使い切った素材の古い選択では別の素材を消費しない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; p.mats[2][0] = 1; w.nav(b, /^動画編集$/); assert(/SSR/.test(p.desk.items[0].t)); w.click(b, /ホラー/); const old = p.desk.items.find((q) => /ショート動画を作る/.test(q.t)).run
  w.click(b, /ショート動画を作る/); w.sec(7); assert.strictEqual(p.mats[2][0], 0); assert.strictEqual(p.mats[0][3], 1); w.sec(30); assert(!p.job); old(); w.sec(1); assert(w.last(b, /その素材はもうありません/)); assert.strictEqual(p.mats[0][3], 1); assert(!p.edit); clean(w)
})
test("各動画の視聴回数・高評価・低評価・コメントを一覧と詳細で確認でき、合計と一致", () => {
  const { w, g } = town({ seed: 9 }); const b = player(w, "Bob", "en"), p = g.P[b]; for (let i = 0; i < 6; i++) { p.mats[i % 4][i % 4] = 1; post(w, b, i % 2 ? "long" : "short", i % 4); w.sec(8) }
  assert.strictEqual(p.vids.length, 6); assert.strictEqual(p.vids.reduce((s, v) => s + v.v, 0), p.totalViews)
  for (const v of p.vids) { for (const k of ["v", "l", "d", "c"]) assert(Number.isInteger(v[k]) && v[k] >= 0, k); assert(v.l + v.d <= v.v && v.c <= v.v); w.nav(b, /^Analytics$/, new RegExp("^#" + v.n + " ")); const d = w.body(b); for (const re of [/Views [\d,]+/, /Likes [\d,]+/, /Dislikes [\d,]+/, /Comments [\d,]+/, /Subs [+-]/, /Income \+/]) assert(re.test(d), d) }
  w.msgs[b] = []; w.chat(b, "!video 3"); assert(w.last(b, /Views: [\d,]+ .*Likes: .*Dislikes: .*Comments: /)); w.chat(b, "!videos"); assert(w.last(b, /#6 .*Views .*Likes .*Dislikes .*Comments/)); clean(w)
})
test("伸び演出の間は HUD が少しずつ増え、最後に確定値と一致する。確定値は投稿時に保存済み", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; const c0 = p.coins; post(w, b, "long", 3); assert(p.rev); const cur = w.players[b].cur.ytcoins; assert(cur < p.coins && cur >= c0); assert.strictEqual(w.db.db_Bob.ytsim_subs, p.subs); w.sec(8); assert(!p.rev); assert.strictEqual(w.players[b].cur.ytcoins, p.coins); assert.deepStrictEqual(Object.assign({}, w.players[b].seen[b].lobbyLeaderboardValues), { subs: p.subs, views: p.totalViews, coins: p.coins }); clean(w)
})
test("トレンド2.0倍・機材・レア度・品質・コラボ・事務所の倍率が効く", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 5000; const T = g.trendAt(w.now), O = g.PLAY.find((x) => x !== T)
  const avg = (e, k = "v", f) => { let s = 0, n = 0; for (let i = 0; i < 6000; i++) { const v = g.makeVideo(p, Object.assign({ g: O, r: 1, s: "long", hits: 2 }, e)); if (v.f & (g.FLAG.viral | g.FLAG.flame)) continue; s += v[k]; n++ } void f; return s / n }
  const base = avg({}), near = (x, y) => assert(Math.abs(x / y - 1) < 0.05, x + " vs " + y); near(avg({ g: T }), base * 2); near(avg({ r: 3 }), base * 4.4 / 1.6); near(avg({ hits: 3 }), base * 2.4 / 1.5)
  const s0 = avg({}, "sb"), c0 = avg({}, "co"); p.misc.collab = { n: "X" }; near(avg({}), base * 1.5); near(avg({}, "sb"), s0 * 1.5); p.misc.collab = null
  p.coins = 1e5; w.chat(b, "!agency create Alpha"); g.AG.rec[p.ag.id].m.zz = { n: "Z", s: 5 }; near(avg({}, "sb"), s0 * 1.15); near(avg({}, "co"), c0 * 1.15)
  assert(avg({ s: "short" }, "sb") > s0 * 1.4); assert(avg({ s: "short" }, "co") < c0 * 0.7); clean(w)
})
test("編集を放置・途中退出しても素材と進行が失われない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][0] = 2; w.auto = () => null; w.make(b, "short"); w.sec(85); assert.strictEqual(p.videos, 1); assert.strictEqual(p.vids[0].q, 0); w.sec(10); w.make(b, "short"); w.sec(2); assert(p.edit); w.leave(b); assert.strictEqual(w.db.db_Bob.ytsim_videos, 2); clean(w)
})

console.log("== PC本体 ==")
const screen = (w, r) => { const x = w.g.rooms[r].lit.find((q) => q.tag === "screen"); return w.meshes[x.eid] }
test("電源オフ・起動・デスクトップ・スリープ・シャットダウンで画面の色と文字が変わり、周りの人にも見える", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], r = p.room, tag = (id) => { const q = screen(w, r).seen[id].nameTagInfo; return q ? q.content[0].str : "" }, glow = () => screen(w, r).o.emissiveColor.join()
  w.chat(b, "!home"); w.sec(1); assert.strictEqual(tag(a), ""); assert.strictEqual(glow(), "4,4,6"); w.at(b, g.roomRel(r, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); w.sec(1); assert.strictEqual(tag(b), "Starting up"); assert.strictEqual(tag(a), "起動中"); w.sec(6); assert(p.desk); assert.strictEqual(tag(b), "", "座っている本人には重ねて出さない"); assert.strictEqual(tag(a), "PCを操作中")
  w.press(b, p.desk.ui.find((x) => x.k === "back")); assert(!p.desk); w.sec(1); assert.strictEqual(tag(b), "Channel studio"); assert.strictEqual(tag(a), "チャンネル管理")
  const on = glow(); w.chat(b, "!town"); w.sec(23); assert.strictEqual(p.pc.st, "sleep"); assert.strictEqual(tag(a), ""); assert.notStrictEqual(glow(), on); w.chat(b, "!home"); w.sec(1); w.at(b, g.roomRel(r, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); assert.strictEqual(p.pc.st, "on", "スリープからは即復帰"); assert(p.desk)
  w.nav(b, /^System$/, /^Shut down$/); assert.strictEqual(p.pc.st, "off"); assert(!p.desk); w.sec(1); assert.strictEqual(tag(b), ""); clean(w)
})
test("編集のあと書き出しとアップロードが進み、待つ間も撮影でき、撮影中は公開を待つ", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][1] = 2; w.make(b, "long"); for (let i = 0; i < 600 && !p.job; i++) w.tick(); assert(p.job && !p.job.up); assert.strictEqual(p.videos, 0)
  w.sec(1); assert(/書き出し中/.test(w.body(b))); w.make(b, "short"); assert(w.last(b, /書き出し中です/)); assert.strictEqual(p.mats[0][1], 1)
  w.at(b, g.CFG.spots.horror.start); w.use(b, (i) => i.k === "hr"); assert(p.run); w.sec(25); assert.strictEqual(p.videos, 0, "撮影中は公開しない"); w.chat(b, "!home"); w.sec(1); assert.strictEqual(p.videos, 1); assert(!p.job); w.sec(9)
  w.make(b, "short"); for (let i = 0; i < 600 && !p.job; i++) w.tick(); w.leave(b); assert.strictEqual(w.db.db_Bob.ytsim_videos, 2, "書き出し中の退出でも投稿される"); clean(w)
})
test("CPU・GPU・メモリ・ストレージを交換でき、効果が出て保存される。本体Lv+1が上限", () => {
  const { w, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], g0 = g.gear(p); p.coins = 1e7; const NM = { cpu: /^CPU/, gpu: /^GPU/, ram: /^RAM/, ssd: /^Storage/ }
  for (const k of Object.keys(g.PARTS)) { assert.strictEqual(w.nav(b, /^System$/, NM[k]), "ok"); w.sec(1); assert.strictEqual(p.misc.pc[k], 2); assert.strictEqual(w.click(b, NM[k]), "off", "本体Lv1では2まで"); assert.strictEqual(p.misc.pc[k], 2) }
  const c0 = p.coins; for (let i = 0; i < 4; i++) { assert.strictEqual(w.nav(b, /^System$/, /^Upgrade PC/), "ok"); w.sec(2); assert(p.desk, "強化しても席に座ったまま") } assert.strictEqual(p.items[0].lv, 5); assert(p.coins < c0); for (let i = 0; i < 3; i++) for (const k of Object.keys(g.PARTS)) { assert.strictEqual(w.nav(b, /^System$/, NM[k]), "ok", k + i); w.sec(1) }
  assert.deepStrictEqual(Object.assign({}, p.misc.pc), { cpu: 5, gpu: 5, ram: 5, ssd: 5 }); const G = g.gear(p); assert(G.view > g0.view + 0.8 && G.zone > g0.zone + 0.1)
  w.nav(b, /^System$/, /^Shut down$/); w.sec(1); w.at(b, g.roomRel(p.room, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); w.tick(24); assert.strictEqual(p.pc.st, "on", "最速SSDは1秒で起動"); p.mats[0][0] = 1; w.make(b, "long"); for (let i = 0; i < 300 && !p.job; i++) w.tick(); assert(p.job.render < 4500 && p.job.upload < 3100)
  w.leave(b); const c = w.join("Bob"); w.sec(1); assert.strictEqual(g.P[c].misc.pc.gpu, 5); assert.strictEqual(g.P[c].pc.st, "off"); clean(w)
})
test("分析・タスクマネージャー・受信メール・サムネイル設定が動く", () => {
  const { w, g } = town({ seed: 5 }); const b = player(w, "Bob"), p = g.P[b]; for (let i = 0; i < 7; i++) { p.mats[g.PLAY[i]][1] = 1; post(w, b, i % 2 ? "long" : "short", 2); w.sec(8) }
  p.misc.spon = null; p.nextSpon = w.now + 1e9; w.nav(b, /^動画と分析$/, /チャンネル全体/); for (const re of [/平均再生/, /高評価率 \d+%/, /得意ジャンル/, /最高 #/, /最近5本の伸び/]) assert(re.test(w.body(b)), w.body(b)); w.nav(b, /^PCの管理$/); assert(/CPU \d+%.*コア/.test(w.body(b)))
  p.subs = 5000; p.nextSpon = 0; w.sec(3); assert(p.misc.spon); w.nav(b); assert(p.desk.items.find((q) => q.t === "受信メール").b === "新着"); w.click(b, /^受信メール$/); assert(/報酬 \+/.test(w.body(b))); w.click(b, /断る/); assert(!p.misc.spon); assert.strictEqual(p.desk.items.length, 0)
  p.mats[0][0] = 1; w.nav(b, /^動画編集$/, /./, /釣りタイトル/); assert.strictEqual(p.misc.th, 2); assert(/サムネイル: 釣り/.test(w.body(b))); const avg = (th, k) => { p.misc.th = th; let s = 0, n = 0; for (let i = 0; i < 5000; i++) { const v = g.makeVideo(p, { g: 0, r: 1, s: "long", hits: 2 }); if (v.f & (g.FLAG.viral | g.FLAG.flame)) continue; s += v[k]; n++ } return s / n }
  assert(avg(2, "v") > avg(0, "v") * 1.2); assert(avg(2, "d") > avg(0, "d") * 3); assert(avg(0, "l") > avg(1, "l") * 1.2); clean(w)
})
test("PCのモデルは机の上に収まり、部品が浮いたり重なって消えたりしない", () => {
  const { g } = town()
  for (let lv = 1; lv <= 5; lv++) { const M = g.pcModel(lv).map((m) => ({ x: [m[1] - m[4] / 2, m[1] + m[4] / 2], y: [m[2] - m[5] / 2, m[2] + m[5] / 2], z: [m[3] - m[6] / 2, m[3] + m[6] / 2], t: m[9] }))
    assert.strictEqual(M.length, 23); for (const m of M) assert(m.x[0] >= -1.5 && m.x[1] <= 1.5 && m.z[0] >= -0.5 && m.z[1] <= 0.5 && m.y[0] >= 1.99, "机からはみ出す Lv" + lv + " " + JSON.stringify(m))
    const s = M.find((m) => m.t === "screen"), f = M[2], c = M[6]; assert(s.z[0] < f.z[0] && s.x[0] > f.x[0] && s.y[0] > f.y[0], "液晶が枠より前"); for (const q of [M[8], M[9]]) assert(q.z[1] <= s.z[0] + 1e-9 && q.x[0] >= s.x[0] - 1e-9 && q.y[0] >= s.y[0] - 1e-9, "ウィンドウが液晶の中"); assert(f.x[1] <= c.x[0], "画面と本体が重なる Lv" + lv); assert(M[7].z[0] < c.z[0])
    const touch = (a, b) => ["x", "y", "z"].every((k) => a[k][0] <= b[k][1] + 0.011 && b[k][0] <= a[k][1] + 0.011); for (const m of M) assert(m.y[0] <= 2.011 || M.some((q) => q !== m && touch(m, q)), "宙に浮いた部品 Lv" + lv + " " + JSON.stringify(m)) }
})
test("ロケ地4か所だった頃のセーブデータと街を引き継ぐ", () => {
  const db = { db_owner: { ytsim_lang: "jp", ytsim_subs: 1234, ytsim_mats: "[[1,2,3,4],[0,0,0,0],[5,0,0,0],[0,0,0,9]]", ytsim_misc: JSON.stringify({ tut: 9, flame: null, spon: null, collab: null }) } }, w = makeWorld({ db }); w.boot()
  const m = w.g.abs([0, -1, -8]); w.blocks.set(m.join(), "Block of Moonstone"); const a = w.join("Owner", { db: "db_owner" }); w.sec(4); const p = w.g.P[a]; assert.strictEqual(p.subs, 1234); assert.strictEqual(p.mats.length, 13); assert.strictEqual(p.mats[3][3], 9); assert.strictEqual(p.mats[8][0], 0); assert.deepStrictEqual(Object.assign({}, p.misc.pc), { cpu: 1, gpu: 1, ram: 1, ssd: 1 })
  assert(!w.g.W.ready); assert(w.last(a, /8か所に増えました/)); w.chat(a, "!buildworld"); if (!w.g.W.build) w.chat(a, "!accept"); for (let i = 0; i < 4000 && !w.g.W.ready; i++) w.tick(); assert(/8\/8/.test(w.last(a, /建築完了/))); clean(w)
})

console.log("== イベント ==")
test("ライブ配信は1万人で解放、20秒でスパチャが入り結果を表示", () => {
  const { w, g } = town({ seed: 4 }); const b = player(w, "Bob"), p = g.P[b]; assert.strictEqual(w.nav(b, /^ライブ配信$/), "off"); p.subs = 20000; const c = p.coins; w.nav(b, /^ライブ配信$/, /雑談配信/); assert(p.live); w.sec(9); assert(p.live); w.sec(12); assert(!p.live); assert(p.coins > c); assert(w.last(b, /スパチャ \+/)); assert(w.last(b, /配信結果/)); assert(p.subs > 20000); w.sec(1); w.nav(b, /^ライブ配信$/, /雑談配信/); assert(!p.live); assert(w.last(b, /次の配信まで/)); clean(w)
})
test("炎上で登録者と収益が下がり、謝罪動画で回復しボーナスが入る", () => {
  const { w, g } = town({ seed: 3 }); const b = player(w, "Bob"), p = g.P[b]; p.subs = 50000; let v = null
  for (let i = 0; i < 200 && !p.misc.flame; i++) { p.mats[0][0] = 1; const s = p.subs; v = post(w, b, "short", 1); if (p.misc.flame) assert(p.subs < s) }
  assert(p.misc.flame, "炎上が発生しない"); assert(v.d > v.l, "低評価が多い"); w.sec(9); w.nav(b, /^受信メール$/); assert(/炎上/.test(w.body(b))); const s = p.subs, lost = p.misc.flame.lost, n = p.videos; assert(p.coins > 0); w.click(b, /謝罪動画を投稿/); assert(p.subs > s + lost); assert(!p.misc.flame); assert.strictEqual(p.videos, n + 1); w.sec(9); w.nav(b, /^受信メール$/); assert(!p.desk.items.some((q) => /謝罪/.test(q.t))); clean(w)
})
test("企業案件が自動で発生し、指定ジャンルの投稿で追加報酬", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 3000; w.sec(100); const s = p.misc.spon; assert(s); assert(w.last(b, /企業案件.*追加報酬 \+[\d,]+ Coins/)); p.mats[s.g][0] = 1; const c = p.coins; const v = post(w, b); assert(v.f & g.FLAG.sponsor); assert(p.coins >= c + s.r, "追加報酬"); assert(!p.misc.spon); p.nextSpon = 0; w.sec(2); assert(p.misc.spon); w.sec(490); assert(!p.misc.spon || p.misc.spon.exp > w.now); clean(w)
})
test("トレンドは5分ごとに必ず変わり、12ジャンルが均等に回る。謝罪は出ない", () => {
  const { w, g } = town(); const c = {}; let prev = -1; for (let i = 0; i < 4800; i++) { const x = g.trendAt(i * 300000 + 5); assert.notStrictEqual(x, prev); prev = x; c[x] = (c[x] || 0) + 1 } assert.deepStrictEqual(Object.keys(c).map(Number), [...g.PLAY]); assert(Object.values(c).every((n) => n === 400), JSON.stringify(c))
  const b = player(w, "Bob"); w.msgs[b] = []; w.sec(301); assert(w.last(b, /\[トレンド\]/)); assert(/トレンド.*x2\.0/.test(w.players[b].opt.RightInfoText.map((x) => x.str).join(""))); clean(w)
})
test("コラボは5ブロック以内で承諾すると双方の次の動画に付く", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"); w.at(a, [0, 1, 0]); w.at(b, [9, 1, 0]); w.chat(a, "!collab"); assert(w.last(a, /5ブロック以内/)); w.at(b, [4, 1, 0]); w.chat(a, "!collab"); const ui = Object.keys(w.players[b].ui)[0]; w.cb("onUiRequestResponded", b, ui, true); assert(g.P[a].misc.collab && g.P[b].misc.collab)
  g.P[b].mats[0][0] = 1; w.chat(b, "!lang en"); w.sec(1); const v = post(w, b); assert(v.f & g.FLAG.collab); assert(!g.P[b].misc.collab && g.P[a].misc.collab); w.sec(1); w.at(a, [0, 1, 0]); w.at(b, [1, 1, 0]); g.P[a].misc.collab = null; w.chat(b, "!collab"); w.chat(a, "!deny"); assert(!g.P[a].misc.collab); clean(w)
})
test("登録者 10万・100万・1000万で盾が正面の壁に付き、全員へ各言語で通知", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], blk = ["Block of Iron", "Block of Gold", "Block of Diamond"];
  [1e5, 1e6, 1e7].forEach((n, i) => { p.subs = n - 1; p.misc.flame = null; for (let k = 0; k < 30 && !(p.shields & (1 << i)); k++) { p.mats[0][3] = 1; w.chat(b, "!lang en"); w.sec(1); post(w, b); w.sec(8); p.subs = Math.max(p.subs, n - 1) } assert(p.shields & (1 << i)); w.sec(1); assert.strictEqual(w.blocks.get(g.abs(g.roomRel(p.room, [3, 6, 9][i], 4, 10)).join()), blk[i]) })
  assert(w.last(a, /ダイヤの盾/)); assert(w.last(b, /Diamond Award/)); const r = p.room; w.leave(b); w.sec(1); assert.strictEqual(w.blocks.get(g.abs(g.roomRel(r, 6, 4, 10)).join()), g.CFG.rooms[r].accent); clean(w)
})

console.log("== 事務所・ランキング・保存 ==")
test("設立・招待・申請・承認・脱退・除名・解散・ランキング", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"), c = player(w, "Cat"), A = g.P[a], B = g.P[b], C = g.P[c]; w.chat(a, "!dev coins 6000"); w.sec(1)
  assert.strictEqual(w.buy(a, "agency", "create", "!"), "ok"); assert.strictEqual(A.coins, 6000); assert.strictEqual(w.players[a].cur.ytcoins, 6000, "失敗時は返金"); w.buy(a, "agency", "create", "Star Works"); assert(A.ag); assert.strictEqual(A.coins, 1000); w.sec(1)
  w.buy(a, "agency", "invite", b); w.chat(b, "!accept"); assert.strictEqual(B.ag.id, A.ag.id); w.sec(1); assert(w.players[c].shop.agency.join); w.buy(c, "agency", "join"); assert(!C.ag); w.sec(1); w.buy(a, "agency", "ok", "Cat"); assert(C.ag); A.subs = 100; B.subs = 50; C.subs = 7; w.sec(2); w.chat(c, "!agency rank"); assert(w.last(c, /1\. Star Works {2}157人/), w.last(c, /Star/))
  w.chat(c, "!agency leave"); assert(!C.ag); w.chat(a, "!agency kick Bob"); assert(!B.ag); w.chat(a, "!agency leave"); assert(A.ag); w.sec(11); assert(Object.keys(w.lobby).some((k) => /ag_/.test(k))); w.chat(a, "!agency disband"); assert(!A.ag); w.sec(11); assert(!Object.keys(w.lobby).some((k) => /ag_/.test(k))); clean(w)
})
test("事務所はコード再起動・別ロビーでも維持、オフライン除名も反映", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"); g.P[a].coins = 9000; w.chat(a, "!agency create Nova"); w.chat(a, "!agency invite Bob"); w.chat(b, "!accept"); w.leave(b); w.chat(a, "!agency kick Bob"); w.sec(11); w.boot(2); w.sec(5); assert.strictEqual(w.g.P[a].ag.n, "Nova"); const b2 = w.join("Bob"); w.sec(2); assert(!w.g.P[b2].ag); clean(w)
  w.sec(5); const { w: x } = (() => { const y = makeWorld({ db: w.db }); y.boot(3); return { w: y } })(); const a2 = x.join("Owner", { db: "db_owner" }); x.sec(3); assert.strictEqual(x.g.P[a2].ag.n, "Nova"); assert.strictEqual(x.g.agencyTop()[0].n, "Nova"); clean(x)
})
test("全データが保存され、再参加で完全に復元", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[2][1] = 3; for (let i = 0; i < 30; i++) { p.mats[1][2] = 1; post(w, b); w.sec(8) } p.mats[2][1] = 3; w.chat(b, "!dev mats"); w.sec(6)
  const snap = JSON.stringify([p.subs, p.coins, p.totalViews, p.videos, p.items, p.mats, p.vids, p.shields]); g.flush(p); const keys = Object.keys(w.db.db_Bob); for (const k of ["lang", "subs", "coins", "totalViews", "videos", "items", "mats", "vlog0", "vlog3", "misc"]) assert(keys.includes("ytsim_" + k), k); w.leave(b); const c = w.join("Bob"); w.sec(1); const q = w.g.P[c]; assert.strictEqual(JSON.stringify([q.subs, q.coins, q.totalViews, q.videos, q.items, p.mats, q.vids, q.shields]), snap); assert.strictEqual(q.vids.length, 24); assert.strictEqual(q.lang, "jp"); clean(w)
})
test("DBの読み込み失敗時に既存データを上書きしない。復旧後に読み込む", () => {
  const db = { db_Bob: { ytsim_lang: "jp", ytsim_subs: 777, ytsim_coins: 50 } }, w = makeWorld({ db }); w.boot(); w.failDb = true; const b = w.join("Bob"); w.sec(3); w.failDb = false; w.sec(3); assert.strictEqual(w.g.P[b].subs, 777); w.leave(b); assert.strictEqual(db.db_Bob.ytsim_subs, 777)
  w.failDb = true; const c = w.join("Bob"); w.sec(12); w.failDb = false; w.sec(6); w.leave(c); assert.strictEqual(db.db_Bob.ytsim_subs, 777); assert.deepStrictEqual(w.violations, [])
})
test("壊れた保存データでも起動できる", () => {
  const db = { db_Bob: { ytsim_lang: "en", ytsim_subs: "abc", ytsim_items: "{bad", ytsim_mats: "[1,2]", ytsim_vlog0: "[[1]]", ytsim_misc: "null", ytsim_agency: "{}" } }, w = makeWorld({ db }); w.boot(); const b = w.join("Bob"); w.sec(3); assert.strictEqual(w.g.P[b].subs, 0); assert.strictEqual(w.g.P[b].items[0].t, "pc"); assert.deepStrictEqual(w.violations, [])
})
test("リーダーボード列・HUD項目・事務所掲示板が揃っている", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"); w.sec(4); assert.deepStrictEqual(Object.keys(w.players[a].opt.lobbyLeaderboardInfo), ["name", "subs", "views", "coins"]); const h = w.players[a].opt.RightInfoText.map((x) => x.str).join(""); for (const k of ["登録者", "コイン", "事務所", "トレンド", "素材", "企業案件", "部屋"]) assert(h.includes(k), k)
  const e = w.players[b].opt.RightInfoText.map((x) => x.str).join(""); for (const k of ["Subs", "Coins", "Agency", "Trend", "Footage", "Sponsor", "Room"]) assert(e.includes(k), k); const boards = Object.values(w.meshes).filter((m) => m.seen[b] && m.seen[b].multilineTextBox); assert.strictEqual(boards.length, 2); void g; clean(w)
})
test("箱は底の中心が座標になる本体の仕様に合わせて置かれ、PCの部品が設計どおりの位置に組み上がる", () => {
  const { w, a, g } = town(), p = g.P[a], it = p.items[0]
  for (let lv = 1; lv <= 5; lv++) {
    it.lv = lv; p.pc.st = "on"; g.rooms[p.room].dirty = true; w.sec(2); assert(g.pcView(p).win); const m = g.mid(g.roomRel(p.room, it.u, 0, it.v)), f = g.CFG.rooms[p.room].face === "S" ? 1 : -1, key = Object.keys(g.rooms[p.room].mesh).find((k) => k.startsWith("pc" + lv)), E = g.rooms[p.room].mesh[key].map((e) => w.meshes[e]), M = g.pcModel(lv); assert.strictEqual(E.length, M.length)
    M.forEach((q, i) => { if (q[9] === "win" || q[9] === "wbar") return; const e = E[i]; assert(Math.abs(e.pos[1] + e.o.height / 2 - m[1] - q[2]) < 1e-6 && Math.abs(e.pos[0] - m[0] - q[1] * f) < 1e-6 && Math.abs(e.pos[2] - m[2] - q[3] * f) < 1e-6, "ずれた部品 " + i) })
    const of = (t) => { const i = M.findIndex((q) => q[9] === t); return E[i] }, s = of("screen"), n = of("win"), b = of("wbar"); assert(n.pos[1] >= s.pos[1] && n.pos[1] + n.o.height <= s.pos[1] + s.o.height + 1e-6, "ウィンドウが液晶からはみ出す"); assert(Math.abs(b.pos[1] + b.o.height - n.pos[1] - n.o.height) < 1e-6 && Math.abs(b.o.width - n.o.width) < 1e-6, "題名の帯がずれる")
  }
  clean(w)
})

console.log("== PCの画面の操作 ==")
test("Bキーのショップに PC の機能は残っておらず、全部PCの画面から行ける", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], W = w.players[b]; assert.deepStrictEqual(Object.keys(W.shop).sort(), ["agency", "furn", "gear", "lang", "place", "travel"]); const v0 = p.videos; p.mats[0][0] = 1
  for (const [c, k] of [["create", "short"], ["create", "live"], ["pc", "cpu"], ["videos", "v1"]]) w.cb("onPlayerBoughtShopItem", b, c, k, {}, undefined); w.sec(1); assert(!p.edit && !p.live && p.videos === v0 && p.misc.pc.cpu === 1)
  w.sit(b); assert.deepStrictEqual([...p.desk.items.map((q) => q.t)], ["動画編集", "動画と分析", "ゲーム", "おうち撮影", "ライブ配信", "受信メール", "PCの管理", "やりこみ"]); clean(w)
})
test("画面は本人だけに見え、文字とボタンの位置がそろい、カメラに全部収まる。閉じると全部消える", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b], n0 = Object.keys(w.meshes).length
  for (let lv = 1; lv <= 5; lv++) {
    p.items[0].lv = lv; g.rooms[p.room].dirty = true; w.sec(1); w.sit(b); const D = p.desk, cam = w.players[b].opt.gameCamera, z = w.meshes[D.ui[0].e].pos[2], half = Math.abs(cam.position[2] - z) * Math.tan(Math.PI / 6)
    assert.strictEqual(D.all.length, 28); for (const page of ["home", "games", "edit"]) { D.page = page; D.stack.length = 0; if (page !== "home") D.stack.push(["home", null, 0, 0]); g.deskShow(p); const on = (e) => w.meshes[e].seen[b].canSee !== false, V = Math.tan(cam.fov * Math.PI / 360)
      assert.strictEqual(on(D.fix.win.e), page !== "home"); assert.strictEqual(!!w.lines(b, D.fix.title.e).length, page !== "home"); if (page !== "home") assert(D.ui.filter((x) => x.k === "close").every((x) => on(x.e)))
      for (const e of D.all) { const m = w.meshes[e]; assert.strictEqual(m.seen[a].canSee, false); assert(!m.seen[a].nameTagInfo && !m.seen[a].multilineTextBox); if (m.o.width < 0.01) continue; const R = w.boxRect(b, e); assert(R[2] > -V && R[3] < V, "画面の上下がはみ出す " + R); assert(Math.max(-R[0], R[1]) < V * 1.45, "横長の画面で左右がはみ出す " + R); if (e !== D.all[0]) assert(Math.max(-R[0], R[1]) < V * 4 / 3 * 1.02, "4:3 の画面で左右がはみ出す") }
      const R = D.ui.filter((x) => on(x.e)).map((x) => w.boxRect(b, x.e)); for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) assert(R[i][1] <= R[j][0] + 1e-6 || R[j][1] <= R[i][0] + 1e-6 || R[i][3] <= R[j][2] + 1e-6 || R[j][3] <= R[i][2] + 1e-6, "ボタンが重なる") }
    const x = D.ui.find((q) => q.k === "close"); w.press(b, x); assert.strictEqual(D.page, "home", "×でホームへ戻る")
    const f = Math.sign(z - cam.position[2]); assert((w.players[b].pos[2] - cam.position[2]) * f < 0, "体がカメラの後ろ"); assert(Math.hypot(...w.players[b].pos.map((q, i) => q - w.meshes[D.ui[0].e].pos[i])) < 4.5, "手が届く")
    w.press(b, D.ui.find((x) => x.k === "back")); assert(!p.desk); w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, n0); assert.strictEqual(w.players[b].opt.gameCamera.mode, "default"); assert.strictEqual(w.players[b].opt.customButtons[0].id, "home")
  }
  clean(w)
})
test("U/K/L/J/H のキーだけでも全部操作でき、長押しで連打にならず、他の人は押せない", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b], key = (k) => { w.tick(3); w.cb("onPlayerPressedButton", b, "pc_" + k) }; w.sit(b); key("down"); key("down"); assert.strictEqual(p.desk.sel, 2); key("up"); assert.strictEqual(p.desk.sel, 1); key("down"); key("ok"); assert.strictEqual(p.desk.page, "games"); for (let i = 0; i < 8; i++) key("down"); assert.strictEqual(p.desk.off, 7); key("ok"); assert.strictEqual(p.desk.arg, 9); key("back"); assert.strictEqual(p.desk.page, "games"); assert.strictEqual(p.desk.sel, 8); key("back"); assert.strictEqual(p.desk.page, "home")
  const row = p.desk.ui.find((x) => x.k === "row" && x.i === 2); w.tick(10); for (let i = 0; i < 20; i++) { w.cb("onPlayerAltAction", b, undefined, undefined, undefined, "Air", row.e); w.tick(2) } assert.strictEqual(p.desk.page, "games", "押しっぱなしで先へ進まない"); assert.strictEqual(p.desk.stack.length, 1)
  w.tick(10); const d = JSON.stringify([p.desk.page, p.desk.sel]); w.cb("onPlayerAltAction", a, undefined, undefined, undefined, "Air", row.e); assert.strictEqual(JSON.stringify([p.desk.page, p.desk.sel]), d); assert(w.last(a, /他の人のPC/)); key("exit"); assert(!p.desk); w.cb("onPlayerPressedButton", b, "pc_ok"); clean(w)
})
test("歩く・移動・収納・退出・言語変更で席を立ち、画面が残らない。手前がふさがると案内する", () => {
  const { w, g } = town(); let b = player(w, "Bob"), p = g.P[b]; const n0 = Object.keys(w.meshes).length
  for (const f of [() => { w.players[b].pos[0] += 1.2 }, () => w.chat(b, "!town"), () => w.chat(b, "!go 2"), () => w.chat(b, "!lang jp"), () => { p.items[0].u = p.items[0].v = null; g.rooms[p.room].dirty = true }]) { p.items[0].u = 6; p.items[0].v = 9; g.rooms[p.room].dirty = true; w.sec(1); assert(w.sit(b)); w.tick(10); assert(p.desk); f(); w.sec(1); assert(!p.desk, String(f)) }
  p.items[0].u = 6; p.items[0].v = 9; g.rooms[p.room].dirty = true; w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, n0); w.sit(b); w.leave(b); w.tick(5); assert.strictEqual(Object.keys(w.meshes).length, n0 - g.pcModel(1).length)
  b = player(w, "Cat"); p = g.P[b]; p.items.push({ t: "shelf", lv: 1, u: null, v: null }, { t: "chair", lv: 1, u: null, v: null }); w.chat(b, "!home"); w.chat(b, "!place 2 6"); assert.strictEqual(p.items[1].u, null); assert(w.last(b, /手前2マスは空けて/)); w.chat(b, "!place 3 6"); assert.strictEqual(p.items[2].u, 6); w.sec(1); assert(w.sit(b)); const ch = Object.keys(g.rooms[p.room].mesh).find((k) => k.startsWith("chair")); for (const e of g.rooms[p.room].mesh[ch]) assert.strictEqual(w.meshes[e].seen[b].canSee, false); g.closeDesk(p); for (const e of g.rooms[p.room].mesh[ch]) assert.strictEqual(w.meshes[e].seen[b].canSee, true)
  p.items[1].u = 6; p.items[1].v = 7; g.rooms[p.room].dirty = true; w.sec(1); w.at(b, g.roomRel(p.room, 5, 1, 7)); w.use(b, (i) => i.k === "pc" && i.r === p.room); w.sec(1); assert(!p.desk); assert(w.last(b, /2マス空けて/)); clean(w)
})
test("PCを置けるどの場所でも座れて、画面と体が壁に入らない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; let n = 0
  for (const [u, v] of [...g.SLOTS].map((q) => [q[0], q[1]])) { if (g.cantPlace(p, p.items[0], u, v)) continue; p.items[0].u = u; p.items[0].v = v; g.rooms[p.room].dirty = true; w.sec(1); w.chat(b, "!home"); w.at(b, g.roomRel(p.room, u, 1, v - 1)); w.tick(8); w.use(b, (i) => i.k === "pc" && i.r === p.room); if (!p.desk) w.sec(7); assert(p.desk, "座れない " + u + "," + v + " " + w.last(b, /./)); const lo = g.mid(g.roomRel(p.room, 1, 0, 1)), hi = g.mid(g.roomRel(p.room, 11, 0, 9)); for (const q of [w.players[b].pos, w.players[b].opt.gameCamera.position]) assert(q[2] > Math.min(lo[2], hi[2]) - 0.25 && q[2] < Math.max(lo[2], hi[2]) + 0.25, "壁の中 " + v); g.closeDesk(p); n++ }
  console.log("      座れた場所 " + n + " か所"); assert(n >= 10); clean(w)
})
test("日本語でも英語でも、全ページの文字が枠からはみ出さず、小さくなりすぎない", () => {
  const { w, g } = town({ seed: 9 }); const em = (x) => [...x].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 0.56 : 1), 0), px = (q) => parseInt(q.style.fontSize, 10); let small = 99, small2 = 99
  for (const lang of ["jp", "en"]) {
    const b = player(w, "L" + lang, lang), p = g.P[b]; p.subs = 54321; p.items[0].lv = 2; for (let i = 1; i <= 10; i++) p.games[i] = [1, 1]; for (let i = 0; i < 12; i++) { p.mats[g.PLAY[i]][i % 4] = 2; const G = g.PLAY[i], x = G === 3 ? 9 : G === 11 ? 4 : 0; p.vids.push(Object.assign(g.makeVideo(p, { g: G, x, r: i % 4, s: "long", hits: 3 }), { n: i + 1 })) } p.xm["3:9"] = [1, 1, 1, 1]; p.misc.spon = { g: 3, r: 99999, c: 0, exp: w.now + 9e5 }; p.misc.flame = { lost: 1234, until: w.now + 9e5 }; g.rooms[p.room].dirty = true; w.sec(1); w.sit(b)
    const L = [["home"], ["edit"], ["style", [3, 1, 9]], ["style", [0, 0, 0]], ["videos", 0], ["channel"], ["games"], ["game", 9], ["game", 1], ["studio"], ["shoot", 9], ["shoot", 10], ["shoot", 11], ["shoot", 12], ["live"], ["mail"], ["system"], ["goals"], ["missions"], ["feats"], ["album"], ["mastery"], ["hall"], ["hall", 1]]; for (const v of p.vids) for (let k = 0; k < 7; k++) L.push(["video", { n: v.n, k }])
    for (const [page, arg] of L) { const D = p.desk; D.page = page; D.arg = arg; D.stack = page === "home" ? [] : [["home", null, 0, 0]]; D.off = D.sel = 0; do { g.deskShow(p); const inside = (e, B, n) => { const A = w.textRect(b, e); assert(A[0] > B[0] && A[1] < B[1] && A[2] > B[2] && A[3] < B[3], page + " " + n + " が枠からはみ出す: " + w.lines(b, e).map((l) => l.map((q) => q.str || "*").join("")).join(" / ") + " " + A.map((q) => q.toFixed(3)) + " 枠 " + B.map((q) => q.toFixed(3))) }
      const S = w.boxRect(b, D.all[1]), bar = w.boxRect(b, D.all[2]), rows = D.ui.filter((x) => w.meshes[x.e].seen[b].canSee !== false); let left = S[1]
      const cells = rows.map((x) => { const R = w.boxRect(b, x.e), e = page === "home" && x.k !== "back" ? (R[1] - R[0]) : 0; return [R[0] - e * 0.12, R[1] + e * 0.12, R[2] - e * 0.26, R[3]] }); cells.forEach((A, i) => cells.slice(0, i).forEach((B) => assert(A[1] <= B[0] + 1e-6 || B[1] <= A[0] + 1e-6 || A[3] <= B[2] + 1e-6 || B[3] <= A[2] + 1e-6, page + " 名前が隣と重なる"))); const TB = w.textRect(b, D.text.e); void left
      for (const x of rows) { const A = cells[rows.indexOf(x)]; inside(x.txt.e, A, "ボタン"); assert(TB[1] < A[0] || TB[0] > A[1] || TB[3] < A[2] || TB[2] > A[3], page + " 説明がボタンに重なる"); for (const l of w.lines(b, x.txt.e)) for (const q of l) if (q.str && q.str.trim()) small = Math.min(small, px(q)) }
      if (page === "home") { inside(D.text.e, [S[0], S[1], bar[3], S[3]], "説明") } else { const F = w.boxRect(b, D.fix.win.e), H = w.boxRect(b, D.fix.bar.e), k = (n) => w.boxRect(b, D.ui.find((x) => x.k === n).e); inside(D.text.e, [F[0], F[1], F[2], H[2]], "説明"); inside(D.fix.title.e, [k("back")[1], k("close")[0], H[2], H[3]], "題名") }
      inside(D.fix.tray.e, [w.boxRect(b, D.ui.find((x) => x.k === "back").e)[1], bar[1], bar[2], bar[3]], "タスクバー")
      small2 = Math.min(small2, px(w.lines(b, D.text.e)[0][0])); D.off += D.per } while (D.off < D.items.length) }
    g.closeDesk(p)
  }
  console.log("      一番小さい文字: ボタン " + small + "px、説明 " + small2 + "px（画面の高さ 1400px）"); assert(small >= 20 && small2 >= 28); clean(w)
})
test("!pctext で文字の高さと大きさを変えられ、保存される", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.sit(b); const q = p.desk.text, y0 = w.meshes[q.e].pos[1], z = () => parseFloat(w.lines(b, q.e)[1][0].style.fontSize), z0 = z(); w.chat(b, "!pctext 1"); assert.strictEqual(w.meshes[q.e].pos[1], y0); w.chat(a, "!pctext -0.2 1"); assert(Math.abs(w.meshes[q.e].pos[1] - y0 + 0.2) < 1e-9); w.chat(a, "!pctext 0 0.5"); assert.strictEqual(z(), z0 / 2); assert.strictEqual(JSON.parse(w.lobby.ytsim_pctext2)[1], 0.5); clean(w)
})

console.log("== 自宅の撮影・ゲーム ==")
const homeRun = (w, id, wins = 3) => { const p = w.g.P[id]; let n = 0; const old = w.auto; w.auto = () => n++ < wins; for (let i = 0; i < 1200 && p.run; i++) w.tick(); w.auto = old; assert(!p.run, "撮影が終わらない") }
test("ゲームを買って実況を撮影し、話数が進んで動画になる。完結編は1.5倍", () => {
  const { w, g } = town({ seed: 6 }); const b = player(w, "Bob"), p = g.P[b]; w.nav(b, /^ゲーム$/, /終電 13番線/); assert.strictEqual(w.click(b, /購入する/), "off"); assert(!p.games[3]); p.coins = 5000; w.nav(b, /^ゲーム$/, /終電 13番線/); const cost = g.gamePrice(3, w.now); assert.strictEqual(w.click(b, /購入する/), "ok"); assert.strictEqual(p.coins, 5000 - cost); assert.deepStrictEqual([...p.games[3]], [0, 0])
  for (let ep = 1; ep <= 5; ep++) {
    w.sec(7); w.nav(b, /^ゲーム$/, /終電 13番線/, /実況プレイを撮影/); assert(p.run && p.run.k === "home"); homeRun(w, b); assert(w.last(b, /成功 3\/3/)); assert(p.xm["3:3"].reduce((x, y) => x + y) === 1, JSON.stringify(p.xm)); assert.strictEqual(p.mats[3].reduce((x, y) => x + y), 0)
    const v = post(w, b, ep % 2 ? "long" : "short", 3, /終電 13番線/); assert.strictEqual(v.gm, 3); assert.strictEqual(v.ep, ep <= 4 ? ep : 0); assert.strictEqual(p.games[3][0], ep); assert.strictEqual(p.games[3][1], Math.min(4, ep)); assert(!p.xm["3:3"]); assert(ep > 4 || (ep === 4 ? /『終電 13番線』完結編/ : /『終電 13番線』実況プレイ #\d/).test(g.vTitle(p, v)), g.vTitle(p, v)); w.sec(8)
  }
  assert(w.last(b, /シリーズが完結/)); g.flush(p); const snap = JSON.stringify([p.games, p.vids, p.xm]); w.leave(b); const c = w.join("Bob"); w.sec(1); assert.strictEqual(JSON.stringify([g.P[c].games, g.P[c].vids, g.P[c].xm]), snap); clean(w)
})
test("ゲームの倍率: 人気・話題・物語・飽きが効き、PCのLvが足りないと遊べない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; for (let i = 1; i <= g.GAMES.length; i++) p.games[i] = [0, 0]
  let t = w.now; while (g.hotGame(t) === 1 || g.hotGame(t) === 6) t += 600000; const m = (x) => g.homeFx(p, 3, x, t).m; assert.strictEqual(m(1), 1); assert(Math.abs(m(6) - 1.36 * 1.1) < 1e-9); p.games[6][1] = 7; assert(Math.abs(m(6) - 1.36 * 1.5) < 1e-9); p.games[6][1] = 8; assert(Math.abs(m(6) - 1.36 * 0.75) < 1e-9); const h = g.hotGame(w.now); assert(g.homeFx(p, 3, h, w.now).hot)
  for (let i = 0; i < 8; i++) p.vids.push({ n: i + 1, g: 3, gm: 1, s: 0, r: 0, q: 0, v: 1, l: 0, d: 0, c: 0, sb: 0, co: 0, f: 0, ti: 0, ts: 1 }); assert(m(1) < 0.65 && m(1) >= 0.6); assert(g.homeBlock(p, 3, 10)); p.items[0].lv = 5; assert(!g.homeBlock(p, 3, 10)); const c = new Set(), q = new Set(); for (let i = 0; i < 400; i++) { c.add(g.hotGame(i * 600000)); const s = g.saleGame(i * 600000); q.add(s); assert(g.gamePrice(s, i * 600000) < g.GAMES[s - 1].price) } assert.strictEqual(c.size, 10); assert.strictEqual(q.size, 9); clean(w)
})
test("雑談・歌・開封・イラストを家で撮影できる。必要な物がないと始まらない", () => {
  const { w, g } = town({ seed: 12 }); const b = player(w, "Bob"), p = g.P[b], sum = (x) => x.reduce((q, y) => q + y), go = (...x) => { w.sec(7); return w.nav(b, /^おうち撮影$/, ...x) }
  go(/^雑談/, /お悩み相談/); assert(p.run); homeRun(w, b, 3); assert.strictEqual(sum(p.mats[9]), 1)
  assert.strictEqual(go(/^歌ってみた/, /バラード/), "off"); assert(!p.run); assert(w.last(b, /マイクを部屋に置く/)); p.items.push({ t: "mic", lv: 1, u: 3, v: 7 }); go(/^歌ってみた/, /高速ロック/); assert(p.run); homeRun(w, b, 3); assert(p.mats[10][2] + p.mats[10][3] === 1, "難曲を全成功で SR 以上"); assert(!w.players[b].opt.music)
  assert.strictEqual(go(/^イラスト/, /風景画/), "off"); p.coins = 30000; go(/^イラスト/, /ソフトを購入/); assert.strictEqual(p.misc.art, 1); assert.strictEqual(p.coins, 28500); w.click(b, /風景画/); homeRun(w, b, 0); assert.strictEqual(sum(p.mats[12]), 1)
  go(/^開封/, /ミステリーボックス/); assert.strictEqual(p.coins, 8500); homeRun(w, b, 0); assert(p.xm["11:4"][2] + p.xm["11:4"][3] === 1, "SR以上確定"); assert.strictEqual(go(/^開封/, /ミステリーボックス/), "off"); const v = post(w, b, "long", 3, /ミステリーボックス/); assert.strictEqual(v.gm, 4); assert(/ミステリーボックス/.test(g.vTitle(p, v)))
  w.sec(8); go(/^開封/, /駄菓子/); assert(p.run); w.chat(b, "!town"); w.sec(1); assert(!p.run); assert.strictEqual(sum(p.xm["11:1"]), 1, "中断しても商品代は無駄にならない"); clean(w)
})
test("家の撮影は全ゲーム・全内容で3段のミニゲームが出て、放置しても終わる", () => {
  const { w, g } = town({ seed: 13 }); const b = player(w, "Bob", "en"), p = g.P[b]; p.items[0].lv = 5; p.items.push({ t: "mic", lv: 1, u: 3, v: 7 }); p.misc.art = 1; p.coins = 1e7; for (let i = 1; i <= 10; i++) p.games[i] = [0, 0]
  const all = []; for (let i = 1; i <= 10; i++) all.push([3, i]); for (const [q, n] of [[9, 3], [10, 3], [11, 4], [12, 3]]) for (let i = 1; i <= n; i++) all.push([q, i])
  for (const [q, x] of all) { p.cd = {}; w.chat(b, "!home"); w.tick(5); g.startHome(p, q, x); assert(p.run, q + ":" + x); const seen = []; w.auto = (z) => { seen.push(z.type); return true }; for (let i = 0; i < 1200 && p.run; i++) w.tick(); assert.strictEqual(seen.length, 3, q + ":" + x) }
  p.cd = {}; g.startHome(p, 9, 1); w.auto = () => null; w.sec(150); assert(!p.run, "放置で終わらない"); clean(w)
})
test("ゲーム配信は持っているゲームを選べ、話題のゲームほど人が集まる", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 50000; w.nav(b, /^ライブ配信$/); assert.strictEqual(p.desk.items.length, 2); w.click(b, /ミニブロックラン/); assert.strictEqual(p.live.x, 1); assert(/LIVE.*ミニブロックラン/.test(w.body(b))); w.sec(21); assert(!p.live); clean(w)
})

console.log("== 動画ごとの分析 ==")
test("全動画で7種類の分析が見られ、数値が互いに矛盾せず、何度見ても同じ", () => {
  const { w, g } = town({ seed: 15 }); const b = player(w, "Bob"), p = g.P[b]; p.subs = 20000; let n = 0
  for (let i = 0; i < 600; i++) {
    const G = g.PLAY[i % 12], x = G === 3 ? i % 11 : G === 11 ? i % 5 : 0, v = Object.assign(g.makeVideo(p, { g: G, x, r: i % 4, s: i % 2 ? "long" : "short", hits: (i >> 2) % 4 }), { n: i + 1 }), o = g.vStat(v)
    assert.strictEqual(JSON.stringify(o), JSON.stringify(g.vStat(JSON.parse(JSON.stringify(v))))); assert.strictEqual(o.src.reduce((q, y) => q + y), 100); assert.strictEqual(o.age.reduce((q, y) => q + y), 100); assert.strictEqual(o.dev.reduce((q, y) => q + y), 100); for (const k of ["src", "age", "dev"]) assert(o[k].every((y) => y >= 0), k)
    assert(o.uniq <= v.v && o.avg <= o.len && o.ctr > 0 && o.ctr <= 18 && o.ret > 0 && o.ret < 100); assert(v.v === 0 || Math.abs(o.imp * o.ctr / 100 / v.v - (o.src[0] + o.src[1] + o.src[2] + o.src[3]) / 100) < 0.02, "クリック率と表示回数"); assert(o.curve[0] === 100 && o.curve.every((y, k) => !k || y <= o.curve[k - 1])); const area = o.curve.slice(1).reduce((q, y, k) => q + (y + o.curve[k]) / 8, 0); assert(Math.abs(area - o.ret) < 12, area + " " + o.ret); assert((v.sp || 0) <= v.co); n++
  }
  assert.strictEqual(n, 600); p.mats[0][3] = 1; const v = post(w, b, "long", 3); w.sec(8); w.nav(b, /^動画と分析$/, /^#1 /); assert.strictEqual(p.desk.items.length, 7); const seen = new Set(); for (const T of g.VTABS) { w.click(b, new RegExp("^" + T[0][0])); const t = w.body(b); assert(t.includes(T[0][0]), t); seen.add(t); assert(t.split("\n").length <= 13, "行が多すぎる " + T[0][0] + " " + t.split("\n").length) } assert.strictEqual(seen.size, 7); w.click(b, /^概要/); assert(w.body(b).includes("視聴回数 " + String(v.v).replace(/\B(?=(\d{3})+$)/g, ","))); clean(w)
})
test("一覧は新しい順・視聴・収益・登録者で並べ替えられ、古い保存データの動画も分析できる", () => {
  const db = { db_Bob: { ytsim_lang: "en", ytsim_videos: 3, ytsim_vlog0: JSON.stringify([[1, 0, 0, 1, 2, 500, 40, 3, 5, 6, 70, 0, 1, 1700000000], [2, 3, 1, 2, 3, 9000, 700, 20, 50, 90, 10, 1, 0, 1700000100], [3, 4, 2, 0, 3, 100, 9, 1, 2, 3, 40, 0, 0, 1700000200]]) } }, { w, g } = town({ db }); const b = player(w, "Bob", "en"), p = g.P[b]; assert.strictEqual(p.vids.length, 3); w.nav(b, /^Analytics$/); const ord = () => p.desk.items.slice(2).map((q) => q.t.match(/#(\d+)/)[1]).join(""); assert.strictEqual(ord(), "321"); w.click(b, /^Sort/); assert.strictEqual(ord(), "213"); w.click(b, /^Sort/); assert.strictEqual(ord(), "132"); w.click(b, /^Sort/); assert.strictEqual(ord(), "213"); for (const n of [1, 2, 3]) { w.nav(b, /^Analytics$/, new RegExp("^#" + n + " ")); for (const T of g.VTABS) w.click(b, new RegExp("^" + T[0][1])) } w.chat(b, "!video 2"); assert(w.last(b, /Impressions: .*Click rate: .*Avg view: /)); w.chat(b, "!stats"); assert(w.last(b, /Views \+.*Subs \+/)); clean(w)
})

console.log("== チュートリアル ==")
/* 画面の上の「今やること」と、光っているボタンだけを見て進める人 */
function follow(w, g, b, lang) {
  let small = 99; const p = g.P[b], W = w.players[b], seen = [], top = () => W.opt.middleTextTop && W.opt.middleTextTop.map((q) => q.str).join("")
  w.auto = () => true
  for (let i = 0; i < 900 && p.misc.tut !== 4; i++) {
    w.sec(1)
    const m = top(); if (!m) continue
    if (seen[seen.length - 1] !== m) seen.push(m)
    const G = g.tutGoal(p); if (!G) continue
    if (G.to) { assert(W.opt.groundArrowPath && W.arrows.tut, "矢印がない " + m); W.pos = W.opt.groundArrowPath.target.slice(); assert(w.use(b, (q) => (/筐体|cabinet/.test(m) ? q.k === "gm" : q.k === "pc" && q.r === p.room)), "矢印の先から届かない"); continue }
    assert(!W.opt.groundArrowPath && !W.arrows.tut, "矢印が残っている " + m)
    if (p.desk && G.hl) {
      assert(W.opt.dialogue == null, "会話の欄が画面に重なる")
      const tip = G.tip || []; if (tip.length) {
        const D = p.desk, T = w.textRect(b, D.text.e), L = w.lines(b, D.text.e), B = w.boxRect(b, D.page === "home" ? D.all[1] : D.fix.win.e), bar = w.boxRect(b, D.all[2]), z = parseFloat(L[0][0].style.fontSize), raw = L.map((l) => l.map((q) => q.str || "").join("")).join("").replace(/\s/g, "")
        assert(T[0] > B[0] && T[1] < B[1] && T[2] > Math.max(B[2], bar[3]) && T[3] < B[3], D.page + " 説明がはみ出す " + T + " / " + B); assert(z >= 34, D.page + " 説明の文字が小さい " + z); for (const q of tip) assert(raw.includes(q[lang === "jp" ? 0 : 1].replace(/\s/g, "")), "説明が出ていない " + q)
        for (const x of D.ui) if (w.meshes[x.e].seen[b].canSee !== false) { const R = w.boxRect(b, x.e); assert(T[1] < R[0] || T[0] > R[1] || T[3] < R[2] || T[2] > R[3], D.page + " 説明がボタンに重なる") }
        if (D.page === "video" && D.arg.k === 1) assert(/クリック率\d|Clickrate\d/i.test(raw), "説明の下に数字がない " + raw)
        small = Math.min(small, z)
      }
      const D = p.desk, lit = (x) => w.meshes[x.e].o.emissiveColor.join() === "226,150,0"; let x = null
      for (let k = 0; k < 60 && !x; k++) { w.tick(1); x = D.ui.find(lit) }
      assert(x, "光るボタンがない: " + m); w.press(b, x); continue
    }
    if (/J キー|Press J/.test(m)) w.cb("onPlayerPressedButton", b, "town")
    else if (/H キー|Press H/.test(m)) w.cb("onPlayerPressedButton", b, p.desk ? "pc_exit" : "home")
    else if (/観葉植物|House plant/.test(m)) { const k = Object.keys(W.shop.furn).find((k) => /観葉植物|House plant/.test(JSON.stringify(W.shop.furn[k]))); assert.strictEqual(w.buy(b, "furn", k), "ok", "最初のコインで買えない") }
    else if (/配置|Place/.test(m)) assert.strictEqual(w.buy(b, "place", "i1"), "ok")
  }
  w.auto = null; seen.small = small
  return seen
}
test("書いてある通りに進めるだけで、日本語でも英語でも11の手順が最後まで終わる", () => {
  for (const lang of ["jp", "en"]) {
    const { w, g } = town(); const b = player(w, "New", lang), p = g.P[b]; assert.strictEqual(p.misc.tut, 0); const t0 = w.now, S = follow(w, g, b, lang)
    assert.strictEqual(p.misc.tut, 4, "途中で止まった: " + S.slice(-3).join(" | ")); for (let i = 1; i <= 11; i++) assert(S.some((m) => m.includes(" " + i + "/11")), "手順 " + i + " が出ない " + S.join(" | "))
    assert(p.videos === 2 && p.vids[0].s === 0 && p.vids[1].s === 1 && p.vids[1].g === 3 && p.items.length === 2 && p.items[1].u != null); assert(w.last(b, /チュートリアル完了|Tutorial complete/)); w.sec(3); assert(/2|M/.test(w.players[b].opt.dialogue.line + "M")); w.sec(50); assert(!/チュートリアル|Tutorial/.test(JSON.stringify(w.players[b].opt.middleTextTop))); assert.strictEqual(w.players[b].opt.dialogue, null); assert(!w.players[b].opt.customButtons.some((q) => q.id === "skip"))
    console.log("      " + lang + " " + S.length + " 段階、約 " + Math.round((w.now - t0) / 1000) + " 秒、説明の文字 " + S.small + "px 以上"); if (lang === "jp") S.forEach((m) => console.log("        " + m))
    const c = p.coins; w.chat(b, "!tutorial"); w.sec(1); assert.strictEqual(p.misc.tut, 0); assert(/1\/11/.test(JSON.stringify(w.players[b].opt.middleTextTop))); follow(w, g, b, lang); assert.strictEqual(p.misc.tut, 4); void c; assert(!(w.msgs[b].filter((m) => /ごほうび|Step \d+ done/.test(m)).length > 11), "2回目はごほうびなし"); clean(w)
  }
})
test("チュートリアルのあとは、おまかせボタンだけで撮影・編集・投稿・配置・報酬・ロケ地への移動まで進む", () => {
  for (const lang of ["jp", "en"]) {
    const { w, g } = town(); const b = player(w, "Lazy" + lang, lang), p = g.P[b], W = w.players[b], seen = {}, spots = new Set(); p.misc.tut = 4; p.misc.tutPaid = 1; w.auto = () => true; w.sec(1)
    let idle = 0, worst = 0, shops = 0
    for (let i = 0; i < 1500; i++) {
      w.sec(1); const G = g.navGoal(p); if (!G) { idle++; worst = Math.max(worst, idle); continue } idle = 0
      if (!W.opt.middleTextTop.length || (G.to && !W.opt.groundArrowPath)) continue; const top = W.opt.middleTextTop.map((q) => q.str).join(""); assert(/次にやること|Next/.test(top), top); seen[lang === "jp" ? G.jp : G.en] = 1
      if (G.to) { W.pos = W.opt.groundArrowPath.target.slice(); const G0 = g.trendAt(w.now); assert(w.use(b, (q) => /^(ch|ck|hr|gm|fish|dance|race|lab)$/.test(q.k)), "矢印の先で始まらない"); w.sec(1); assert(p.run || p.qte, "撮影が始まらない " + g.GENRES[G0].k); spots.add(p.run.k); if (p.run.k !== "gaming") { w.chat(b, "!home"); p.mats[G0][1]++ } continue }
      const open = W.open; w.cb("onPlayerPressedButton", b, p.desk ? "pc_next" : "next"); if (!open && W.open) { shops++; const k = Object.keys(W.shop[W.cat]).find((k) => w.buy(b, W.cat, k) === "ok" && p.items.some((x) => x.u == null)); void k; W.open = false; w.cb("onPlayerToggledShopMenu", b, false) }
    }
    console.log("      " + lang + " 25分で投稿 " + p.videos + " 本、登録者 " + p.subs + "、家具 " + p.items.length + "、ロケ地 " + [...spots].join("/") + "、案内のない時間は最長 " + worst + " 秒、買い物 " + shops + " 回"); if (lang === "jp") Object.keys(seen).forEach((m) => console.log("        " + m))
    assert(p.videos >= 12 && p.items.length >= 2 && p.items.every((x) => x.u != null) && spots.size >= 2 && shops); assert(worst < 40); w.chat(b, "!guide"); w.sec(1); assert.strictEqual(W.opt.middleTextTop, ""); assert(!g.navGoal(p)); w.chat(b, "!guide"); w.sec(1); assert(W.opt.middleTextTop.length || !g.navGoal(p)); clean(w)
  }
})
test("途中で寄り道しても案内が付いてくる。2回押しで終了でき、以前からの人には出ない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], W = w.players[b], top = () => W.opt.middleTextTop && W.opt.middleTextTop.map((q) => q.str).join("")
  assert(/矢印の先/.test(top()), top()); w.sec(3); assert(/マネージャー/.test(W.opt.dialogue.line)); const l0 = W.opt.dialogue.line; w.cb("onPlayerPressedButton", b, "next"); assert.notStrictEqual(W.opt.dialogue.line, l0, "Y で次の説明"); assert(/\[Y\]/.test(W.opt.dialogue.speakerName)); const l1 = W.opt.dialogue.line; w.sec(14); assert(!W.opt.dialogue || W.opt.dialogue.line !== l1, "待つと次へ進む"); w.chat(b, "!town"); w.sec(1); assert(/H キー/.test(top())); assert.strictEqual(W.opt.groundArrowPath, null); w.nav(b, /^ゲーム$/); w.sec(1); assert(/戻る/.test(top())); w.leave(b); w.tick(5)
  const c = w.join("Bob"); w.sec(2); assert.strictEqual(g.P[c].misc.tut, 0); assert(w.players[c].opt.middleTextTop.length); w.cb("onPlayerPressedButton", c, "skip"); assert.strictEqual(g.P[c].misc.tut, 0); w.cb("onPlayerPressedButton", c, "skip"); assert.strictEqual(g.P[c].misc.tut, 4); w.sec(1); assert(!/チュートリアル|Tutorial/.test(JSON.stringify(w.players[c].opt.middleTextTop))); assert.strictEqual(w.players[c].opt.groundArrowPath, null)
  w.db.db_Old = { ytsim_lang: "en", ytsim_coins: 5, ytsim_misc: JSON.stringify({ tut: 4 }) }; const d = w.join("Old"); w.sec(5); assert(!/チュートリアル|Tutorial/.test(JSON.stringify(w.players[d].opt.middleTextTop))); assert(!w.last(d, /Tutorial \d/)); assert(!w.players[d].opt.customButtons.some((q) => q.id === "skip")); clean(w)
})
test("座っている間だけブロックに手が届かず、どの終わり方でも元に戻る", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], W = w.players[b]
  for (const f of [() => g.closeDesk(p), () => w.chat(b, "!town"), () => w.chat(b, "!lang jp"), () => { W.pos[0] += 1.5; w.sec(1) }]) { w.sit(b); const D = p.desk, wall = g.mid(g.roomRel(p.room, D.u, 1, D.v)), front = Math.abs(wall[2] - W.opt.gameCamera.position[2]) + 0.5; assert(W.opt.blockReach < front, W.opt.blockReach + " 壁まで " + front); assert(W.opt.blockReach > D.h, "画面より手前"); f(); assert(!p.desk); assert.strictEqual(W.opt.blockReach, 6) } clean(w)
})

console.log("== やりこみ ==")
test("ミッション: 毎日3つと毎週2つが日付で決まり、達成すると報酬がたまってPCで受け取れる", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b], d = g.dayOf(w.now)
  for (let i = 0; i < 400; i++) { const L = g.dailyOf(d + i); assert.strictEqual(new Set(L.map((m) => m.e)).size, 3); assert.strictEqual(new Set(g.weeklyOf(i).map((m) => m.e)).size, 2) } const used = new Set(); for (let i = 0; i < 60; i++) g.dailyOf(d + i).forEach((m) => used.add(m.e)); assert.strictEqual(used.size, g.DAILY.length)
  assert.strictEqual(p.gd.day, d); const L = [...g.dailyOf(d)], c0 = p.coins; for (const m of L) g.count(p, m.e, m.n); assert.deepStrictEqual([...p.gd.dp], [-1, -1, -1]); assert(w.last(b, /全達成ボーナス/)); assert.strictEqual(p.coins, c0); const bank = p.gd.bank; assert(bank > 0); g.count(p, L[0].e, 99); assert.strictEqual(p.gd.bank, bank, "同じ日に2回はもらえない")
  w.sit(b); assert.strictEqual(p.desk.items[7].b, "報酬"); w.nav(b, /^やりこみ$/, /ミッション/); assert(/更新まで/.test(w.body(b))); w.nav(b, /^やりこみ$/); w.tick(30); const now = p.gd.bank, c1 = p.coins; assert.strictEqual(w.click(b, /報酬を受け取る/), "ok"); assert.strictEqual(p.coins, c1 + now); assert.strictEqual(p.gd.bank, 0); w.tick(8); assert.strictEqual(w.click(b, /報酬を受け取る/), "off")
  w.now += 86400000; w.sec(2); w.nav(b, /^やりこみ$/); assert.deepStrictEqual([...p.gd.dp], [0, 0, 0]); assert.strictEqual(p.gd.streak, 2); assert(w.last(b, /ログインボーナス.*2日連続/)); w.now += 3 * 86400000; g.count(p, "film"); assert.strictEqual(p.gd.streak, 1); clean(w)
})
test("撮影と投稿で実績・図鑑・熟練度が進み、再生数が増える。保存されて戻る", () => {
  const { w, g } = town({ seed: 5 }); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; const v = post(w, b, "long", 3); w.sec(9); assert.strictEqual(p.gd.n.post, 1); assert.strictEqual(p.gd.n.best, 1); assert.strictEqual(p.gd.xp[v.g], 4); assert.strictEqual(g.mastery(p, v.g), 1); assert(w.last(b, /熟練度.*Lv1/)); assert(w.last(b, /実績達成/)); assert(g.featCount(p) >= 2)
  const avg = () => { let n = 0; for (let i = 0; i < 3000; i++) n += g.makeVideo(p, { g: 0, x: 0, r: 1, s: "long", hits: 1 }).v; return n / 3000 }, a0 = avg() / g.goalMul(p, 0); p.gd.col[0] = 15; p.gd.xp[0] = 400; p.gd.star = 2; const m = g.goalMul(p, 0); assert(Math.abs(m - (1 + g.featCount(p) * 0.005) * 1.3 * 1.05 * 1.5) < 1e-9); assert(Math.abs(avg() / a0 / m - 1) < 0.12)
  const s = JSON.stringify(p.gd); assert(s.length < 1200, "保存が長い " + s.length); p.dirty.add("goals"); g.flush(p); w.leave(b); w.tick(3); const c = w.join("Bob"); w.sec(1); assert.deepStrictEqual(JSON.parse(JSON.stringify(g.P[c].gd)).xp, JSON.parse(s).xp); assert.strictEqual(g.P[c].gd.star, 2); w.leave(c)
  for (const bad of ["[]", "5", "{\"n\":5,\"xp\":\"x\",\"col\":[99,-4,null],\"tier\":[99],\"dp\":{}}"]) { w.db.db_Bad = { ytsim_lang: "jp", ytsim_coins: 5, ytsim_goals: bad, ytsim_misc: JSON.stringify({ tut: 4 }) }; const e = w.join("Bad"); w.sec(2); const q = g.P[e]; assert(q.gd.col.every((x) => x >= 0 && x <= 15) && q.gd.xp.every((x) => x >= 0)); w.leave(e); w.tick(2) } clean(w)
})
test("以前からの人は、これまでの記録から実績と図鑑を引き継ぐ", () => {
  const { w, g } = town(); w.db.db_Vet = { ytsim_lang: "jp", ytsim_coins: 5, ytsim_subs: 250000, ytsim_videos: 60, ytsim_totalViews: 2e6, ytsim_mats: "[[1,0,1,0]]", ytsim_vlog0: JSON.stringify([[60, 1, 0, 3, 3, 100, 5, 1, 1, 10, 10, 16, 0, 1]]), ytsim_misc: JSON.stringify({ tut: 4 }) }
  const b = w.join("Vet"); w.sec(3); const p = g.P[b]; assert.strictEqual(p.gd.col[0], 5); assert.strictEqual(p.gd.col[1], 8); assert.strictEqual(p.gd.n.viral, 1); assert(g.featCount(p) >= 8); assert(w.last(b, /まとめて達成/)); assert(p.gd.bank > 0); assert.strictEqual(p.coins, 5); clean(w)
})
test("殿堂入り: 100万人から選べ、確認のあと最初に戻り、残す物は残って再生数が増える", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.coins = w.players[b].cur.ytcoins = 1e6; w.sec(1); assert.strictEqual(w.buy(b, "gear", "pc"), "ok"); assert.strictEqual(w.buy(b, "gear", "camera"), "ok"); w.sec(1); assert.strictEqual(w.buy(b, "place", "i1"), "ok"); p.misc.pc.cpu = 2; p.games[3] = [1, 1]; p.shields = 3; p.gd.xp[0] = 50; p.totalViews = 5e6; p.videos = 30
  w.nav(b, /^やりこみ$/, /殿堂入り/); assert.strictEqual(w.click(b, /殿堂入りする/), "off"); p.subs = 1500000; w.sec(2); w.nav(b, /^やりこみ$/, /殿堂入り/, /^殿堂入りする/); assert.strictEqual(p.subs, 1500000, "確認の前は戻らない"); assert.strictEqual(w.click(b, /本当に殿堂入りする/), "ok"); w.sec(2)
  assert.strictEqual(p.gd.star, 1); assert.strictEqual(p.subs, 0); assert.strictEqual(p.coins, g.CFG.startCoins); assert.strictEqual(p.items.length, 1); assert.strictEqual(p.items[0].lv, 1); assert.strictEqual(p.misc.pc.cpu, 1); assert(p.games[3]); assert.strictEqual(p.shields, 3); assert.strictEqual(p.gd.xp[0], 50); assert.strictEqual(p.totalViews, 5e6); assert(p.gd.best >= 1500000); assert.strictEqual(w.db.db_Bob.ytsim_subs, 0); assert.strictEqual(JSON.parse(w.db.db_Bob.ytsim_goals).star, 1); assert(w.last(b, /殿堂入りしました/)); assert(p.desk && p.desk.lv === 1); w.sec(2); assert(/あと/.test(JSON.stringify(w.players[b].opt.RightInfoText))); clean(w)
})

console.log("== 負荷と総合 ==")
test("満員10人・全家具でもメッシュ上限内、全員退出で街の分だけ残る", () => {
  const { w, a, g } = town(); const ids = [a]; for (let i = 2; i <= 10; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en")); const t0 = g.meshSet.size - g.rooms.reduce((n, R) => n + Object.values(R.mesh).flat().length, 0)
  for (const id of ids) { const p = g.P[id]; p.shields = 7; for (const k in g.ITEMS) if (k !== "pc") for (let i = 0; i < g.ITEMS[k].max; i++) p.items.push({ t: k, lv: 1, u: null, v: null }); p.items.forEach((_, i) => i && w.chat(id, "!place " + (i + 1))); assert(p.items.every((i) => i.u != null)); w.tick(2) }
  const n = Object.keys(w.meshes).length; console.log("      満員時のメッシュ合計 " + n + " / 400（街 " + t0 + "）"); assert(n <= g.CFG.mesh.max); for (const id of ids) assert(w.sit(id), "満員で座れない " + w.last(id, /./) + " " + Object.keys(w.meshes).length); w.sec(1); console.log("      10人全員がPCを操作中 " + Object.keys(w.meshes).length); assert(Object.keys(w.meshes).length <= g.CFG.mesh.max); assert(ids.every((id) => g.P[id].desk)); for (const id of ids) g.closeDesk(g.P[id]); w.sec(6); assert(g.W.lean && g.rooms.every((R) => Object.keys(R.mesh).length === 13), "家具が欠けている"); assert.strictEqual(Object.keys(w.meshes).length, 371, "席を立つと家具が戻る"); for (const id of ids) w.leave(id); w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, t0); clean(w)
})
test("でたらめ操作 6人 x 20分 で例外・違反・状態破壊がない", () => {
  const { w, a, g } = town({ seed: 21 }); const ids = [a]; const R = () => w.random(), pk = (x) => x[Math.floor(R() * x.length)]; w.auto = () => (R() < 0.05 ? null : R() < 0.6)
  for (let i = 2; i <= 6; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en"))
  const cmds = ["!home", "!town", "!go 1", "!go 2", "!go 3", "!go 4", "!go 5", "!go 6", "!go 7", "!go 8", "!go x", "!collab", "!accept", "!deny", "!videos", "!video 1", "!rank", "!stats", "!items", "!place 2", "!place 2 here", "!store 2", "!store 1", "!place 1", "!agency", "!agency rank", "!agency leave", "!agency join Nova", "!agency create Nova", "!agency accept P3", "!agency kick P3", "!agency invite P4", "!agency disband", "!lang", "!help", "!shop", "!xyz", "!", "hello"]
  for (let s = 0; s < 2400; s++) {
    w.tick(10); const k = Math.floor(R() * ids.length), id = ids[k], p = g.P[id], W = w.players[id]
    if (R() < 0.004 && k) { const nm = W.name; w.leave(id); ids[k] = w.join(nm); continue }
    const x = R()
    if (x < 0.1) { if (R() < 0.4) p.xm[pk(["3:1", "11:2"])] = [1, 0, 0, 0]; else p.mats[pk(g.PLAY)][Math.floor(R() * 4)]++; if (w.sit(id)) { p.desk.stack.length = 0; p.desk.page = "home"; g.deskShow(p); try { w.make(id, R() < 0.5 ? "short" : "long", R() < 0.5 ? /ミニブロックラン|Mini Block Run|便利グッズ|gadget/ : undefined) } catch (e) { if (!/ボタンがない|席に座っていない/.test(e.message)) throw e } } }
    else if (x < 0.14) { if (w.sit(id)) g.startHome(p, pk([3, 3, 9, 11, 12]), 1 + Math.floor(R() * 3)) }
    else if (x < 0.4 && p.desk) { for (let i = 0; i < 6 && p.desk; i++) { if (R() < 0.7) { const u = pk(p.desk.ui); if (u.k !== "back" || R() < 0.3) w.press(id, u) } else { w.tick(5); w.cb("onPlayerPressedButton", id, "pc_" + pk(["up", "down", "ok", "ok", "back"])) } } }
    else if (x < 0.3) w.chat(id, pk(cmds)); else if (x < 0.55) { const c = pk(Object.keys(W.shop)), it = pk(Object.keys(W.shop[c] || {})); if (it) { const u = W.shop[c][it].userInput; w.buy(id, c, it, u ? (u.type === "dropdown" ? pk(u.dropdownOptions) : u.type === "player" ? pk(ids) : pk(["Nova", "", "\u{1F600}x", "Alpha 9"])) : undefined) } }
    else { const e = pk(Object.keys(g.inter)); if (w.meshes[e]) { W.pos = w.meshes[e].pos.slice(); W.pos[1] -= 0.6; w.cb(R() < 0.5 ? "onPlayerAltAction" : "onPlayerClick", id, ...(R() < 0.5 ? [undefined, undefined, undefined, "Air", e] : [false, 1, 1, 1, "Air", e])) } }
    if (R() < 0.05) p.coins += 3000; if (R() < 0.05) p.mats[pk(g.PLAY)][Math.floor(R() * 4)]++
    assert(p.coins >= 0 && Number.isInteger(p.coins) && Number.isInteger(p.subs) && p.subs >= 0, "数値破壊"); assert.strictEqual(new Set(ids.map((i) => g.P[i].room)).size, ids.length)
    assert.strictEqual(Object.keys(w.meshes).length, g.meshSet.size)
  }
  assert(ids.reduce((n, i) => n + g.P[i].videos, 0) > 40, "投稿が少なすぎて検査になっていない"); assert(ids.some((i) => g.P[i].vids.some((v) => v.gm)), "ゲーム実況が投稿されていない")
  console.log("      投稿数 " + ids.map((i) => g.P[i].videos).join(", ")); clean(w)
})
test("全APIが3割の確率で例外を投げても、コールバックは落ちず、復旧後にメッシュも残らない", () => {
  const { w, a, g } = town({ seed: 8 }); const n0 = Object.keys(w.meshes).length - g.pcModel(1).length, ids = [a, player(w, "B1"), player(w, "B2", "en"), player(w, "B3")]; w.chaos = 0.3
  for (let i = 0; i < 1500; i++) { w.tick(4); const id = ids[i % 4], p = g.P[id]; p.coins += 500; p.mats[i % 4][i % 3]++; w.chat(id, ["!home", "!place 2", "!store 2", "!collab", "!go 3", "!town", "!rank", "!agency create N" + i, "!accept"][i % 9]); w.cb("onPlayerBoughtShopItem", id, ["gear", "furn", "travel", "place"][i % 4], ["camera", "plant", "g1", "i1"][i % 4], {}, undefined); if (i % 7 === 0) g.openDesk(p); w.cb("onPlayerPressedButton", id, ["pc_ok", "pc_down", "pc_next", "pc_ok", "pc_back"][i % 5]); const e = Object.keys(g.inter)[i % 60]; w.cb("onPlayerAltAction", id, undefined, undefined, undefined, "Air", e) }
  w.chaos = 0; w.sec(15); assert.deepStrictEqual(w.violations.filter((v) => !/delete unknown|unknown entity|setPosition on unknown|configure missing/.test(v)), []); for (const id of ids) assert(g.P[id].subs >= 0 && g.P[id].room >= 0); for (const id of ids) w.leave(id); w.sec(12); assert.strictEqual(Object.keys(w.meshes).length, n0); assert(w.logs.length > 0)
})
test("1ティックのAPI呼び出し回数が暴走しない", () => {
  const { w, a, g } = town(); for (let i = 2; i <= 10; i++) player(w, "P" + i); let max = 0, sum = 0; const f = w.ctx.tick; for (let i = 0; i < 1200; i++) { w.tick(); max = Math.max(max, w.calls); sum += w.calls } void f; void a; void g; console.log("      10人在室時 平均 " + (sum / 1200).toFixed(1) + " 回、最大 " + max + " 回 / tick"); assert(max < 400); clean(w)
})

console.log("\n" + pass + " passed, " + fail + " failed")
process.exit(fail ? 1 : 0)

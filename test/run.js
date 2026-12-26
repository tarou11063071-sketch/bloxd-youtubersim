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
  assert.strictEqual(w.db.db_owner.ytsim_lang, "en"); assert.strictEqual(Object.keys(p.shop).length, 9); assert(!p.open); assert(w.last(a, /!buildworld/)); clean(w)
})
test("ボタンでも選べ、閉じると再表示、!lang で切替", () => {
  const w = makeWorld(); w.boot(); const a = w.join("Bob"); w.sec(3)
  w.players[a].open = false; w.cb("onPlayerToggledShopMenu", a, false); w.sec(5); assert(w.players[a].open)
  w.cb("onPlayerPressedButton", a, "lang_jp"); w.sec(1); assert.strictEqual(w.db.db_Bob.ytsim_lang, "jp")
  w.chat(a, "!lang"); w.sec(2); assert.strictEqual(w.db.db_Bob.ytsim_lang, "en"); assert.strictEqual(w.players[a].cats.create.customTitle, "Create"); clean(w)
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
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b], base = w.blocks.size - 0, meshes0 = Object.keys(w.meshes).length - g.rooms[p.room].mesh["pc1@6,9"].length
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
function post(w, id, style = "short", hits = 3) {
  const p = w.g.P[id]; w.chat(id, "!home"); let n = 0; const old = w.auto; w.auto = () => n++ < hits; w.sec(1); const v0 = p.videos; assert.strictEqual(w.buy(id, "create", style), "ok"); for (let i = 0; i < 900 && p.videos === v0; i++) w.tick(); w.auto = old; assert.strictEqual(p.videos, v0 + 1); return p.vids[p.vids.length - 1]
}
test("PCを操作すると制作画面、3回勝負で C/B/A/S、素材を1つ消費", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(p.room, 6, 1, 7)); assert(w.use(b, (i) => i.k === "pc" && i.r === p.room)); assert.strictEqual(p.pc.st, "boot"); w.sec(7); assert(w.players[b].open && w.players[b].cat === "create"); assert.strictEqual(w.buy(b, "create", "short"), "cannot")
  for (let h = 0; h <= 3; h++) { p.mats[1][1] = 1; w.sec(1); w.chat(b, "!lang jp"); w.sec(1); const v = post(w, b, h % 2 ? "long" : "short", h); assert.strictEqual(v.q, h); assert.strictEqual(p.mats[1][1], 0); w.sec(8) }
  assert.strictEqual(p.videos, 4); clean(w)
})
test("他人のPCは使えず、PCのブロックを直接クリックしても開ける", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(g.P[a].room, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); assert(w.last(b, /他の人のPC/)); w.sec(1); w.chat(b, "!home"); w.players[b].open = false
  const m = g.abs(g.roomRel(p.room, 6, 1, 9)); w.cb("onPlayerClick", b, false, m[0], m[1], m[2], "Maple Wood Planks", null); w.sec(7); assert(w.players[b].open); clean(w)
})
test("素材の選択が反映され、使い切った素材の古い選択では別の素材を消費しない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; p.mats[2][0] = 1; w.chat(b, "!lang jp"); w.sec(2)
  const o = w.players[b].shop.create.short.userInput.dropdownOptions; assert(/SSR/.test(o[0])); const n = o.find((s) => /ホラー/.test(s)); w.chat(b, "!home"); w.buy(b, "create", "short", n); w.sec(7); assert.strictEqual(p.mats[2][0], 0); assert.strictEqual(p.mats[0][3], 1); w.sec(30); assert(!p.job); w.buy(b, "create", "short", n); w.sec(1); assert.strictEqual(p.mats[0][3], 1); assert(!p.edit); clean(w)
})
test("各動画の視聴回数・高評価・低評価・コメントを一覧と詳細で確認でき、合計と一致", () => {
  const { w, g } = town({ seed: 9 }); const b = player(w, "Bob", "en"), p = g.P[b]; for (let i = 0; i < 6; i++) { p.mats[i % 4][i % 4] = 1; w.chat(b, "!lang en"); w.sec(1); post(w, b, i % 2 ? "long" : "short", i % 4); w.sec(8) }
  assert.strictEqual(p.vids.length, 6); assert.strictEqual(p.vids.reduce((s, v) => s + v.v, 0), p.totalViews)
  for (const v of p.vids) { for (const k of ["v", "l", "d", "c"]) assert(Number.isInteger(v[k]) && v[k] >= 0, k); assert(v.l + v.d <= v.v && v.c <= v.v); const d = w.players[b].shop.videos["v" + v.n].description; for (const re of [/Views: /, /Likes: /, /Dislikes: /, /Comments: /, /Subs: /, /Income: /]) assert(re.test(d), d) }
  w.msgs[b] = []; w.chat(b, "!video 3"); assert(w.last(b, /Views: [\d,]+ .*Likes: .*Dislikes: .*Comments: /)); w.chat(b, "!videos"); assert(w.last(b, /#6 .*Views .*Likes .*Dislikes .*Comments/)); assert.strictEqual(w.buy(b, "videos", "v2"), "ok"); clean(w)
})
test("伸び演出の間は HUD が少しずつ増え、最後に確定値と一致する。確定値は投稿時に保存済み", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; w.chat(b, "!lang jp"); w.sec(2); const c0 = p.coins; post(w, b, "long", 3); assert(p.rev); const cur = w.players[b].cur.ytcoins; assert(cur < p.coins && cur >= c0); assert.strictEqual(w.db.db_Bob.ytsim_subs, p.subs); w.sec(8); assert(!p.rev); assert.strictEqual(w.players[b].cur.ytcoins, p.coins); assert.deepStrictEqual(Object.assign({}, w.players[b].seen[b].lobbyLeaderboardValues), { subs: p.subs, views: p.totalViews, coins: p.coins }); clean(w)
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
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][0] = 2; w.chat(b, "!lang jp"); w.sec(2); w.chat(b, "!home"); w.auto = () => null; w.buy(b, "create", "short"); w.sec(85); assert.strictEqual(p.videos, 1); assert.strictEqual(p.vids[0].q, 0); w.sec(10); w.buy(b, "create", "short"); w.sec(2); assert(p.edit); w.leave(b); assert.strictEqual(w.db.db_Bob.ytsim_videos, 2); clean(w)
})

console.log("== PC本体 ==")
const screen = (w, r) => { const x = w.g.rooms[r].lit.find((q) => q.tag === "screen"); return w.meshes[x.eid] }
test("電源オフ・起動・デスクトップ・スリープ・シャットダウンで画面の色と文字が変わり、周りの人にも見える", () => {
  const { w, a, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], r = p.room, tag = (id) => { const q = screen(w, r).seen[id].nameTagInfo; return q ? q.content[0].str : "" }, glow = () => screen(w, r).o.emissiveColor.join()
  w.chat(b, "!home"); w.sec(1); assert.strictEqual(tag(a), ""); assert.strictEqual(glow(), "4,4,6"); w.buy(b, "pc", "power"); w.sec(1); assert.strictEqual(tag(b), "Starting up"); assert.strictEqual(tag(a), "起動中"); w.sec(6); assert.strictEqual(tag(b), "Channel studio"); assert.strictEqual(tag(a), "チャンネル管理"); assert(w.players[b].cat === "pc")
  const on = glow(); w.chat(b, "!town"); w.sec(23); assert.strictEqual(p.pc.st, "sleep"); assert.strictEqual(tag(a), ""); assert.notStrictEqual(glow(), on); w.chat(b, "!home"); w.sec(1); w.at(b, g.roomRel(r, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); assert.strictEqual(p.pc.st, "on", "スリープからは即復帰")
  w.sec(1); w.buy(b, "pc", "power"); assert.strictEqual(p.pc.st, "off"); w.sec(1); assert.strictEqual(tag(b), ""); clean(w)
})
test("編集のあと書き出しとアップロードが進み、待つ間も撮影でき、撮影中は公開を待つ", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][1] = 2; w.chat(b, "!lang jp"); w.sec(2); w.chat(b, "!home"); w.buy(b, "create", "long"); for (let i = 0; i < 600 && !p.job; i++) w.tick(); assert(p.job && !p.job.up); assert.strictEqual(p.videos, 0)
  w.sec(1); assert(/書き出し中/.test(screen(w, p.room).seen[b].nameTagInfo.content[0].str)); w.buy(b, "create", "short"); assert(w.last(b, /書き出し中です/)); assert.strictEqual(p.mats[0][1], 1)
  w.at(b, g.CFG.spots.horror.start); w.use(b, (i) => i.k === "hr"); assert(p.run); w.sec(25); assert.strictEqual(p.videos, 0, "撮影中は公開しない"); w.chat(b, "!home"); w.sec(1); assert.strictEqual(p.videos, 1); assert(!p.job); w.sec(9)
  w.buy(b, "create", "short"); for (let i = 0; i < 600 && !p.job; i++) w.tick(); w.leave(b); assert.strictEqual(w.db.db_Bob.ytsim_videos, 2, "書き出し中の退出でも投稿される"); clean(w)
})
test("CPU・GPU・メモリ・ストレージを交換でき、効果が出て保存される。本体Lv+1が上限", () => {
  const { w, g } = town(); const b = player(w, "Bob", "en"), p = g.P[b], g0 = g.gear(p); p.coins = 1e7; w.chat(b, "!lang en"); w.sec(2); w.buy(b, "lang", "en")
  for (const k of Object.keys(g.PARTS)) { assert.strictEqual(w.buy(b, "pc", k), "ok"); w.sec(1); assert.strictEqual(p.misc.pc[k], 2); assert.strictEqual(w.buy(b, "pc", k), "cannot", "本体Lv1では2まで"); w.cb("onPlayerBoughtShopItem", b, "pc", k, {}, undefined); assert.strictEqual(p.misc.pc[k], 2) }
  const c0 = p.coins; for (let i = 0; i < 4; i++) w.buy(b, "gear", "pc"), w.sec(1); assert.strictEqual(p.items[0].lv, 5); assert(p.coins < c0); w.sec(1); for (let i = 0; i < 3; i++) for (const k of Object.keys(g.PARTS)) { assert.strictEqual(w.buy(b, "pc", k), "ok", k + i); w.sec(1) }
  assert.deepStrictEqual(Object.assign({}, p.misc.pc), { cpu: 5, gpu: 5, ram: 5, ssd: 5 }); const G = g.gear(p); assert(G.view > g0.view + 0.8 && G.zone > g0.zone + 0.1)
  w.chat(b, "!home"); w.buy(b, "pc", "power"); w.tick(24); assert.strictEqual(p.pc.st, "on", "最速SSDは1秒で起動"); p.mats[0][0] = 1; w.chat(b, "!lang en"); w.sec(1); w.buy(b, "create", "long"); for (let i = 0; i < 300 && !p.job; i++) w.tick(); assert(p.job.render < 4500 && p.job.upload < 3100)
  w.leave(b); const c = w.join("Bob"); w.sec(1); assert.strictEqual(g.P[c].misc.pc.gpu, 5); assert.strictEqual(g.P[c].pc.st, "off"); clean(w)
})
test("分析・タスクマネージャー・受信メール・サムネイル設定が動く", () => {
  const { w, g } = town({ seed: 5 }); const b = player(w, "Bob"), p = g.P[b]; for (let i = 0; i < 7; i++) { p.mats[g.PLAY[i]][1] = 1; w.chat(b, "!lang jp"); w.sec(1); post(w, b, i % 2 ? "long" : "short", 2); w.sec(8) }
  p.misc.spon = null; p.nextSpon = w.now + 1e9; w.chat(b, "!lang jp"); w.chat(b, "!lang jp"); w.sec(2); const S = () => w.players[b].shop.pc; for (const re of [/平均再生/, /高評価率 \d+%/, /得意ジャンル/, /最高 #/, /最近5本の伸び/]) assert(re.test(S().data.description), S().data.description); assert(/CPU \d+%.*コア/.test(S().task.description)); w.buy(b, "pc", "data"); assert(w.last(b, /平均再生/))
  p.subs = 5000; p.nextSpon = 0; w.sec(3); assert(p.misc.spon); assert(S().mail.redDot && /追加報酬/.test(S().mail.description)); w.buy(b, "pc", "mail"); assert(!p.misc.spon); w.sec(1); assert(!S().mail.redDot)
  const o = w.players[b].shop.create.thumb.userInput.dropdownOptions; assert.strictEqual(o.length, 3); w.buy(b, "create", "thumb", "釣りタイトル"); assert.strictEqual(p.misc.th, 2); w.sec(1); assert(/釣り/.test(w.players[b].shop.create.thumb.customTitle)); const avg = (th, k) => { p.misc.th = th; let s = 0, n = 0; for (let i = 0; i < 5000; i++) { const v = g.makeVideo(p, { g: 0, r: 1, s: "long", hits: 2 }); if (v.f & (g.FLAG.viral | g.FLAG.flame)) continue; s += v[k]; n++ } return s / n }
  assert(avg(2, "v") > avg(0, "v") * 1.2); assert(avg(2, "d") > avg(0, "d") * 3); assert(avg(0, "l") > avg(1, "l") * 1.2); clean(w)
})
test("PCのモデルは机の上に収まり、部品が浮いたり重なって消えたりしない", () => {
  const { g } = town()
  for (let lv = 1; lv <= 5; lv++) { const M = g.pcModel(lv).map((m) => ({ x: [m[1] - m[4] / 2, m[1] + m[4] / 2], y: [m[2] - m[5] / 2, m[2] + m[5] / 2], z: [m[3] - m[6] / 2, m[3] + m[6] / 2], t: m[9] }))
    assert.strictEqual(M.length, 10); for (const m of M) assert(m.x[0] >= -1.5 && m.x[1] <= 1.5 && m.z[0] >= -0.5 && m.z[1] <= 0.5 && m.y[0] >= 1.99, "机からはみ出す Lv" + lv + " " + JSON.stringify(m))
    const s = M.find((m) => m.t === "screen"), f = M[2], c = M[6]; assert(s.z[0] < f.z[0] && s.x[0] > f.x[0] && s.y[0] > f.y[0], "液晶が枠より前"); for (const q of [M[8], M[9]]) assert(q.z[1] <= s.z[0] + 1e-9 && q.x[0] >= s.x[0] - 1e-9 && q.y[0] >= s.y[0] - 1e-9, "ウィンドウが液晶の中"); assert(f.x[1] <= c.x[0], "画面と本体が重なる Lv" + lv); assert(M[7].z[0] < c.z[0]) }
})
test("ロケ地4か所だった頃のセーブデータと街を引き継ぐ", () => {
  const db = { db_owner: { ytsim_lang: "jp", ytsim_subs: 1234, ytsim_mats: "[[1,2,3,4],[0,0,0,0],[5,0,0,0],[0,0,0,9]]", ytsim_misc: JSON.stringify({ tut: 9, flame: null, spon: null, collab: null }) } }, w = makeWorld({ db }); w.boot()
  const m = w.g.abs([0, -1, -8]); w.blocks.set(m.join(), "Block of Moonstone"); const a = w.join("Owner", { db: "db_owner" }); w.sec(4); const p = w.g.P[a]; assert.strictEqual(p.subs, 1234); assert.strictEqual(p.mats.length, 9); assert.strictEqual(p.mats[3][3], 9); assert.strictEqual(p.mats[8][0], 0); assert.deepStrictEqual(Object.assign({}, p.misc.pc), { cpu: 1, gpu: 1, ram: 1, ssd: 1 })
  assert(!w.g.W.ready); assert(w.last(a, /8か所に増えました/)); w.chat(a, "!buildworld"); if (!w.g.W.build) w.chat(a, "!accept"); for (let i = 0; i < 4000 && !w.g.W.ready; i++) w.tick(); assert(/8\/8/.test(w.last(a, /建築完了/))); clean(w)
})

console.log("== イベント ==")
test("ライブ配信は1万人で解放、20秒でスパチャが入り結果を表示", () => {
  const { w, g } = town({ seed: 4 }); const b = player(w, "Bob"), p = g.P[b]; w.chat(b, "!home"); assert.strictEqual(w.buy(b, "create", "live"), "cannot"); p.subs = 20000; w.chat(b, "!lang jp"); w.sec(2); const c = p.coins; w.buy(b, "create", "live"); w.sec(7); assert(p.live); w.sec(9); assert(p.live); w.sec(11); assert(!p.live); assert(p.coins > c); assert(w.last(b, /スパチャ \+/)); assert(w.last(b, /配信結果/)); assert(p.subs > 20000); w.sec(1); w.buy(b, "create", "live"); assert(!p.live); clean(w)
})
test("炎上で登録者と収益が下がり、謝罪動画で回復しボーナスが入る", () => {
  const { w, g } = town({ seed: 3 }); const b = player(w, "Bob"), p = g.P[b]; p.subs = 50000; let v = null
  for (let i = 0; i < 200 && !p.misc.flame; i++) { p.mats[0][0] = 1; w.chat(b, "!lang jp"); w.sec(1); const s = p.subs; v = post(w, b, "short", 1); if (p.misc.flame) assert(p.subs < s) }
  assert(p.misc.flame, "炎上が発生しない"); assert(v.d > v.l, "低評価が多い"); w.sec(9); assert(w.players[b].shop.create.sorry); const s = p.subs, lost = p.misc.flame.lost, n = p.videos; assert(p.coins > 0); w.buy(b, "create", "sorry"); assert(p.subs > s + lost); assert(!p.misc.flame); assert.strictEqual(p.videos, n + 1); w.sec(9); assert(!w.players[b].shop.create.sorry); clean(w)
})
test("企業案件が自動で発生し、指定ジャンルの投稿で追加報酬", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 3000; w.sec(100); const s = p.misc.spon; assert(s); assert(w.last(b, /企業案件.*追加報酬 \+[\d,]+ Coins/)); p.mats[s.g][0] = 1; w.chat(b, "!lang jp"); w.sec(1); const c = p.coins; const v = post(w, b); assert(v.f & g.FLAG.sponsor); assert(p.coins >= c + s.r, "追加報酬"); assert(!p.misc.spon); p.nextSpon = 0; w.sec(2); assert(p.misc.spon); w.sec(490); assert(!p.misc.spon || p.misc.spon.exp > w.now); clean(w)
})
test("トレンドは5分ごとに必ず変わり、8ジャンルが均等に回る。謝罪は出ない", () => {
  const { w, g } = town(); const c = {}; let prev = -1; for (let i = 0; i < 4000; i++) { const x = g.trendAt(i * 300000 + 5); assert.notStrictEqual(x, prev); prev = x; c[x] = (c[x] || 0) + 1 } assert.deepStrictEqual(Object.keys(c).map(Number), [...g.PLAY]); assert(Object.values(c).every((n) => n === 500), JSON.stringify(c))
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
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[2][1] = 3; w.chat(b, "!lang jp"); w.sec(1); for (let i = 0; i < 30; i++) { p.mats[1][2] = 1; w.chat(b, "!lang jp"); w.sec(1); post(w, b); w.sec(8) } p.mats[2][1] = 3; w.chat(b, "!dev mats"); w.sec(6)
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

console.log("== 負荷と総合 ==")
test("満員10人・全家具でもメッシュ上限内、全員退出で街の分だけ残る", () => {
  const { w, a, g } = town(); const ids = [a]; for (let i = 2; i <= 10; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en")); const t0 = Object.keys(w.meshes).length - 100
  for (const id of ids) { const p = g.P[id]; for (const k in g.ITEMS) if (k !== "pc") for (let i = 0; i < g.ITEMS[k].max; i++) p.items.push({ t: k, lv: 1, u: null, v: null }); p.items.forEach((_, i) => i && w.chat(id, "!place " + (i + 1))); assert(p.items.every((i) => i.u != null)); w.tick(2) }
  const n = Object.keys(w.meshes).length; console.log("      満員時のメッシュ合計 " + n + " / 400（街 " + t0 + "）"); assert(n <= g.CFG.mesh.max); for (const id of ids) w.leave(id); w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, t0); clean(w)
})
test("でたらめ操作 6人 x 20分 で例外・違反・状態破壊がない", () => {
  const { w, a, g } = town({ seed: 21 }); const ids = [a]; const R = () => w.random(), pk = (x) => x[Math.floor(R() * x.length)]; w.auto = () => (R() < 0.05 ? null : R() < 0.6)
  for (let i = 2; i <= 6; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en"))
  const cmds = ["!home", "!town", "!go 1", "!go 2", "!go 3", "!go 4", "!go 5", "!go 6", "!go 7", "!go 8", "!go x", "!collab", "!accept", "!deny", "!videos", "!video 1", "!rank", "!stats", "!items", "!place 2", "!place 2 here", "!store 2", "!store 1", "!place 1", "!agency", "!agency rank", "!agency leave", "!agency join Nova", "!agency create Nova", "!agency accept P3", "!agency kick P3", "!agency invite P4", "!agency disband", "!lang", "!help", "!shop", "!xyz", "!", "hello"]
  for (let s = 0; s < 2400; s++) {
    w.tick(10); const k = Math.floor(R() * ids.length), id = ids[k], p = g.P[id], W = w.players[id]
    if (R() < 0.004 && k) { const nm = W.name; w.leave(id); ids[k] = w.join(nm); continue }
    const x = R()
    if (x < 0.12) { p.mats[pk(g.PLAY)][Math.floor(R() * 4)]++; w.chat(id, "!home"); p.shopDirty.add("create"); w.tick(12); if (W.shop.create && W.shop.create.short) w.buy(id, "create", R() < 0.5 ? "short" : "long") }
    else if (x < 0.3) w.chat(id, pk(cmds)); else if (x < 0.55) { const c = pk(Object.keys(W.shop)), it = pk(Object.keys(W.shop[c] || {})); if (it) { const u = W.shop[c][it].userInput; w.buy(id, c, it, u ? (u.type === "dropdown" ? pk(u.dropdownOptions) : u.type === "player" ? pk(ids) : pk(["Nova", "", "\u{1F600}x", "Alpha 9"])) : undefined) } }
    else { const e = pk(Object.keys(g.inter)); if (w.meshes[e]) { W.pos = w.meshes[e].pos.slice(); W.pos[1] -= 0.6; w.cb(R() < 0.5 ? "onPlayerAltAction" : "onPlayerClick", id, ...(R() < 0.5 ? [undefined, undefined, undefined, "Air", e] : [false, 1, 1, 1, "Air", e])) } }
    if (R() < 0.05) p.coins += 3000; if (R() < 0.05) p.mats[pk(g.PLAY)][Math.floor(R() * 4)]++
    assert(p.coins >= 0 && Number.isInteger(p.coins) && Number.isInteger(p.subs) && p.subs >= 0, "数値破壊"); assert.strictEqual(new Set(ids.map((i) => g.P[i].room)).size, ids.length)
    assert.strictEqual(Object.keys(w.meshes).length, g.meshSet.size)
  }
  assert(ids.reduce((n, i) => n + g.P[i].videos, 0) > 40, "投稿が少なすぎて検査になっていない")
  console.log("      投稿数 " + ids.map((i) => g.P[i].videos).join(", ")); clean(w)
})
test("全APIが3割の確率で例外を投げても、コールバックは落ちず、復旧後にメッシュも残らない", () => {
  const { w, a, g } = town({ seed: 8 }); const n0 = Object.keys(w.meshes).length - 10, ids = [a, player(w, "B1"), player(w, "B2", "en"), player(w, "B3")]; w.chaos = 0.3
  for (let i = 0; i < 1500; i++) { w.tick(4); const id = ids[i % 4], p = g.P[id]; p.coins += 500; p.mats[i % 4][i % 3]++; w.chat(id, ["!home", "!place 2", "!store 2", "!collab", "!go 3", "!town", "!rank", "!agency create N" + i, "!accept"][i % 9]); w.cb("onPlayerBoughtShopItem", id, ["gear", "furn", "create", "place"][i % 4], ["camera", "plant", "long", "i1"][i % 4], {}, undefined); const e = Object.keys(g.inter)[i % 40]; w.cb("onPlayerAltAction", id, undefined, undefined, undefined, "Air", e) }
  w.chaos = 0; w.sec(15); assert.deepStrictEqual(w.violations.filter((v) => !/delete unknown|unknown entity|setPosition on unknown|configure missing/.test(v)), []); for (const id of ids) assert(g.P[id].subs >= 0 && g.P[id].room >= 0); for (const id of ids) w.leave(id); w.sec(12); assert.strictEqual(Object.keys(w.meshes).length, n0); assert(w.logs.length > 0)
})
test("1ティックのAPI呼び出し回数が暴走しない", () => {
  const { w, a, g } = town(); for (let i = 2; i <= 10; i++) player(w, "P" + i); let max = 0, sum = 0; const f = w.ctx.tick; for (let i = 0; i < 1200; i++) { w.tick(); max = Math.max(max, w.calls); sum += w.calls } void f; void a; void g; console.log("      10人在室時 平均 " + (sum / 1200).toFixed(1) + " 回、最大 " + max + " 回 / tick"); assert(max < 400); clean(w)
})

console.log("\n" + pass + " passed, " + fail + " failed")
process.exit(fail ? 1 : 0)

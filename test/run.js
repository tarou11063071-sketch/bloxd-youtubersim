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
  assert.strictEqual(w.db.db_owner.ytsim_lang, "en"); assert.strictEqual(Object.keys(p.shop).length, 8); assert(!p.open); assert(w.last(a, /!buildworld/)); clean(w)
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
test("!buildworld が完了し 10部屋・4ロケ地を検証して報告", () => { const { w, a } = town(); const m = w.last(a, /建築完了/); assert(/部屋 10\/10、ロケ地 4\/4、失敗 0 件/.test(m), m); clean(w) })
test("手順が時間切れで中断され続けても、分割して同じ街が完成する", () => {
  const ref = town().w, w = makeWorld(); w.boot(); const a = w.join("Owner", { db: "db_owner" }); w.tick(5); w.chat(a, "!lang jp"); w.chat(a, "!buildworld")
  const b = w.g.W.build, n = b.ops.length
  /* 強制中断は catch できず tick ごと打ち切られるので「回数だけ増えて手順が残った」状態を作って再現する */
  for (let i = 0; i < 6000 && w.g.W.build; i++) { if (i % 7 === 0) b.tries = 2; w.tick() }
  w.sec(8); assert(b.ops.length > n, "分割されていない"); assert(/10\/10.*4\/4、失敗 0/.test(w.last(a, /建築完了/)))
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
test("全10部屋・広場・4ロケ地が歩いてつながっている", () => {
  const { w, g } = town(), seen = walker(w)(g.CFG.town.spawn), C = g.CFG.spots
  const need = { "horror cam": g.mazeCell(C.horror.camCell).map((v, i) => (i === 0 ? v + 1 : v)), "horror start": C.horror.start, "cook start": C.cooking.start, "obby start": C.challenge.start, arcade: [20, 1, -45] }
  for (let r = 0; r < 10; r++) need["room" + r] = g.roomRel(r, 6, 1, 2)
  for (const k in C) need["tp " + k] = C[k].tp
  C.cooking.points.forEach((p, i) => (need["food" + i] = p)); C.gaming.cabinets.forEach((x) => (need["cab" + x] = [x, 1, C.gaming.cabZ + 1]))
  for (const k in need) assert(seen.has(need[k].join()), k + " に歩いて行けない " + need[k])
  for (const k of seen.keys()) { const [x, , z] = k.split(",").map(Number); assert(Math.abs(x) <= 40 && z >= -50 && z <= 38, "場外に出られる " + k) }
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
test("難しいルートほど平均レア度が高い", () => {
  const { w } = town(); const avg = [0, 1, 2, 3].map((t) => { let s = 0; for (let i = 0; i < 4000; i++) s += require("vm").runInContext("roll(" + t + ")", w.ctx); return s / 4000 }); console.log("      平均レア度 " + avg.map((x) => x.toFixed(2)).join(" -> ")); assert(avg.every((x, i) => !i || x > avg[i - 1] + 0.3))
})

console.log("== 動画の編集・投稿・個別データ ==")
function post(w, id, style = "short", hits = 3) {
  const p = w.g.P[id]; w.chat(id, "!home"); let n = 0; const old = w.auto; w.auto = () => n++ < hits; p.nextPost = 0; w.sec(1); assert.strictEqual(w.buy(id, "create", style), "ok"); w.sec(4); w.auto = old; return p.vids[p.vids.length - 1]
}
test("PCを操作すると制作画面、3回勝負で C/B/A/S、素材を1つ消費", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(p.room, 6, 1, 7)); assert(w.use(b, (i) => i.k === "pc" && i.r === p.room)); w.tick(2); assert(w.players[b].open && w.players[b].cat === "create"); assert.strictEqual(w.buy(b, "create", "short"), "cannot")
  for (let h = 0; h <= 3; h++) { p.mats[1][1] = 1; w.sec(1); w.chat(b, "!lang jp"); w.sec(1); const v = post(w, b, h % 2 ? "long" : "short", h); assert.strictEqual(v.q, h); assert.strictEqual(p.mats[1][1], 0); w.sec(8) }
  assert.strictEqual(p.videos, 4); clean(w)
})
test("他人のPCは使えず、PCのブロックを直接クリックしても開ける", () => {
  const { w, a, g } = town(); const b = player(w, "Bob"), p = g.P[b]; w.at(b, g.roomRel(g.P[a].room, 6, 1, 7)); w.use(b, (i) => i.k === "pc"); assert(w.last(b, /他の人のPC/)); w.sec(1); w.chat(b, "!home"); w.players[b].open = false
  const m = g.abs(g.roomRel(p.room, 6, 1, 9)); w.cb("onPlayerClick", b, false, m[0], m[1], m[2], "Maple Wood Planks", null); assert(w.players[b].open); clean(w)
})
test("素材の選択が反映され、使い切った素材の古い選択では別の素材を消費しない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][3] = 1; p.mats[2][0] = 1; w.chat(b, "!lang jp"); w.sec(2)
  const o = w.players[b].shop.create.short.userInput.dropdownOptions; assert(/SSR/.test(o[0])); const n = o.find((s) => /ホラー/.test(s)); w.chat(b, "!home"); w.buy(b, "create", "short", n); assert.strictEqual(p.mats[2][0], 0); assert.strictEqual(p.mats[0][3], 1); w.sec(16); p.nextPost = 0; w.buy(b, "create", "short", n); assert.strictEqual(p.mats[0][3], 1); assert(!p.edit); clean(w)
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
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 5000; const T = g.trendAt(w.now), O = (T + 1) % 4
  const avg = (e, k = "v", f) => { let s = 0, n = 0; for (let i = 0; i < 6000; i++) { const v = g.makeVideo(p, Object.assign({ g: O, r: 1, s: "long", hits: 2 }, e)); if (v.f & (g.FLAG.viral | g.FLAG.flame)) continue; s += v[k]; n++ } void f; return s / n }
  const base = avg({}), near = (x, y) => assert(Math.abs(x / y - 1) < 0.05, x + " vs " + y); near(avg({ g: T }), base * 2); near(avg({ r: 3 }), base * 4.4 / 1.6); near(avg({ hits: 3 }), base * 2.4 / 1.5)
  const s0 = avg({}, "sb"), c0 = avg({}, "co"); p.misc.collab = { n: "X" }; near(avg({}), base * 1.5); near(avg({}, "sb"), s0 * 1.5); p.misc.collab = null
  p.coins = 1e5; w.chat(b, "!agency create Alpha"); g.AG.rec[p.ag.id].m.zz = { n: "Z", s: 5 }; near(avg({}, "sb"), s0 * 1.15); near(avg({}, "co"), c0 * 1.15)
  assert(avg({ s: "short" }, "sb") > s0 * 1.4); assert(avg({ s: "short" }, "co") < c0 * 0.7); clean(w)
})
test("編集を放置・途中退出しても素材と進行が失われない", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.mats[0][0] = 2; w.chat(b, "!lang jp"); w.sec(2); w.chat(b, "!home"); w.auto = () => null; w.buy(b, "create", "short"); w.sec(70); assert.strictEqual(p.videos, 1); assert.strictEqual(p.vids[0].q, 0); w.sec(10); p.nextPost = 0; w.buy(b, "create", "short"); w.sec(2); w.leave(b); assert.strictEqual(w.db.db_Bob.ytsim_videos, 2); clean(w)
})

console.log("== イベント ==")
test("ライブ配信は1万人で解放、20秒でスパチャが入り結果を表示", () => {
  const { w, g } = town({ seed: 4 }); const b = player(w, "Bob"), p = g.P[b]; w.chat(b, "!home"); assert.strictEqual(w.buy(b, "create", "live"), "cannot"); p.subs = 20000; w.chat(b, "!lang jp"); w.sec(2); const c = p.coins; w.buy(b, "create", "live"); assert(p.live); w.sec(10); assert(p.live); w.sec(11); assert(!p.live); assert(p.coins > c); assert(w.last(b, /スパチャ \+/)); assert(w.last(b, /配信結果/)); assert(p.subs > 20000); w.sec(1); w.buy(b, "create", "live"); assert(!p.live); clean(w)
})
test("炎上で登録者と収益が下がり、謝罪動画で回復しボーナスが入る", () => {
  const { w, g } = town({ seed: 3 }); const b = player(w, "Bob"), p = g.P[b]; p.subs = 50000; let v = null
  for (let i = 0; i < 200 && !p.misc.flame; i++) { p.mats[0][0] = 1; w.chat(b, "!lang jp"); w.sec(1); p.nextPost = 0; const s = p.subs; v = post(w, b, "short", 1); if (p.misc.flame) assert(p.subs < s) }
  assert(p.misc.flame, "炎上が発生しない"); assert(v.d > v.l, "低評価が多い"); w.sec(9); assert(w.players[b].shop.create.sorry); const s = p.subs, lost = p.misc.flame.lost, n = p.videos; assert(p.coins > 0); w.buy(b, "create", "sorry"); assert(p.subs > s + lost); assert(!p.misc.flame); assert.strictEqual(p.videos, n + 1); w.sec(9); assert(!w.players[b].shop.create.sorry); clean(w)
})
test("企業案件が自動で発生し、指定ジャンルの投稿で追加報酬", () => {
  const { w, g } = town(); const b = player(w, "Bob"), p = g.P[b]; p.subs = 3000; w.sec(100); const s = p.misc.spon; assert(s); assert(w.last(b, /企業案件.*追加報酬 \+[\d,]+ Coins/)); p.mats[s.g][0] = 1; w.chat(b, "!lang jp"); w.sec(1); const c = p.coins; const v = post(w, b); assert(v.f & g.FLAG.sponsor); assert(p.coins >= c + s.r); assert(!p.misc.spon); p.nextSpon = 0; w.sec(2); assert(p.misc.spon); w.sec(490); assert(!p.misc.spon || p.misc.spon.exp > w.now); clean(w)
})
test("トレンドは5分ごとに必ず変わり、4ジャンルが均等に回る", () => {
  const { w, g } = town(); const c = [0, 0, 0, 0]; let prev = -1; for (let i = 0; i < 4000; i++) { const x = g.trendAt(i * 300000 + 5); assert.notStrictEqual(x, prev); prev = x; c[x]++ } assert(c.every((n) => n === 1000), c.join())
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
test("満員10人・全家具でもメッシュ上限内、全員退出で街の40個だけ残る", () => {
  const { w, a, g } = town(); const ids = [a]; for (let i = 2; i <= 10; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en")); const t0 = Object.keys(w.meshes).length - 20
  for (const id of ids) { const p = g.P[id]; for (const k in g.ITEMS) if (k !== "pc") for (let i = 0; i < g.ITEMS[k].max; i++) p.items.push({ t: k, lv: 1, u: null, v: null }); p.items.forEach((_, i) => i && w.chat(id, "!place " + (i + 1))); assert(p.items.every((i) => i.u != null)); w.tick(2) }
  const n = Object.keys(w.meshes).length; console.log("      満員時のメッシュ合計 " + n + " / 400（街 " + t0 + "）"); assert(n <= g.CFG.mesh.max); for (const id of ids) w.leave(id); w.sec(1); assert.strictEqual(Object.keys(w.meshes).length, t0); clean(w)
})
test("でたらめ操作 6人 x 20分 で例外・違反・状態破壊がない", () => {
  const { w, a, g } = town({ seed: 21 }); const ids = [a]; const R = () => w.random(), pk = (x) => x[Math.floor(R() * x.length)]; w.auto = () => (R() < 0.05 ? null : R() < 0.6)
  for (let i = 2; i <= 6; i++) ids.push(player(w, "P" + i, i % 2 ? "jp" : "en"))
  const cmds = ["!home", "!town", "!go 1", "!go 2", "!go 3", "!go 4", "!go x", "!collab", "!accept", "!deny", "!videos", "!video 1", "!rank", "!stats", "!items", "!place 2", "!place 2 here", "!store 2", "!store 1", "!place 1", "!agency", "!agency rank", "!agency leave", "!agency join Nova", "!agency create Nova", "!agency accept P3", "!agency kick P3", "!agency invite P4", "!agency disband", "!lang", "!help", "!shop", "!xyz", "!", "hello"]
  for (let s = 0; s < 2400; s++) {
    w.tick(10); const k = Math.floor(R() * ids.length), id = ids[k], p = g.P[id], W = w.players[id]
    if (R() < 0.004 && k) { const nm = W.name; w.leave(id); ids[k] = w.join(nm); continue }
    const x = R()
    if (x < 0.12) { p.mats[Math.floor(R() * 4)][Math.floor(R() * 4)]++; w.chat(id, "!home"); p.shopDirty.add("create"); w.tick(12); if (W.shop.create && W.shop.create.short) w.buy(id, "create", R() < 0.5 ? "short" : "long") }
    else if (x < 0.3) w.chat(id, pk(cmds)); else if (x < 0.55) { const c = pk(Object.keys(W.shop)), it = pk(Object.keys(W.shop[c] || {})); if (it) { const u = W.shop[c][it].userInput; w.buy(id, c, it, u ? (u.type === "dropdown" ? pk(u.dropdownOptions) : u.type === "player" ? pk(ids) : pk(["Nova", "", "\u{1F600}x", "Alpha 9"])) : undefined) } }
    else { const e = pk(Object.keys(g.inter)); if (w.meshes[e]) { W.pos = w.meshes[e].pos.slice(); W.pos[1] -= 0.6; w.cb(R() < 0.5 ? "onPlayerAltAction" : "onPlayerClick", id, ...(R() < 0.5 ? [undefined, undefined, undefined, "Air", e] : [false, 1, 1, 1, "Air", e])) } }
    if (R() < 0.05) p.coins += 3000; if (R() < 0.05) p.mats[Math.floor(R() * 4)][Math.floor(R() * 4)]++
    assert(p.coins >= 0 && Number.isInteger(p.coins) && Number.isInteger(p.subs) && p.subs >= 0, "数値破壊"); assert.strictEqual(new Set(ids.map((i) => g.P[i].room)).size, ids.length)
    assert.strictEqual(Object.keys(w.meshes).length, g.meshSet.size)
  }
  assert(ids.reduce((n, i) => n + g.P[i].videos, 0) > 40, "投稿が少なすぎて検査になっていない")
  console.log("      投稿数 " + ids.map((i) => g.P[i].videos).join(", ")); clean(w)
})
test("全APIが3割の確率で例外を投げても、コールバックは落ちず、復旧後にメッシュも残らない", () => {
  const { w, a, g } = town({ seed: 8 }); const n0 = Object.keys(w.meshes).length - 2, ids = [a, player(w, "B1"), player(w, "B2", "en"), player(w, "B3")]; w.chaos = 0.3
  for (let i = 0; i < 1500; i++) { w.tick(4); const id = ids[i % 4], p = g.P[id]; p.coins += 500; p.mats[i % 4][i % 3]++; w.chat(id, ["!home", "!place 2", "!store 2", "!collab", "!go 3", "!town", "!rank", "!agency create N" + i, "!accept"][i % 9]); w.cb("onPlayerBoughtShopItem", id, ["gear", "furn", "create", "place"][i % 4], ["camera", "plant", "long", "i1"][i % 4], {}, undefined); const e = Object.keys(g.inter)[i % 40]; w.cb("onPlayerAltAction", id, undefined, undefined, undefined, "Air", e) }
  w.chaos = 0; w.sec(15); assert.deepStrictEqual(w.violations.filter((v) => !/delete unknown|unknown entity|setPosition on unknown|configure missing/.test(v)), []); for (const id of ids) assert(g.P[id].subs >= 0 && g.P[id].room >= 0); for (const id of ids) w.leave(id); w.sec(12); assert.strictEqual(Object.keys(w.meshes).length, n0); assert(w.logs.length > 0)
})
test("1ティックのAPI呼び出し回数が暴走しない", () => {
  const { w, a, g } = town(); for (let i = 2; i <= 10; i++) player(w, "P" + i); let max = 0, sum = 0; const f = w.ctx.tick; for (let i = 0; i < 1200; i++) { w.tick(); max = Math.max(max, w.calls); sum += w.calls } void f; void a; void g; console.log("      10人在室時 平均 " + (sum / 1200).toFixed(1) + " 回、最大 " + max + " 回 / tick"); assert(max < 400); clean(w)
})

console.log("\n" + pass + " passed, " + fail + " failed")
process.exit(fail ? 1 : 0)

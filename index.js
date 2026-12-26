/* =====================================================================
   YOUTUBER SIM / YouTuberシミュレーター  (Bloxd.io World Code)
   F8 で World Code を開き、index.js にこのファイルを丸ごと貼り付けて保存する。
   初回はワールドの所有者がチャットで !buildworld を実行して街を建てる。
   ===================================================================== */

/* ============================ 設定 (CFG) ============================ */
const CFG = {
  /* 街の基準点。下の座標はすべてここからの相対値。変えたら !buildworld をやり直す */
  origin: [0, 40, 0],
  /* 所有者とコード編集権限を持つ人は自動で管理者。追加したい人の名前をここに書く */
  adminNames: [],

  startCoins: 300,
  collabRadius: 5,
  liveMinSubs: 10000,
  liveSeconds: 20,
  trendMs: 5 * 60 * 1000,
  trendMul: 2.0,
  collabMul: 1.5,
  agencyMul: 1.15,
  agencyCost: 5000,
  agencyMaxMembers: 8,
  agencyMax: 20,
  matCap: 99,
  videoKeep: 24,          /* 個別データを残す動画の本数（合計値は全動画ぶん残る） */
  videosPerKey: 6,        /* DBの1キーに入れる動画の本数 */

  mesh: {
    max: 385,             /* エンジン上限400に対する自主上限 */
    perRoom: 46,
    lean: 300              /* 街全体でこの数を超えたら、PCの細かい部品を外す */
  },
  /* PCの画面の文字。textUp 高さの補正(ブロック) / textSize 大きさの倍率。ゲーム内では管理者の !pctext で変えられる */
  pcUi: { textUp: 0, textSize: 1 },
  build: { perTick: 6 },

  eco: {
    baseViews: 90, reachK: 6.5, reachP: 0.7,
    coinK: 1.05, coinP: 0.8,
    flameChance: 0.05, flameMinSubs: 300, flameMs: 10 * 60 * 1000
  },

  /* 10人分の部屋。x,z は外枠の角。face S = 入口が -z 側 / N = 入口が +z 側。外寸 13 x 11 */
  rooms: [
    { x: -36, z: 27, face: "S", accent: "Light Blue Concrete" },
    { x: -23, z: 27, face: "S", accent: "Pink Concrete" },
    { x: -10, z: 27, face: "S", accent: "Yellow Concrete" },
    { x: 10, z: 27, face: "S", accent: "Lime Concrete" },
    { x: 23, z: 27, face: "S", accent: "Orange Concrete" },
    { x: -36, z: 9, face: "N", accent: "Purple Concrete" },
    { x: -23, z: 9, face: "N", accent: "Cyan Concrete" },
    { x: -10, z: 9, face: "N", accent: "Red Concrete" },
    { x: 10, z: 9, face: "N", accent: "Blue Concrete" },
    { x: 23, z: 9, face: "N", accent: "Magenta Concrete" }
  ],

  town: { spawn: [6, 1, 3], look: [0, 0, -1] },

  /* 街のロケ地。tp = ワープ先、look = ワープ後に向く方向 */
  spots: {
    challenge: {
      tp: [-14, 1, -6], look: [-1, 0, 0], sign: [-15, 1, -3],
      center: [-28, -8], radius: 8, steps: 22, camSteps: [5, 10, 16, 21],
      start: [-17, 1, -7]
    },
    cooking: {
      tp: [15, 1, -8], look: [1, 0, 0], sign: [15, 1, -3],
      seconds: 40, need: 5,
      start: [20, 1, -12], cam: [37, 1, -8],
      points: [[23, 1, -19], [30, 1, -19], [37, 1, -19], [23, 1, -12], [30, 1, -12],
               [23, 1, -4], [30, 1, -4], [37, 1, -4], [30, 1, 3], [37, 1, 3]]
    },
    horror: {
      tp: [-12, 1, -30], look: [-1, 0, 0], sign: [-14, 1, -34],
      min: [-40, -50], cells: 8, seed: 77,
      enterRow: 6, exitRow: 1, camCell: [0, 3],
      start: [-14, 1, -28], limitSec: 180
    },
    gaming: {
      tp: [15, 1, -38], look: [1, 0, 0], sign: [15, 1, -33],
      cabinets: [20, 25, 30, 35], cabZ: -47
    },
    travel: {
      tp: [-13, 1, -68], look: [-1, 0, 0], sign: [-14, 1, -63],
      rod: [-37, 1, -68]
    },
    music: {
      tp: [14, 1, -66], look: [1, 0, 0], sign: [15, 1, -61],
      start: [19, 1, -66], pad: [25, -77], steps: 10
    },
    sports: {
      tp: [-13, 1, -96], look: [-1, 0, 0], sign: [-14, 1, -91],
      start: [-15, 1, -99], limitSec: 90, medals: [20, 27, 38],     /* 1周の秒数: 金 / 銀 / 銅 */
      gates: [[-17, 1, -96], [-17, 1, -107], [-39, 1, -107], [-39, 1, -85], [-17, 1, -85], [-17, 1, -95]]
    },
    science: {
      tp: [15, 1, -96], look: [1, 0, 0], sign: [15, 1, -91],
      start: [20, 1, -99], flaskX: [25, 27, 29, 31], flaskZ: -102, answerSec: 15
    }
  }
}

/* ============================ 固定データ ============================ */
/* 4番の謝罪は保存済みデータとの互換のため番号を動かさない。撮影できるジャンルは PLAY */
const GENRES = [
  { k: "challenge", jp: "検証・チャレンジ", en: "Challenge", color: "#7CFC8A", icon: "person-running", place: ["アスレチック広場", "Obby plaza"], how: ["受付で開始し、高いカメラほど高レア", "Start at the desk. Higher cameras are rarer"] },
  { k: "cooking", jp: "料理・大食い", en: "Cooking", color: "#FFB347", icon: "Bread", place: ["レストラン", "Restaurant"], how: ["40秒で食材を集めて撮影台へ", "Collect food in 40s, then film"] },
  { k: "horror", jp: "ホラー", en: "Horror", color: "#C58BFF", icon: "skull", place: ["お化け屋敷", "Haunted house"], how: ["迷路の奥で撮影して脱出", "Film deep in the maze and escape"] },
  { k: "gaming", jp: "ゲーム実況", en: "Gaming", color: "#6EC6FF", icon: "gamepad", place: ["ゲームセンター", "Arcade"], how: ["筐体で3ステージ勝負", "Beat 3 stages at a cabinet"] },
  { k: "apology", jp: "謝罪", en: "Apology", color: "#CCCCCC", icon: "comment-dots" },
  { k: "travel", jp: "旅行・アウトドア", en: "Outdoor", color: "#5FE0D0", icon: "Moonfish", place: ["釣り桟橋", "Fishing pier"], how: ["桟橋の先で大物を釣り上げる", "Land a big fish at the end of the pier"] },
  { k: "music", jp: "音楽・ダンス", en: "Music", color: "#FF9BD2", icon: "music", place: ["ライブステージ", "Live stage"], how: ["光るパネルを10回踏む", "Step on 10 glowing panels"] },
  { k: "sports", jp: "スポーツ", en: "Sports", color: "#FF8A5C", icon: "gauge-high", place: ["陸上トラック", "Running track"], how: ["障害物を越えて1周、速いほど高レア", "One lap over hurdles. Faster is rarer"] },
  { k: "science", jp: "科学・実験", en: "Science", color: "#B6F05A", icon: "Lime Glass", place: ["研究所", "Laboratory"], how: ["薬品の順番を覚えて調合", "Remember the order and mix"] },
  /* ここから下は自分の部屋で撮影するジャンル。ゲーム実況は街の筐体と自宅の両方 */
  { k: "talk", jp: "雑談・質問", en: "Talk", color: "#FFD27A", icon: "comment-dots", home: true },
  { k: "song", jp: "歌ってみた", en: "Singing", color: "#FF7AA8", icon: "music", home: true },
  { k: "review", jp: "開封・レビュー", en: "Unboxing", color: "#8FB8FF", icon: "gift", home: true },
  { k: "art", jp: "イラスト", en: "Drawing", color: "#C8F7A0", icon: "palette", home: true }
]
const APOLOGY = 4
const PLAY = GENRES.map((_, i) => i).filter((i) => i !== APOLOGY)
const SPOTS = PLAY.filter((i) => !GENRES[i].home)     /* 街のロケ地。並び順が !go の番号 */
const GAMING = 3, TALK = 9, SONG = 10, REVIEW = 11, ART = 12
const RARES = [
  { n: "N", mul: 1.0, color: "#DDDDDD" },
  { n: "R", mul: 1.6, color: "#6EC6FF" },
  { n: "SR", mul: 2.6, color: "#D58BFF" },
  { n: "SSR", mul: 4.4, color: "#FFD700" }
]
/* ミニアクションの達成度(0-3)ごとの抽選率 [N,R,SR,SSR] */
const DROP = [
  [82, 18, 0, 0],
  [35, 50, 15, 0],
  [8, 42, 40, 10],
  [0, 10, 50, 40]
]
const QUALS = [
  { n: "C", mul: 0.6, color: "#BBBBBB" },
  { n: "B", mul: 1.0, color: "#7CFC8A" },
  { n: "A", mul: 1.5, color: "#FFB347" },
  { n: "S", mul: 2.4, color: "#FFD700" }
]
const STYLES = {
  short: { jp: "ショート動画", en: "Short", view: 0.9, sub: 0.052, rpm: 0.4, viral: 0.07, vMin: 2.2, vMax: 3.6, render: 5000, upload: 3000 },
  long: { jp: "長尺動画", en: "Long video", view: 1.0, sub: 0.028, rpm: 1.0, viral: 0.045, vMin: 4.0, vMax: 8.0, render: 12000, upload: 6000 }
}
const STYLE_KEYS = ["short", "long", "apology"]
const AWARDS = [
  { bit: 1, at: 100000, jp: "銀の盾", en: "Silver Award", block: "Block of Iron", u: 3, color: "#D8D8E0" },
  { bit: 2, at: 1000000, jp: "金の盾", en: "Gold Award", block: "Block of Gold", u: 6, color: "#FFD700" },
  { bit: 4, at: 10000000, jp: "ダイヤの盾", en: "Diamond Award", block: "Block of Diamond", u: 9, color: "#7DF9FF" }
]
const FLAG = { trend: 1, collab: 2, agency: 4, sponsor: 8, viral: 16, flame: 32, flashy: 64, bait: 128, hot: 256 }

const TITLES = [
  [["限界まで登ってみた", "I climbed until I dropped"], ["24時間チャレンジ", "24-hour challenge"], ["絶対に落ちてはいけない", "Do not fall challenge"],
   ["噂を検証してみた", "Testing a wild rumor"], ["一発成功するまで帰れない", "Can't leave until I win"]],
  [["超特盛りを完食", "Finishing a giant meal"], ["激辛料理に挑戦", "Eating insanely spicy food"], ["5分で作る絶品レシピ", "Best 5-minute recipe"],
   ["全メニュー制覇", "Eating the whole menu"], ["プロの味を再現", "Copying a pro chef"]],
  [["廃墟に一人で潜入", "Alone in an abandoned house"], ["何かが後ろにいた", "Something was behind me"], ["開けてはいけない部屋", "The room you must not open"],
   ["深夜3時の迷路", "The 3 AM maze"], ["叫んだら即終了", "Scream and it's over"]],
  [["神プレイ連発", "Nonstop insane plays"], ["初見でクリアできるか", "Can I beat it blind"], ["最高スコア更新", "New high score"],
   ["縛りプレイに挑戦", "Challenge run"], ["視聴者と対決", "Playing against viewers"]],
  [["この度は申し訳ございませんでした", "I am truly sorry"]],
  [["幻の魚を釣り上げた", "I caught a legendary fish"], ["無計画の一人旅", "Traveling with no plan"], ["海辺で一日サバイバル", "One day by the sea"],
   ["絶景スポットを発見", "Found an amazing view"], ["釣れるまで帰れない", "Can't go home until I catch one"]],
  [["踊ってみた", "Dance cover"], ["新曲を初披露", "My first new song"], ["一発撮りライブ", "One-take live"],
   ["振り付け完全コピー", "Perfect choreography"], ["満員のステージに立った", "I played a packed stage"]],
  [["自己ベスト更新", "New personal best"], ["プロに勝てるか検証", "Can I beat a pro"], ["全力ダッシュ対決", "All-out sprint"],
   ["障害物走で大転倒", "Hurdle race disaster"], ["1日で足が速くなる方法", "Get faster in a day"]],
  [["混ぜてはいけない実験", "Do not mix these"], ["巨大化実験の結果", "Giant growth experiment"], ["光る液体を作ってみた", "Making glowing liquid"],
   ["家でできる科学実験", "Science you can do at home"], ["実験室が爆発した", "The lab exploded"]],
  [["質問コーナー", "Q and A"], ["今だから言える話", "Now I can finally say it"], ["リスナーのお悩み相談", "Advice for my viewers"],
   ["最近あった衝撃の出来事", "A shocking thing happened"], ["作業用の雑談", "Talk to work along with"]],
  [["本気で歌ってみた", "I sang it for real"], ["採点で満点を狙う", "Going for a perfect score"], ["アカペラで一発録り", "One-take a cappella"],
   ["キーを上げて歌った", "I raised the key"], ["家で録ったとは思えない歌", "You won't believe this was recorded at home"]],
  [["開封して正直にレビュー", "Honest unboxing"], ["買って後悔したか", "Do I regret buying it"], ["値段の価値はあるか", "Is it worth the price"],
   ["1週間使った感想", "After one week of use"], ["中身がすごかった", "What was inside"]],
  [["1時間で描いてみた", "Drawn in one hour"], ["リクエストを描く", "Drawing your requests"], ["下描きから完成まで", "From sketch to finish"],
   ["描き方を全部見せます", "Showing my whole process"], ["初心者でも描ける", "Even beginners can draw this"]]
]
const COMMENTS = {
  good: [["編集うますぎる", "The editing is so good"], ["何回も見てる", "Watched this many times"], ["登録しました", "Subscribed!"],
         ["次も楽しみ", "Can't wait for the next one"], ["これは伸びる", "This will blow up"], ["声出して笑った", "Laughed out loud"]],
  mid: [["1コメ", "First"], ["もう少し長く見たい", "Wish it was longer"], ["サムネで来た", "Came for the thumbnail"], ["まあまあ面白い", "Pretty decent"]],
  bad: [["これはひどい", "This is awful"], ["説明してください", "Please explain yourself"], ["登録解除した", "Unsubscribed"], ["切り抜きから来た", "Came from the clip"]],
  sorry: [["待ってた", "Been waiting for this"], ["許した", "Forgiven"], ["次に期待", "Do better next time"]]
}
const SPONSORS = [["ブロックコーラ", "Block Cola"], ["ピクセル不動産", "Pixel Homes"], ["サンド食品", "Sand Foods"], ["ムーンストーン銀行", "Moonstone Bank"],
                  ["クラフト工具店", "Craft Tools"], ["スカイ旅行社", "Sky Travel"]]
const FANS = [["たろう", "Alex"], ["みかん", "Mika"], ["深夜勢", "NightOwl"], ["古参リスナー", "OldFan"], ["通りすがり", "Passerby"], ["名無し", "NoName"], ["社長", "BigBoss"]]
const CHATS = [["応援してます", "Keep it up"], ["初見です", "First time here"], ["いつもありがとう", "Thanks for everything"], ["ナイス配信", "Nice stream"], ["これで機材買って", "Buy new gear with this"]]

/* ---- 自宅で撮影する内容 ----
   steps = ミニゲーム3段 [種類, 日本語, 英語]。種類は mash 連打 / beat 円に合わせる / stop 枠で止める / react 反応 / keep 長押しで追う */
/* price 価格 / pc 必要なPCのLv / pop 再生数の倍率 / eps 物語の話数(0 = 終わりのないゲーム) / d 難しさ 0-1 */
const GAMES = [
  { jp: "ミニブロックラン", en: "Mini Block Run", type: ["アクション", "Action"], price: 0, pc: 1, pop: 1, eps: 0, d: 0.1, steps: [["mash", "全力で走れ", "Run"], ["react", "穴を跳び越えろ", "Jump the gap"], ["stop", "ゴールの旗をつかめ", "Grab the flag"]] },
  { jp: "ほのぼの農園ライフ", en: "Cozy Farm Life", type: ["生活", "Farming"], price: 600, pc: 1, pop: 1.08, eps: 5, d: 0.15, steps: [["mash", "畑を耕せ", "Plow the field"], ["beat", "水やりのリズム", "Water in rhythm"], ["stop", "食べごろで収穫", "Harvest at the right time"]] },
  { jp: "終電 13番線", en: "Last Train Platform 13", type: ["ホラー", "Horror"], price: 1500, pc: 1, pop: 1.16, eps: 4, d: 0.3, steps: [["react", "影が出たら逃げろ", "Run when the shadow appears"], ["keep", "息をひそめろ", "Hold your breath"], ["react", "扉を閉めろ", "Shut the door"]] },
  { jp: "無限パズルタワー", en: "Endless Puzzle Tower", type: ["パズル", "Puzzle"], price: 2500, pc: 2, pop: 1.2, eps: 0, d: 0.35, steps: [["stop", "ブロックを積め", "Stack the block"], ["beat", "連鎖をつなげ", "Keep the chain"], ["stop", "最後の一段", "The final block"]] },
  { jp: "レーシング・ゼロ", en: "Racing Zero", type: ["レース", "Racing"], price: 6000, pc: 2, pop: 1.26, eps: 0, d: 0.45, steps: [["react", "スタートダッシュ", "Rocket start"], ["keep", "ラインを守れ", "Hold the line"], ["mash", "最後の直線", "Final straight"]] },
  { jp: "王国クロニクル", en: "Kingdom Chronicle", type: ["RPG", "RPG"], price: 15000, pc: 3, pop: 1.36, eps: 8, d: 0.5, steps: [["beat", "剣の連続技", "Sword combo"], ["react", "攻撃をかわせ", "Dodge"], ["mash", "必殺技をためろ", "Charge the finisher"]] },
  { jp: "バトルアリーナ100", en: "Battle Arena 100", type: ["対戦", "Battle"], price: 30000, pc: 3, pop: 1.44, eps: 0, d: 0.65, steps: [["react", "敵を先に見つけろ", "Spot them first"], ["keep", "照準を合わせ続けろ", "Track the target"], ["stop", "最後の一発", "The last shot"]] },
  { jp: "深海サバイバー", en: "Deep Sea Survivor", type: ["サバイバル", "Survival"], price: 70000, pc: 4, pop: 1.54, eps: 6, d: 0.7, steps: [["keep", "酸素を保て", "Keep your oxygen"], ["mash", "渦から抜け出せ", "Escape the whirlpool"], ["react", "巨大生物をかわせ", "Dodge the giant"]] },
  { jp: "銀河開拓オンライン", en: "Galaxy Frontier Online", type: ["オンライン", "Online"], price: 150000, pc: 4, pop: 1.66, eps: 0, d: 0.75, steps: [["beat", "仲間と連携", "Team combo"], ["keep", "操縦を安定させろ", "Steady the ship"], ["mash", "全員で総攻撃", "All-out attack"]] },
  { jp: "ドラゴンの終焉", en: "Last of the Dragons", type: ["高難度", "Hardcore"], price: 400000, pc: 5, pop: 1.85, eps: 10, d: 0.95, steps: [["react", "炎をかわせ", "Dodge the fire"], ["beat", "弱点を連続で突け", "Hit the weak spot"], ["stop", "とどめの一撃", "The final blow"]] }
]
/* floor = 必ず出る最低レア度 */
const PRODUCTS = [
  { jp: "駄菓子の詰め合わせ", en: "Retro snack box", price: 120, pop: 1, floor: 0 },
  { jp: "話題の便利グッズ", en: "Viral gadget", price: 800, pop: 1.12, floor: 0 },
  { jp: "新作イヤホン", en: "New earbuds", price: 4000, pop: 1.3, floor: 1 },
  { jp: "超高級ミステリーボックス", en: "Luxury mystery box", price: 20000, pop: 1.6, floor: 2 }
]
const TOPICS = [["質問コーナー", "Q and A"], ["お悩み相談", "Life advice"], ["最近の出来事", "What happened lately"]]
/* cap = 出せる達成度の上限 */
const SONGS = [{ jp: "ゆったりバラード", en: "Slow ballad", d: 0.1, cap: 2 }, { jp: "王道ポップ", en: "Bright pop", d: 0.45, cap: 3 }, { jp: "高速ロック", en: "High-speed rock", d: 0.85, cap: 3, lucky: true }]
const ARTS = [{ jp: "ゆるいキャラクター", en: "Cute character", d: 0.1, cap: 2 }, { jp: "風景画", en: "Landscape", d: 0.45, cap: 3 }, { jp: "緻密な大作", en: "Detailed masterpiece", d: 0.85, cap: 3, lucky: true }]
const ART_PRICE = 1500
const HOME_STEPS = {
  9: [["keep", "会話のテンポを保て", "Keep the talk flowing"], ["react", "コメントにすぐ反応", "React to the comment"], ["stop", "オチを決めろ", "Land the punchline"]],
  10: [["keep", "音程を合わせろ", "Stay on pitch"], ["beat", "リズムに乗れ", "Follow the beat"], ["keep", "サビを歌い切れ", "Carry the chorus"]],
  11: [["mash", "箱を開けろ", "Tear the box open"], ["react", "中身にリアクション", "React to what's inside"], ["stop", "ピントを合わせろ", "Focus the shot"]],
  12: [["keep", "線をぶらさず描け", "Draw a steady line"], ["stop", "色を選べ", "Pick the color"], ["mash", "仕上げの描き込み", "Add the final details"]]
}

/* ---- 機材・家具 ----
   pref = 「自動で置く」で先に試すスロット(0から数える)
   w = 横幅(奇数)  max = 所持上限  eff(lv) = 配置中の効果
   parts: ["b", du, y, dv, ブロック名] / ["m", du, y中心, dv, 幅, 高さ, 奥行, 色かブロック名, 発光色, "pc" "screen" "led" "win" "task" は操作対象] / ["f", du, dv, 床ブロック] */
const PC_PRICE = [0, 0, 1500, 12000, 90000, 600000]
const PC_GLOW = [null, [90, 160, 255], [90, 255, 170], [255, 190, 70], [255, 90, 200], [255, 230, 120]]
const PC_WALL = [null, [32, 104, 190], [16, 128, 120], [40, 84, 200], [128, 48, 170], [196, 120, 30]]     /* 壁紙の色 */
const PC_DESK = [null, "Maple Wood Planks", "Gray Concrete", "Black Concrete", "Purple Concrete", "Block of Quartz"]
/* 本体ケースの表面。ブロックの模様をそのまま貼る */
const PC_CASE = [null, "White Chalk", "Light Gray Concrete", "Black Concrete", "Obsidian", "Block of Quartz"]
const PC_KEYS = [null, [226, 218, 196], [70, 72, 78], [28, 28, 34], [30, 26, 40], [235, 235, 240]]
/* PCの立体モデル。Lvが上がると画面が広く、枠が細くなる。中心は机の中央、v+ が奥 */
function pcModel(lv) {
  const w = 1.38 + lv * 0.12, h = 0.8 + lv * 0.055, rim = 0.18 - lv * 0.022, y = 2.24 + h / 2, x = -0.3, dark = lv === 1 ? [214, 204, 180] : [18, 18, 22]
  /* 最後の 1 は、メッシュが足りない時にも残す主要な部品。2 は、混んでいない時だけ付ける細かい部品 */
  const sw = w - rim, sh = h - rim, top = lv < 3 ? [250, 246, 232] : lv === 5 ? [250, 250, 252] : [52, 54, 64], D = (...a) => ["m"].concat(a, 2)
  const more = [-0.32, -0.265, -0.21, -0.155].map((v, i) => D(x, 2.075, v, [0.42, 0.78, 0.8, 0.82][i], 0.03, 0.042, top, null, "pc"))     /* キーの列。一番手前はスペースキー */
  more.push(D(0.36, 2.006, -0.23, 0.34, 0.012, 0.34, [22, 24, 32], null, "pc"))                                                            /* マウスパッド */
  for (let i = 0; i < 3; i++) more.push(lv < 3 ? D(1.2, 2.78 - i * 0.12, -0.35, 0.32, i === 2 ? 0.03 : 0.08, 0.02, lv === 1 ? [150, 144, 126] : [60, 62, 70], null, "pc") : D(1.2, 2.8 - i * 0.28, -0.367, 0.17, 0.17, 0.02, [14, 14, 18], null, "pc"))     /* ディスクの差込口、Lv3からはファンの中心 */
  for (let i = 0; i < 3; i++) more.push(D(x - sw / 2 + 0.09, y + sh / 2 - 0.1 - i * 0.14, 0.193, 0.09, 0.09, 0.01, [0, 0, 0], [[255, 120, 80], [60, 200, 130], [255, 205, 70]][i], "ico"))     /* デスクトップのアイコン */
  more.push(D(x, y + 0.03, 0.17, sw * 0.62, 0.06, 0.015, [0, 0, 0], [30, 36, 56], "wbar"))                                                   /* ウィンドウの題名の帯 */
  return [
    ["m", x, 2.02, 0.28, 0.62, 0.04, 0.36, dark, null, "pc"],                                 /* 台座 */
    ["m", x, 2.16, 0.36, 0.12, 0.3, 0.06, dark, null, "pc"],                                  /* 支柱 */
    ["m", x, y, 0.26, w, h, 0.08, dark, null, "pc", 1],                                       /* 画面の枠 */
    ["m", x, y, 0.21, w - rim, h - rim, 0.03, [12, 12, 16], PC_WALL[lv], "screen", 1],        /* 液晶 */
    ["m", x, 2.025, -0.24, 0.94, 0.05, 0.3, PC_KEYS[lv], null, "pc", 1],                      /* キーボード */
    ["m", 0.36, 2.035, -0.24, 0.13, 0.07, 0.2, PC_KEYS[lv], null, "pc"],                      /* マウス */
    ["m", 1.2, 2.52, 0.06, 0.42, 1.04, 0.8, PC_CASE[lv], null, "pc", 1],                      /* 本体ケース */
    ["m", 1.2, lv >= 3 ? 2.52 : 2.9, -0.35, lv >= 3 ? 0.28 : 0.24, lv >= 3 ? 0.84 : 0.05, 0.03, [30, 30, 36], PC_GLOW[lv], "led"],    /* 電源ランプ、Lv3からは光るファン */
    ["m", x, y + 0.03, 0.185, (w - rim) * 0.62, (h - rim) * 0.6, 0.02, [12, 12, 16], [4, 4, 6], "win"],     /* 画面の中のウィンドウ。書き出し中は進捗バーになる */
    ["m", x, y - (h - rim) / 2 + 0.04, 0.185, w - rim, 0.08, 0.02, [12, 12, 16], [4, 4, 6], "task"],        /* タスクバー */
    ["m", x, 2.055, -0.24, 0.86, 0.03, 0.22, lv === 2 || lv === 1 ? [250, 246, 232] : [58, 60, 70], lv >= 3 ? PC_GLOW[lv].map((c) => Math.round(c * 0.6)) : null, "pc"]     /* キーの面。Lv3からは光る */
  ].concat(more)
}
/* 内部パーツ。Lvは1-5で、PC本体のLv+1まで取り付けられる */
const PART_PRICE = [0, 0, 800, 6000, 45000, 280000]
const PARTS = {
  cpu: { jp: "CPU", en: "CPU", img: "gauge-high", spec: ["2コア 2.4GHz", "4コア 3.4GHz", "8コア 4.2GHz", "16コア 5.0GHz", "24コア 5.8GHz"], v: [1, 0.8, 0.62, 0.48, 0.35] },
  gpu: { jp: "GPU", en: "GPU", img: "image", spec: ["VRAM 1GB", "VRAM 4GB", "VRAM 8GB", "VRAM 16GB", "VRAM 32GB"], v: [0, 0.04, 0.09, 0.15, 0.22] },
  ram: { jp: "メモリ", en: "RAM", img: "Lime Baked Clay", spec: ["8GB", "16GB", "32GB", "64GB", "128GB"], v: [0, 0.008, 0.016, 0.024, 0.032] },
  ssd: { jp: "ストレージ", en: "Storage", img: "folder-image", spec: ["HDD 500GB", "SSD 500GB", "SSD 1TB", "SSD 2TB", "SSD 4TB"], v: [6, 4.5, 3, 2, 1] }
}
const THUMBS = [["シンプル", "Simple", "高評価が付きやすい", "Better likes"], ["派手", "Flashy", "バズ率 +2%、高評価は少なめ", "Viral +2%, fewer likes"],
                ["釣りタイトル", "Clickbait", "再生数 +25%、低評価と炎上が増える", "Views +25%, more dislikes and backlash"]]
const ITEMS = {
  pc: {
    cat: "gear", pref: [0], jp: "PC", en: "PC", img: "desktop", w: 3, max: 1, lvMax: 5, price: 0,
    eff: (lv) => ({ zone: [0, 0, 0.025, 0.05, 0.075, 0.11][lv], view: [0, 0, 0.12, 0.28, 0.5, 0.8][lv] }),
    parts: (lv) => [["b", -1, 1, 0, PC_DESK[lv]], ["b", 0, 1, 0, PC_DESK[lv]], ["b", 1, 1, 0, PC_DESK[lv]]].concat(pcModel(lv))
  },
  camera: {
    cat: "gear", pref: [13, 14], jp: "カメラ", en: "Camera", img: "video", w: 1, max: 2, price: 800,
    eff: () => ({ view: 0.15 }),
    parts: () => [["m", 0, 1.65, 0, 0.12, 1.3, 0.12, [60, 60, 66], null], ["m", 0, 2.45, 0, 0.42, 0.36, 0.62, [18, 18, 22], null]]
  },
  mic: {
    cat: "gear", pref: [6], jp: "マイク", en: "Microphone", img: "music", w: 1, max: 1, price: 500,
    eff: () => ({ sub: 0.12 }),
    parts: () => [["m", 0, 1.6, 0, 0.1, 1.2, 0.1, [90, 90, 96], null], ["m", 0, 2.35, 0, 0.26, 0.4, 0.26, [30, 30, 34], null]]
  },
  light: {
    cat: "gear", pref: [3, 4], jp: "リングライト", en: "Ring light", img: "lightbulb", w: 1, max: 2, price: 600,
    eff: () => ({ zone: 0.02, view: 0.05 }),
    parts: () => [["m", 0, 1.7, 0, 0.1, 1.4, 0.1, [200, 200, 205], null], ["m", 0, 2.75, 0, 0.9, 0.9, 0.1, [255, 255, 255], [255, 250, 235]],
                  ["b", 0, 3, 0, "Invisible White Light"]]
  },
  green: {
    cat: "gear", pref: [1, 2], jp: "グリーンバック", en: "Green screen", img: "Lime Wool", w: 3, max: 1, price: 2500,
    eff: () => ({ viral: 0.03, view: 0.08 }),
    parts: () => { const a = []; for (let y = 1; y <= 3; y++) for (let d = -1; d <= 1; d++) a.push(["b", d, y, 0, "Lime Wool"]); return a }
  },
  monitor: {
    cat: "gear", pref: [4, 3], jp: "増設モニター", en: "Extra monitor", img: "desktop", w: 1, max: 2, price: 2000,
    eff: () => ({ zone: 0.025 }),
    parts: () => [["m", 0, 1.55, 0, 0.14, 1.1, 0.14, [40, 40, 46], null], ["m", 0, 2.4, 0, 0.95, 0.62, 0.1, [20, 20, 26], [120, 200, 255]]]
  },
  chair: {
    cat: "furn", pref: [5], jp: "ゲーミングチェア", en: "Gaming chair", img: "Red Wool", w: 1, max: 1, price: 1200,
    eff: () => ({ zone: 0.015, sub: 0.03 }),
    parts: () => [["m", 0, 1.35, 0, 0.8, 0.3, 0.8, [30, 30, 34], null], ["m", 0, 2.0, -0.35, 0.75, 1.1, 0.14, [205, 35, 45], null]]
  },
  sofa: {
    cat: "furn", pref: [10, 11], jp: "ソファ", en: "Sofa", img: "Red Concrete Slab", w: 3, max: 1, price: 900,
    eff: () => ({ sub: 0.06 }),
    parts: () => [["b", -1, 1, 0, "Red Concrete Slab"], ["b", 0, 1, 0, "Red Concrete Slab"], ["b", 1, 1, 0, "Red Concrete Slab"],
                  ["m", 0, 1.9, 0.38, 2.9, 0.8, 0.22, [170, 30, 38], null]]
  },
  neon: {
    cat: "furn", pref: [8, 9, 16], jp: "ネオン装飾", en: "Neon decor", img: "Pink Neon", w: 1, max: 3, price: 700,
    eff: () => ({ viral: 0.012 }),
    parts: () => [["b", 0, 1, 0, "Pink Neon"], ["b", 0, 2, 0, "Light Blue Neon"], ["b", 0, 3, 0, "Purple Neon"]]
  },
  plant: {
    cat: "furn", pref: [19, 20, 15], jp: "観葉植物", en: "House plant", img: "Jungle Leaves", w: 1, max: 3, price: 150,
    eff: () => ({ sub: 0.025 }),
    parts: () => [["b", 0, 1, 0, "Brown Baked Clay"], ["b", 0, 2, 0, "Jungle Leaves"]]
  },
  rug: {
    cat: "furn", pref: [12], jp: "ラグ", en: "Rug", img: "Purple Carpet", w: 3, floor: true, max: 1, price: 300,
    eff: () => ({ view: 0.03 }),
    parts: () => { const a = []; for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) a.push(["f", d, e, d || e ? "Purple Wool" : "Magenta Wool"]); return a }
  },
  shelf: {
    cat: "furn", pref: [15, 16], jp: "本棚", en: "Bookshelf", img: "Bookshelf", w: 1, max: 2, price: 400,
    eff: () => ({ rev: 0.05 }),
    parts: () => [["b", 0, 1, 0, "Bookshelf"], ["b", 0, 2, 0, "Bookshelf"]]
  }
}
/* 部屋の中の指定スロット [横u, 奥行v]。u 1-11 (左右) / v 1-9 (入口から奥へ) */
const SLOTS = [
  [6, 9, "奥の中央", "back center"], [2, 9, "奥の左", "back left"], [10, 9, "奥の右", "back right"],
  [4, 9, "奥の左寄り", "back mid-left"], [8, 9, "奥の右寄り", "back mid-right"], [6, 7, "PCの手前", "in front of PC"],
  [3, 7, "左奥", "rear left"], [9, 7, "右奥", "rear right"], [1, 7, "左の壁際・奥", "left wall rear"], [11, 7, "右の壁際・奥", "right wall rear"],
  [2, 5, "左の中央", "middle left"], [10, 5, "右の中央", "middle right"], [6, 5, "部屋の中央", "room center"],
  [4, 5, "中央の左", "center left"], [8, 5, "中央の右", "center right"],
  [2, 3, "入口の左", "front left"], [10, 3, "入口の右", "front right"], [4, 2, "入口の左脇", "beside door left"],
  [8, 2, "入口の右脇", "beside door right"], [1, 1, "左手前の角", "front left corner"], [11, 1, "右手前の角", "front right corner"]
]
const FOODS = ["Carrot Block", "Potato Block", "Beetroot Block", "Apple Block", "Bread Block", "Melon", "Pumpkin", "Corn Block", "Mango Block", "Cherry Block"]
const MARK_BLOCK = "Block of Emerald"     /* 街が建築済みかを見分ける目印。街の形を変えたらブロックも変える */
const OLD_MARKS = ["Block of Moonstone"]  /* ロケ地4か所だった頃の街 */
const AREA = { x: [-41, 41], y: [-1, 27], z: [-111, 39] }
const MARK_POS = [0, -1, -8]
const CUR = "ytcoins"

/* ============================ 実行時の状態 ============================ */
const P = {}                 /* playerId -> プレイヤー状態 */
const rooms = CFG.rooms.map(() => ({ owner: null, dirty: true, cur: null, mesh: {}, lit: [] }))
const meshSet = new Set()    /* 作成した全メッシュ。削除漏れ防止用 */
const inter = {}             /* 操作できるメッシュ eid -> { k, ... } */
const labels = {}            /* 看板 eid -> { title(p), sub(p), prompt(p), last{} } */
const boards = []            /* ランキング掲示板 */
const timers = []
const jobs = []
const errSeen = {}
const W = { n: 0, inited: false, ready: false, checked: false, trend: -1, build: null, food: [], pads: [], roomSigns: [], pcText: [CFG.pcUi.textUp, CFG.pcUi.textSize] }
const AG = { ok: false, idx: [], dead: [], rec: {}, dirty: new Set(), idxDirty: false }

/* ============================ 安全なAPI呼び出し ============================ */
function logErr(where, e) {
  const n = (errSeen[where] = (errSeen[where] || 0) + 1)
  if (n > 3) return
  try { api.log("[YTSIM] " + where + ": " + (e && e.message ? e.message : e)) } catch (_) { /* ログも失敗したら諦める */ }
}
/* すべての api 呼び出しはここを通す。失敗しても undefined を返して続行する */
function call(name, ...args) {
  try { return api[name](...args) } catch (e) { logErr("api." + name, e); return undefined }
}
/* 値を返さない api 用。成功したら true。失敗した表示をあとで送り直すために使う */
function did(name, ...args) {
  try { api[name](...args); return true } catch (e) { logErr("api." + name, e); return false }
}
function guard(name, fn, fallback) {
  return (...args) => {
    try { return fn(...args) } catch (e) { logErr(name, e); return fallback }
  }
}
const nowMs = () => call("now") || Date.now()
const nearLimit = () => call("isNearInterrupt") === true
function later(ms, fn) { timers.push({ at: nowMs() + ms, fn }) }
/* プレイヤーがまだ同じセッションでいる時だけ実行する */
function laterFor(p, ms, fn) { later(ms, () => { if (P[p.id] === p) fn() }) }
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const abs = (r) => [CFG.origin[0] + r[0], CFG.origin[1] + r[1], CFG.origin[2] + r[2]]
const mid = (r) => { const a = abs(r); return [a[0] + 0.5, a[1], a[2] + 0.5] }

/* ============================ 多言語・表示 ============================ */
function t(id, jp, en) {
  const l = P[id] ? P[id].lang : null
  return l === "jp" ? jp : l === "en" ? en : jp + " / " + en
}
const tp = (p, pair) => t(p.id, pair[0], pair[1])
const gName = (p, g) => t(p.id, GENRES[g].jp, GENRES[g].en)
const cut = (x, d) => { const k = Math.pow(10, d); return String(Math.floor(x * k) / k) }
function fmt(p, n) {
  n = Math.floor(n)
  const s = n < 0 ? "-" : ""
  n = Math.abs(n)
  if (p.lang === "en") {
    if (n >= 1e9) return s + cut(n / 1e9, 2) + "B"
    if (n >= 1e6) return s + cut(n / 1e6, 2) + "M"
    if (n >= 1e4) return s + cut(n / 1e3, 1) + "K"
  } else {
    if (n >= 1e8) return s + cut(n / 1e8, 2) + "億"
    if (n >= 1e4) return s + cut(n / 1e4, 1) + "万"
  }
  return s + comma(n)
}
const comma = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") }
const st = (str, color, size, weight) => {
  const style = { color: color || "#FFFFFF" }
  if (size) style.fontSize = size + "px"
  if (weight) style.fontWeight = weight
  return { str, style }
}
function say(p, jp, en, color) { call("sendMessage", p.id, t(p.id, jp, en), { color: color || "#FFFFFF" }) }
function sayAll(jp, en, color) { for (const id in P) if (P[id].loaded) say(P[id], jp, en, color) }
function big(p, jp, en, color, ms) { call("queueMiddleTextUpper", p.id, [st(t(p.id, jp, en), color || "#FFFFFF", 26, "700")], ms || 3000) }
function lower(p, parts, ms) {
  call("setClientOption", p.id, "middleTextLower", parts)
  p.lowerEnd = nowMs() + (ms || 1500)
}
function clearLower(p) { p.lowerEnd = 0; call("setClientOption", p.id, "middleTextLower", "") }
function sound(p, name, vol, rate) { call("playSound", p.id, name, vol || 0.6, rate || 1) }
/* 名前の入力から絵文字・記号・改行を取り除く */
function cleanName(s, max) {
  return String(s == null ? "" : s).replace(/[^\p{L}\p{N} _\-ー・]/gu, "").replace(/\s+/g, " ").trim().slice(0, max)
}

/* ============================ 保存 ============================ */
const KEY = (k) => "ytsim_" + k
const newMats = () => GENRES.map(() => [0, 0, 0, 0])
function parse(s, def) {
  if (typeof s !== "string" || !s) return def
  try { const v = JSON.parse(s); return v == null ? def : v } catch (e) { logErr("parse", e); return def }
}
const num = (v, def) => (typeof v === "number" && isFinite(v) ? v : def)
const vPack = (v) => [v.n, v.g, v.s, v.r, v.q, v.v, v.l, v.d, v.c, v.sb, v.co, v.f, v.ti, v.ts, v.gm || 0, v.ep || 0, v.sp || 0]
const vUnpack = (a) => ({ n: a[0], g: a[1], s: a[2], r: a[3], q: a[4], v: a[5], l: a[6], d: a[7], c: a[8], sb: a[9], co: a[10], f: a[11], ti: a[12], ts: a[13], gm: a[14] || 0, ep: a[15] || 0, sp: a[16] || 0 })
const vKeys = () => Math.ceil(CFG.videoKeep / CFG.videosPerKey)

/* 読み込みに失敗した時は例外を投げる。初期値で上書き保存して消してしまうのを防ぐため */
function loadPlayer(p) {
  const g = (k) => api.getPlayerDbValue(p.id, KEY(k))
  const lang = g("lang")
  p.lang = lang === "jp" || lang === "en" ? lang : null
  const coins = g("coins")
  p.isNew = coins == null
  p.coins = Math.max(0, num(coins, CFG.startCoins))
  p.subs = Math.max(0, num(g("subs"), 0))
  p.totalViews = Math.max(0, num(g("totalViews"), 0))
  p.videos = Math.max(0, num(g("videos"), 0))
  p.shields = num(g("shields"), 0)
  const m = parse(g("mats"), null)
  p.mats = newMats()
  if (Array.isArray(m)) for (const i of PLAY) for (let j = 0; j < 4; j++) p.mats[i][j] = clamp(num(m[i] && m[i][j], 0), 0, CFG.matCap)
  const it = parse(g("items"), null)
  p.items = Array.isArray(it)
    ? it.filter((a) => Array.isArray(a) && ITEMS[a[0]]).map((a) => ({ t: a[0], lv: clamp(num(a[1], 1), 1, ITEMS[a[0]].lvMax || 1), u: a[2] == null ? null : a[2], v: a[3] == null ? null : a[3] }))
    : [{ t: "pc", lv: 1, u: 6, v: 9 }]
  if (!p.items.some((i) => i.t === "pc")) p.items.unshift({ t: "pc", lv: 1, u: null, v: null })
  p.ag = parse(g("agency"), null)
  if (p.ag && !p.ag.id) p.ag = null
  p.vids = []
  for (let i = 0; i < vKeys(); i++) {
    const a = parse(g("vlog" + i), [])
    if (Array.isArray(a)) for (const r of a) if (Array.isArray(r) && r.length >= 14) p.vids.push(vUnpack(r))
  }
  p.vids.sort((a, b) => a.n - b.n)
  p.misc = Object.assign({ tut: 0, flame: null, spon: null, collab: null, th: 0 }, parse(g("misc"), {}))
  p.misc.pc = Object.assign({ cpu: 1, gpu: 1, ram: 1, ssd: 1 }, p.misc.pc)
  for (const k in p.misc.pc) p.misc.pc[k] = clamp(Math.floor(num(p.misc.pc[k], 1)), 1, 5)
  p.misc.th = THUMBS[p.misc.th] ? p.misc.th : 0
  /* games: ゲーム番号(1から) -> [投稿した本数, 物語の進み]。最初の1本は無料で持っている */
  const gs = parse(g("games"), {})
  p.games = {}
  for (let i = 1; i <= GAMES.length; i++) if (gs[i] || GAMES[i - 1].price === 0) p.games[i] = [Math.max(0, Math.floor(num((gs[i] || [])[0], 0))), clamp(Math.floor(num((gs[i] || [])[1], 0)), 0, GAMES[i - 1].eps)]
  const xs = parse(g("xmats"), {})
  p.xm = {}
  for (const k in xs) { const [a, b] = k.split(":").map(Number); if (xList(a)[b - 1] && Array.isArray(xs[k])) p.xm[k] = [0, 1, 2, 3].map((j) => clamp(Math.floor(num(xs[k][j], 0)), 0, CFG.matCap)) }
  p.gd = readGoals(p, g("goals"))
  p.loaded = true
}
const SAVE = {
  lang: (p) => p.lang || "", subs: (p) => p.subs, coins: (p) => p.coins, totalViews: (p) => p.totalViews, videos: (p) => p.videos,
  shields: (p) => p.shields, mats: (p) => JSON.stringify(p.mats), games: (p) => JSON.stringify(p.games), xmats: (p) => JSON.stringify(p.xm),
  items: (p) => JSON.stringify(p.items.map((i) => (i.u == null ? [i.t, i.lv] : [i.t, i.lv, i.u, i.v]))),
  agency: (p) => (p.ag ? JSON.stringify(p.ag) : ""), misc: (p) => JSON.stringify(p.misc), goals: (p) => JSON.stringify(p.gd)
}
function mark(p, ...keys) {
  for (const k of keys) p.dirty.add(k)
  if (!p.dirtyAt) p.dirtyAt = nowMs()
}
function flush(p) {
  if (!p.loaded || p.noSave || !p.dirty.size) return
  const keys = [...p.dirty]
  p.dirtyAt = 0
  for (const k of keys) {
    try {
      if (k === "vlog") {
        for (let i = 0; i < vKeys(); i++) {
          const s = JSON.stringify(p.vids.slice(i * CFG.videosPerKey, (i + 1) * CFG.videosPerKey).map(vPack))
          if (p.vlogLast[i] !== s) { api.setPlayerDbValue(p.id, KEY("vlog" + i), s); p.vlogLast[i] = s }
        }
      } else api.setPlayerDbValue(p.id, KEY(k), SAVE[k](p))
      p.dirty.delete(k)
    } catch (e) { logErr("save." + k, e); p.dirtyAt = nowMs() }
  }
}
function flushAll() { for (const id in P) flush(P[id]); saveAgencies() }

/* ============================ メッシュ・看板 ============================ */
function mkMesh(type, opts, pos, name) {
  if (meshSet.size >= CFG.mesh.max) return null
  const eid = name ? call("attemptCreateMeshEntity", type, opts, name) : call("attemptCreateMeshEntity", type, opts)
  if (eid === null || eid === undefined) return null
  meshSet.add(eid)
  const size = [].concat(opts.size)
  moveMesh(eid, pos, type === "Person" ? 0 : opts.height || (size.length > 1 ? size[1] : size[0]) || 0)
  return eid
}
/* 箱とブロックは、置いた座標が「底の中心」になる。コードでは中心で考え、ここで高さの半分だけ下げる。高さを変えた時も呼び直す */
function moveMesh(eid, pos, h) { return did("setPosition", eid, pos[0], pos[1] - h / 2, pos[2]) }
function rmMesh(eid, tries) {
  if (eid === null || eid === undefined) return
  delete inter[eid]; delete labels[eid]
  /* 例外で消せなかった時は1秒後にやり直す。残り数の計算がずれないよう、消えるまで meshSet に残す */
  if (call("deleteMeshEntity", eid) === undefined && (tries || 0) < 10) return later(1000, () => rmMesh(eid, (tries || 0) + 1))
  meshSet.delete(eid)
}
function box(pos, w, h, d, color, glow, name) {
  return mkMesh("Box", boxOpts(w, h, d, color, glow, 70), pos, name)
}
function boxOpts(w, h, d, color, glow, hideDist) {
  const o = { width: w, height: h, depth: d, hideDist }
  if (typeof color === "string") o.texture = color
  else o.diffuseColor = color
  if (glow) o.emissiveColor = glow
  return o
}
function setInter(eid, info) {
  if (eid === null) return
  inter[eid] = info
  call("setTargetedPlayerSettingForEveryone", eid, "canAttack", false, true)
  call("setTargetedPlayerSettingForEveryone", eid, "interactable", true, true)
}
function setLabel(eid, title, sub, prompt, color) {
  if (eid === null) return
  labels[eid] = { title, sub, prompt, color: color || "#FFFFFF", last: {} }
  for (const id in P) if (P[id].loaded) showLabel(eid, P[id])
}
function showLabel(eid, p) {
  const L = labels[eid]
  if (!L) return
  const a = L.title ? L.title(p) : "", b = L.sub ? L.sub(p) : "", c = L.prompt ? L.prompt(p) : ""
  const key = a + "|" + b + "|" + c
  if (L.last[p.id] === key) return
  const o = {}
  if (a) {
    o.nameTagInfo = { content: [st(a, L.color, 38, "700")], backgroundColor: "rgba(0, 0, 0, 0.6)" }
    if (b) o.nameTagInfo.subtitle = [st(b, "#DDDDDD", 28)]
  }
  else if (L.shown) o.nameTagInfo = null     /* PCの電源を切った時など、文字が無くなったら消す */
  if (a) L.shown = true
  if (c) o.interactionPrompt = c
  if (did("setOtherEntitySettings", p.id, eid, o)) L.last[p.id] = key
}
function showAllLabels(p) {
  for (const eid in labels) delete labels[eid].last[p.id]
  const ids = Object.keys(labels)
  for (let i = 0; i < ids.length; i += 6) {
    const part = ids.slice(i, i + 6)
    jobs.push(() => { if (P[p.id] === p) for (const e of part) showLabel(realId(e), p) })
  }
  for (const b of boards) b.last[p.id] = null
}
/* オブジェクトのキーは文字列になるので、数値IDのエンジンでも元の値に戻す */
function realId(k) { if (meshSet.has(k)) return k; const n = Number(k); return meshSet.has(n) ? n : k }
/* 前回の実行で残ったメッシュを掃除する（コード保存・リセット直後用） */
function sweepMeshes() {
  for (const id in P) P[id].desk = null
  for (const e of [...meshSet]) rmMesh(e)
  boards.length = 0; W.food.length = 0; W.pads.length = 0; W.roomSigns.length = 0
  for (const r of rooms) r.mesh = {}
  const ids = call("getEntitiesInRect", abs([AREA.x[0] - 1, -3, AREA.z[0] - 1]), abs([AREA.x[1] + 1, 32, AREA.z[1] + 1]))
  if (!Array.isArray(ids)) return
  const players = new Set(call("getPlayerIds") || [])
  for (const e of ids) if (!players.has(e)) try { api.deleteMeshEntity(e) } catch (_) { /* メッシュ以外の生き物などは消せなくてよい */ }
}

/* ============================ 部屋 ============================ */
/* 部屋の座標(u,y,v) -> 街の相対座標 */
function roomRel(r, u, y, v) {
  const c = CFG.rooms[r]
  return c.face === "S" ? [c.x + u, y, c.z + v] : [c.x + 12 - u, y, c.z + 10 - v]
}
function roomUV(r, pos) {
  const c = CFG.rooms[r], x = Math.floor(pos[0]) - CFG.origin[0] - c.x, z = Math.floor(pos[2]) - CFG.origin[2] - c.z
  return c.face === "S" ? [x, z] : [12 - x, 10 - z]
}
function inRoom(p, r) {
  const pos = call("getPosition", p.id)
  if (!pos || r < 0) return false
  const [u, v] = roomUV(r, pos), y = pos[1] - CFG.origin[1]
  return u >= 0 && u <= 12 && v >= 0 && v <= 10 && y > -1 && y < 6
}
function footprint(type, u, v) {
  const d = ITEMS[type], h = (d.w - 1) / 2, a = []
  for (let i = -h; i <= h; i++) {
    if (d.floor) for (let j = -h; j <= h; j++) a.push([u + i, v + j])
    else a.push([u + i, v])
  }
  return a
}
/* 置けるなら null、置けないなら理由 [jp, en] */
function cantPlace(p, item, u, v) {
  const floor = !!ITEMS[item.t].floor
  const taken = new Set()
  for (const o of p.items) if (o !== item && o.u != null && !!ITEMS[o.t].floor === floor) for (const c of footprint(o.t, o.u, o.v)) taken.add(c.join())
  for (const c of footprint(item.t, u, v)) {
    if (c[0] < 1 || c[0] > 11 || c[1] < 1 || c[1] > 9) return ["壁にぶつかります", "It hits the wall"]
    if (!floor && c[0] >= 5 && c[0] <= 7 && c[1] <= 3) return ["入口をふさぎます", "It blocks the door"]
    if (taken.has(c.join())) return ["他の家具と重なります", "It overlaps another item"]
  }
  /* PCの手前2マスは、座って画面を見るために空けておく。椅子や三脚のような立体部品だけの物は置ける */
  if (item.t === "pc" && v < 3) return ["PCの手前に2マス必要です", "A PC needs 2 clear blocks in front"]
  const solid = (o) => !ITEMS[o.t].floor && o.t !== "pc" && ITEMS[o.t].parts(1).some((a) => a[0] === "b" && !a[4].startsWith("Invisible")), near = (o, ou, ov, a, b) => solid(o) && footprint(o.t, ou, ov).some((c) => Math.abs(c[0] - a) <= 1 && b - c[1] >= 1 && b - c[1] <= 2)
  const pc = item.t === "pc" ? null : pcItem(p)
  if (item.t === "pc" ? p.items.some((o) => o.u != null && near(o, o.u, o.v, u, v)) : pc && near(item, u, v, pc.u, pc.v)) return ["PCの手前2マスは空けてください", "Keep the 2 blocks in front of the PC clear"]
  return null
}
function roomLoaded(r) {
  for (const c of [[0, 0], [12, 0], [0, 10], [12, 10]]) for (const y of [0, 6]) {
    const a = abs(roomRel(r, c[0], y, c[1]))
    if (call("isBlockInLoadedChunk", a[0], a[1], a[2]) !== true) { call("getBlock", a[0], a[1], a[2]); return false }
  }
  return true
}
const roomBase = (r, y, v) => (y === 0 ? "Maple Wood Planks" : v === 10 ? CFG.rooms[r].accent : "Air")
function rect(a, b, block) {
  const x = abs(a), y = abs(b)
  call("setBlockRect", [Math.min(x[0], y[0]), Math.min(x[1], y[1]), Math.min(x[2], y[2])], [Math.max(x[0], y[0]), Math.max(x[1], y[1]), Math.max(x[2], y[2])], block)
}
/* 今の持ち主の配置をそのまま部屋へ反映する。差分だけ書き換えるので何度呼んでもよい */
function renderRoom(r) {
  const R = rooms[r]
  if (!W.ready || !roomLoaded(r)) { R.dirty = true; return false }
  R.dirty = false
  leanCheck()
  const p = R.owner ? P[R.owner] : null
  if (!R.cur) {
    rect(roomRel(r, 1, 1, 1), roomRel(r, 11, 5, 9), "Air")
    rect(roomRel(r, 1, 0, 1), roomRel(r, 11, 0, 9), "Maple Wood Planks")
    rect(roomRel(r, 1, 1, 10), roomRel(r, 11, 5, 10), CFG.rooms[r].accent)
    R.cur = {}
  }
  const want = {}, sigs = {}
  const flip = CFG.rooms[r].face === "S" ? 1 : -1
  if (p) {
    for (const it of p.items) {
      if (it.u == null) continue
      const parts = ITEMS[it.t].parts(it.lv).filter((a) => a[0] !== "m" || (a[10] === 2 ? !R.tight && !W.lean : !R.tight || a[10])), sig = it.t + it.lv + "x" + parts.length + "@" + it.u + "," + it.v
      for (const a of parts) {
        if (a[0] === "b") want[(it.u + a[1]) + "," + a[2] + "," + (it.v + a[3])] = a[4]
        else if (a[0] === "f") want[(it.u + a[1]) + ",0," + (it.v + a[2])] = a[3]
      }
      sigs[sig] = () => parts.filter((a) => a[0] === "m").map((a) => {
        const m = mid(roomRel(r, it.u, 0, it.v))
        const o = boxOpts(a[4], a[5], a[6], a[7], a[8], 36), tag = a[9]
        const pos = [m[0] + a[1] * flip, m[1] + a[2], m[2] + a[3] * flip], eid = mkMesh("Box", o, pos)
        if (eid !== null && tag) {
          setInter(eid, { k: "pc", r })
          const view = tag === "screen" ? (q) => { const o = P[rooms[r].owner], v = o && !(o === q && o.desk) && pcView(o); return v && v.jp ? t(q.id, v.jp, v.en) : "" } : null
          const sub = tag === "screen" ? (q) => { const o = P[rooms[r].owner], v = o && pcView(o); return v && v.sub ? v.sub(q) : "" } : null
          setLabel(eid, view, sub, (q) => (rooms[r].owner === q.id ? t(q.id, "PCの前に座る", "Sit at the PC") : t(q.id, "他の人のPC", "Someone's PC")), "#9FE0FF")
          if (tag !== "pc") R.lit.push({ eid, o, pos, tag, key: "" })
        }
        return eid
      })
    }
    for (const w of AWARDS) {
      if (!(p.shields & w.bit)) continue
      want[w.u + ",4,10"] = w.block
      if (!R.tight) sigs["award" + w.bit] = () => {
        const m = mid(roomRel(r, w.u, 4, 9))
        return [box([m[0], m[1] + 0.5, m[2] + 0.46 * flip], 0.5, 0.34, 0.06, [220, 30, 40], [150, 10, 20])]
      }
    }
  }
  for (const k in R.cur) if (!(k in want)) { const c = k.split(",").map(Number); setB(roomRel(r, c[0], c[1], c[2]), roomBase(r, c[1], c[2])) }
  for (const k in want) if (R.cur[k] !== want[k]) { const c = k.split(",").map(Number); setB(roomRel(r, c[0], c[1], c[2]), want[k]) }
  R.cur = want
  for (const s in R.mesh) if (!sigs[s]) { R.mesh[s].forEach((e) => rmMesh(e)); delete R.mesh[s] }
  let n = 0
  for (const s in R.mesh) n += R.mesh[s].length
  for (const s in sigs) {
    if (R.mesh[s] || n >= CFG.mesh.perRoom) continue
    const made = sigs[s]().filter((e) => e !== null)
    if (made.length) { R.mesh[s] = made; n += made.length }
  }
  pcSync(r)
  return true
}
function setB(rel, block) { const a = abs(rel); call("setBlock", a[0], a[1], a[2], block) }

function assignRoom(p) {
  if (!W.ready || p.room >= 0) return p.room >= 0
  const i = rooms.findIndex((r) => !r.owner)
  if (i < 0) return false
  rooms[i].owner = p.id
  p.room = i
  renderRoom(i)
  refreshRoomSigns()
  return true
}
function freeRoom(p) {
  const i = p.room
  if (i < 0) return
  p.room = -1
  rooms[i].owner = null
  renderRoom(i)
  /* チャンクが消えていてブロックを戻せない場合もメッシュだけは必ず消す */
  for (const s in rooms[i].mesh) { rooms[i].mesh[s].forEach((e) => rmMesh(e)); delete rooms[i].mesh[s] }
  refreshRoomSigns()
}
function refreshRoomSigns() { for (const e of W.roomSigns) for (const id in P) if (P[id].loaded) showLabel(e, P[id]) }
function homePos(p) { return mid(roomRel(p.room, 6, 1, 2)) }
function warp(p, pos, look) {
  closeDesk(p)
  call("setPosition", p.id, pos[0], pos[1] + 0.05, pos[2])
  call("setVelocity", p.id, 0, 0, 0)
  if (look) call("setCameraDirection", p.id, look)
}
function goHome(p) {
  if (!W.ready) return say(p, "街がまだ建っていません。管理者が !buildworld を実行してください", "The town is not built yet. An admin must run !buildworld", "#FF8888")
  cancelRun(p, true)
  if (p.room < 0 && !assignRoom(p)) { say(p, "部屋が満室です。空きが出たら自動で割り当てます", "All rooms are full. You will get one as soon as it is free", "#FFB347"); return goTown(p) }
  warp(p, homePos(p), CFG.rooms[p.room].face === "S" ? [0, 0, 1] : [0, 0, -1])
}
function goTown(p) { if (!W.ready) return; cancelRun(p, true); warp(p, mid(CFG.town.spawn), CFG.town.look); setTut(p, 6, 11) }
function goSpot(p, g) { if (!W.ready) return; cancelRun(p, true); const s = CFG.spots[GENRES[g].k]; warp(p, mid(s.tp), s.look); setTut(p, 6, 11) }

/* ============================ 配置 ============================ */
const itemName = (p, it) => t(p.id, ITEMS[it.t].jp, ITEMS[it.t].en) + (ITEMS[it.t].lvMax ? " Lv" + it.lv : "")
const slotName = (p, i) => (i + 1) + ": " + t(p.id, SLOTS[i][2], SLOTS[i][3])
function freeSlots(p, it) { const a = []; SLOTS.forEach((s, i) => { if (!cantPlace(p, it, s[0], s[1])) a.push(i) }); return a }
function placeItem(p, it, where) {
  if (p.room < 0) return say(p, "部屋がありません", "You have no room", "#FF8888")
  let u, v
  if (where === "here") {
    if (!inRoom(p, p.room)) return say(p, "自分の部屋の中で実行してください (!home)", "Do this inside your own room (!home)", "#FF8888")
    ;[u, v] = roomUV(p.room, call("getPosition", p.id))
  } else {
    const list = freeSlots(p, it), nice = ITEMS[it.t].pref.find((x) => list.includes(x)), i = where !== "auto" ? where : nice !== undefined ? nice : list[0]
    if (i === undefined || !SLOTS[i]) return say(p, "置ける場所がありません", "There is no free spot", "#FF8888")
    u = SLOTS[i][0]; v = SLOTS[i][1]
  }
  const why = cantPlace(p, it, u, v)
  if (why) return say(p, "置けません: " + why[0], "Cannot place: " + why[1], "#FF8888")
  it.u = u; it.v = v
  mark(p, "items")
  /* 立っている場所にブロックが出る時は入口へ逃がす */
  if (inRoom(p, p.room)) {
    const [pu, pv] = roomUV(p.room, call("getPosition", p.id))
    if (footprint(it.t, u, v).some((c) => c[0] === pu && c[1] === pv) && !ITEMS[it.t].floor) warp(p, homePos(p))
  }
  renderRoom(p.room)
  sound(p, "wood1")
  say(p, itemName(p, it) + " を配置しました。" + effText(p, it), "Placed " + itemName(p, it) + ". " + effText(p, it), "#7CFC8A")
  setTut(p, 3, 5)
  dirtyShop(p, "place"); deskDirty(p)
}
function storeItem(p, it) {
  it.u = it.v = null
  mark(p, "items")
  if (p.room >= 0) renderRoom(p.room)
  say(p, itemName(p, it) + " を収納しました（効果は配置中だけ有効）", "Stored " + itemName(p, it) + " (effects need it placed)", "#DDDDDD")
  dirtyShop(p, "place"); deskDirty(p)
}
const EFF_NAMES = { view: ["再生数", "views"], sub: ["登録者", "subs"], viral: ["バズ率", "viral chance"], rev: ["収益", "income"], zone: ["編集判定", "edit zone"] }
function effText(p, it, lv) {
  const e = ITEMS[it.t].eff(lv || it.lv || 1)
  const a = Object.keys(e).filter((k) => e[k]).map((k) => tp(p, EFF_NAMES[k]) + " +" + cut(e[k] * 100, 1) + "%")
  return a.length ? a.join(", ") : t(p.id, "基本性能", "Basic")
}
function gear(p) {
  const s = { view: 0, sub: 0, viral: 0, rev: 0, zone: 0 }
  for (const it of p.items) if (it.u != null) { const e = ITEMS[it.t].eff(it.lv); for (const k in e) s[k] += e[k] }
  if (pcItem(p)) { s.view += partVal(p, "gpu"); s.zone += partVal(p, "ram") }
  return s
}
const priceOf = (p, type) => {
  if (type === "pc") { const pc = p.items.find((i) => i.t === "pc"); return pc.lv < 5 ? PC_PRICE[pc.lv + 1] : 0 }
  const n = p.items.filter((i) => i.t === type).length
  return Math.round(ITEMS[type].price * Math.pow(2.5, n))
}
function buyItem(p, type) {
  const price = priceOf(p, type), d = ITEMS[type]
  if (type === "pc") {
    const pc = p.items.find((i) => i.t === "pc")
    if (pc.lv >= 5) return say(p, "PCは最大レベルです", "Your PC is at max level", "#FFB347")
    if (!spend(p, price)) return
    pc.lv++
    if (p.room >= 0) renderRoom(p.room)
    say(p, "PCが Lv" + pc.lv + " になりました。" + effText(p, pc), "PC upgraded to Lv" + pc.lv + ". " + effText(p, pc), "#7CFC8A")
  } else {
    if (p.items.filter((i) => i.t === type).length >= d.max) return say(p, "これ以上持てません", "You already own the maximum", "#FFB347")
    if (!spend(p, price)) return
    p.items.push({ t: type, lv: 1, u: null, v: null })
    say(p, d.jp + " を購入しました。「配置」で部屋に置くと効果が出ます", "Bought " + d.en + ". Open Place and put it in your room to get its effect", "#7CFC8A")
    if (p.shopOpen) laterFor(p, 400, () => call("openShop", p.id, false, "place"))
  }
  mark(p, "items")
  setTut(p, 2, type === "pc" ? 5 : 3)
  sound(p, "cashRegister")
  dirtyShop(p, "gear", "furn", "place"); deskDirty(p)
}

/* ============================ コイン ============================ */
function spend(p, n) {
  if (p.coins < n) { say(p, "コインが足りません（必要: " + comma(n) + "）", "Not enough coins (need " + comma(n) + ")", "#FF8888"); syncCoins(p); return false }
  p.coins -= n
  mark(p, "coins")
  syncCoins(p)
  return true
}
function earn(p, n) { p.coins = Math.max(0, Math.floor(p.coins + n)); mark(p, "coins"); syncCoins(p) }
const hidden = (p, k) => (p.rev ? p.rev[k] : 0)          /* 伸び演出でまだ見せていない分 */
function syncCoins(p) { if (p.curOk) call("setCurrencyAmount", p.id, CUR, Math.max(0, p.coins - hidden(p, "coins"))) }

/* ============================ 素材・ミニアクション ============================ */
function roll(tier) {
  const d = DROP[clamp(tier, 0, 3)]
  let x = Math.random() * 100
  for (let i = 0; i < 4; i++) { x -= d[i]; if (x < 0) return i }
  return d[3] ? 3 : 1
}
/* 素材は「ジャンル g・レア度 r」で数える。ゲーム実況と開封は、どの作品か(x = 番号、0 は指定なし)も分けて数える */
const xList = (g) => (g === GAMING ? GAMES : g === REVIEW ? PRODUCTS : [])
const matRow = (p, g, x) => (x ? p.xm[g + ":" + x] || [0, 0, 0, 0] : p.mats[g])
function giveMat(p, g, r, x, n) {
  if (x && !p.xm[g + ":" + x]) p.xm[g + ":" + x] = [0, 0, 0, 0]
  const row = matRow(p, g, x)
  row[r] = clamp(row[r] + n, 0, CFG.matCap)
  if (x && !row.some((k) => k)) delete p.xm[g + ":" + x]
  mark(p, x ? "xmats" : "mats")
}
function addMat(p, g, r, x) {
  const up = mastery(p, g)
  if (up && r < 3 && Math.random() < up * 0.02) { r++; say(p, "熟練の技でレア度が1つ上がりました", "Your mastery raised the rarity by one", "#C58BFF") }
  const R = RARES[r]
  giveMat(p, g, r, x || 0, 1)
  sound(p, "cameraShutter", 0.9)
  laterFor(p, 250, () => sound(p, r === 3 ? "trumpetFlare" : r === 2 ? "levelup" : "harp_pling", 0.6))
  big(p, "[" + R.n + "] " + GENRES[g].jp + " 素材ゲット", "[" + R.n + "] " + GENRES[g].en + " footage", R.color, 2500)
  say(p, "撮影成功: " + GENRES[g].jp + " の素材 [" + R.n + "] を入手", "Shot complete: got " + GENRES[g].en + " footage [" + R.n + "]", R.color)
  if (GENRES[g].home || x) say(p, "PCの「動画編集」で動画にできます", "Turn it into a video with Video editor on your PC", "#DDDDDD")
  if (r === 3) sayAll(p.name + " が SSR 素材を撮影しました", p.name + " shot SSR footage", "#FFD700")
  countFilm(p, g, r, x || 0)
  setTut(p, 0, 1)
  if (!GENRES[g].home && !x) setTut(p, 11, 12)
  deskDirty(p)
}
const busy = (p) => !!(p.edit || p.live || p.qte)
function canStart(p, spot) {
  if (busy(p)) { say(p, "編集・配信中は撮影できません", "You cannot film while editing or streaming", "#FFB347"); return false }
  const cd = (p.cd[spot] || 0) - nowMs()
  if (cd > 0) { say(p, "準備中です（残り " + Math.ceil(cd / 1000) + "秒）", "Getting ready (" + Math.ceil(cd / 1000) + "s)", "#FFB347"); return false }
  endReveal(p)
  return true
}
function arrow(p, id, rel, text, color) {
  const a = mid(rel)
  call("setDirectionArrow", p.id, id, [a[0], a[1] + 1.2, a[2]], text, true, { color: color || "#FFFFFF" })
}
function noArrow(p, id) { call("clearDirectionArrow", p.id, id) }
function cancelRun(p, tell) {
  const r = p.run
  if (!r) return
  p.run = null
  if (p.qte && p.qte.kind !== "edit") { call("deleteQTE", p.id, p.qte.id); p.qte = null }
  endRunFx(p, r)
  if (r.k === "home" && r.g === REVIEW) addMat(p, REVIEW, r.floor, r.x)     /* 商品代が無駄にならないよう、途中までの映像を渡す */
  if (tell) say(p, "撮影を中断しました", "Filming was cancelled", "#FFB347")
}
function endRunFx(p, r) {
  noArrow(p, "goal")
  if (r.k === "cooking") for (const e of W.food) call("setOtherEntitySetting", p.id, e, "canSee", false)
  if (r.k === "horror") call("setClientOptions", p.id, { fogBlockDistanceOverride: null, fogColourOverride: null, skyLightColourOverride: null, ambientLightColourOverride: null, cameraTint: null, music: null })
  if (r.k === "dance") { for (const e of W.pads) if (e) call("setOtherEntitySetting", p.id, e, "canSee", false); call("setClientOption", p.id, "music", null) }
  if (r.k === "home" && r.g === SONG) call("setClientOption", p.id, "music", null)
  if (r.k !== "gaming") clearLower(p)
}
function endRun(p, spot, cdMs) { const r = p.run; p.run = null; endRunFx(p, r); p.cd[spot] = nowMs() + (cdMs || 5000) }

/* 1. アスレチック: 受付してから登る。高いカメラほど高レア。各カメラは1回の挑戦につき1度だけ */
function startChallenge(p) {
  if (!canStart(p, "challenge")) return
  cancelRun(p)
  p.run = { k: "challenge", shot: {} }
  sound(p, "whistle")
  big(p, "スタート", "GO", "#7CFC8A", 1500)
  say(p, "上のカメラほど高レア素材が出ます。各カメラは1回の挑戦で1度だけ撮影できます", "Higher cameras give rarer footage. Each camera works once per climb", "#7CFC8A")
  challengeArrow(p)
}
function challengeArrow(p) {
  for (let i = 0; i < 4; i++) if (!p.run.shot[i]) return arrow(p, "goal", stepPos(CFG.spots.challenge.camSteps[i]), t(p.id, "カメラ", "Camera ") + (i + 1), GENRES[0].color)
}
function shootChallenge(p, tier) {
  if (!p.run || p.run.k !== "challenge") return say(p, "先に下の受付で挑戦を始めてください", "Start the climb at the desk below first", "#FFB347")
  const cam = mid(stepPos(CFG.spots.challenge.camSteps[tier])), pos = call("getPosition", p.id)
  if (!pos || pos[1] < cam[1] - 1.2) return say(p, "カメラと同じ高さまで登ってください", "Climb up to the camera first", "#FFB347")
  if (p.run.shot[tier]) return say(p, "このカメラは撮影済みです。もっと上を目指そう", "You already used this camera. Climb higher", "#FFB347")
  p.run.shot[tier] = true
  addMat(p, 0, roll(tier))
  if (tier === 3) {
    endRunFx(p, p.run); p.run = null
    p.cd.challenge = nowMs() + 5000
    say(p, "頂上制覇。もう一度挑戦するには受付へ", "You reached the top. Go back to the desk to try again", "#FFD700")
  } else challengeArrow(p)
}

/* 2. レストラン: 制限時間内に食材を集めて撮影台で撮る */
function startCooking(p) {
  if (!canStart(p, "cooking")) return
  cancelRun(p)
  const s = CFG.spots.cooking, idx = s.points.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, s.need)
  p.run = { k: "cooking", end: nowMs() + s.seconds * 1000, left: idx, got: 0 }
  W.food.forEach((e, i) => call("setOtherEntitySetting", p.id, e, "canSee", idx.includes(i)))
  sound(p, "whistle")
  big(p, "食材を集めろ", "COLLECT!", "#FFB347", 1500)
  say(p, "食材を3個以上集めて撮影台で撮影。5個で最高ランク", "Collect 3 or more ingredients, then film at the stand. 5 is best", "#FFB347")
}
function tickCooking(p, now) {
  const r = p.run, s = CFG.spots.cooking, pos = call("getPosition", p.id)
  if (!pos) return
  if (now > r.end) {
    endRunFx(p, r); p.run = null; p.cd.cooking = now + 3000
    sound(p, "beep", 0.6, 0.6)
    return big(p, "時間切れ", "TIME UP", "#FF8888", 2000)
  }
  let best = null, bd = 1e9
  for (const i of r.left.slice()) {
    const m = mid(s.points[i]), d = Math.hypot(pos[0] - m[0], pos[2] - m[2])
    if (d < 1.5 && Math.abs(pos[1] - m[1]) < 2.5) {
      r.left.splice(r.left.indexOf(i), 1); r.got++
      if (W.food[i] !== undefined) call("setOtherEntitySetting", p.id, W.food[i], "canSee", false)
      sound(p, "pickUp", 0.8, 0.9 + r.got * 0.12)
    } else if (d < bd) { bd = d; best = i }
  }
  if (best !== null) arrow(p, "goal", s.points[best], t(p.id, "食材", "Food"), "#FFB347")
  else arrow(p, "goal", s.cam, t(p.id, "撮影台", "Film here"), "#FFD700")
  lower(p, [st(t(p.id, "食材 ", "Food ") + r.got + "/" + s.need, "#FFB347", 20, "700"), st("   " + t(p.id, "残り ", "Time ") + Math.ceil((r.end - now) / 1000), "#FFFFFF", 20)], 800)
}
function shootCooking(p) {
  const r = p.run
  if (!r || r.k !== "cooking") return say(p, "先にシェフに話しかけてください", "Talk to the chef first", "#FFB347")
  if (r.got < 1) return say(p, "食材がまだありません", "You have no ingredients yet", "#FFB347")
  endRunFx(p, r); p.run = null; p.cd.cooking = nowMs() + 5000
  addMat(p, 1, roll(r.got >= 5 ? 3 : r.got - 2))
}

/* 3. お化け屋敷: 迷路の奥で撮影し、外へ脱出したら確定 */
function startHorror(p) {
  if (!canStart(p, "horror")) return
  cancelRun(p)
  p.run = { k: "horror", t0: nowMs(), shot: false, tier: 0, scared: {} }
  call("setClientOptions", p.id, { fogBlockDistanceOverride: 11, fogColourOverride: "#07070b", skyLightColourOverride: "#2a2a38", ambientLightColourOverride: "#30303c", music: "spooky" })
  sound(p, "ominousBellHit", 0.8)
  big(p, "奥のカメラを探せ", "FIND THE CAMERA", "#C58BFF", 2500)
  say(p, "迷路の奥で撮影し、外まで脱出すると素材が確定します。速いほど高レア", "Film at the end of the maze, then escape. Faster runs give rarer footage", "#C58BFF")
  arrow(p, "goal", mazeCell(CFG.spots.horror.camCell), t(p.id, "カメラ", "Camera"), "#C58BFF")
}
function tickHorror(p, now) {
  const r = p.run, s = CFG.spots.horror, pos = call("getPosition", p.id)
  if (!pos) return
  const x = pos[0] - CFG.origin[0] - s.min[0], z = pos[2] - CFG.origin[2] - s.min[1]
  const inside = x > 0 && x < 25 && z > 0 && z < 25
  const left = s.limitSec * 1000 - (now - r.t0)
  if (left <= 0) {
    endRunFx(p, r); p.run = null; p.cd.horror = now + 5000
    warp(p, mid(s.tp), s.look)
    return big(p, "時間切れ", "TIME UP", "#FF8888", 2000)
  }
  if (inside) {
    const key = Math.floor(x / 3) + "," + Math.floor(z / 3)
    if (MAZE.scares.has(key) && !r.scared[key]) {
      r.scared[key] = true
      sound(p, pick(["horrorFright", "horrorAccent1", "hauntedHorrorImpact"]), 1)
      call("shakePlayerCamera", p.id, 0.6, 700)
      call("applyEffect", p.id, "Slowness", 2000, { inbuiltLevel: 1 })
      call("setClientOption", p.id, "cameraTint", [0.5, 0, 0, 0.35])
      laterFor(p, 700, () => call("setClientOption", p.id, "cameraTint", null))
      big(p, "うしろ", "BEHIND YOU", "#FF4444", 900)
    }
  } else if (r.shot) {
    endRunFx(p, r); p.run = null; p.cd.horror = now + 5000
    big(p, "脱出成功", "ESCAPED", "#7CFC8A", 1500)
    return addMat(p, 2, roll(r.tier))
  }
  lower(p, [st(r.shot ? t(p.id, "外へ脱出しろ", "Get out!") : t(p.id, "奥のカメラを探せ", "Find the camera"), "#C58BFF", 18, "700"), st("   " + clock(left), "#FFFFFF", 18)], 800)
}
function shootHorror(p) {
  const r = p.run
  if (!r || r.k !== "horror") return say(p, "先に外の受付で始めてください", "Start at the desk outside first", "#FFB347")
  if (r.shot) return
  const sec = (nowMs() - r.t0) / 1000
  r.shot = true
  r.tier = sec < 45 ? 3 : sec < 80 ? 2 : 1
  sound(p, "cameraShutter", 0.9)
  sound(p, "suspenseRiser", 0.7)
  say(p, "撮影完了。外へ脱出すると素材が確定します", "Got the shot. Escape to keep it", "#C58BFF")
  arrow(p, "goal", [s2x(25), 1, CFG.spots.horror.min[1] + CFG.spots.horror.exitRow * 3 + 1], t(p.id, "出口", "Exit"), "#7CFC8A")
}
const s2x = (n) => CFG.spots.horror.min[0] + n

/* 4. ゲームセンター: 連打 -> 的当て -> 一発勝負。突破した数で素材が決まる */
function startGaming(p) {
  if (!canStart(p, "gaming")) return
  cancelRun(p)
  p.run = { k: "gaming", stage: 0 }
  gameStage(p)
}
function gameStage(p) {
  const n = p.run.stage, head = t(p.id, "ステージ", "Stage ") + (n + 1) + "/3  "
  let ok
  if (n === 0) ok = startQte(p, "game", 14000, "progressBar", { progressStartValue: 30, progressDecreasePerTick: 0.25, progressPerClick: 6, canFail: true, description: [st(head + t(p.id, "連打でゲージを満タンに", "Click fast to fill the bar"), "#6EC6FF")], clickIcon: "fa-solid fa-gamepad", scale: 3, rotation: 0 })
  else if (n === 1) ok = startQte(p, "game", 20000, "rhythmClick", { requiredSuccesses: 4, shrinkDurationMs: 1150, toleranceFraction: 0.22, maxMisses: 2, label: [st(head + t(p.id, "円が重なったらクリック", "Click when the circles meet"), "#6EC6FF")], icon: "" })
  else ok = startQte(p, "game", 15000, "precisionBar", { speed: 1.0, successZoneSize: 0.16, label: [st(head + t(p.id, "中央の枠で止めろ", "Stop inside the zone"), "#6EC6FF")], icon: "", scale: 1, rotation: 0 })
  if (!ok) { p.run = null; say(p, "筐体が故障中です。もう一度試してください", "The machine failed. Please try again", "#FF8888") }
}
function gameResult(p, win) {
  if (!p.run || p.run.k !== "gaming") return
  if (win) p.run.stage++
  sound(p, win ? "levelup" : "beep", 0.6, win ? 1.2 : 0.6)
  if (win && p.run.stage < 3) return laterFor(p, 500, () => { if (p.run && p.run.k === "gaming" && !p.qte) gameStage(p) })
  const tier = p.run.stage
  p.run = null; p.cd.gaming = nowMs() + 5000
  addMat(p, 3, roll(tier))
}

/* 5. 釣り桟橋: アタリに合わせてクリックし、長押しのやり取りで釣り上げる。大物ほど難しく高レア */
const FISH = [
  { jp: "小物", en: "Small fish", zone: 0.34, move: 2, gain: 16, drain: 4 },
  { jp: "中型", en: "Medium fish", zone: 0.28, move: 2.7, gain: 13, drain: 5 },
  { jp: "大物", en: "Big fish", zone: 0.23, move: 3.4, gain: 11, drain: 6 }
]
function startFishing(p) {
  if (p.run && p.run.k === "fishing") return
  if (!canStart(p, "travel")) return
  cancelRun(p)
  p.run = { k: "fishing", at: nowMs() + rnd(2000, 5000), size: pick([0, 0, 0, 1, 1, 1, 2, 2]), fight: false }
  sound(p, "splash1", 0.6)
  say(p, "仕掛けを投げた。アタリが来たらすぐクリック", "Line is in the water. Click as soon as you get a bite", GENRES[5].color)
}
function tickFishing(p, now) {
  const r = p.run, pos = call("getPosition", p.id), m = mid(CFG.spots.travel.rod)
  if (pos && Math.hypot(pos[0] - m[0], pos[2] - m[2]) > 7) return cancelRun(p, true)
  if (p.qte || r.fight) return
  if (now < r.at) return lower(p, [st(t(p.id, "アタリを待っています", "Waiting for a bite"), GENRES[5].color, 18, "700")], 800)
  r.fight = true
  sound(p, "waterMove", 0.8)
  if (!startQte(p, "fish", 4000, "timedClick", { timeWindow: 1500, icon: "fa-solid fa-computer-mouse", label: [st(t(p.id, "アタリ。今すぐクリック", "A BITE! Click now"), "#FFD700")], showTimer: true, scale: 3, rotation: 0, breatheCenter: true })) fishEnd(p, 0)
  else r.hook = true
}
function fishResult(p, win) {
  const r = p.run
  if (!r || r.k !== "fishing") return
  const F = FISH[r.size]
  if (!r.hook) return fishEnd(p, win ? r.size + 1 : 1, F, win)
  r.hook = false
  if (!win) return fishEnd(p, 0)
  sound(p, "waterEnter1", 0.8)
  say(p, F.jp + "がかかった。長押しで枠を上げて魚に合わせよう", F.en + " hooked. Hold to lift the zone and follow the fish", GENRES[5].color)
  if (!startQte(p, "fish", 45000, "gravityBar", { progressStartValue: 40, catchZoneSize: F.zone, moverSpeed: F.move, moverErraticness: 0.7, gravity: 1, riseSpeed: 1.5, progressGainPerSecond: F.gain, progressDrainPerSecond: F.drain, canFail: true, description: [st(tp(p, [F.jp + "とやり取り中（長押し）", "Fighting: " + F.en + " (hold)"]), "#FFD700")], icon: ["Wheatfish", "Moonfish", "Mangler Catfish"][r.size] })) fishEnd(p, 1)
}
function fishEnd(p, tier, F, win) {
  endRun(p, "travel", 4000)
  if (F && win) { sound(p, "caughtFish", 0.8); say(p, F.jp + "を釣り上げた", "You caught a " + F.en.toLowerCase(), "#FFD700") }
  else say(p, F ? "あと少しで逃げられた" : "アタリを逃した", F ? "It got away at the last moment" : "You missed the bite", "#FFB347")
  addMat(p, 5, roll(tier))
}

/* 6. ライブステージ: 光ったパネルへ時間内に移動する。だんだん速くなる */
const padPos = (i) => { const q = CFG.spots.music.pad; return [q[0] + (i % 3) * 2 + 1, 2, q[1] + Math.floor(i / 3) * 2 + 1] }     /* 2x2 パネルの中心 */
function startDance(p) {
  if (!canStart(p, "music")) return
  cancelRun(p)
  p.run = { k: "dance", n: 0, hits: 0, pad: 4, end: nowMs() + 9000 }
  call("setClientOption", p.id, "music", "LonePeakMusic-Highway-1")
  sound(p, "crowdCheer", 0.5)
  big(p, "ステージへ上がれ", "GET ON STAGE", GENRES[6].color, 2000)
  say(p, "光ったパネルを踏もう。10回中4回で撮影成功、全部踏めば最高ランク", "Step on the glowing panel. 4 of 10 gets footage, all 10 is the best", GENRES[6].color)
  showPad(p)
}
function showPad(p) {
  const r = p.run, q = padPos(r.pad), a = abs([0, 0, 0])
  W.pads.forEach((e, i) => { if (e) call("setOtherEntitySetting", p.id, e, "canSee", i === r.pad) })
  call("setDirectionArrow", p.id, "goal", [a[0] + q[0], a[1] + q[1] + 0.6, a[2] + q[2]], t(p.id, "ここ", "Here"), false, { color: GENRES[6].color })
}
function tickDance(p, now) {
  const r = p.run, S = CFG.spots.music, pos = call("getPosition", p.id), q = padPos(r.pad), o = CFG.origin
  if (!pos) return
  const on = Math.abs(pos[0] - o[0] - q[0]) < 1.1 && Math.abs(pos[2] - o[2] - q[2]) < 1.1 && Math.abs(pos[1] - o[1] - q[1]) < 1.6
  if (on || now > r.end) {
    if (on) { r.hits++; sound(p, "harp_pling", 0.6, 0.8 + r.hits * 0.08) } else sound(p, "beep", 0.5, 0.6)
    if (++r.n >= S.steps) {
      const h = r.hits
      endRun(p, "music")
      if (h < 4) return say(p, "観客が帰ってしまった（成功 " + h + "/10）。4回以上で撮影成功", "The crowd left (" + h + "/10). You need at least 4", "#FFB347")
      sound(p, "crowdCheer", 0.8)
      say(p, "ステージ成功 " + h + "/10", "Stage clear " + h + "/10", GENRES[6].color)
      return addMat(p, 6, roll(h >= 10 ? 3 : h >= 8 ? 2 : h >= 6 ? 1 : 0))
    }
    const x = r.pad % 3, z = Math.floor(r.pad / 3)     /* 次は隣のパネルだけ。必ず間に合う距離にする */
    r.pad = pick([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => i !== r.pad && Math.abs(i % 3 - x) <= 1 && Math.abs(Math.floor(i / 3) - z) <= 1))
    r.end = now + 1900 - r.n * 80
    showPad(p)
  }
  lower(p, [st(t(p.id, "ステップ ", "Step ") + (r.n + 1) + "/" + S.steps, GENRES[6].color, 20, "700"), st("   " + t(p.id, "成功 ", "Hits ") + r.hits, "#FFFFFF", 20)], 800)
}

/* 7. 陸上トラック: スタートゲートを通ると計測開始。角を順番に回って1周する */
function startRace(p) {
  if (!canStart(p, "sports")) return
  cancelRun(p)
  p.run = { k: "race", i: 0, t0: 0, limit: nowMs() + CFG.spots.sports.limitSec * 1000 }
  const m = CFG.spots.sports.medals
  sound(p, "refereeWhistle", 0.7)
  say(p, "黄色いスタート線を通ると計測開始。" + m[0] + "秒以内で最高、" + m[1] + "秒、" + m[2] + "秒と続きます", "The clock starts at the yellow line. Beat " + m[0] + "s for the best, then " + m[1] + "s and " + m[2] + "s", GENRES[7].color)
  raceArrow(p)
}
function raceArrow(p) { const S = CFG.spots.sports, i = p.run.i; arrow(p, "goal", S.gates[i], i === 0 ? t(p.id, "スタート", "Start") : i === S.gates.length - 1 ? t(p.id, "ゴール", "Finish") : t(p.id, "コーナー ", "Corner ") + i, GENRES[7].color) }
function tickRace(p, now) {
  const r = p.run, S = CFG.spots.sports, pos = call("getPosition", p.id), m = mid(S.gates[r.i])
  if (!pos) return
  if (now > r.limit) { endRun(p, "sports"); return big(p, "時間切れ", "TIME UP", "#FF8888", 2000) }
  if (Math.hypot(pos[0] - m[0], pos[2] - m[2]) < 2.6 && Math.abs(pos[1] - m[1]) < 4) {
    if (r.i === 0) { r.t0 = now; sound(p, "game_start_countdown_final", 0.7) } else sound(p, "beep", 0.6, 1 + r.i * 0.1)
    if (++r.i >= S.gates.length) {
      const sec = (now - r.t0) / 1000, k = S.medals.findIndex((x) => sec <= x)
      endRun(p, "sports")
      sound(p, "crowdCheer", 0.7)
      say(p, "ゴール。記録 " + sec.toFixed(1) + "秒", "Finished in " + sec.toFixed(1) + "s", "#FFD700")
      return addMat(p, 7, roll(k < 0 ? 0 : 3 - k))
    }
    raceArrow(p)
  }
  lower(p, [st(r.t0 ? t(p.id, "タイム ", "Time ") + ((now - r.t0) / 1000).toFixed(1) : t(p.id, "スタート線へ", "Go to the start line"), GENRES[7].color, 20, "700")], 800)
}

/* 8. 研究所: 表示された薬品の順番を覚えて同じ順に選ぶ。3、4、5個と増える */
const FLASKS = [["赤", "Red", "Red Glass", "#FF6666"], ["青", "Blue", "Blue Glass", "#7AA8FF"], ["黄", "Yellow", "Yellow Glass", "#FFE066"], ["緑", "Green", "Lime Glass", "#8CF060"]]
function startLab(p) {
  if (!canStart(p, "science")) return
  cancelRun(p)
  p.run = { k: "lab", round: 0, seq: [], i: 0, show: 0, end: 0, last: -1 }
  say(p, "表示される薬品の順番を覚えて、消えたら同じ順にフラスコを選ぼう（3回戦）", "Remember the order, then pick the flasks in the same order (3 rounds)", GENRES[8].color)
  labRound(p)
}
function labRound(p) {
  const r = p.run, n = 3 + r.round, now = nowMs()
  r.seq = []
  while (r.seq.length < n) { const c = Math.floor(Math.random() * 4); if (c !== r.seq[r.seq.length - 1]) r.seq.push(c) }     /* 同じ色は続けない。長押しの連打と区別するため */
  r.i = 0; r.last = -1
  r.show = now + 1500 + n * 700
  r.end = r.show + CFG.spots.science.answerSec * 1000
  sound(p, "waterBubble1", 0.7)
}
function tickLab(p, now) {
  const r = p.run, head = t(p.id, "調合 ", "Mix ") + (r.round + 1) + "/3   "
  if (now < r.show) return lower(p, [st(head + t(p.id, "覚えろ: ", "Remember: "), "#FFFFFF", 20, "700")].concat(r.seq.map((c) => st(tp(p, FLASKS[c]) + "  ", FLASKS[c][3], 24, "700"))), 400)
  if (now > r.end) return labEnd(p, false)
  lower(p, [st(head + r.i + "/" + r.seq.length, GENRES[8].color, 20, "700"), st("   " + t(p.id, "残り ", "Time ") + Math.ceil((r.end - now) / 1000), "#FFFFFF", 20)], 800)
}
function pickFlask(p, c) {
  const r = p.run
  if (!r || r.k !== "lab") return say(p, "先に研究員に話しかけてください", "Talk to the scientist first", "#FFB347")
  if (nowMs() < r.show || c === r.last) return
  if (c !== r.seq[r.i]) return labEnd(p, true)
  r.last = c; r.i++
  sound(p, "waterBubble2", 0.8, 0.9 + r.i * 0.1)
  if (r.i < r.seq.length) return
  sound(p, "levelup", 0.6)
  if (++r.round >= 3) return labEnd(p, false)
  labRound(p)
}
function labEnd(p, boom) {
  const n = p.run.round
  endRun(p, "science")
  if (boom) { sound(p, "glass1", 1); call("shakePlayerCamera", p.id, 0.5, 600); big(p, "爆発", "BOOM", "#FF8A5C", 1200) }
  else if (n < 3) sound(p, "beep", 0.6, 0.6)
  say(p, "成功した調合 " + n + "/3", "Mixes completed " + n + "/3", GENRES[8].color)
  addMat(p, 8, roll(n))
}
/* ---- 自分の部屋での撮影（ゲーム実況・雑談・歌・開封・イラスト） ---- */
/* 3段のミニゲームを全部遊び、成功した数が達成度になる。d(0-1) が大きいほど難しい */
const HOME_QTE = {
  mash: (d, L, I) => ["progressBar", 15000, { progressStartValue: 35, progressDecreasePerTick: 0.18 + d * 0.14, progressPerClick: 6, canFail: true, description: L, clickIcon: I, scale: 3, rotation: 0 }],
  beat: (d, L) => ["rhythmClick", 24000, { requiredSuccesses: 3 + Math.round(d * 2), shrinkDurationMs: Math.round(1350 - d * 450), toleranceFraction: 0.26 - d * 0.09, maxMisses: 2, label: L, icon: "" }],
  stop: (d, L) => ["precisionBar", 15000, { speed: 0.7 + d * 0.6, successZoneSize: 0.24 - d * 0.1, label: L, icon: "", scale: 1, rotation: 0 }],
  react: (d, L, I) => ["timedClick", 4000, { timeWindow: Math.round(1500 - d * 750), icon: I, label: L, showTimer: true, scale: 3, rotation: 0, breatheCenter: true }],
  keep: (d, L) => ["gravityBar", 45000, { progressStartValue: 40, catchZoneSize: 0.36 - d * 0.12, moverSpeed: 1.8 + d * 1.6, moverErraticness: 0.7, gravity: 1, riseSpeed: 1.5, progressGainPerSecond: 15 - d * 4, progressDrainPerSecond: 4 + d * 2, canFail: true, description: L, icon: "Moonfish" }]
}
const hasMic = (p) => p.items.some((i) => i.t === "mic" && i.u != null)
/* 今できない理由を返す。できるなら null */
function homeBlock(p, g, x) {
  if (g === GAMING) {
    if (!p.games[x]) return ["先にゲームを購入してください", "Buy the game first"]
    if (pcItem(p) && pcItem(p).lv < GAMES[x - 1].pc) return ["PCのLvが足りません（必要: Lv" + GAMES[x - 1].pc + "）", "Your PC is too weak (needs Lv" + GAMES[x - 1].pc + ")"]
  }
  if (g === SONG && !hasMic(p)) return ["マイクを部屋に置くと歌えます（B のショップで購入）", "Place a microphone in your room first (sold in the B shop)"]
  if (g === ART && !p.misc.art) return ["先にお絵描きソフトを購入してください", "Buy the drawing software first"]
  return null
}
/* x = ゲーム・商品の番号(1から)、話題・曲・題材の番号 */
function startHome(p, g, x) {
  if (!canStart(p, "home")) return
  if (p.room < 0 || !inRoom(p, p.room)) return say(p, "自分の部屋の中で撮影してください", "Film this inside your own room", "#FFB347")
  const no = homeBlock(p, g, x)
  if (no) return say(p, no[0], no[1], "#FFB347")
  if (g === REVIEW && !spend(p, PRODUCTS[x - 1].price)) return
  cancelRun(p)
  const o = g === GAMING ? GAMES[x - 1] : g === SONG ? SONGS[x - 1] : g === ART ? ARTS[x - 1] : g === REVIEW ? { d: 0.3 } : { d: 0.35 }
  /* GPUが良いと映像が滑らかになり、ゲームが少し簡単になる */
  p.run = { k: "home", g, x, i: 0, won: 0, steps: o.steps || HOME_STEPS[g], d: clamp(o.d - (g === GAMING ? (p.misc.pc.gpu - 1) * 0.04 : 0), 0, 1), cap: o.cap || 3, lucky: !!o.lucky, floor: g === REVIEW ? PRODUCTS[x - 1].floor : 0 }
  if (g !== GAMING && g !== ART) closeDesk(p)     /* 画面を使わない撮影は席を立つ */
  big(p, "撮影開始", "RECORDING", GENRES[g].color, 1200)
  sound(p, "game_start_countdown_final", 0.5)
  if (g === SONG) call("setClientOption", p.id, "music", "LonePeakMusic-Highway-1")
  homeNext(p, 900)
}
function homeNext(p, ms) {
  const run = p.run, q = run.steps[run.i]
  if (p.misc.tut === 0) { ms += 3000; tutShow(p) }     /* 初めての人が遊び方を読む時間 */
  laterFor(p, ms + (q[0] === "react" ? rnd(700, 2200) : 0), () => {
    if (p.run !== run || p.qte) return
    const L = [st((run.i + 1) + "/3  " + tp(p, [q[1], q[2]]), GENRES[run.g].color)], m = HOME_QTE[q[0]](run.d, L, run.g === GAMING ? "fa-solid fa-gamepad" : "fa-solid fa-computer-mouse")
    if (q[0] === "react") sound(p, "radioBeep", 0.7)
    if (!startQte(p, "home", m[1], m[0], m[2])) { cancelRun(p, true); return }
  })
}
function homeResult(p, win) {
  const r = p.run
  if (!r || r.k !== "home") return
  if (win) r.won++
  sound(p, win ? "harp_pling" : "beep", 0.6, win ? 1 + r.won * 0.15 : 0.6)
  if (++r.i < 3) return homeNext(p, 600)
  endRun(p, "home", 6000)
  say(p, "撮影終了。成功 " + r.won + "/3", "Recording done. " + r.won + "/3 cleared", GENRES[r.g].color)
  addMat(p, r.g, Math.max(r.floor, roll(Math.min(r.cap, r.won)), r.lucky && r.won === 3 ? 2 : 0), xList(r.g).length ? r.x : 0)
  if (p.desk) deskHome(p)
}
function tickHome(p) { if (!inRoom(p, p.room)) cancelRun(p, true) }
const RUN_TICK = { home: (p) => tickHome(p), cooking: (p, n) => tickCooking(p, n), horror: (p, n) => tickHorror(p, n), fishing: (p, n) => tickFishing(p, n), dance: (p, n) => tickDance(p, n), race: (p, n) => tickRace(p, n), lab: (p, n) => tickLab(p, n) }

/* ---- QTE 共通 ---- */
function startQte(p, kind, ms, type, parameters) {
  const id = call("addQTE", p.id, { type, parameters })
  if (id === undefined || id === null) return false
  p.qte = { id, kind, exp: nowMs() + ms }
  return true
}
function endQte(p, win) {
  const q = p.qte
  if (!q) return
  p.qte = null
  p.clickLock = nowMs() + 900       /* 最後のクリックで筐体やPCを開き直さないように */
  if (q.kind === "game") gameResult(p, win)
  else if (q.kind === "edit") editResult(p, win)
  else if (q.kind === "fish") fishResult(p, win)
  else if (q.kind === "home") homeResult(p, win)
}

/* ============================ PC本体の動き ============================ */
/* 電源: off -> boot -> on <-> sleep。電源の状態は保存せず、参加した時は切れている */
const partVal = (p, k) => PARTS[k].v[p.misc.pc ? p.misc.pc[k] - 1 : 0]
const partCap = (p) => Math.min(5, p.items.find((i) => i.t === "pc").lv + 1)
const partSpec = (p, k, lv) => (p.lang === "en" ? PARTS[k].spec[lv - 1].replace("コア", " cores") : PARTS[k].spec[lv - 1])
/* 画面に今なにが映っているか。色と、周りの人にも見える文字を返す。win = ウィンドウの色、sw/sh = その幅と高さの倍率、task = タスクバーの色 */
function pcView(p) {
  const c = p.pc, J = p.job, pc = pcItem(p)
  if (!pc || c.st === "off") return { glow: [4, 4, 6], led: [20, 20, 22], id: "off" }
  if (c.st === "boot") return { glow: [30, 60, 110], led: [255, 255, 255], id: "boot", win: [210, 225, 255], sw: 0.3, sh: 0.3, jp: "起動中", en: "Starting up" }
  if (p.live) return { glow: [235, 40, 60], led: [255, 40, 50], id: "live", win: [255, 225, 225], task: [90, 10, 20], jp: "ライブ配信中" + (p.live.x ? "『" + GAMES[p.live.x - 1].jp + "』" : ""), en: "LIVE" + (p.live.x ? ": " + GAMES[p.live.x - 1].en : ""), sub: (q) => t(q.id, "視聴者 ", "Viewers ") + fmt(q, p.live.view) }
  if (p.edit) return { glow: [225, 150, 50], led: PC_GLOW[pc.lv], id: "edit", win: [34, 38, 50], sw: 1.45, task: [90, 220, 140], jp: "動画編集ソフト", en: "Video editor", sub: (q) => t(q.id, "カット ", "Cut ") + Math.min(3, p.edit.round + 1) + "/3" }
  if (p.run && p.run.k === "home" && c.st === "on") {
    const g = p.run.g, play = g === GAMING, n = play ? GAMES[p.run.x - 1] : null
    return { glow: play ? [70, 90, 220] : g === ART ? [235, 235, 225] : PC_GLOW[pc.lv], led: play ? [255, 60, 200] : PC_GLOW[pc.lv], id: "rec", win: play ? [120, 230, 160] : [250, 190, 210], jp: play ? "『" + n.jp + "』を実況中" : GENRES[g].jp + "を収録中", en: play ? "Playing " + n.en : "Recording: " + GENRES[g].en }
  }
  if (p.desk) return { glow: PC_WALL[pc.lv], led: PC_GLOW[pc.lv], id: "use", win: [238, 242, 250], sw: 1.5, sh: 1.35, jp: J ? (J.up ? "アップロード中" : "書き出し中") : "PCを操作中", en: J ? (J.up ? "Uploading" : "Rendering") : "Using the PC" }
  if (J) { const x = Math.floor(jobPct(J, nowMs()) / 10) * 10, up = J.up; return { glow: up ? [60, 140, 240] : [60, 200, 120], led: PC_GLOW[pc.lv], id: (up ? "up" : "render") + x, win: [240, 245, 255], sw: 0.08 + x * 0.0135, sh: 0.25, jp: up ? "アップロード中" : "書き出し中", en: up ? "Uploading" : "Rendering", sub: () => x + "%" } }
  if (c.st === "sleep") return { glow: [6, 8, 16], led: [60, 40, 10], id: "sleep" }
  if (p.misc.flame) return { glow: [190, 50, 30], led: [255, 60, 30], id: "flame", win: [255, 225, 120], jp: "通知が殺到中", en: "Flooded with comments" }
  return { glow: PC_WALL[pc.lv], led: PC_GLOW[pc.lv], id: "desk" + pc.lv, win: [238, 242, 250], jp: "チャンネル管理", en: "Channel studio", sub: (q) => t(q.id, "登録者 ", "Subs ") + fmt(q, p.subs - hidden(p, "subs")) }
}
/* 画面と電源ランプの色、画面の文字を今の状態に合わせる。変わった所だけ送る */
function pcSync(r) {
  const p = rooms[r].owner ? P[rooms[r].owner] : null
  if (!p || !p.pc) return
  const v = pcView(p), R = rooms[r]
  R.lit = R.lit.filter((x) => inter[x.eid])     /* 撤去済みの画面は忘れる */
  for (const x of R.lit) {
    const o = { emissiveColor: x.tag === "led" ? v.led : (x.tag === "win" && v.win) || (x.tag === "task" && v.win && (v.task || [26, 30, 42])) || (x.tag === "wbar" && v.win && [44, 54, 84]) || (x.tag === "ico" && v.win && v.id !== "boot" && x.o.emissiveColor) || v.glow }
    let pos = x.pos
    if (v.win && (x.tag === "win" || x.tag === "wbar")) {
      o.width = x.o.width * (v.sw || 1); o.height = x.tag === "win" ? x.o.height * (v.sh || 1) : 0.06
      if (x.tag === "wbar") pos = [pos[0], pos[1] + R.lit.reduce((n, q) => (q.tag === "win" ? q.o.height : n), 0) * (v.sh || 1) / 2 - 0.03, pos[2]]
    }
    const key = JSON.stringify(o)
    if (x.key !== key && did("updateMeshEntity", x.eid, "Box", Object.assign({}, x.o, o)) && (!o.height || moveMesh(x.eid, pos, o.height))) x.key = key
    if (x.tag === "screen") for (const id in P) if (P[id].loaded) showLabel(x.eid, P[id])
  }
}
/* 混み具合に合わせて、全部の部屋のPCの細かい部品を付け外しする。戻す基準は、付け直しても再び超えない数にしてある */
function leanCheck() {
  const on = meshSet.size > (W.lean ? CFG.mesh.lean - 130 : CFG.mesh.lean)
  if (on === !!W.lean) return
  W.lean = on
  for (const R of rooms) if (R.owner) R.dirty = true
}
/* 電源を入れてから fn を実行する。起動時間はストレージで決まる */
function withPc(p, fn) {
  if (!atPc(p)) return
  const c = p.pc, now = nowMs()
  if (c.st === "boot") return say(p, "PCを起動しています", "Your PC is starting up", "#FFB347")
  c.away = 0
  if (c.st === "sleep") { c.st = "on"; sound(p, "uiClick") }
  if (c.st === "on") { fn(); return pcSync(p.room) }
  closeShop(p)
  c.st = "boot"; c.t0 = now; c.ms = partVal(p, "ssd") * 1000; c.then = fn
  sound(p, "beep", 0.5, 1.3)
  pcSync(p.room)
}
function tickBoot(p, now) {
  const c = p.pc, x = clamp((now - c.t0) / c.ms, 0, 1), k = Math.floor(x * 10), m = p.misc.pc
  const line = x < 0.35 ? t(p.id, "メモリ確認 ", "Memory check ") + PARTS.ram.spec[m.ram - 1] + " OK" : x < 0.7 ? t(p.id, "ストレージ確認 ", "Drive check ") + PARTS.ssd.spec[m.ssd - 1] + " OK" : t(p.id, "デスクトップを準備中", "Loading desktop")
  if (!p.run && !p.rev) lower(p, [st(t(p.id, "起動中  ", "Starting  ") + "[" + "=".repeat(k) + "-".repeat(10 - k) + "]\n", "#9FE0FF", 18, "700"), st(line, "#CCCCCC", 14)], 600)
  if (x < 1) return
  const fn = c.then
  c.st = "on"; c.then = null; c.away = 0
  sound(p, "harp_pling", 0.6, 1.2)
  if (p.room >= 0) { if (fn && pcItem(p) && inRoom(p, p.room) && !busy(p)) fn(); pcSync(p.room) }
}
function pcOff(p) {
  if (busy(p) || p.job) return say(p, "作業が終わってから電源を切ってください", "Wait until the current work is done", "#FFB347")
  if (p.pc.st !== "on" && p.pc.st !== "sleep") return say(p, "電源は切れています", "It is already off", "#FFB347")
  p.pc.st = "off"
  sound(p, "beep", 0.4, 0.7)
  closeDesk(p)
  if (p.room >= 0) pcSync(p.room)
  say(p, "PCをシャットダウンしました", "PC shut down", "#DDDDDD")
}
/* 部屋を20秒空けるとスリープ。作業中は眠らない */
function tickPc(p, now) {
  const c = p.pc
  if (c.st === "on") {
    if (busy(p) || p.job || inRoom(p, p.room)) c.away = 0
    else if (!c.away) c.away = now
    else if (now - c.away > 20000) { c.st = "sleep"; deskDirty(p) }
  }
  if (p.room >= 0) pcSync(p.room)
}
/* 書き出しとアップロード。待っている間も街で撮影できる */
function jobPct(J, now) { return clamp(J.up ? (now - J.t0 - J.render) / J.upload : (now - J.t0) / J.render, 0, 1) * 100 }
function startJob(p, e) {
  const S = STYLES[e.s]
  p.job = { e, t0: nowMs(), render: S.render * partVal(p, "cpu"), upload: S.upload * (0.4 + partVal(p, "ssd") / 10), up: false }
  say(p, "書き出しを開始しました。終わると自動で投稿されます。待つ間に撮影へ行けます", "Rendering started. It posts by itself when done, so you can go film meanwhile", "#6EC6FF")
  deskDirty(p)
}
function tickJob(p, now) {
  const J = p.job
  if (!J.up && now >= J.t0 + J.render) { J.up = true; sound(p, "jobComplete", 0.5); deskDirty(p) }
  if (now >= J.t0 + J.render + J.upload) {
    if (p.run || busy(p)) return     /* 撮影中は画面がふさがるので、終わってから公開する */
    p.job = null
    commitVideo(p, J.e)
    return deskDirty(p)
  }
  if (p.run || p.rev || busy(p) || p.pc.st === "boot") return
  const x = jobPct(J, now), k = Math.floor(x / 10)
  lower(p, [st((J.up ? t(p.id, "アップロード中 ", "Uploading ") : t(p.id, "書き出し中 ", "Rendering ")) + Math.floor(x) + "%  [" + "=".repeat(k) + "-".repeat(10 - k) + "]", J.up ? "#6EC6FF" : "#7CFC8A", 16, "700")], 900)
}
function buyPart(p, k) {
  const m = p.misc.pc, lv = m[k], d = PARTS[k]
  if (lv >= 5) return say(p, "このパーツは最大です", "This part is at max level", "#FFB347")
  if (lv >= partCap(p)) return say(p, "PC本体のLvを上げると取り付けられます", "Upgrade the PC itself first", "#FFB347")
  if (!spend(p, PART_PRICE[lv + 1])) return
  m[k]++
  mark(p, "misc")
  sound(p, "cashRegister")
  say(p, d.jp + " を " + partSpec(p, k, m[k]) + " に交換しました", d.en + " upgraded to " + partSpec(p, k, m[k]), "#7CFC8A")
  dirtyShop(p, "gear", "furn"); deskDirty(p)
}
function declineSpon(p) {
  if (!p.misc.spon) return
  p.misc.spon = null; p.nextSpon = nowMs() + 45000
  mark(p, "misc"); deskDirty(p)
  say(p, "企業案件を断りました。しばらくすると次の依頼が届きます", "Deal declined. Another one will arrive soon", "#DDDDDD")
}
/* 直近の動画から傾向を出す */
function analytics(p) {
  const T = (a, b) => t(p.id, a, b), L = p.vids.filter((v) => v.g !== APOLOGY)
  if (!L.length) return T("動画を投稿すると分析が表示されます", "Post a video to see analytics")
  const avg = (a, k) => (a.length ? a.reduce((x, v) => x + v[k], 0) / a.length : 0), like = L.reduce((x, v) => x + v.l, 0), dis = L.reduce((x, v) => x + v.d, 0)
  const by = PLAY.map((g) => [g, avg(L.filter((v) => v.g === g), "v")]).sort((a, b) => b[1] - a[1])[0], top = L.slice().sort((a, b) => b.v - a.v)[0], half = L.slice(-5), old = L.slice(-10, -5)
  const S = ["short", "long"].map((_, i) => avg(L.filter((v) => v.s === i), "v")), diff = old.length ? Math.round((avg(half, "v") / Math.max(1, avg(old, "v")) - 1) * 100) : null
  return T("平均再生 ", "Average views ") + fmt(p, avg(L, "v")) + "  " + T("高評価率 ", "Like rate ") + Math.round((like / Math.max(1, like + dis)) * 100) + "%  " + T("1000再生あたり ", "Per 1000 views ") + cut(L.reduce((x, v) => x + v.co, 0) / Math.max(1, L.reduce((x, v) => x + v.v, 0)) * 1000, 1) + T(" コイン", " coins") + "\n"
    + T("得意ジャンル ", "Best genre ") + gName(p, by[0]) + "  " + T("ショート平均 ", "Shorts ") + fmt(p, S[0]) + "  " + T("長尺平均 ", "Long ") + fmt(p, S[1]) + "\n"
    + T("最高 ", "Top ") + "#" + top.n + " " + vTitle(p, top) + " " + fmt(p, top.v) + (diff === null ? "" : "\n" + T("最近5本の伸び ", "Last 5 vs previous 5 ") + (diff >= 0 ? "+" : "") + diff + "%")
}
/* 置いている機材の合計効果 */
function statsText(p) {
  const T = (a, b) => t(p.id, a, b), G = gear(p), k = (n) => cut(n * 100, 1) + "%"
  return T("再生数 +", "Views +") + k(G.view) + "  " + T("登録者 +", "Subs +") + k(G.sub) + "  " + T("バズ率 +", "Viral +") + k(G.viral) + "\n" + T("収益 +", "Income +") + k(G.rev) + "  " + T("編集の成功判定 ", "Edit zone ") + k(zoneSize(p))
}
/* タスクマネージャー。使用率と温度は今の作業から決める。この画面は起動中にしか開かない */
function taskInfo(p) {
  const T = (a, b) => t(p.id, a, b), m = p.misc.pc, s = p.job ? (p.job.up ? "up" : "render") : pcView(p).id
  const load = { rec: [58, 97], render: [96, 72], up: [18, 5], live: [64, 80], edit: [48, 55] }[s.replace(/\d+$/, "")] || [7, 3], heat = (x) => Math.round(36 + x * 0.42), gb = [8, 16, 32, 64, 128][m.ram - 1]
  return "CPU " + load[0] + "%  " + heat(load[0]) + "C  (" + partSpec(p, "cpu", m.cpu) + ")\nGPU " + load[1] + "%  " + heat(load[1]) + "C  (" + partSpec(p, "gpu", m.gpu) + ")\n"
    + T("メモリ ", "RAM ") + cut(Math.min(gb * 0.9, 3 + load[0] * gb / 160), 1) + "/" + gb + "GB\n" + T("作業: ", "Task: ") + (pcView(p).jp ? t(p.id, pcView(p).jp, pcView(p).en) : T("待機中", "Idle"))
}

/* ============================ PCの画面（席に座って操作する） ============================ */
/* 席に座ると、モニターの前に本人だけに見える大きな画面が開く。並んだボタンのメッシュを直接クリックして動かす。
   ホームは壁紙・アプリのアイコン・タスクバー。アプリを開くとウィンドウになり、左が説明、右が最大7個のボタン。
   同じメッシュを並べ替えて両方に使う。U / K / L / J / H のキーでも同じ操作ができる。
   ボタンに割り当てても、そのキーの本体の動作は残る。そのため本体が使うキー（I 招待、N 着せ替え、M メニュー、B、G、O など）は避ける */
const deskDirty = (p) => { if (p.desk) p.desk.dirty = true }
/* PCの手前に続く空きマス数。立体部品だけの家具（椅子など）は座っている間だけ本人から見えなくするので数えない */
function deskRoom(r, it) {
  const c = rooms[r].cur || {}
  for (let d = 1; d < it.v; d++) for (let e = d <= 2 ? -2 : -1; e <= (d <= 2 ? 2 : 1); e++) for (let y = 1; y <= 4; y++) if (c[(it.u + e) + "," + y + "," + (it.v - d)] && (Math.abs(e) < 2 || d < 2)) return d
  return it.v
}
function hideFurniture(p, r, hide) {
  const M = rooms[r].mesh
  for (const k in M) if (!/^-?pc|^award/.test(k)) for (const e of M[k]) if (e !== null) call("setOtherEntitySetting", p.id, e, "canSee", !hide)
}
function openDesk(p) {
  const it = pcItem(p), r = p.room
  if (!it || r < 0 || p.desk) return
  const m = mid(roomRel(r, it.u, 0, it.v)), pos = call("getPosition", p.id), flip = CFG.rooms[r].face === "S" ? 1 : -1, at = (du, y, dv) => [m[0] + du * flip, m[1] + y, m[2] + dv * flip]
  if (!pos || Math.hypot(pos[0] - m[0], pos[2] - m[2]) > 7) return say(p, "PCの近くで操作してください", "Move closer to your PC", "#FFB347")
  const free = deskRoom(r, it)
  if (free < 3) return say(p, "PCの手前を2マス空けてください。メニューの「配置」で家具かPCを動かせます", "Keep 2 blocks clear in front of your PC. Use Place in the menu to move things", "#FFB347")
  if (p.run) cancelRun(p, true)
  endReveal(p)
  closeShop(p)
  talk(p, null)
  const R = rooms[r], h = clamp(free - 1.9, 0.9, 2.2), w = h * UI_W / UI_H, y = 2.55, cx = -0.3, ui = []
  /* メッシュの残りが足りない時は、座っている間だけ家具と小さな部品をしまう。まず自分の部屋、次に今PCを使っている人の部屋 */
  for (const q of [r].concat(Object.keys(P).filter((id) => P[id].desk).map((id) => P[id].desk.r))) if (meshSet.size + UI_MESH > CFG.mesh.max && !rooms[q].tight) { rooms[q].tight = true; renderRoom(q); pcSync(q) }
  const D = p.desk = { r, u: it.u, v: it.v, lv: it.lv, page: "home", arg: null, stack: [], sel: 0, off: 0, items: [], ui, dirty: false, key: "", all: [], fix: {}, mode: "", at: (du, py, dv) => at(cx + du, py, dv), w, h, y, cam: -0.66 - h }
  /* 他の人には見えず、押せもしない */
  const mk = (du, py, dv, pw, ph, color) => {
    const o = boxOpts(pw, ph, 0.02, [0, 0, 0], color, 14), e = mkMesh("Box", o, D.at(du, py, dv))
    if (e === null) return null
    D.all.push(e)
    call("setTargetedPlayerSettingForEveryone", e, "canSee", false, true)
    call("setOtherEntitySetting", p.id, e, "canSee", true)
    return { e, o }
  }
  const text = () => mk(0, y, -0.7, 0.001, 0.001, UI_COLOR.bar)     /* 文字を出すための、見えない大きさの点 */
  const button = (k, i) => {
    const b = mk(0, y, -0.66, 0.1, 0.1, UI_COLOR.idle), q = b && text()
    if (!q) return
    inter[b.e] = { k: "ui", r, b: k, i }
    call("setOtherEntitySettings", p.id, b.e, { canAttack: false, interactable: true })
    ui.push({ e: b.e, o: b.o, txt: q, k, i, key: "", tkey: "" })
  }
  const F = D.fix, wall = PC_WALL[it.lv]
  mk(0, y, -0.58, w + h * 0.09, h + h * 0.09, it.lv === 1 ? [186, 176, 152] : [16, 16, 20])     /* モニターの枠 */
  mk(0, y, -0.6, w, h, wall)                                                                   /* 壁紙 */
  mk(0, y - h * 0.455, -0.62, w, h * 0.09, UI_COLOR.bar)                                       /* タスクバー */
  F.win = mk(0, y + h * 0.045, -0.62, w * 0.98, h * 0.88, [34, 41, 58])                        /* ウィンドウ */
  F.bar = mk(0, y + h * 0.44, -0.64, w * 0.98, h * 0.09, UI_COLOR.bar)                         /* タイトルバー。開いているアプリの色になる */
  F.title = text(); F.tray = text(); D.text = text()
  for (let i = 0; i < 7; i++) button("row", i)
  button("back", 0); button("next", 0); button("close", 0)
  if (D.all.length < UI_MESH) { closeDesk(p); return say(p, "画面を表示できませんでした。少し待ってからもう一度試してください", "Could not show the screen. Please try again in a moment", "#FF8888") }
  hideFurniture(p, r, true)
  /* 自分の体が画面を隠さないよう、カメラの少し後ろに立たせる */
  const cam = D.cam, seat = at(cx, 1.05, cam - 0.4)
  call("setPosition", p.id, seat[0], seat[1], seat[2]); call("setVelocity", p.id, 0, 0, 0)
  D.seat = [seat[0], seat[2]]
  call("setCameraDirection", p.id, [0, 0, flip])
  call("setClientOption", p.id, "gameCamera", { mode: "fixed", position: at(cx, y, cam), lookDirection: [0, 0, flip], fov: 62, playerFacing: "cursor", blendInMs: 200 })
  call("setClientOption", p.id, "blockReach", h + 1.1)     /* 画面の奥の壁に、狙ったブロックの白い枠が出ないようにする。壁は h + 1.16 より先 */
  const T = (a, b) => t(p.id, a, b)
  call("setClientOption", p.id, "customButtons", [
    { id: "pc_up", icon: "caret-up", keycode: "KeyU", description: T("上へ", "Up") }, { id: "pc_down", icon: "caret-down", keycode: "KeyK", description: T("下へ", "Down") }, { id: "pc_ok", icon: "check", keycode: "KeyL", description: T("決定", "Select") },
    { id: "pc_back", icon: "arrow-left", keycode: "KeyJ", description: T("戻る", "Back") }, { id: "pc_exit", icon: "door-open", keycode: "KeyH", description: T("席を立つ", "Leave") },
    { id: "pc_next", icon: "arrow-right", keycode: "KeyY", description: T("おまかせで進む", "Do next step") }
  ])
  sound(p, "uiClick")
  if (!p.misc.pcHelp) { p.misc.pcHelp = 1; mark(p, "misc"); say(p, "画面のボタンをクリック（スマホはタップ）で選べます。キーは U 上 / K 下 / L 決定 / J 戻る / H 席を立つ", "Click (or tap) the buttons on the screen. Keys: U up / K down / L select / J back / H leave", "#9FE0FF") }
  if (p.navTo && nowMs() < p.navTo.end) { D.stack = [["home", null, 0, 0]]; D.page = p.navTo.page; D.arg = p.navTo.arg }
  p.navTo = null
  deskShow(p)
  pcSync(r)
}
function closeDesk(p) {
  const D = p.desk
  if (!D) return
  p.desk = null
  for (const e of D.all) rmMesh(e)
  const R = rooms[D.r]
  hideFurniture(p, D.r, false)
  if (R.tight) { R.tight = false; R.dirty = true }
  call("setClientOptions", p.id, { gameCamera: { mode: "default", blendInMs: 300 }, blockReach: REACH })
  mainButtons(p)
  if (R.owner === p.id) pcSync(D.r)
}
const REACH = 6        /* ブロックに手が届く距離。本体の初期値 */
const UI_MESH = 28     /* 1画面で使うメッシュ数 */
const UI_COLOR = { idle: [56, 72, 110], sel: [26, 112, 232], off: [62, 66, 78], hot: [16, 126, 82], nav: [70, 84, 116], close: [196, 44, 52], bar: [14, 18, 30], lit: [226, 150, 0] }
/* 画面の設計上の大きさ(px)。文字は必ず 1px = 1/320 ブロックで描かれるので、画面の高さがちょうど UI_H px に見える奥行き UI_Z に文字を置く。
   文字は手前の物に隠れない設定で出す。こうすると、部屋の広さや画面の大きさが違っても、文字とボタンがずれない */
const UI_W = 2240, UI_H = 1400, UI_Z = UI_H / 320
/* アプリ。[アイコン, 色, ウィンドウの地の色] */
const APPS = { edit: ["scissors", [206, 78, 44], [24, 24, 28]], videos: ["play", [214, 30, 40], [32, 32, 36]], games: ["gamepad", [92, 60, 190], [24, 36, 54]], studio: ["camera-alt", [18, 140, 96], [24, 42, 40]], live: ["video", [150, 60, 220], [26, 24, 34]], mail: ["comment-dots", [28, 116, 214], [30, 40, 58]], system: ["gear", [90, 98, 114], [40, 43, 52]], goals: ["trophy", [176, 40, 108], [40, 28, 38]] }
/* 画面の並べ方。本物のアプリに合わせて、店や配信はカードを並べ、メール・設定・動画の分析は左に一覧、右に中身を出す。書いていない画面は左に中身、右に一覧 */
const PAGE_LAYOUT = { home: "home", games: "grid", studio: "grid", live: "grid", mail: "side", system: "side", video: "side", goals: "side", missions: "side", feats: "side", album: "side", mastery: "side", hall: "side" }
/* 説明の文章の [左端, 上端, 1行の全角の文字数, 文字の大きさの上限, 高さ] */
const UI_BODY = { home: [0.17, 0.44, 15, 40, 1130], grid: [0.17, 0.36, 15, 40, 1040], side: [-0.1, 0.36, 26, 46, 1040], win: [-0.465, 0.36, 21, 46, 1040] }
/* ゲームのパッケージ。[アイコン, 色] を GAMES と同じ順に */
const COVERS = [["person-running", [30, 128, 70]], ["paw", [140, 104, 34]], ["skull", [96, 24, 48]], ["cubes", [184, 92, 30]], ["tachometer-alt-fast", [168, 34, 44]], ["crown", [122, 84, 26]], ["crosshairs", [78, 88, 70]], ["eye", [16, 84, 136]], ["planet-ringed", [70, 46, 150]], ["fire", [176, 60, 18]]]
const PAGE_APP = { style: "edit", channel: "videos", video: "videos", game: "games", shoot: "studio", missions: "goals", feats: "goals", album: "goals", mastery: "goals", hall: "goals" }
/* 要素の位置と大きさ [横, 縦, 幅, 高さ]。横は幅 1、縦は高さ 1 とした画面の中心からの割合。null は出さない */
function uiRect(k, i, mode) {
  const cell = (n, w, h, y) => [-0.4 + 0.155 * (n % 4), y[n < 4 ? 0 : 1], w, h]
  if (mode === "home") return k === "row" ? cell(i, 0.125, 0.2, [0.29, -0.09]) : k === "next" ? cell(7, 0.125, 0.2, [0.29, -0.09]) : k === "back" ? [-0.425, -0.455, 0.13, 0.076] : null
  if (k === "back") return [-0.43, 0.44, 0.1, 0.072]
  if (k === "close") return [0.46, 0.44, 0.044, 0.072]
  const n = k === "next" ? 7 : i
  if (mode === "grid") return cell(n, 0.147, 0.37, [0.2, -0.185])
  return [mode === "side" ? -0.3 : 0.245, 0.336 - 0.094 * n, mode === "side" ? 0.36 : 0.46, k === "next" ? 0.075 : 0.081]
}
/* 文字の幅。等幅の書体なので、半角は 0.6 文字ぶん */
const uiLen = (x) => [...x].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 0.6 : 1), 0)
/* 1行は32文字まで。超えると勝手に折り返されるので、先に短くする */
const uiCut = (x, n) => { const a = [...x]; return a.length > n ? a.slice(0, Math.max(1, n - 2)).join("") + ".." : x }
/* 長い行を max 文字(全角)で折り返す。英語は単語の途中で切らない */
function uiWrap(x, max) {
  const out = []
  let a = ""
  for (const c of x) {
    if (c === " " && a === "" && out.length) continue     /* 折り返した行の頭に空白を残さない */
    if ((uiLen(a + c) > max || a.length > 30) && (a.length > 31 || !/[、。」）,.)]/.test(c))) { const k = a.lastIndexOf(" "), en = /[A-Za-z0-9]/.test(c) && k > a.length / 3; out.push(en ? a.slice(0, k) : a); a = en ? a.slice(k + 1) : ""; if (c === " " && a === "") continue }
    a += c
  }
  return out.concat(a)
}
/* 文字の板の右端と下端に、前に描いた別の文字の切れ端が細い点線で残ることがある。
   板の大きさを、使い回しの境目と重なる 64・128・256・512・1024 px（それより大きい時は 64 の倍数）にそろえて防ぐ。最後に足す空白だけの行で大きさを合わせる */
function uiPad(wide, high) {
  const up = (n) => (n <= 1024 ? Math.pow(2, Math.ceil(Math.log2(n))) : Math.ceil(n / 64) * 64), W1 = up(wide + 12), inner = W1 - 90.5, need = up(high + 30 + Math.max(8, inner / 18)) - high
  let c = 1
  while (need / c - 30 > inner / 1.2) c++     /* 細くて高い板では、空白の行を何行かに分ける */
  const n = need / c - 30, k = Math.max(0, Math.floor(inner / (0.6 * n)) - 1), sp = (m, x) => st(" ".repeat(m), "#FFFFFF", +x.toFixed(3)), line = (k ? [sp(k, n)] : []).concat(sp(2, (inner - k * 0.6 * n) / 1.2))
  return { wide: W1 - 0.5, lines: Array(c).fill(line) }
}
/* 1回の api に渡すデータが大きすぎると、本体が「InternalError: Argument too large」を出す。このエラーは try / catch で受けられず、その tick の残りが全部止まる。
   上限は公開されていないので、実機で動いていた大きさ（約1,680バイト）より小さく抑える */
const ARG_MAX = 1500
const bytes = (o) => { const s = JSON.stringify(o); let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : 3 } return n }
/* 文字の部品をまとめて小さくする。同じ見た目の続きは1つの文字列に、改行は前の文字の後ろに付ける */
function pack(list) {
  const out = []
  for (const q of list) {
    const b = out[out.length - 1]
    if (b && b.str !== undefined && q.str !== undefined && (q.str === "\n" || JSON.stringify(b.style) === JSON.stringify(q.style))) b.str += q.str
    else out.push(Object.assign({}, q))
  }
  return out
}
/* 行の間に改行を入れて1つにする */
const joinLines = (lines) => pack(lines.flatMap((l, i) => (i < lines.length - 1 ? l.concat(st("\n", "#FFFFFF", 10)) : l)))
/* 画面に文字を出す。left / top は画面の中心から見た位置(px)で、文字の左端と、文字の板の上端（1行目はその 22px 下）。lines は [部品の配列, ...] で、null なら消す。
   文字の板は「対象の右 0.6 ブロック、上端が対象の 2.1 ブロック上」に、見る人から見て真横に出る。その分を逆算して対象を置く */
function uiPut(p, q, lines, left, top, bg) {
  const D = p.desk, key = lines ? JSON.stringify([lines, left, top]) : "", size = (a) => parseFloat(a.style.fontSize)
  if (key === q.key) return true
  if (!lines) { if (did("setOtherEntitySetting", p.id, q.e, "multilineTextBox", null)) q.key = key; return }
  while (lines.length > 1 && bytes(joinLines(lines)) > ARG_MAX - 250) lines = lines.slice(0, -1)     /* 250 は、下で足す空白の行と設定の分 */
  let wide = Math.max(...lines.map((l) => l.reduce((n, a) => n + size(a) * (a.icon ? 1 : uiLen(a.str)), 0))) + 90
  if (!bg) { const F = uiPad(wide, lines.reduce((n, l) => n + Math.max(...l.map(size)) + 30, 22)); lines = lines.concat(F.lines); wide = F.wide }     /* 背景のある板は大きさが見えるので、そのまま */
  const x = (left - 15 + wide / 2) / 320, far = Math.hypot(x, UI_Z), k = 0.6 + wide / 640, a = Math.atan2(x, UI_Z) - Math.asin(Math.min(0.95, k / far)), d = Math.sqrt(Math.max(0.1, far * far - k * k))
  const content = joinLines(lines)
  q.key = key     /* 先に済みにしておく。送信の途中で止められても、毎 tick 同じ所で止まり続けないように */
  if (!(moveMesh(q.e, D.at(d * Math.sin(a), D.y + top / 320 - 2.1 + W.pcText[0], D.cam + d * Math.cos(a)), 0.001)
    && did("setOtherEntitySetting", p.id, q.e, "multilineTextBox", { content, backgroundColor: bg || "rgba(0, 0, 0, 0)", animateIn: false, visibleThroughWalls: true }))) q.key = null
}
/* 今のページを組み立てて画面へ反映する。変わった部分だけ送る */
function deskShow(p) {
  const D = p.desk, T = (a, b) => t(p.id, a, b)
  if (!D) return
  D.dirty = false
  const busyNow = !!(p.edit || p.live || (p.run && p.run.k === "home")), g = busyNow ? PAGES.work(p, T) : PAGES[D.page](p, T, D.arg), home = !busyNow && D.page === "home", J = p.job
  D.items = g.items || []
  const n = D.items.length, per = D.per = home ? 8 : 7, pages = Math.max(1, Math.ceil(n / per))     /* ホームは「次のページ」のボタンも8個目のアイコンとして使う */
  D.sel = clamp(D.sel, 0, Math.max(0, n - 1)); D.off = clamp(D.off, 0, (pages - 1) * per)
  D.more = pages > 1
  const z = (n) => Math.max(8, Math.round(n * W.pcText[1])), icon = (i, c, n) => ({ icon: i, style: { color: c, fontSize: z(n) + "px" } }), txt = (x, c, n) => st(x, c, z(n), "700"), WHITE = "#FFFFFF"
  /* ホームとウィンドウの切り替え。同じボタンを並べ直す */
  const mode = home ? "home" : busyNow ? "win" : PAGE_LAYOUT[D.page] || "win"
  if (D.mode !== mode) {
    let ok = true
    for (const k of ["win", "bar"]) ok = did("setOtherEntitySetting", p.id, D.fix[k].e, "canSee", !home) && ok
    for (const x of D.ui) {
      const R = uiRect(x.k, x.i, mode)
      x.key = ""; x.tkey = null; x.rect = R
      if (!R) continue
      x.o.width = R[2] * D.w; x.o.height = R[3] * D.h
      ok = moveMesh(x.e, D.at(R[0] * D.w, D.y + R[1] * D.h, -0.66), x.o.height) && ok
    }
    if (ok) D.mode = mode
  }
  const app = APPS[PAGE_APP[D.page] || D.page] || APPS.system
  const goal = navGoal(p), lit = goal && goal.hl && Math.floor(nowMs() / 1000) % 2 === 0 ? goal.hl : null     /* チュートリアルで押すボタンは1秒ごとに点滅する */
  for (const x of D.ui) {
    const slot = x.k === "row" ? x.i : home && x.k === "next" ? 7 : -1, q = slot >= 0 ? D.items[D.off + slot] : null, on = q && D.off + x.i === D.sel, R = x.rect
    let c = UI_COLOR.nav, show = !!R, a = "", b = "", i = null
    if (slot >= 0) {
      show = !!q
      if (q) {
        a = q.t; b = q.s || ""; i = q.i || null
        if (home) { const A = APPS[q.go[0]]; i = A[0]; c = q.off ? UI_COLOR.off : on ? A[1].map((v) => Math.min(255, v + 40)) : A[1] }
        else c = q.c ? (on ? q.c.map((v) => Math.min(255, v + 36)) : q.c) : q.off ? UI_COLOR.off : on ? UI_COLOR.sel : q.hot ? UI_COLOR.hot : UI_COLOR.idle
      }
    } else if (x.k === "back") { const up = D.stack.length && !busyNow; a = up ? T("戻る", "Back") : T("席を立つ", "Leave"); i = up ? "arrow-left" : "door-open" }
    else if (x.k === "next") { show = show && D.more; a = show ? T("次のページ ", "Next page ") + (D.off / 7 + 1) + "/" + pages : ""; i = "arrow-right" }
    else { show = show && !busyNow; c = UI_COLOR.close; i = show ? "xmark" : null }
    if (lit && (typeof lit === "string" ? lit === x.k : q && !q.off && lit(q))) c = UI_COLOR.lit
    const key = show + c.join()
    if (key !== x.key && did("updateMeshEntity", x.e, "Box", Object.assign({}, x.o, { emissiveColor: c })) && did("setOtherEntitySettings", p.id, x.e, { canSee: show, interactable: show })) x.key = key
    if (!show) { uiPut(p, x.txt, null); continue }
    const prompt = a || T("閉じる", "Close"), W0 = R[2] * UI_W, L = (R[0] - R[2] / 2) * UI_W, cy = R[1] * UI_H, tc = q && q.off ? "#B4BAC6" : WHITE
    if (x.tkey !== prompt && did("setOtherEntitySetting", p.id, x.e, "interactionPrompt", prompt)) x.tkey = prompt
    /* 空白で幅を足して中央に寄せる */
    const mid = (w, n, ...l) => [st(" ".repeat(Math.max(1, Math.round(((w - n) / 2 - 15) / 9.6))), WHITE, 16)].concat(l)
    if (home && q) {
      /* デスクトップのアイコン。正方形の下に名前が付く */
      const w = 0.155 * UI_W, s = Math.min(42, (w - 24) / uiLen(a))
      uiPut(p, x.txt, [mid(w, 150, icon(i, tc, 150), ...(q.b ? [txt(q.b, "#FFE066", Math.min(44, 86 / uiLen(q.b)))] : [])), [st(" ", WHITE, 16)], mid(w, uiLen(a) * s, txt(a, WHITE, s))], R[0] * UI_W - w / 2 + 15, cy + 97)
      continue
    }
    if (mode === "grid" && (q || x.k === "next")) {
      /* 店のカード。上に絵、下に名前と値段 */
      let s = Math.min(38, (W0 - 36) / uiLen(a)), N = [a]     /* 1行に入るなら少し小さくしてでも1行にする */
      if (s < 28) { s = 36; N = uiWrap(a, (W0 - 36) / s) }
      while (N.length > 2 && s > 24) { s -= 2; N = uiWrap(a, (W0 - 36) / s) }
      const S = b ? b.split(/ {2,}/).slice(0, 2) : []
      uiPut(p, x.txt, [mid(W0, 170, icon(i || app[0], tc, 170)), ...N.slice(0, 2).map((l) => mid(W0, uiLen(l) * s, txt(l, tc, s))), ...S.map((l) => { const n = Math.min(30, (W0 - 36) / uiLen(l)); return mid(W0, uiLen(l) * n, txt(l, q.hot ? "#9DFFB0" : "#FFE9A8", n)) })], L + 15, cy + R[3] * UI_H / 2 - 18)
      continue
    }
    /* 1行に入らない時は、補足を2行目に回す */
    const f = (a, n, max) => Math.min(max, (W0 - 50 - (i ? n + 16 : 0)) / Math.max(1, uiLen(a))), b1 = b.replace(/ {2,}/g, " "), one = " " + a + (b ? "  " + b1 : ""), s = f(one, 52, 48)
    if (x.k === "close") uiPut(p, x.txt, [[icon(i, WHITE, 54)]], L + W0 / 2 - 27, cy + 49)
    else if (!b || (s >= 34 && one.length < 32)) uiPut(p, x.txt, [(i ? [icon(i, tc, 52)] : []).concat(txt((i ? " " : "") + uiCut(a, 30), tc, b ? s : f(" " + a, 52, 48)), b ? txt("  " + b1, "#C9DBFF", Math.min(s, 38)) : [])], L + 22, cy + 48)
    else { const n = uiCut((i ? " " : "") + a, 31), u = uiCut("  " + b, 32); uiPut(p, x.txt, [(i ? [icon(i, tc, 40)] : []).concat(txt(n, tc, f(n, 40, 38))), [txt(u, "#C9DBFF", Math.min(28, (W0 - 50) / uiLen(u)))]], L + 22, cy + 76) }
  }
  /* タイトルバーとタスクバー */
  const bc = app[1].map((v) => Math.round(v * 0.62))
  if (!home && D.bar !== bc.join() && did("updateMeshEntity", D.fix.bar.e, "Box", Object.assign({}, D.fix.bar.o, { emissiveColor: bc })) && did("updateMeshEntity", D.fix.win.e, "Box", Object.assign({}, D.fix.win.o, { emissiveColor: app[2] }))) D.bar = bc.join()
  uiPut(p, D.fix.title, home ? null : [[icon(busyNow ? "video" : app[0], WHITE, 52), txt(" " + uiCut(g.title, 30), WHITE, 48)]], -0.365 * UI_W, 0.44 * UI_H + 47)
  const m = Math.floor(nowMs() / 60000) + (p.lang === "jp" ? 540 : 0), hm = Math.floor(m / 60) % 24 + ":" + String(m % 60).padStart(2, "0") + (p.lang === "jp" ? "" : " UTC")
  const tray = (J ? [txt((J.up ? T("アップロード ", "Upload ") : T("書き出し ", "Render ")) + Math.floor(jobPct(J, nowMs())) + "%  ", "#7CFC8A", 36)] : []).concat(icon("user-group", "#9FE0FF", 40), txt(" " + fmt(p, p.subs - hidden(p, "subs")) + " ", WHITE, 36), icon("coins", "#FFD700", 40), txt(" " + fmt(p, p.coins - hidden(p, "coins")) + " ", WHITE, 36), txt(hm, WHITE, 40))
  uiPut(p, D.fix.tray, [tray], 0.485 * UI_W - tray.reduce((n, a) => n + parseFloat(a.style.fontSize) * (a.icon ? 1 : uiLen(a.str)), 0), -0.455 * UI_H + 44)
  /* 説明の文章 */
  const q = D.items[D.sel], L = [], B = UI_BODY[mode], max = B[2]
  if (home) L.push([g.title, "#8FD0FF"])
  /* チュートリアル中は説明を先に出し、いつもの内容は文字が小さくならない行数まで続ける */
  const tip = goal && goal.tip && goal.tip.length ? [[T("[説明]", "[Guide]"), "#FFD700"]].concat(goal.tip.map((l) => [tp(p, l), "#FFF3C4"])) : [], top = L.length
  for (const l of tip.concat(g.body || [])) if (l !== "") {
    const a = Array.isArray(l), R = uiWrap(a ? l[0] : l, max)
    if (tip.length && L.length - top + R.length > 16) break
    for (const y of R) L.push([y, a ? l[1] : "#EEF3FF"])
  }
  if (tip.length) { if (/^\[/.test(L[L.length - 1][0])) L.pop() }     /* 中身が入らなかった見出しは出さない */
  else if (q) for (const y of uiWrap(T("[選択中] ", "[Selected] ") + q.t, max)) L.push([y, "#7FC4FF"])
  const size = Math.min(B[3], Math.floor(B[4] / L.length) - 30)
  uiPut(p, D.text, L.map((l) => {
    const bar = /^(\|*)(\.*) (?=\d)/.exec(l[0])     /* 棒グラフの行は、棒だけ色を付ける */
    return bar ? [txt(bar[1], "#4AA3FF", size), txt(bar[2] + " ", "#5F6B84", size), txt(l[0].slice(bar[0].length), "#EEF3FF", size)].filter((a) => a.str) : [txt(l[0], l[1], size)]
  }), B[0] * UI_W, B[1] * UI_H, home ? "rgba(12, 18, 36, 0.8)" : app === APPS.edit ? "rgba(0, 0, 0, 0.6)" : null)
}
/* 文字の位置と大きさを変えた時、開いている画面にもすぐ反映する */
function deskRetext(p) { const D = p.desk; if (D) { for (const q of [D.text, D.fix.title, D.fix.tray].concat(D.ui.map((x) => x.txt))) q.key = null; deskShow(p) } }
function deskGo(p, page, arg) { const D = p.desk; if (!D) return; D.stack.push([D.page, D.arg, D.sel, D.off]); D.page = page; D.arg = arg; D.sel = D.off = 0 }
function deskSwap(p, page, arg) { const D = p.desk; if (!D) return; D.page = page; D.arg = arg; D.sel = D.off = 0 }
function deskHome(p) { const D = p.desk; if (!D) return; D.stack = []; D.page = "home"; D.arg = null; D.sel = D.off = 0; D.dirty = true }
function deskBack(p) {
  const D = p.desk, q = D.stack.pop()
  if (!q || p.live) return closeDesk(p)
  D.page = q[0]; D.arg = q[1]; D.sel = q[2]; D.off = q[3]
}
function deskPick(p, i) {
  const D = p.desk, q = D.items[i]
  if (!q) return
  D.sel = i
  sound(p, q.off ? "beep" : "uiClick", 0.5, q.off ? 0.6 : 1)
  if (q.off) { if (Array.isArray(q.off)) say(p, q.off[0], q.off[1], "#FFB347") }
  else if (q.go) deskGo(p, q.go[0], q.go[1])
  else if (q.run) q.run()
}
/* b = 押したボタン: row / back / next / up / down / ok / exit */
function deskInput(p, b, i) {
  const D = p.desk
  if (!D || p.qte || nowMs() < p.clickLock) return
  if (b === "next" && D.per === 8) { b = "row"; i = 7 }
  /* 画面の表示は最大1秒古いので、押した瞬間に最新へ直す。並びが変わって別の物を指していたら実行しない */
  const at = b === "row" ? D.off + i : D.sel, was = D.items[at] && D.items[at].t
  deskShow(p)
  if ((b === "row" || b === "ok") && (!D.items[at] || D.items[at].t !== was)) return
  const n = D.items.length
  if (b === "row") deskPick(p, D.off + i)
  else if (b === "ok") deskPick(p, D.sel)
  else if (b === "exit") return closeDesk(p)
  else if (b === "back") { if (p.edit || (p.run && p.run.k === "home")) return; sound(p, "uiClick", 0.5, 0.8); deskBack(p) }
  else if (b === "close") { if (busy(p)) return; sound(p, "uiClick", 0.5, 0.8); deskHome(p) }
  else if (b === "next") { sound(p, "uiClick", 0.5); if (D.more) { D.off = D.off + 7 < n ? D.off + 7 : 0; D.sel = D.off } else deskHome(p) }
  else if ((b === "up" || b === "down") && n) { D.sel = (D.sel + (b === "up" ? n - 1 : 1)) % n; D.off = Math.floor(D.sel / D.per) * D.per }
  if (p.desk) deskShow(p)
  tutShow(p)
}
/* 席を離れた・PCを動かした・PCを強化した時の後始末と、1秒ごとの表示更新 */
function tickDesk(p, n) {
  const D = p.desk, it = pcItem(p), a = call("getPosition", p.id)
  if (!it || it.u !== D.u || it.v !== D.v || p.room !== D.r) return closeDesk(p)
  if (it.lv !== D.lv) { const q = [D.page, D.arg, D.stack]; closeDesk(p); openDesk(p); if (p.desk) { p.desk.page = q[0]; p.desk.arg = q[1]; p.desk.stack = q[2]; deskShow(p) } return }
  const m = mid(roomRel(D.r, D.u, 0, D.v))
  if (a && Math.hypot(a[0] - m[0], a[2] - m[2]) > 6.2) return closeDesk(p)
  if (a && Math.hypot(a[0] - D.seat[0], a[2] - D.seat[1]) > 0.9 && !p.qte) return closeDesk(p)     /* 歩き出したら席を立つ */
  if (D.dirty || n % 20 === 0) deskShow(p)
}

/* ---- 画面の各ページ。{ title, body: [行 または [行, 色]], items: [{ t 名前, s 補足, go: [ページ, 引数] または run, off 押せない理由, hot 強調, i アイコン, b ホームで出す件数 }] } ---- */
const PAGES = {
  home: (p, T) => {
    const now = nowMs(), g = trendAt(now), n = matList(p).reduce((a, m) => a + matRow(p, m[0], m[2])[m[1]], 0), h = GAMES[hotGame(now) - 1], J = p.job, F = p.misc.flame
    return {
      title: T("マイチャンネル", "My channel"),
      body: [T("登録者 ", "Subs ") + fmt(p, p.subs - hidden(p, "subs")), T("コイン ", "Coins ") + comma(p.coins - hidden(p, "coins")), T("総再生 ", "Total views ") + fmt(p, p.totalViews - hidden(p, "views")), T("素材 ", "Footage ") + n + T("個", ""),
        [T("トレンド ", "Trend ") + gName(p, g) + " x2.0", GENRES[g].color], [T("話題のゲーム ", "Hot game ") + tp(p, [h.jp, h.en]), "#6EC6FF"],
        J ? [(J.up ? T("アップロード中 ", "Uploading ") : T("書き出し中 ", "Rendering ")) + Math.floor(jobPct(J, now)) + "%", "#7CFC8A"] : "", F ? [T("炎上中。メールから謝罪動画を投稿", "Backlash. Post an apology from Mail"), "#FF6666"] : ""],
      items: [
        { t: T("動画編集", "Video editor"), b: n ? String(n) : "", go: ["edit"] },
        { t: T("動画と分析", "Analytics"), go: ["videos", 0] },
        { t: T("ゲーム", "Games"), go: ["games"] },
        { t: T("おうち撮影", "Home studio"), go: ["studio"] },
        { t: T("ライブ配信", "Live stream"), go: ["live"], off: p.subs >= CFG.liveMinSubs ? null : ["登録者 1万人 で解放されます", "Unlocks at 10,000 subscribers"] },
        { t: T("受信メール", "Mail"), b: F ? T("重要", "Urgent") : p.misc.spon ? T("新着", "New") : "", go: ["mail"] },
        { t: T("PCの管理", "System"), go: ["system"] },
        { t: T("やりこみ", "Goals"), b: p.gd.bank ? T("報酬", "Gift") : "", go: ["goals"] }
      ]
    }
  },
  work: (p, T) => {
    if (p.edit) return { title: T("動画編集中", "Editing"), body: [gName(p, p.edit.g) + " [" + RARES[p.edit.r].n + "]", T("カット ", "Cut ") + Math.min(3, p.edit.round + 1) + T("/3  成功 ", "/3  hits ") + p.edit.hits] }
    if (p.live) return { title: "LIVE" + (p.live.x ? "  " + xName(p, GAMING, p.live.x) : ""), body: [T("視聴者 ", "Viewers ") + comma(p.live.view), T("最高 ", "Peak ") + comma(p.live.peak), T("スパチャ ", "Super Chats ") + p.live.chats + "  +" + comma(p.live.money), T("残り ", "Time left ") + Math.max(0, Math.ceil((p.live.end - nowMs()) / 1000)) + "s"] }
    return { title: p.run.g === GAMING ? xName(p, GAMING, p.run.x) : gName(p, p.run.g), body: [T("撮影中 ", "Recording ") + Math.min(3, p.run.i + 1) + "/3", T("成功 ", "Cleared ") + p.run.won] }
  },
  edit: (p, T) => {
    const L = matList(p), J = p.job, now = nowMs()
    return {
      title: T("動画編集: 素材を選ぶ", "Editor: pick footage"),
      body: [L.length ? T("右から素材を選んでください", "Pick footage on the right") : T("素材がありません。街のロケ地か「おうち撮影」「ゲーム」で撮影しましょう", "No footage. Film in town, or use Home studio or Games"), T("編集の成功判定 ", "Edit zone ") + cut(zoneSize(p) * 100, 1) + "%", T("機材の再生数効果 +", "Gear views +") + cut(gear(p).view * 100, 1) + "%",
        J ? [(J.up ? T("前の動画をアップロード中 ", "Uploading the last video ") : T("前の動画を書き出し中 ", "Rendering the last video ")) + Math.floor(jobPct(J, now)) + "%", "#7CFC8A"] : ""],
      items: L.map((m) => ({ i: GENRES[m[0]].icon, t: "[" + RARES[m[1]].n + "] " + (m[2] ? xName(p, m[0], m[2]) : gName(p, m[0])), s: (m[2] ? gName(p, m[0]) + "  " : "") + "x" + matRow(p, m[0], m[2])[m[1]] + (m[0] === trendAt(now) ? T("  トレンド", "  Trending") : ""), go: ["style", m] }))
    }
  },
  style: (p, T, m) => {
    const H = homeFx(p, m[0], m[2], nowMs()), th = THUMBS[p.misc.th], go = (k) => () => { deskHome(p); startEdit(p, k, m) }, c = p.misc.collab, s = p.misc.spon
    return {
      title: "[" + RARES[m[1]].n + "] " + (m[2] ? xName(p, m[0], m[2]) : gName(p, m[0])),
      body: [H.ep ? T("今回は第", "Episode ") + H.ep + T("話 / 全", " of ") + GAMES[m[2] - 1].eps + T("話", "") : "", GENRES[m[0]].home || m[2] ? T("内容の倍率 x", "Content bonus x") + cut(H.m, 2) : "", m[0] === trendAt(nowMs()) ? [T("トレンド x2.0", "Trending x2.0"), "#FFD700"] : "", s && s.g === m[0] ? [T("企業案件の対象 +", "Sponsor bonus +") + comma(s.r), "#7CFC8A"] : "", c ? [T("コラボ +50%", "Collab +50%"), "#FF9BD2"] : "",
        T("サムネイル: ", "Thumbnail: ") + T(th[0], th[1]), T(th[2], th[3])],
      items: [{ i: "mobile-screen-button", t: T("ショート動画を作る", "Make a Short"), s: T("登録者が伸びやすい", "Better for subs"), run: go("short"), hot: true }, { i: "film", t: T("長尺動画を作る", "Make a long video"), s: T("収益が高い", "Better income"), run: go("long"), hot: true }]
        .concat(THUMBS.map((x, i) => ({ i: "image", t: T("サムネ: ", "Thumb: ") + T(x[0], x[1]), s: i === p.misc.th ? T("選択中", "Selected") : "", run: () => { p.misc.th = i; mark(p, "misc") } })))
    }
  },
  videos: (p, T, sort) => {
    const S = [["新しい順", "Newest", "n"], ["視聴回数順", "Most views", "v"], ["収益順", "Most income", "co"], ["登録者順", "Most subs", "sb"]], q = S[sort || 0], L = p.vids.slice().sort((a, b) => b[q[2]] - a[q[2]] || b.n - a.n), sum = (k) => p.vids.reduce((a, v) => a + v[k], 0)
    return {
      title: T("動画と分析", "Videos and analytics"),
      body: [T("動画 ", "Videos ") + comma(p.videos) + T("本  総再生 ", "  Total views ") + comma(p.totalViews), T("[直近", "[Last ") + p.vids.length + T("本の合計]", " videos]"), T("高評価 ", "Likes ") + comma(sum("l")) + T("  低評価 ", "  Dislikes ") + comma(sum("d")), T("コメント ", "Comments ") + comma(sum("c")), T("収益 +", "Income +") + comma(sum("co"))],
      items: [{ i: "ranking-star", t: T("チャンネル全体の分析", "Channel analytics"), go: ["channel"] }, { t: T("並び順: ", "Sort: ") + T(q[0], q[1]), run: () => deskSwap(p, "videos", ((sort || 0) + 1) % S.length) }]
        .concat(L.map((v) => ({ i: GENRES[v.g].icon, t: "#" + v.n + " " + vTitle(p, v), s: T("視聴 ", "Views ") + fmt(p, v.v), hot: !!(v.f & FLAG.viral), go: ["video", { n: v.n, k: 0 }] })))
    }
  },
  channel: (p, T) => ({ title: T("チャンネル全体の分析", "Channel analytics"), body: analytics(p).split("\n").flatMap((l) => l.split("  ")).concat([[T("[機材の効果]", "[Gear effects]"), "#FFD700"]], statsText(p).split("\n")), items: [] }),
  /* 動画1本。右のボタンで分析の種類を切り替える */
  video: (p, T, a) => {
    const v = p.vids.find((x) => x.n === a.n)
    if (!v) return { title: T("動画が見つかりません", "Video not found"), items: [] }
    return { title: "#" + v.n + " " + vTitle(p, v), body: [[tp(p, VTABS[a.k][0]), "#FFD700"]].concat(VTABS[a.k][1](p, v, vStat(v), T)), items: VTABS.map((x, i) => ({ i: ["circle-info", "globe", "video", "user-group", "comment-dots", "coins", "trophy"][i], t: tp(p, x[0]), s: i === a.k ? T("表示中", "Showing") : "", run: () => { p.desk.arg = { n: a.n, k: i } } })) }
  },
  games: (p, T) => {
    const now = nowMs(), hot = hotGame(now), sale = saleGame(now)
    return {
      title: T("ゲームストアとライブラリ", "Game store and library"),
      body: [T("購入したゲームを実況できます", "Buy a game, then record it"), T("コイン ", "Coins ") + comma(p.coins), [T("話題 x1.5: ", "Hot x1.5: ") + xName(p, GAMING, hot), "#FFD700"], [T("30%引き: ", "30% off: ") + xName(p, GAMING, sale), "#7CFC8A"], T("入れ替わりまで ", "Changes in ") + clock(CFG.trendMs * 2 - (now % (CFG.trendMs * 2)))],
      items: GAMES.map((G, i) => ({ i: COVERS[i][0], c: COVERS[i][1], t: tp(p, [G.jp, G.en]), s: (p.games[i + 1] ? T("所持", "Owned") : comma(gamePrice(i + 1, now)) + T(" コイン", " coins")) + (i + 1 === hot ? T("  話題", "  Hot") : "") + (i + 1 === sale && !p.games[i + 1] ? T("  セール", "  Sale") : ""), hot: !!p.games[i + 1], go: ["game", i + 1] }))
    }
  },
  game: (p, T, x) => {
    const G = GAMES[x - 1], own = p.games[x], now = nowMs(), H = homeFx(p, GAMING, x, now), no = own ? homeBlock(p, GAMING, x) : null, price = gamePrice(x, now), lv = pcItem(p) ? pcItem(p).lv : 0
    return {
      title: tp(p, [G.jp, G.en]),
      body: [T("ジャンル: ", "Type: ") + tp(p, G.type), T("必要なPC: Lv", "Needs PC Lv") + G.pc + T("（今は Lv", " (yours is Lv") + lv + T("）", ")"), T("人気 x", "Popularity x") + G.pop + T("  難しさ ", "  Difficulty ") + "|".repeat(1 + Math.round(G.d * 4)) + ".".repeat(4 - Math.round(G.d * 4)),
        G.eps ? T("物語: ", "Story: ") + (own ? own[1] : 0) + "/" + G.eps + T("話", " episodes") + (own && own[1] >= G.eps ? T("（クリア済み）", " (cleared)") : "") : T("何度でも遊べる作品", "Endless game"), own ? T("投稿した動画 ", "Videos posted ") + own[0] + T("本", "") : "",
        T("次の動画の倍率 x", "Next video bonus x") + cut(H.m, 2), H.hot ? [T("今話題のゲームです", "Everyone is watching this now"), "#FFD700"] : "", fatigue(p, GAMING, x) < 0.8 ? [T("視聴者が飽き気味です", "Viewers are getting tired of it"), "#FFB347"] : ""],
      items: own ? [{ i: "video", t: T("実況プレイを撮影", "Record a playthrough"), s: G.eps && own[1] < G.eps ? T("第", "Episode ") + (own[1] + 1) + T("話", "") : "", run: () => startHome(p, GAMING, x), off: no, hot: !no },
        { i: "globe", t: T("このゲームを配信", "Stream this game"), s: p.subs < CFG.liveMinSubs ? T("登録者 1万人 で解放", "Unlocks at 10,000 subs") : "", run: () => startLive(p, x), off: no || (p.subs < CFG.liveMinSubs ? ["登録者 1万人 で解放されます", "Unlocks at 10,000 subscribers"] : null) }]
        : [{ i: "cart-shopping", t: T("購入する", "Buy"), s: comma(price) + T(" コイン", " coins"), run: () => buyGame(p, x), hot: true, off: p.coins < price ? ["コインが足りません（必要: " + comma(price) + "）", "Not enough coins (need " + comma(price) + ")"] : null }]
    }
  },
  studio: (p, T) => ({
    title: T("おうち撮影", "Home studio"),
    body: [T("自分の部屋で素材を撮影します", "Film without leaving your room"), T("3段のミニゲームに成功するほど高レア", "Clear more of the 3 steps for rarer footage"), T("同じジャンルが続くと少しずつ飽きられます", "Repeating a genre slowly bores viewers")],
    items: [TALK, SONG, REVIEW, ART].map((g) => { const no = homeBlock(p, g, 1); return { i: GENRES[g].icon, c: [1, 3, 5].map((k) => Math.round(parseInt(GENRES[g].color.slice(k, k + 2), 16) * 0.55)), t: gName(p, g), s: no ? (g === SONG ? T("マイクが必要", "Needs a microphone") : T("ソフトが必要", "Needs software")) : T("再生数 x", "Views x") + cut(fatigue(p, g, 0), 2), go: ["shoot", g] } })
  }),
  shoot: (p, T, g) => {
    const no = homeBlock(p, g, 1), hard = (d) => T("難しさ ", "Difficulty ") + "|".repeat(1 + Math.round(d * 4)) + ".".repeat(4 - Math.round(d * 4))
    const items = g === TALK ? TOPICS.map((x, i) => ({ t: tp(p, x), run: () => startHome(p, g, i + 1) }))
      : g === REVIEW ? PRODUCTS.map((x, i) => ({ t: tp(p, [x.jp, x.en]), s: comma(x.price) + T(" コイン  再生 x", " coins  views x") + x.pop + (x.floor ? "  " + RARES[x.floor].n + T("以上確定", " or better") : ""), run: () => startHome(p, g, i + 1), off: p.coins < x.price ? ["コインが足りません", "Not enough coins"] : null }))
      : (g === SONG ? SONGS : ARTS).map((x, i) => ({ t: tp(p, [x.jp, x.en]), s: hard(x.d) + (x.lucky ? T("  全成功でSR以上", "  All clear: SR or better") : ""), run: () => startHome(p, g, i + 1), off: no }))
    if (g === ART && !p.misc.art) items.unshift({ t: T("お絵描きソフトを購入", "Buy drawing software"), s: comma(ART_PRICE) + T(" コイン（1回だけ）", " coins (one time)"), hot: true, run: () => { if (spend(p, ART_PRICE)) { p.misc.art = 1; mark(p, "misc"); sound(p, "cashRegister"); say(p, "お絵描きソフトを購入しました", "Drawing software installed", "#7CFC8A") } } })
    for (const x of items) x.i = GENRES[g].icon
    return { title: gName(p, g), body: [no ? [tp(p, no), "#FFB347"] : T("右から選ぶと撮影が始まります", "Pick one to start recording"), g === REVIEW ? T("商品は1回の撮影で使い切ります", "Each product is used up by one recording") : "", g === trendAt(nowMs()) ? [T("トレンド x2.0", "Trending x2.0"), "#FFD700"] : ""].concat(HOME_STEPS[g].map((x, i) => (i + 1) + ". " + tp(p, [x[1], x[2]]))), items }
  },
  live: (p, T) => {
    const cd = (p.cd.live || 0) - nowMs()
    return {
      title: T("ライブ配信", "Live stream"), body: [CFG.liveSeconds + T("秒間の生配信。スパチャが飛んできます", " seconds of live streaming with Super Chats"), T("話題のゲームほど人が集まります", "Hot games draw more viewers"), cd > 0 ? [T("次の配信まで ", "Next stream in ") + clock(cd), "#FFB347"] : ""],
      items: [{ i: "comment-dots", c: [36, 104, 176], t: T("雑談配信", "Just chatting"), run: () => startLive(p, 0) }].concat(Object.keys(p.games).map(Number).map((x) => ({ i: COVERS[x - 1][0], c: COVERS[x - 1][1], t: xName(p, GAMING, x), s: T("視聴者 x", "Viewers x") + cut(homeFx(p, GAMING, x, nowMs()).m, 2), run: () => startLive(p, x), off: homeBlock(p, GAMING, x) })))
    }
  },
  mail: (p, T) => {
    const s = p.misc.spon, F = p.misc.flame, items = []
    if (F) items.push({ i: "exclamation-triangle", t: T("謝罪動画を投稿", "Post an apology video"), s: T("登録者 +", "Subs +") + comma(F.lost), hot: true, run: () => apologize(p) })
    if (s) items.push({ i: "film", t: T("この案件の動画を作る", "Make this video"), go: ["edit"] }, { i: "xmark", t: T("案件を断る", "Decline the deal"), run: () => declineSpon(p) })
    return { title: T("受信メール", "Mail"), body: [F ? [T("炎上しています。登録者 -", "Backlash. Subs -") + comma(F.lost), "#FF6666"] : "", s ? [T("差出人: ", "From: ") + tp(p, SPONSORS[s.c]), "#7CFC8A"] : T("新しい企業案件はありません", "No sponsor deals right now"), s ? T("依頼: 「", "Request: a ") + gName(p, s.g) + T("」の動画", " video") : "", s ? T("報酬 +", "Reward +") + comma(s.r) + T(" コイン", " coins") : "", s ? T("期限 ", "Expires in ") + clock(s.exp - nowMs()) : ""], items }
  },
  system: (p, T) => {
    const m = p.misc.pc, cap = partCap(p), it = p.items.find((i) => i.t === "pc"), eff = { cpu: (v) => T("書き出し時間 ", "Render time ") + Math.round(v * 100) + "%", gpu: (v) => T("再生数 +", "Views +") + Math.round(v * 100) + "%", ram: (v) => T("編集判定 +", "Edit zone +") + cut(v * 100, 1) + "%", ssd: (v) => T("起動 ", "Startup ") + v + T("秒", "s") }
    const cost = PC_PRICE[it.lv + 1], poor = (n) => (p.coins < n ? ["コインが足りません（必要: " + comma(n) + "）", "Not enough coins (need " + comma(n) + ")"] : null)
    return {
      title: T("PCの管理  Lv", "System  Lv") + it.lv, body: taskInfo(p).split("\n").concat(Object.keys(PARTS).map((k) => tp(p, [PARTS[k].jp, PARTS[k].en]) + " Lv" + m[k] + "  " + eff[k](PARTS[k].v[m[k] - 1]))),
      items: [{ i: "desktop", t: it.lv < 5 ? T("PC本体を Lv", "Upgrade PC to Lv") + (it.lv + 1) + T(" に強化", "") : T("PC本体は最大", "PC is at max"), s: it.lv < 5 ? comma(cost) + T(" コイン", " coins") : "", off: it.lv < 5 ? poor(cost) : ["PCは最大レベルです", "Your PC is at max level"], run: () => buyItem(p, "pc") }]
        .concat(Object.keys(PARTS).map((k) => { const lv = m[k], full = lv >= 5, lock = !full && lv >= cap; return { i: "gear", t: tp(p, [PARTS[k].jp, PARTS[k].en]) + (full ? T(" 最大", " MAX") : " Lv" + (lv + 1)), s: full ? "" : lock ? T("PC本体 Lv", "Needs PC Lv") + lv + T(" が必要", "") : comma(PART_PRICE[lv + 1]) + T(" コイン  ", " coins  ") + eff[k](PARTS[k].v[lv]), off: full ? ["このパーツは最大です", "This part is at max level"] : lock ? ["PC本体のLvを上げると取り付けられます", "Upgrade the PC itself first"] : poor(PART_PRICE[lv + 1]), run: () => buyPart(p, k) } }),
          [{ i: "power-off", t: T("シャットダウン", "Shut down"), run: () => pcOff(p) }])
    }
  },
  goals: (p, T) => {
    const G = p.gd, now = nowMs(); rollGoals(p, now)
    const left = (a) => a.filter((x) => x < 0).length, next = RANKS.find((r) => r[0] > featCount(p)), no = starBlock(p)
    return {
      title: T("やりこみ", "Goals"),
      body: [[T("称号: ", "Rank: ") + rankName(p), "#FFD700"], next ? T("次の称号まで 実績 ", "Next rank in ") + (next[0] - featCount(p)) + T("個", " achievements") : T("最高の称号です", "This is the top rank"), T("連続プレイ ", "Days in a row ") + G.streak + T("日", ""), "",
        [T("[今ついている効果]", "[Your bonuses]"), "#8FD0FF"], T("実績 ", "Achievements ") + featCount(p) + T("個: 再生数 +", ": views +") + cut(featCount(p) * 0.5, 1) + "%", T("殿堂入り ", "Hall of Fame ") + G.star + T("回: 再生数 +", ": views +") + G.star * 25 + "%", T("熟練度と図鑑は、ジャンルごとに効きます", "Mastery and collection work per genre")],
      items: [{ i: "gift", t: T("報酬を受け取る", "Collect rewards"), s: G.bank ? "+" + comma(G.bank) + T(" コイン", " coins") : T("今はありません", "Nothing yet"), hot: G.bank > 0, off: G.bank ? null : ["受け取れる報酬はありません", "There is nothing to collect"], run: () => claimGoals(p) },
        { i: "calendar", t: T("ミッション", "Missions"), s: T("今日 ", "Today ") + left(G.dp) + "/3  " + T("今週 ", "Week ") + left(G.wp) + "/2", go: ["missions"] },
        { i: "trophy", t: T("実績", "Achievements"), s: featCount(p) + "/" + FEATS.reduce((n, f) => n + f.t.length, 0), go: ["feats"] },
        { i: "layer-group", t: T("素材の図鑑", "Collection"), s: colCount(p) + "/48", go: ["album"] },
        { i: "gauge-high", t: T("ジャンル熟練度", "Genre mastery"), s: T("合計 Lv", "Total Lv") + PLAY.reduce((n, g) => n + mastery(p, g), 0), go: ["mastery"] },
        { i: "crown", t: T("殿堂入り", "Hall of Fame"), s: no ? G.star + "/" + STAR_MAX : T("挑戦できます", "Ready"), hot: !no, go: ["hall"] }]
    }
  },
  missions: (p, T) => {
    const G = p.gd, now = nowMs(); rollGoals(p, now)
    const day = dailyOf(G.day), week = weeklyOf(G.week), H = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 1440 ? Math.floor(m / 1440) + T("日", "d ") + Math.floor(m % 1440 / 60) + T("時間", "h") : Math.floor(m / 60) + T("時間", "h ") + (m % 60) + T("分", "m") }
    const row = (m, x, k, w) => ({ i: x < 0 ? "check" : w ? "calendar" : "flag", t: tp(p, [m.jp, m.en]), s: x < 0 ? T("達成", "Done") : x + "/" + m.n + "  +" + comma(goalCoins(p, k)), hot: x < 0, run: () => {} }), end = (d) => d * 86400000 - 9 * 3600000 - now
    return {
      title: T("ミッション", "Missions"),
      body: [[T("[デイリー]", "[Daily]"), "#FFD700"], T("上の3つ。全部達成でボーナス", "The top 3. Bonus for clearing all"), T("更新まで ", "Resets in ") + H(end(G.day + 1)), "", [T("[ウィークリー]", "[Weekly]"), "#6EC6FF"], T("下の2つ。報酬は5倍", "The last 2. Rewards are 5 times bigger"), T("更新まで ", "Resets in ") + H(end((G.week + 1) * 7 - 3)), "", T("達成すると自動で報酬がたまります", "Rewards are saved up for you automatically")],
      items: day.map((m, i) => row(m, G.dp[i], 1)).concat(week.map((m, i) => row(m, G.wp[i], 5, true)))
    }
  },
  feats: (p, T) => ({
    title: T("実績", "Achievements"),
    body: [T("達成 ", "Unlocked ") + featCount(p) + "/" + FEATS.reduce((n, f) => n + f.t.length, 0), [T("称号: ", "Rank: ") + rankName(p), "#FFD700"], T("1個ごとに再生数 +0.5% とコイン", "Each one gives +0.5% views and coins"), ""].concat(RANKS.map((r) => [r[0] + T("個  ", "  ") + T(r[1], r[2]), featCount(p) >= r[0] ? "#7CFC8A" : "#8A93A8"])),
    items: FEATS.map((f, i) => { const k = p.gd.tier[i], end = k >= f.t.length; return { i: f.i, t: tp(p, [f.jp, f.en]) + "  " + k + "/" + f.t.length, s: end ? T("すべて達成", "All done") : fmt(p, f.v(p)) + " / " + fmt(p, f.t[k]) + "  +" + comma(FEAT_COINS[k]), hot: end, run: () => {} } })
  }),
  album: (p, T) => ({
    title: T("素材の図鑑", "Collection"),
    body: [T("集めたマス ", "Cells ") + colCount(p) + "/48", T("4つのレア度をそろえると、そのジャンルの再生数 +5% と報酬", "Collect all 4 rarities of a genre for +5% views and a reward"), ""].concat(PLAY.map((g) => [RARES.map((r, i) => (p.gd.col[g] & (1 << i) ? r.n : "--")).join(" ") + "  " + gName(p, g), p.gd.col[g] === 15 ? "#FFD700" : p.gd.col[g] ? "#EEF3FF" : "#8A93A8"])),
    items: PLAY.map((g) => ({ i: GENRES[g].icon, t: gName(p, g), s: p.gd.col[g] === 15 ? T("コンプリート", "Complete") : RARES.filter((_, i) => !(p.gd.col[g] & (1 << i))).map((r) => r.n).join(" ") + T(" が未登録", " missing"), hot: p.gd.col[g] === 15, run: () => {} }))
  }),
  mastery: (p, T) => ({
    title: T("ジャンル熟練度", "Genre mastery"),
    body: [T("投稿すると、そのジャンルの経験値がたまります（編集の成功が多いほど多い）", "Posting earns XP for that genre. More edit hits give more"), "", T("1Lvごとに 再生数 +3%", "Each Lv: views +3%"), T("撮影でレア度が1つ上がる確率 +2%", "and +2% chance of rarer footage"), T("最大 Lv10", "Max Lv10")],
    items: PLAY.map((g) => { const lv = mastery(p, g), xp = p.gd.xp[g]; return { i: GENRES[g].icon, t: gName(p, g) + "  Lv" + lv, s: lv >= 10 ? T("最大", "MAX") : T("次まで ", "Next in ") + (4 * (lv + 1) * (lv + 1) - xp) + "  +" + lv * 3 + "%", hot: lv >= 10, run: () => {} } })
  }),
  hall: (p, T, sure) => {
    const no = starBlock(p), n = p.gd.star
    return {
      title: T("殿堂入り", "Hall of Fame"),
      body: [[T("今 ", "Now ") + n + "/" + STAR_MAX + T("回  再生数 +", "  views +") + n * 25 + "%", "#FFD700"], T("登録者100万人で、チャンネルを殿堂入りさせて最初から挑戦できます。1回ごとに再生数がずっと +25%", "At 1,000,000 subs you can retire this channel and start fresh. Each time gives +25% views forever"), "",
        [T("[最初に戻る物]", "[What resets]"), "#FF8888"], T("登録者、コイン、機材と家具、PCとパーツのLv", "Subs, coins, gear, furniture, PC and part levels"), [T("[残る物]", "[What you keep]"), "#7CFC8A"], T("盾、ゲーム、素材、動画、総再生数、実績、図鑑、熟練度", "Awards, games, footage, videos, total views, achievements, collection, mastery")],
      items: [sure ? { i: "crown", t: T("本当に殿堂入りする", "Yes, start fresh"), s: T("元には戻せません", "This cannot be undone"), hot: true, off: no, run: () => enterHall(p) } : { i: "crown", t: T("殿堂入りする", "Enter the Hall"), s: no ? tp(p, no) : T("次の画面で確認します", "You will be asked again"), hot: !no, off: no, go: ["hall", 1] }]
    }
  }
}
function buyGame(p, x) {
  const G = GAMES[x - 1]
  if (p.games[x]) return
  if (!spend(p, gamePrice(x, nowMs()))) return
  p.games[x] = [0, 0]
  mark(p, "games")
  sound(p, "cashRegister")
  say(p, "「" + G.jp + "」を購入しました。「実況プレイを撮影」で始められます", "Bought " + G.en + ". Choose Record a playthrough to start", "#7CFC8A")
}

/* ============================ やりこみ（ミッション・実績・図鑑・熟練度・殿堂入り） ============================ */
/* p.gd に入れて DB の goals に保存する。
   n = 累計の回数 / col = ジャンルごとに撮ったレア度(ビット) / xp = ジャンルごとの経験値 / tier = 実績の達成段階 / best = 登録者の最高 / star = 殿堂入りの回数
   bank = 未受取の報酬 / day, dp = 今日とその進み / week, wp = 今週とその進み / streak = 連続で遊んだ日数。進みが目標に届いた分は -1 にする */
const DAILY = [
  { e: "film", n: 5, jp: "素材を5個撮影する", en: "Film 5 clips" }, { e: "town", n: 3, jp: "街のロケ地で3個撮影する", en: "Film 3 clips in town" }, { e: "home", n: 3, jp: "おうちで3個撮影する", en: "Film 3 clips at home" },
  { e: "post", n: 3, jp: "動画を3本投稿する", en: "Post 3 videos" }, { e: "short", n: 2, jp: "ショート動画を2本投稿する", en: "Post 2 Shorts" }, { e: "long", n: 2, jp: "長尺動画を2本投稿する", en: "Post 2 long videos" },
  { e: "hit", n: 6, jp: "編集を合計6回成功させる", en: "Hit the edit zone 6 times" }, { e: "best", n: 1, jp: "クオリティSの動画を投稿する", en: "Post a quality S video" }, { e: "trend", n: 1, jp: "トレンドの動画を投稿する", en: "Post a trending video" }, { e: "rare", n: 2, jp: "SR以上の素材を2個撮影する", en: "Film 2 clips of SR or better" }
]
const WEEKLY = [
  { e: "post", n: 20, jp: "動画を20本投稿する", en: "Post 20 videos" }, { e: "film", n: 30, jp: "素材を30個撮影する", en: "Film 30 clips" }, { e: "best", n: 8, jp: "クオリティSを8本投稿する", en: "Post 8 quality S videos" },
  { e: "trend", n: 6, jp: "トレンドの動画を6本投稿する", en: "Post 6 trending videos" }, { e: "rare", n: 12, jp: "SR以上の素材を12個撮影する", en: "Film 12 clips of SR or better" }, { e: "viral", n: 3, jp: "動画を3本バズらせる", en: "Go viral 3 times" }
]
/* 実績。t = 段階ごとの目標 */
const FEATS = [
  { i: "film", jp: "投稿した動画", en: "Videos posted", t: [1, 10, 50, 200, 1000], v: (p) => p.videos },
  { i: "user-group", jp: "登録者の最高記録", en: "Best subscriber count", t: [1000, 10000, 100000, 1000000, 10000000], v: (p) => Math.max(p.gd.best, p.subs) },
  { i: "play", jp: "総再生数", en: "Total views", t: [10000, 1000000, 100000000, 1000000000], v: (p) => p.totalViews },
  { i: "camera-alt", jp: "撮影した素材", en: "Clips filmed", t: [10, 50, 200, 1000], v: (p) => p.gd.n.film || 0 },
  { i: "gem", jp: "SSR素材の撮影", en: "SSR clips filmed", t: [1, 10, 50, 200], v: (p) => p.gd.n.ssr || 0 },
  { i: "scissors", jp: "クオリティSの動画", en: "Quality S videos", t: [1, 10, 50, 200], v: (p) => p.gd.n.best || 0 },
  { i: "fire", jp: "バズった動画", en: "Viral videos", t: [1, 5, 20, 100], v: (p) => p.gd.n.viral || 0 },
  { i: "flag", jp: "トレンドに乗った動画", en: "Trending videos", t: [3, 20, 100], v: (p) => p.gd.n.trend || 0 },
  { i: "video", jp: "ライブ配信", en: "Live streams", t: [1, 10, 50], v: (p) => p.gd.n.live || 0 },
  { i: "coins", jp: "もらったスパチャ", en: "Super Chats received", t: [10, 100, 1000], v: (p) => p.gd.n.chat || 0 },
  { i: "comment-dots", jp: "企業案件の達成", en: "Sponsor deals done", t: [1, 10, 50], v: (p) => p.gd.n.spon || 0 },
  { i: "user-group", jp: "コラボ動画", en: "Collab videos", t: [1, 10, 50], v: (p) => p.gd.n.collab || 0 },
  { i: "gamepad", jp: "持っているゲーム", en: "Games owned", t: [3, 6, 10], v: (p) => Object.keys(p.games).length },
  { i: "layer-group", jp: "図鑑のマス", en: "Collection cells", t: [10, 25, 48], v: (p) => colCount(p) },
  { i: "gauge-high", jp: "熟練度の合計Lv", en: "Total mastery level", t: [5, 30, 120], v: (p) => PLAY.reduce((n, g) => n + mastery(p, g), 0) },
  { i: "check", jp: "達成したミッション", en: "Missions done", t: [5, 30, 150], v: (p) => p.gd.n.mission || 0 },
  { i: "crown", jp: "殿堂入り", en: "Hall of Fame entries", t: [1, 3, 10], v: (p) => p.gd.star }
]
const FEAT_COINS = [200, 1500, 10000, 60000, 300000]
/* 称号。実績の段階を合計いくつ達成したかで決まる */
const RANKS = [[0, "新人", "Newcomer"], [3, "駆け出し", "Rookie"], [8, "注目の新星", "Rising star"], [15, "人気者", "Popular"], [24, "実力派", "Pro"], [34, "カリスマ", "Icon"], [45, "伝説", "Legend"], [58, "神", "Mythic"]]
const STAR_SUBS = 1000000, STAR_MAX = 10
const newGoals = () => ({ n: {}, col: GENRES.map(() => 0), xp: GENRES.map(() => 0), tier: FEATS.map(() => 0), best: 0, star: 0, bank: 0, day: 0, dp: [0, 0, 0], week: 0, wp: [0, 0], streak: 0 })
/* 保存データを読む。まだ無い人は、これまでの動画と素材から引き継ぐ */
function readGoals(p, s) {
  const G = newGoals(), o = parse(s, null), whole = (v, max) => clamp(Math.floor(num(v, 0)), 0, max || 1e15), row = (k, max) => { if (Array.isArray(o[k])) G[k] = G[k].map((_, i) => whole(o[k][i], max)) }
  if (o && typeof o === "object") {
    for (const k in o.n || {}) G.n[k] = whole(o.n[k])
    row("col", 15); row("xp"); G.tier = G.tier.map((_, i) => whole((o.tier || [])[i], FEATS[i].t.length))
    for (const k of ["best", "bank", "day", "week", "streak"]) G[k] = whole(o[k])
    G.star = whole(o.star, STAR_MAX)
    for (const k of ["dp", "wp"]) if (Array.isArray(o[k])) G[k] = G[k].map((_, i) => Math.max(-1, Math.floor(num(o[k][i], 0))))
    return G
  }
  const add = (k, n) => { G.n[k] = (G.n[k] || 0) + n }
  for (const v of p.vids) if (v.g !== APOLOGY && GENRES[v.g]) {
    G.col[v.g] |= 1 << v.r; G.xp[v.g] += 1 + v.q
    if (v.q === 3) add("best", 1)
    for (const [k, f] of [["viral", FLAG.viral], ["trend", FLAG.trend], ["spon", FLAG.sponsor], ["collab", FLAG.collab]]) if (v.f & f) add(k, 1)
  }
  for (const g of PLAY) for (let r = 0; r < 4; r++) if (p.mats[g][r] || xList(g).some((_, i) => matRow(p, g, i + 1)[r])) G.col[g] |= 1 << r
  if (p.videos) add("film", p.videos)
  G.best = p.subs
  return G
}
const colCount = (p) => PLAY.reduce((n, g) => n + [0, 1, 2, 3].filter((r) => p.gd.col[g] & (1 << r)).length, 0)
/* 熟練度。Lv n に必要な経験値は 4 x n x n。投稿1本で 1 + 編集の成功数 */
const mastery = (p, g) => Math.min(10, Math.floor(Math.sqrt(p.gd.xp[g] / 4)))
const featCount = (p) => p.gd.tier.reduce((a, b) => a + b, 0)
const rankOf = (p) => { const n = featCount(p); return RANKS.filter((r) => r[0] <= n).pop() }
const rankName = (p) => { const r = rankOf(p); return t(p.id, r[1], r[2]) }
/* やりこみで付く再生数の倍率 */
const goalMul = (p, g) => (1 + featCount(p) * 0.005) * (1 + mastery(p, g) * 0.03) * (p.gd.col[g] === 15 ? 1.05 : 1) * (1 + p.gd.star * 0.25)
/* 日付は日本時間の0時、週は月曜の0時に変わる。内容は日付だけで決まるので全員同じ */
const dayOf = (ms) => Math.floor((ms + 9 * 3600000) / 86400000), weekOf = (d) => Math.floor((d + 3) / 7)
function drawGoals(list, n, seed) { const a = list.slice(), out = []; for (let i = 0; i < n; i++) out.push(a.splice(hash(seed * 31 + i * 7 + 11) % a.length, 1)[0]); return out }
const dailyOf = (day) => drawGoals(DAILY, 3, day), weeklyOf = (week) => drawGoals(WEEKLY, 2, week + 5000)
const goalCoins = (p, k) => Math.round((100 + 2.2 * Math.pow(Math.max(p.gd.best, p.subs), 0.64)) * k / 10) * 10
function bank(p, n) { p.gd.bank += n; mark(p, "goals"); deskDirty(p) }
/* 日付が変わったら進みを戻す。続けて遊んだ日数でボーナス */
function rollGoals(p, now) {
  const G = p.gd, d = dayOf(now), w = weekOf(d)
  if (G.day !== d) {
    const back = G.day > 0
    G.streak = G.day === d - 1 ? Math.min(999, G.streak + 1) : 1
    G.day = d; G.dp = [0, 0, 0]
    mark(p, "goals")
    if (back) { const c = goalCoins(p, 0.5 * Math.min(7, G.streak)); bank(p, c); say(p, "[ログインボーナス] " + G.streak + "日連続。報酬 +" + comma(c) + " を PCの「やりこみ」で受け取れます", "[Daily bonus] Day " + G.streak + " in a row. Collect +" + comma(c) + " in Goals on your PC", "#FFD700") }
  }
  if (G.week !== w) { G.week = w; G.wp = [0, 0]; mark(p, "goals") }
}
/* 出来事を数える。e = 種類、n = 回数 */
function count(p, e, n) {
  const G = p.gd, k = n === undefined ? 1 : n
  if (!k) return
  rollGoals(p, nowMs())
  G.n[e] = (G.n[e] || 0) + k
  const step = (list, row, mul, jp, en) => list.forEach((m, i) => {
    if (m.e !== e || row[i] < 0) return
    row[i] += k
    if (row[i] < m.n) return
    row[i] = -1; G.n.mission = (G.n.mission || 0) + 1
    const c = goalCoins(p, mul), all = row.every((x) => x < 0) ? goalCoins(p, mul) : 0
    bank(p, c + all)
    say(p, "[" + jp + "ミッション達成] " + m.jp + "。報酬 +" + comma(c) + (all ? "、全達成ボーナス +" + comma(all) : ""), "[" + en + " mission done] " + m.en + ". Reward +" + comma(c) + (all ? ", all clear bonus +" + comma(all) : ""), "#7CFC8A")
    laterFor(p, 700, () => sound(p, "levelup", 0.5))
  })
  step(dailyOf(G.day), G.dp, 1, "デイリー", "Daily"); step(weeklyOf(G.week), G.wp, 5, "ウィークリー", "Weekly")
  mark(p, "goals")
}
/* 撮影した時。図鑑を埋める */
function countFilm(p, g, r, x) {
  count(p, "film"); count(p, GENRES[g].home || x ? "home" : "town")
  if (r >= 2) count(p, "rare")
  if (r === 3) count(p, "ssr")
  if (p.gd.col[g] & (1 << r)) return
  p.gd.col[g] |= 1 << r
  mark(p, "goals")
  say(p, "[図鑑] " + GENRES[g].jp + " の " + RARES[r].n + " を登録しました（" + colCount(p) + "/48）", "[Collection] Added " + GENRES[g].en + " " + RARES[r].n + " (" + colCount(p) + "/48)", "#9FE0FF")
  if (p.gd.col[g] === 15) { const c = goalCoins(p, 3); bank(p, c); say(p, "[図鑑] " + GENRES[g].jp + " がそろいました。このジャンルの再生数 +5%、報酬 +" + comma(c), "[Collection] " + GENRES[g].en + " complete. +5% views for this genre, reward +" + comma(c), "#FFD700") }
}
/* 投稿した時 */
function countVideo(p, v, hits) {
  if (v.g === APOLOGY) return
  const lv = mastery(p, v.g)
  p.gd.xp[v.g] += 1 + hits
  count(p, "post"); count(p, v.s === 0 ? "short" : "long"); count(p, "hit", hits)
  if (hits === 3) count(p, "best")
  for (const [k, f] of [["viral", FLAG.viral], ["trend", FLAG.trend], ["spon", FLAG.sponsor], ["collab", FLAG.collab]]) if (v.f & f) count(p, k)
  const up = mastery(p, v.g)
  if (up > lv) say(p, "[熟練度] " + GENRES[v.g].jp + " が Lv" + up + " になりました。再生数 +" + up * 3 + "%、レア度が上がる確率 " + up * 2 + "%", "[Mastery] " + GENRES[v.g].en + " reached Lv" + up + ". Views +" + up * 3 + "%, " + up * 2 + "% chance of rarer footage", "#C58BFF")
}
/* 実績の確認。1秒ごと。数字の演出中は先に結果が分かってしまうので待つ */
function checkFeats(p) {
  const G = p.gd, was = rankOf(p), got = []
  if (p.subs > G.best) { G.best = p.subs; mark(p, "goals") }
  let sum = 0
  FEATS.forEach((f, i) => { const v = f.v(p); while (G.tier[i] < f.t.length && v >= f.t[G.tier[i]]) { sum += FEAT_COINS[G.tier[i]]; got.push([f, f.t[G.tier[i]]]); G.tier[i]++ } })
  if (!got.length) return
  bank(p, sum)
  if (got.length > 3) say(p, "[実績] " + got.length + " 個をまとめて達成しました。報酬 +" + comma(sum), "[Achievement] Unlocked " + got.length + " at once. Reward +" + comma(sum), "#FFD700")
  else for (const [f, n] of got) say(p, "[実績達成] " + f.jp + " " + fmt(p, n) + "。再生数 +0.5%", "[Achievement] " + f.en + " " + fmt(p, n) + ". Views +0.5%", "#FFD700")
  sound(p, "exp_levelup", 0.6)
  const r = rankOf(p)
  if (r !== was) { big(p, "称号「" + r[1] + "」", "RANK: " + r[2].toUpperCase(), "#FFD700", 3000); say(p, "称号が「" + r[1] + "」になりました", "Your new rank is " + r[2], "#FFD700") }
}
function claimGoals(p) {
  const n = p.gd.bank
  if (!n) return
  p.gd.bank = 0
  mark(p, "goals")
  earn(p, n); flush(p)
  sound(p, "cashRegister")
  say(p, "報酬 +" + comma(n) + " コインを受け取りました", "Collected " + comma(n) + " coins", "#FFD700")
  dirtyShop(p, "gear", "furn")
}
/* 殿堂入りできない理由 */
function starBlock(p) {
  if (p.gd.star >= STAR_MAX) return ["殿堂入りは最大の " + STAR_MAX + " 回です", "You reached the maximum of " + STAR_MAX]
  if (p.subs < STAR_SUBS) return ["登録者 100万人 が必要です", "You need 1,000,000 subscribers"]
  if (busy(p) || p.job || p.rev || p.run) return ["編集・投稿・撮影が終わってから選んでください", "Finish editing, posting and filming first"]
  return null
}
/* 殿堂入り。登録者・コイン・機材とPCを最初に戻し、代わりに再生数の倍率を永久に上げる */
function enterHall(p) {
  const no = starBlock(p)
  if (no) return say(p, no[0], no[1], "#FFB347")
  const pc = p.items.find((i) => i.t === "pc")
  p.gd.best = Math.max(p.gd.best, p.subs); p.gd.star++
  p.subs = 0; p.coins = CFG.startCoins
  p.items = [{ t: "pc", lv: 1, u: pc.u, v: pc.v }]
  p.misc.pc = { cpu: 1, gpu: 1, ram: 1, ssd: 1 }
  p.misc.flame = p.misc.spon = null
  mark(p, "goals", "subs", "coins", "items", "misc"); flush(p); syncCoins(p)
  if (p.room >= 0) renderRoom(p.room)
  dirtyShop(p, "gear", "furn", "place")
  deskHome(p)
  big(p, "殿堂入り " + p.gd.star + "回目", "HALL OF FAME x" + p.gd.star, "#FFD700", 5000)
  sound(p, "crowdCheer", 0.9)
  sayAll(p.name + " のチャンネルが殿堂入りしました（" + p.gd.star + "回目）。新しい挑戦が始まります", p.name + "'s channel entered the Hall of Fame (x" + p.gd.star + ") and starts fresh", "#FFD700")
  say(p, "これからずっと再生数 +" + p.gd.star * 25 + "%", "Views +" + p.gd.star * 25 + "% from now on", "#7CFC8A")
}

/* ============================ 動画の編集と投稿 ============================ */
function matList(p) {
  const a = []
  for (let r = 3; r >= 0; r--) for (const g of PLAY) {
    if (p.mats[g][r] > 0) a.push([g, r, 0])
    xList(g).forEach((_, i) => { if (matRow(p, g, i + 1)[r] > 0) a.push([g, r, i + 1]) })
  }
  return a
}
const xName = (p, g, x) => (x && xList(g)[x - 1] ? tp(p, [xList(g)[x - 1].jp, xList(g)[x - 1].en]) : "")
function pcItem(p) { return p.items.find((i) => i.t === "pc" && i.u != null) }
function atPc(p) {
  const pc = pcItem(p)
  if (!pc) { say(p, "PCが配置されていません。「配置」で部屋に置いてください", "Your PC is not placed. Use Place to set it up", "#FF8888"); return false }
  if (p.room >= 0 && inRoom(p, p.room)) return true
  say(p, "自分の部屋の中でPCを操作してください (!home)", "Use the PC inside your own room (!home)", "#FFB347")
  return false
}
function zoneSize(p) { return clamp(0.14 + gear(p).zone, 0.14, 0.45) }
function startEdit(p, style, sel) {
  if (!atPc(p) || busy(p)) return
  if (p.job) return say(p, "前の動画を" + (p.job.up ? "アップロード" : "書き出し") + "中です（残り " + Math.max(0, Math.ceil((p.job.t0 + p.job.render + p.job.upload - nowMs()) / 1000)) + "秒）", "The last video is still " + (p.job.up ? "uploading" : "rendering") + " (" + Math.max(0, Math.ceil((p.job.t0 + p.job.render + p.job.upload - nowMs()) / 1000)) + "s)", "#FFB347")
  if (p.run) cancelRun(p, true)
  endReveal(p)
  const list = matList(p)
  if (!list.length) return say(p, "素材がありません。街のロケ地で撮影しましょう", "No footage. Go film at a spot in town", "#FFB347")
  const m = sel || list[0]
  if (matRow(p, m[0], m[2])[m[1]] < 1) return say(p, "その素材はもうありません。選び直してください", "That footage is gone. Please pick again", "#FFB347")
  giveMat(p, m[0], m[1], m[2], -1)
  p.edit = { g: m[0], r: m[1], x: m[2], s: style, round: 0, hits: 0 }
  closeShop(p)
  say(p, "編集開始: 中央の枠で止めろ（3回勝負）", "Editing: stop the marker in the center zone (3 rounds)", "#6EC6FF")
  laterFor(p, p.misc.tut === 1 ? 3500 : 500, () => editRound(p))
  tutShow(p)
}
function editRound(p) {
  const e = p.edit
  if (!e) return
  const zone = zoneSize(p) * [1.15, 1, 0.85][e.round]
  const ok = startQte(p, "edit", 20000, "precisionBar", {
    speed: [0.65, 0.85, 1.1][e.round], successZoneSize: Math.min(0.5, zone),
    label: [st(t(p.id, "編集 ", "EDIT ") + (e.round + 1) + "/3   " + t(p.id, "成功 ", "Hits ") + e.hits, "#FFD700")], icon: "", scale: 1, rotation: 0
  })
  if (!ok) {
    giveMat(p, e.g, e.r, e.x, 1); p.edit = null
    say(p, "編集画面を開けませんでした。素材は返却しました", "Could not open the editor. Your footage was returned", "#FF8888")
  }
}
function editResult(p, win) {
  const e = p.edit
  if (!e) return
  e.round++
  if (win) e.hits++
  sound(p, win ? "harp_pling" : "beep", 0.6, win ? 1 + e.hits * 0.15 : 0.6)
  if (p.room >= 0) pcSync(p.room)
  if (e.round < 3) return laterFor(p, 450, () => editRound(p))
  finishEdit(p)
}
function finishEdit(p) {
  const e = p.edit
  p.edit = null
  const Q = QUALS[e.hits]
  big(p, "クオリティ " + Q.n, "QUALITY " + Q.n, Q.color, 1800)
  startJob(p, e)
}
/* 成績を計算し、炎上・案件・コラボの状態を進めてから投稿する */
function commitVideo(p, e) {
  const v = makeVideo(p, e)
  if (v.f & FLAG.flame) p.misc.flame = { lost: v.lost, until: nowMs() + CFG.eco.flameMs }
  if (v.f & FLAG.sponsor) { p.misc.spon = null; p.nextSpon = nowMs() + rnd(60, 120) * 1000 }
  if (v.f & FLAG.collab) p.misc.collab = null
  if (v.g === GAMING && v.gm && p.games[v.gm]) {
    const G = GAMES[v.gm - 1], rec = p.games[v.gm]
    rec[0]++
    if (v.ep) rec[1] = v.ep
    mark(p, "games")
    if (v.ep && v.ep === G.eps) say(p, "「" + G.jp + "」の実況シリーズが完結しました。完結編は再生数 1.5倍", "Your " + G.en + " series is complete. The finale gets x1.5 views", "#FFD700")
  }
  mark(p, "misc"); deskDirty(p)
  publish(p, v)
  countVideo(p, v, e.hits)
}
/* 話題のゲームとセールは10分ごとに交代。時刻だけで決まる */
const gameSlot = (ms) => Math.floor(ms / (CFG.trendMs * 2))
const hotGame = (ms) => 1 + (hash(gameSlot(ms) * 7 + 3) % GAMES.length)
const saleGame = (ms) => 2 + (hash(gameSlot(ms) * 13 + 5) % (GAMES.length - 1))
const gamePrice = (x, ms) => Math.round(GAMES[x - 1].price * (x === saleGame(ms) ? 0.7 : 1))
/* 同じ内容が続くと視聴者が飽きる。直近8本のうち同じ内容の本数で決まる */
function fatigue(p, g, x) { const n = p.vids.slice(-8).filter((v) => v.g === g && (v.gm || 0) === (x || 0)).length; return Math.max(0.6, Math.pow(0.94, n)) }
/* 自宅ジャンルの再生数倍率。ゲームは人気・話題・物語の進みでも変わる */
function homeFx(p, g, x, now) {
  if (g === GAMING && x) {
    const G = GAMES[x - 1], done = (p.games[x] || [0, 0])[1], ep = G.eps && done < G.eps ? done + 1 : 0, hot = x === hotGame(now)
    return { m: G.pop * fatigue(p, g, x) * (hot ? 1.5 : 1) * (!G.eps ? 1 : !ep ? 0.75 : ep === G.eps ? 1.5 : ep === 1 ? 1.1 : 1), ep, hot }
  }
  if (g === REVIEW && x) return { m: PRODUCTS[x - 1].pop * fatigue(p, g, x), ep: 0 }
  return { m: GENRES[g].home ? fatigue(p, g, 0) : 1, ep: 0 }
}
/* 素材レア度 x クオリティ x 機材 x トレンド などから1本の成績を出す（状態は変えない） */
function makeVideo(p, e) {
  const G = gear(p), S = STYLES[e.s], E = CFG.eco, now = nowMs()
  let f = 0
  let v = (E.baseViews + E.reachK * Math.pow(p.subs, E.reachP)) * RARES[e.r].mul * QUALS[e.hits].mul * (1 + G.view) * S.view * rnd(0.8, 1.25)
  const H = homeFx(p, e.g, e.x || 0, now)
  v *= H.m * goalMul(p, e.g)
  if (H.hot) f |= FLAG.hot
  if (e.g === trendAt(now)) { v *= CFG.trendMul; f |= FLAG.trend }
  if (p.misc.collab) { v *= CFG.collabMul; f |= FLAG.collab }
  if (Math.random() < S.viral + G.viral + (p.misc.th === 1 ? 0.02 : 0) + (e.r === 3 ? 0.04 : 0) + (e.hits === 3 ? 0.03 : 0)) { v *= rnd(S.vMin, S.vMax); f |= FLAG.viral }
  const th = p.misc.th
  if (th === 1) f |= FLAG.flashy
  if (th === 2) { v *= 1.25; f |= FLAG.bait }
  const burning = !!p.misc.flame
  if (!burning && p.subs >= E.flameMinSubs && Math.random() < E.flameChance + (e.hits === 0 ? 0.04 : 0) + (th === 2 ? 0.05 : 0)) { v *= 1.6; f |= FLAG.flame }
  v = Math.round(v)
  let sb = v * S.sub * (1 + G.sub), co = E.coinK * S.rpm * Math.pow(v, E.coinP) * (1 + G.rev)
  if (agencyBonus(p)) { sb *= CFG.agencyMul; co *= CFG.agencyMul; f |= FLAG.agency }
  if (burning || f & FLAG.flame) { sb *= 0.6; co *= 0.5 }
  let likes = v * (0.028 + 0.013 * e.hits + 0.004 * e.r) * rnd(0.85, 1.15), dis = likes * rnd(0.01, 0.05) * (e.hits === 0 ? 3 : 1)
  let com = v * (0.004 + 0.002 * e.r) * rnd(0.8, 1.2)
  if (th === 0) likes *= 1.15
  if (th === 1) likes *= 0.9
  if (th === 2) { likes *= 0.85; dis *= 5; sb *= 0.9 }
  let lost = 0
  if (f & FLAG.flame) { likes *= 0.4; dis = likes * rnd(2, 4); com *= 5; lost = Math.ceil(p.subs * rnd(0.05, 0.09)) }
  let sp = 0
  if (p.misc.spon && p.misc.spon.g === e.g) { sp = p.misc.spon.r; co += sp; f |= FLAG.sponsor }
  return {
    n: p.videos + 1, g: e.g, s: STYLE_KEYS.indexOf(e.s), r: e.r, q: e.hits, v, l: Math.round(likes), d: Math.round(dis), c: Math.round(com),
    sb: Math.round(sb) - lost, co: Math.round(co), f, ti: Math.floor(Math.random() * TITLES[e.g].length), ts: Math.floor(now / 1000), lost, gm: e.x || 0, ep: H.ep, sp
  }
}
/* 成績を確定・保存してから、数秒かけて数字が伸びる演出を見せる */
function publish(p, v) {
  endReveal(p)
  const before = p.subs
  p.videos++
  p.totalViews += v.v
  p.subs = Math.max(0, p.subs + v.sb)
  p.vids.push({ n: v.n, g: v.g, s: v.s, r: v.r, q: v.q, v: v.v, l: v.l, d: v.d, c: v.c, sb: v.sb, co: v.co, f: v.f, ti: v.ti, ts: v.ts, gm: v.gm || 0, ep: v.ep || 0, sp: v.sp || 0 })
  while (p.vids.length > CFG.videoKeep) p.vids.shift()
  p.coins += v.co
  mark(p, "videos", "totalViews", "subs", "coins", "vlog")
  p.rev = { v, beat: 0, t0: nowMs(), ms: 6500, subs: p.subs - before, views: v.v, coins: v.co, all: { subs: p.subs - before } }
  syncCoins(p)
  flush(p)
  sound(p, "phoneNotify")
  deskDirty(p)
}
function tickReveal(p, now) {
  const R = p.rev, x = clamp((now - R.t0) / R.ms, 0, 1), k = x * x * (3 - 2 * x), v = R.v
  R.views = Math.round(v.v * (1 - k)); R.coins = Math.round(v.co * (1 - k)); R.subs = Math.round(R.all.subs * (1 - k))
  lower(p, [
    st("#" + v.n + " " + vTitle(p, v) + "\n", "#FFFFFF", 16, "700"),
    st(t(p.id, "再生 ", "Views ") + comma(v.v * k), "#6EC6FF", 22, "700"),
    st("   " + t(p.id, "高評価 ", "Likes ") + comma(v.l * k), "#7CFC8A", 16),
    st("   " + t(p.id, "登録者 ", "Subs ") + (R.all.subs >= 0 ? "+" : "-") + comma(Math.abs(R.all.subs) * k), R.all.subs >= 0 ? "#FFD700" : "#FF6666", 16),
    st("   " + t(p.id, "収益 +", "Coins +") + comma(v.co * k), "#FFB347", 16)
  ], 1200)
  if (x < 1) { if (R.beat++ % 5 === 0) sound(p, "exp_collect", 0.3, 0.8 + x); return syncCoins(p) }
  endReveal(p)
}
function endReveal(p) {
  const R = p.rev
  if (!R) return
  p.rev = null
  const v = R.v
  syncCoins(p)
  p.lowerEnd = nowMs() + 2500
  sound(p, v.f & FLAG.viral ? "crowdCheer" : "exp_levelup", 0.6)
  if (v.f & FLAG.viral) big(p, "バズった", "IT WENT VIRAL", "#FFD700", 3000)
  if (v.f & FLAG.flame) {
    big(p, "炎上", "BACKLASH", "#FF4444", 3500)
    sound(p, "sirenWail", 0.4)
    say(p, "炎上しました。登録者 -" + comma(v.lost) + "、収益が低下中。PCの「受信メール」から謝罪動画を投稿すると回復できます", "Backlash! Subs -" + comma(v.lost) + " and lower income. Post an apology from Mail on your PC to recover", "#FF6666")
  }
  for (const l of videoLines(p, v)) call("sendMessage", p.id, l[0], { color: l[1] })
  checkAwards(p)
  setTut(p, 1, 10); setTut(p, 12, 13)
  dirtyShop(p, "gear", "furn"); deskDirty(p)
}
function checkAwards(p) {
  for (const w of AWARDS) {
    if (p.subs < w.at || p.shields & w.bit) continue
    p.shields |= w.bit
    mark(p, "shields")
    if (p.room >= 0) renderRoom(p.room)
    big(p, w.jp + " 獲得", w.en.toUpperCase(), w.color, 5000)
    sound(p, "crowdCheer", 0.9)
    sayAll(p.name + " が登録者 " + comma(w.at / 10000) + "万人を突破し「" + w.jp + "」を獲得しました", p.name + " passed " + comma(w.at) + " subscribers and earned the " + w.en, w.color)
  }
}

/* ---- 動画ごとの成績 ---- */
function flagText(p, f) {
  const a = []
  if (f & FLAG.trend) a.push(t(p.id, "トレンド x2.0", "Trend x2.0"))
  if (f & FLAG.collab) a.push(t(p.id, "コラボ +50%", "Collab +50%"))
  if (f & FLAG.agency) a.push(t(p.id, "事務所 +15%", "Agency +15%"))
  if (f & FLAG.sponsor) a.push(t(p.id, "企業案件", "Sponsored"))
  if (f & FLAG.viral) a.push(t(p.id, "バズ", "Viral"))
  if (f & FLAG.flame) a.push(t(p.id, "炎上", "Backlash"))
  if (f & FLAG.flashy) a.push(t(p.id, "派手なサムネ", "Flashy thumbnail"))
  if (f & FLAG.hot) a.push(t(p.id, "話題のゲーム x1.5", "Hot game x1.5"))
  if (f & FLAG.bait) a.push(t(p.id, "釣りタイトル", "Clickbait"))
  return a.join(", ")
}
function comments(p, v) {
  const L = v.g === APOLOGY ? COMMENTS.sorry : v.f & FLAG.flame ? COMMENTS.bad : v.q >= 2 ? COMMENTS.good : COMMENTS.mid
  return [L[v.n % L.length], L[(v.n * 3 + 1) % L.length]].filter((c, i, a) => i === 0 || c !== a[0]).map((c) => tp(p, c))
}
const styleText = (p, v) => (v.s === 2 ? gName(p, APOLOGY) : tp(p, [STYLES[STYLE_KEYS[v.s]].jp, STYLES[STYLE_KEYS[v.s]].en]))
function vTitle(p, v) {
  const base = tp(p, TITLES[v.g][v.ti] || TITLES[v.g][0]), n = xName(p, v.g, v.gm), G = v.g === GAMING && v.gm ? GAMES[v.gm - 1] : null
  if (!n) return base
  if (v.ep) return t(p.id, "『" + n + "』", n + " - ") + (v.ep === G.eps ? t(p.id, "完結編", "The Finale") : t(p.id, "実況プレイ #", "Let's Play #") + v.ep)
  return t(p.id, "『" + n + "』", n + " - ") + base
}
/* 1本の動画の細かい分析。保存した成績・品質・サムネ・トレンドから計算し、同じ動画なら何度見ても同じ値になる */
function vStat(v) {
  const S = v.s === 0, U = (k) => (hash(v.n * 131 + v.ts % 9973 + k * 7) % 1000) / 1000, has = (k) => (v.f & k ? 1 : 0), bait = has(FLAG.bait), flashy = has(FLAG.flashy), viral = has(FLAG.viral)
  const o = {}
  o.len = v.s === 2 ? 180 + Math.floor(U(1) * 240) : S ? 20 + Math.floor(U(1) * 38) : 480 + Math.floor(U(1) * 1000)
  o.ctr = +cut(clamp(2.6 + v.q * 0.6 + v.r * 0.7 + flashy * 1.8 + bait * 3.2 + has(FLAG.trend) * 1.2 + viral * 1.4 + U(2) * 1.6, 1.5, 18), 1)
  o.ret = +cut(clamp((S ? [56, 68, 80, 91] : [26, 34, 43, 53])[v.q] + v.r * 1.2 + U(3) * 5 - bait * 7, 12, 97), 1)
  o.avg = Math.max(1, Math.round(o.len * o.ret / 100))
  o.hours = v.v * o.avg / 3600
  /* 流入元。合計が必ず100になるよう、端数は一番大きい所へ */
  const w = S ? [74 + viral * 10, 4, 6, 9, 3, 4 + has(FLAG.flame) * 12] : [34 + has(FLAG.trend) * 10 + flashy * 4, 20 + viral * 14, 13 + (v.g === GAMING || v.g === REVIEW ? 9 : 0), 17, 6, 6 + has(FLAG.flame) * 18 + has(FLAG.collab) * 10]
  const q = w.map((x, i) => x * (0.85 + U(10 + i) * 0.3)), sum = q.reduce((a, b) => a + b, 0)
  o.src = q.map((x) => Math.round(x / sum * 100))
  o.src[o.src.indexOf(Math.max(...o.src))] += 100 - o.src.reduce((a, b) => a + b, 0)
  o.imp = Math.round(v.v * (o.src[0] + o.src[1] + o.src[2] + o.src[3]) / o.ctr)
  o.uniq = Math.round(v.v / (1.06 + (S ? 0.16 : 0.08) + U(4) * 0.1))
  o.fan = Math.round(clamp(46 - viral * 22 - has(FLAG.trend) * 8 - has(FLAG.collab) * 10 + U(5) * 14, 8, 80))          /* 登録者が占める割合 */
  o.back = Math.round(clamp(o.fan * 0.9 + 12 + U(6) * 10, 10, 92))
  const young = v.g === GAMING ? 12 : v.g === 6 || v.g === SONG ? 6 : v.g === 5 || v.g === REVIEW ? -8 : 0
  o.age = [22 + young, 34 + young / 2, 26 - young / 2].map((x, i) => Math.round(x + U(20 + i) * 6 - 3)); o.age.push(100 - o.age[0] - o.age[1] - o.age[2])
  o.dev = S ? [84, 9] : [58, 27]; o.dev = o.dev.map((x, i) => Math.round(x + U(30 + i) * 6 - 3)); o.dev.push(100 - o.dev[0] - o.dev[1])
  o.share = Math.round(v.v * (0.002 + v.r * 0.0012 + viral * 0.006) * (0.8 + U(7) * 0.4)); o.save = Math.round(v.v * (0.0015 + v.q * 0.0012) * (0.8 + U(8) * 0.4))
  /* 維持率の曲線 y = 100/(1+cx)。平均がちょうど平均視聴率になる c を探す */
  let lo = 0.0001, hi = 200
  for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (100 * Math.log(1 + c) / c > o.ret) lo = c; else hi = c }
  o.curve = [0, 0.25, 0.5, 0.75, 1].map((x) => Math.round(100 / (1 + lo * x)))
  o.like = v.l + v.d ? Math.round((v.l / (v.l + v.d)) * 100) : 0
  o.rpm = v.v ? v.co / v.v * 1000 : 0
  return o
}
const mmss = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0")
const pct1 = (a, b) => cut(b ? a / b * 100 : 0, 2) + "%"
const signed = (n) => (n >= 0 ? "+" : "-") + comma(Math.abs(n))
const bar10 = (x) => { const k = clamp(Math.round(x / 10), 0, 10); return "|".repeat(k) + ".".repeat(10 - k) }
/* 動画1本の分析ページ。[見出し, 行を作る関数] */
const VTABS = [
  [["概要", "Overview"], (p, v, o, T) => [T("視聴回数 ", "Views ") + comma(v.v), T("高評価 ", "Likes ") + comma(v.l) + T("  低評価 ", "  Dislikes ") + comma(v.d) + "  (" + o.like + "%)", T("コメント ", "Comments ") + comma(v.c), T("登録者 ", "Subs ") + signed(v.sb), T("収益 +", "Income +") + comma(v.co) + T(" コイン", " coins"),
    T("総再生時間 ", "Watch time ") + comma(o.hours) + T(" 時間", " hours"), T("素材 ", "Footage ") + RARES[v.r].n + T("  品質 ", "  Quality ") + QUALS[v.q].n + "  " + styleText(p, v), flagText(p, v.f) ? T("要因: ", "Factors: ") + flagText(p, v.f) : ""]],
  [["リーチと流入元", "Reach"], (p, v, o, T) => [T("インプレッション ", "Impressions ") + comma(o.imp), T("クリック率 ", "Click rate ") + o.ctr + "%", T("ユニーク視聴者 ", "Unique viewers ") + comma(o.uniq), T("[流入元]", "[Traffic sources]")]
    .concat((v.s === 0 ? [["ショートフィード", "Shorts feed"], ["関連動画", "Suggested"], ["検索", "Search"], ["登録チャンネル", "Subscriptions"], ["チャンネルページ", "Channel page"], ["外部サイト", "External"]] : [["ホーム画面", "Home"], ["関連動画", "Suggested"], ["検索", "Search"], ["登録チャンネル", "Subscriptions"], ["チャンネルページ", "Channel page"], ["外部サイト", "External"]]).map((x, i) => bar10(o.src[i]) + " " + o.src[i] + "%  " + tp(p, x)))],
  [["視聴維持率", "Retention"], (p, v, o, T) => [T("動画の長さ ", "Length ") + mmss(o.len), T("平均視聴時間 ", "Average view ") + mmss(o.avg), T("平均視聴率 ", "Average viewed ") + o.ret + "%", T("[どこまで見られたか]", "[How far people watched]")].concat(o.curve.map((y, i) => bar10(y) + " " + y + "%  " + T("動画の", "at ") + i * 25 + T("%地点", "%")))],
  [["視聴者層", "Audience"], (p, v, o, T) => [T("登録者 ", "Subscribed ") + o.fan + T("%  未登録 ", "%  Not subscribed ") + (100 - o.fan) + "%", T("リピーター ", "Returning ") + o.back + T("%  新規 ", "%  New ") + (100 - o.back) + "%", T("[年齢]", "[Age]")]
    .concat(["13-17", "18-24", "25-34", "35+"].map((a, i) => bar10(o.age[i]) + " " + o.age[i] + "%  " + a), [T("スマホ ", "Phone ") + o.dev[0] + T("%  PC ", "%  PC ") + o.dev[1] + T("%  テレビ ", "%  TV ") + o.dev[2] + "%"])],
  [["視聴者の反応", "Engagement"], (p, v, o, T) => [T("高評価率 ", "Like ratio ") + o.like + "%", T("高評価/視聴 ", "Likes per view ") + pct1(v.l, v.v), T("コメント/視聴 ", "Comments per view ") + pct1(v.c, v.v), T("共有 ", "Shares ") + comma(o.share), T("保存 ", "Saves ") + comma(o.save), T("1000再生で増えた登録者 ", "Subs per 1000 views ") + cut(v.v ? v.sb / v.v * 1000 : 0, 1), T("[コメント欄]", "[Top comments]")].concat(comments(p, v))],
  [["収益", "Income"], (p, v, o, T) => [T("合計 +", "Total +") + comma(v.co) + T(" コイン", " coins"), T("広告 +", "Ads +") + comma(v.co - (v.sp || 0)), T("企業案件 +", "Sponsor +") + comma(v.sp || 0), T("1000再生あたり ", "Per 1000 views ") + cut(o.rpm, 1), T("再生1時間あたり ", "Per watch hour ") + cut(o.hours > 0 ? v.co / o.hours : 0, 1)]],
  [["比較と改善点", "Compare"], (p, v, o, T) => {
    const L = p.vids, rank = 1 + L.filter((x) => x.v > v.v).length, avg = L.reduce((a, x) => a + x.v, 0) / Math.max(1, L.length), same = L.filter((x) => x.g === v.g), sa = same.reduce((a, x) => a + x.v, 0) / Math.max(1, same.length), d = (a, b) => signed(Math.round((a / Math.max(1, b) - 1) * 100)) + "%"
    return [T("直近", "Rank ") + L.length + T("本中 ", " videos: no. ") + rank + T("位", ""), T("全体の平均より ", "Vs average ") + d(v.v, avg), T("同ジャンルの平均より ", "Vs same genre ") + d(v.v, sa), T("[改善点]", "[How to improve]")].concat(advice(p, v, o).map((x) => tp(p, x)))
  }]
]
function advice(p, v, o) {
  const a = []
  if (v.g === APOLOGY) return [["誠実な対応で信頼が戻りました", "An honest reply won back trust"]]
  if (v.q <= 1) a.push(["編集の成功数を増やすと維持率が上がります", "More editing hits raise retention"])
  if (v.r === 0) a.push(["撮影の達成度を上げ、レア素材を狙いましょう", "Film better to get rarer footage"])
  if (o.ctr < 5) a.push(["サムネイルを派手にするとクリック率が上がります", "A flashy thumbnail raises the click rate"])
  if (v.f & FLAG.bait) a.push(["釣りタイトルは低評価と炎上の原因になります", "Clickbait causes dislikes and backlash"])
  if (p.vids.filter((x) => x.g === v.g && (x.gm || 0) === (v.gm || 0) && x.n < v.n && x.n >= v.n - 8).length >= 4) a.push(["同じ内容が続いています。別の企画も混ぜましょう", "Too much of the same. Mix in other videos"])
  if (!(v.f & FLAG.trend)) a.push(["トレンドのジャンルなら再生数が2倍です", "Trending genres get double views"])
  return a.length ? a.slice(0, 3) : [["この調子で続けましょう", "Keep it up"]]
}
function videoLines(p, v) {
  const T = (a, b) => t(p.id, a, b), o = vStat(v)
  const a = [
    ["#" + v.n + " " + vTitle(p, v) + (v.g === APOLOGY ? "" : "  [" + gName(p, v.g) + " / " + styleText(p, v) + " / " + RARES[v.r].n + " / " + T("品質", "Quality ") + QUALS[v.q].n + "]"), "#FFFFFF"],
    [T("視聴回数: ", "Views: ") + comma(v.v) + "   " + T("高評価: ", "Likes: ") + comma(v.l) + "   " + T("低評価: ", "Dislikes: ") + comma(v.d) + "   " + T("高評価率: ", "Like rate: ") + o.like + "%   " + T("コメント: ", "Comments: ") + comma(v.c), "#6EC6FF"],
    [T("インプレッション: ", "Impressions: ") + comma(o.imp) + "   " + T("クリック率: ", "Click rate: ") + o.ctr + "%   " + T("平均視聴: ", "Avg view: ") + mmss(o.avg) + "/" + mmss(o.len) + " (" + o.ret + "%)   " + T("共有: ", "Shares: ") + comma(o.share), "#9FE0FF"],
    [T("登録者: ", "Subs: ") + signed(v.sb) + "   " + T("収益: +", "Income: +") + comma(v.co) + T(" コイン", " coins"), "#FFD700"]
  ]
  const f = flagText(p, v.f)
  if (f) a.push([T("要因: ", "Factors: ") + f, "#C58BFF"])
  a.push([T("コメント欄: ", "Top comments: ") + comments(p, v).map((c) => "「" + c + "」").join(" "), "#BBBBBB"])
  return a
}

/* ============================ 謝罪・ライブ・企業案件 ============================ */
function apologize(p) {
  if (!atPc(p) || busy(p)) return
  const F = p.misc.flame
  if (!F) return say(p, "今は炎上していません", "There is no backlash right now", "#FFB347")
  if (p.rev || p.job) return say(p, "投稿処理が終わるまで待ってください", "Wait until the upload finishes", "#FFB347")
  closeShop(p)
  const bonus = Math.round(F.lost * rnd(0.25, 0.6)), v = Math.round((CFG.eco.baseViews + CFG.eco.reachK * Math.pow(p.subs, CFG.eco.reachP)) * rnd(1.8, 2.8))
  const likes = Math.round(v * rnd(0.03, 0.05))
  p.misc.flame = null
  mark(p, "misc")
  say(p, "謝罪動画を投稿しました。登録者 +" + comma(F.lost) + " 回復、話題性ボーナス +" + comma(bonus), "Apology posted. Recovered " + comma(F.lost) + " subs, plus a buzz bonus of " + comma(bonus), "#7CFC8A")
  publish(p, { n: p.videos + 1, g: APOLOGY, s: 2, r: 0, q: 1, v, l: likes, d: Math.round(likes * rnd(0.2, 0.5)), c: Math.round(v * 0.02), sb: F.lost + bonus, co: Math.round(CFG.eco.coinK * Math.pow(v, CFG.eco.coinP)), f: 0, ti: 0, ts: Math.floor(nowMs() / 1000), lost: 0 })
}
/* x = 配信するゲームの番号。0 なら雑談配信 */
function startLive(p, x) {
  if (!atPc(p) || busy(p)) return
  if (p.subs < CFG.liveMinSubs) return say(p, "ライブ配信は登録者 1万人 で解放されます", "Live streaming unlocks at 10,000 subscribers", "#FFB347")
  const cd = (p.cd.live || 0) - nowMs()
  if (cd > 0) return say(p, "次の配信まで残り " + Math.ceil(cd / 1000) + "秒", "Next stream in " + Math.ceil(cd / 1000) + "s", "#FFB347")
  endReveal(p)
  closeShop(p)
  const base = Math.max(50, Math.round(p.subs * rnd(0.012, 0.03) * (1 + partVal(p, "gpu")) * (x ? homeFx(p, GAMING, x, nowMs()).m : 1)))
  if (p.run) cancelRun(p, true)
  p.live = { end: nowMs() + CFG.liveSeconds * 1000, view: base, peak: base, sum: 0, money: 0, chats: 0, x: x || 0 }
  big(p, "配信開始", "LIVE NOW", "#FF4444", 2000)
  sound(p, "crowdCheer", 0.5)
  for (const id in P) if (P[id] !== p && P[id].loaded) say(P[id], p.name + " がライブ配信を開始しました", p.name + " started a live stream", "#FF8888")
}
function tickLive(p, now) {
  const L = p.live
  if (now >= L.end) return endLive(p)
  L.view = Math.max(10, Math.round(L.view * rnd(0.86, 1.2)))
  L.peak = Math.max(L.peak, L.view); L.sum += L.view
  if (Math.random() < 0.38) {
    const k = pick([1, 1, 1, 2, 2, 5, 10]), c = Math.round(k * (6 + Math.pow(p.subs, 0.52)) * rnd(0.7, 1.3) * (agencyBonus(p) ? CFG.agencyMul : 1)), fan = tp(p, pick(FANS)), msg = tp(p, pick(CHATS))
    const col = k >= 10 ? "#FF4444" : k >= 5 ? "#FFB347" : k >= 2 ? "#FFD700" : "#6EC6FF"
    L.money += c; L.chats++
    earn(p, c)
    call("sendMessage", p.id, "[" + t(p.id, "スパチャ", "Super Chat") + " +" + comma(c) + "] " + fan + ": " + msg, { color: col })
    call("sendFlyingMiddleMessage", p.id, [st(fan + "  +" + comma(c), col, 22, "700")], 60, 1600)
    sound(p, "coinsDrop", 0.7)
  }
  lower(p, [st("LIVE  ", "#FF4444", 20, "700"), st(t(p.id, "視聴者 ", "Viewers ") + comma(L.view), "#FFFFFF", 20, "700"),
            st("   " + t(p.id, "スパチャ +", "Super Chat +") + comma(L.money), "#FFD700", 18), st("   " + Math.ceil((L.end - now) / 1000) + "s", "#CCCCCC", 16)], 1800)
}
function endLive(p) {
  const L = p.live
  p.live = null
  p.cd.live = nowMs() + 90000
  const subs = Math.round(L.peak * 0.06 * (agencyBonus(p) ? CFG.agencyMul : 1)), views = Math.round(L.peak * 2.5)
  p.subs += subs; p.totalViews += views
  mark(p, "subs", "totalViews")
  count(p, "live"); count(p, "chat", L.chats)
  big(p, "配信終了", "STREAM ENDED", "#FFFFFF", 2000)
  say(p, "配信結果: 最高視聴者 " + comma(L.peak) + " / スパチャ " + L.chats + "件 +" + comma(L.money) + " コイン / 登録者 +" + comma(subs),
    "Stream result: peak " + comma(L.peak) + " viewers / " + L.chats + " Super Chats +" + comma(L.money) + " coins / +" + comma(subs) + " subs", "#FFD700")
  checkAwards(p)
  dirtyShop(p, "gear", "furn"); deskDirty(p)
}
function tickSponsor(p, now) {
  const s = p.misc.spon
  if (s) {
    if (now > s.exp) {
      p.misc.spon = null; mark(p, "misc"); deskDirty(p); p.nextSpon = now + rnd(60, 120) * 1000
      say(p, "企業案件の期限が切れました", "The sponsor deal expired", "#BBBBBB")
    }
    return
  }
  if (p.subs < 100 || now < p.nextSpon || p.edit) return
  const g = pick(PLAY), c = Math.floor(Math.random() * SPONSORS.length)
  const r = Math.round((120 + 3.2 * Math.pow(p.subs, 0.66)) * rnd(0.8, 1.4) / 10) * 10
  p.misc.spon = { g, r, c, exp: now + 8 * 60000 }
  mark(p, "misc"); deskDirty(p)
  sound(p, "messageReceive")
  const n = SPONSORS[c]
  say(p, "[企業案件] " + n[0] + ": 「" + GENRES[g].jp + "」の動画を投稿すると追加報酬 +" + comma(r) + " Coins", "[Sponsor] " + n[1] + ": post a " + GENRES[g].en + " video for a bonus of +" + comma(r) + " Coins", "#FFD700")
}

/* ============================ トレンド ============================ */
function hash(n) { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0 }
/* ジャンルの数だけ枠が進むと全ジャンルが1回ずつ回り、同じジャンルは連続しない。時刻だけで決まるので全サーバー共通 */
function trendAt(ms) {
  const n = PLAY.length, slot = Math.floor(ms / CFG.trendMs), b = Math.floor(slot / n)
  const perm = (k) => { const a = PLAY.slice(); let h = hash(k + 11); for (let i = n - 1; i > 0; i--) { const j = h % (i + 1); h = Math.floor(h / (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x } return a }
  const a = perm(b), prev = perm(b - 1)
  if (a[0] === prev[n - 1]) { a[0] = a[1]; a[1] = prev[n - 1] }
  return a[slot - b * n]
}
const trendLeft = (ms) => CFG.trendMs - (ms % CFG.trendMs)
function tickTrend(now) {
  const g = trendAt(now), key = Math.floor(now / CFG.trendMs)
  if (W.trend === key) return
  const first = W.trend < 0
  W.trend = key
  for (const id in P) {
    const p = P[id]
    if (!p.loaded || !p.lang) continue
    if (!first) { big(p, "トレンド: " + GENRES[g].jp + " x2.0", "TREND: " + GENRES[g].en + " x2.0", GENRES[g].color, 4000); sound(p, "trumpetNote1", 0.5) }
    say(p, "[トレンド] 今バズっているジャンルは「" + GENRES[g].jp + "」。再生数 2.0倍", "[Trend] " + GENRES[g].en + " is hot right now. Views x2.0", GENRES[g].color)
    if (key % 2 === 0) { const h = GAMES[hotGame(now) - 1], q = GAMES[saleGame(now) - 1]; say(p, "[ゲーム情報] 話題の作品は「" + h.jp + "」(再生数 1.5倍)。「" + q.jp + "」が30%引き", "[Games] Everyone is watching " + h.en + " (views x1.5). " + q.en + " is 30% off", "#6EC6FF") }
    deskDirty(p)
  }
}

/* ============================ 事務所 ============================ */
/* 事務所データはロビーDBに保存。プレイヤー側にも所属を持たせ、別ロビーでも自動で復元する */
function loadAgencies() {
  const g = (k) => api.getLobbyDbValue(KEY(k))
  const z = parse(g("pctext2"), null)
  if (Array.isArray(z) && isFinite(z[0]) && z[1] > 0) W.pcText = [Number(z[0]), Number(z[1])]
  const i = parse(g("agidx"), { a: [], d: [] })
  AG.idx = Array.isArray(i.a) ? i.a : []
  AG.dead = Array.isArray(i.d) ? i.d : []
  AG.rec = {}
  for (const id of AG.idx) { const r = parse(g("ag_" + id), null); if (r && r.m) AG.rec[id] = r }
  AG.idx = AG.idx.filter((id) => AG.rec[id])
  AG.ok = true
}
function saveAgencies() {
  if (!AG.ok) return
  if (AG.idxDirty) { try { api.setLobbyDbValue(KEY("agidx"), JSON.stringify({ a: AG.idx, d: AG.dead.slice(-30) })); AG.idxDirty = false } catch (e) { logErr("save.agidx", e) } }
  for (const id of [...AG.dirty]) {
    try {
      if (AG.rec[id]) api.setLobbyDbValue(KEY("ag_" + id), JSON.stringify(AG.rec[id]))
      else api.deleteLobbyDbValue(KEY("ag_" + id))
      AG.dirty.delete(id)
    } catch (e) { logErr("save.agency", e) }
  }
}
const agOf = (p) => (p.ag ? AG.rec[p.ag.id] : null)
const agCount = (r) => Object.keys(r.m).length
const agSum = (r) => Object.keys(r.m).reduce((s, k) => s + (r.m[k].s || 0), 0)
const isOwner = (p) => { const r = agOf(p); return !!r && r.o === p.db }
function agencyBonus(p) { const r = agOf(p); return !!r && agCount(r) >= 2 }
function agencyTop() { return AG.idx.map((id) => AG.rec[id]).filter(Boolean).sort((a, b) => agSum(b) - agSum(a)) }
function agRefresh(r) { for (const id in P) if (!r || (P[id].ag && P[id].ag.id === r.id)) dirtyShop(P[id], "agency") }
function agAdd(r, p) {
  p.ag = { id: r.id, n: r.n, o: r.o }
  r.m[p.db] = { n: p.name, s: p.subs }
  if (r.q) delete r.q[p.db]
  r.k = (r.k || []).filter((d) => d !== p.db)
  r.ap = (r.ap || []).filter((d) => d !== p.db)
  AG.dirty.add(r.id)
  mark(p, "agency")
  agRefresh()
}
function agJoinSync(p) {
  if (!AG.ok) return
  if (p.ag) {
    const r = AG.rec[p.ag.id]
    if (AG.dead.includes(p.ag.id) || (r && (r.k || []).includes(p.db))) {
      say(p, "事務所「" + p.ag.n + "」の所属が解除されました", "You are no longer in the agency " + p.ag.n, "#FFB347")
      p.ag = null; mark(p, "agency")
    } else if (r) { if (r.m[p.db] || agCount(r) < CFG.agencyMaxMembers) agAdd(r, p) }
    else {                                   /* 別ロビーで所属した事務所をこのロビーにも作る */
      AG.rec[p.ag.id] = { id: p.ag.id, n: p.ag.n, o: p.ag.o, m: {}, q: {}, k: [], ap: [] }
      AG.idx.push(p.ag.id); AG.idxDirty = true
      agAdd(AG.rec[p.ag.id], p)
    }
  } else {
    const r = AG.idx.map((id) => AG.rec[id]).find((x) => x && (x.ap || []).includes(p.db))
    if (r && agCount(r) < CFG.agencyMaxMembers) { agAdd(r, p); say(p, "事務所「" + r.n + "」への参加が承認されました", "You were accepted into " + r.n, "#7CFC8A") }
  }
  const r = agOf(p)
  if (r && isOwner(p) && Object.keys(r.q || {}).length) say(p, "事務所の参加申請が届いています（ショップの「事務所」で承認）", "You have agency join requests (see Agency in the shop)", "#FFD700")
}
function agReady(p) { if (!AG.ok) say(p, "事務所データを読み込み中です", "Agency data is still loading", "#FFB347"); return AG.ok }
function agCreate(p, raw) {
  if (!agReady(p)) return
  const n = cleanName(raw, 16)
  if (p.ag) return say(p, "すでに事務所に所属しています", "You are already in an agency", "#FFB347")
  if (n.length < 2) return say(p, "事務所名は2〜16文字の文字と数字で入力してください", "Use 2-16 letters or numbers for the name", "#FFB347")
  if (AG.idx.some((id) => AG.rec[id].n.toLowerCase() === n.toLowerCase())) return say(p, "同じ名前の事務所があります", "That name is taken", "#FFB347")
  if (AG.idx.length >= CFG.agencyMax) return say(p, "事務所の数が上限です。既存の事務所に参加してください", "The agency limit is reached. Join an existing one", "#FFB347")
  if (!spend(p, CFG.agencyCost)) return
  const r = { id: Math.floor(nowMs()).toString(36) + Math.floor(Math.random() * 46656).toString(36), n, o: p.db, m: {}, q: {}, k: [], ap: [] }
  AG.rec[r.id] = r; AG.idx.push(r.id); AG.idxDirty = true
  agAdd(r, p)
  sound(p, "trumpetFlare")
  sayAll(p.name + " が事務所「" + n + "」を設立しました", p.name + " founded the agency " + n, "#FFD700")
}
function agInvite(p, q) {
  const r = agOf(p)
  if (!r || !isOwner(p)) return say(p, "招待できるのは事務所の代表だけです", "Only the agency owner can invite", "#FFB347")
  if (!q || q === p) return say(p, "そのプレイヤーは見つかりません", "Player not found", "#FFB347")
  if (q.ag) return say(p, q.name + " はすでに事務所に所属しています", q.name + " is already in an agency", "#FFB347")
  if (agCount(r) >= CFG.agencyMaxMembers) return say(p, "メンバーが上限です", "The agency is full", "#FFB347")
  if (ask(q, "invite", p, { ag: r.id }, "事務所「" + r.n + "」に参加しますか？（招待: " + p.name + "）", "Join the agency " + r.n + "? (invited by " + p.name + ")"))
    say(p, q.name + " を招待しました", "Invited " + q.name, "#7CFC8A")
  else say(p, q.name + " は別の確認に回答中です", q.name + " is answering another request", "#FFB347")
}
function agApply(p, r) {
  if (!agReady(p)) return
  if (p.ag) return say(p, "すでに事務所に所属しています", "You are already in an agency", "#FFB347")
  if (!r) return say(p, "その事務所は見つかりません", "Agency not found", "#FFB347")
  if (agCount(r) >= CFG.agencyMaxMembers) return say(p, "メンバーが上限です", "The agency is full", "#FFB347")
  r.q = r.q || {}
  if (!r.q[p.db] && Object.keys(r.q).length >= 10) return say(p, "申請が混み合っています", "Too many pending requests", "#FFB347")
  r.q[p.db] = p.name
  AG.dirty.add(r.id)
  agRefresh(r)
  say(p, "「" + r.n + "」に参加を申請しました", "Sent a join request to " + r.n, "#7CFC8A")
  const o = Object.values(P).find((x) => x.db === r.o)
  if (o) { ask(o, "apply", p, { ag: r.id }, p.name + " の事務所への参加を承認しますか？", "Accept " + p.name + " into your agency?"); say(o, p.name + " から参加申請が届きました", p.name + " asked to join your agency", "#FFD700") }
}
function agDecide(p, db, yes) {
  const r = agOf(p)
  if (!r || !isOwner(p) || !r.q || !r.q[db]) return
  const name = r.q[db]
  delete r.q[db]
  AG.dirty.add(r.id)
  const q = Object.values(P).find((x) => x.db === db)
  if (!yes) { if (q) say(q, "「" + r.n + "」への申請は見送られました", "Your request to " + r.n + " was declined", "#FFB347") }
  else if (agCount(r) >= CFG.agencyMaxMembers) say(p, "メンバーが上限です", "The agency is full", "#FFB347")
  else if (q && q.ag) say(p, name + " は別の事務所に所属しました", name + " joined another agency", "#FFB347")
  else if (q) { agAdd(r, q); agTell(r, name + " が事務所に加入しました", name + " joined the agency", "#7CFC8A") }
  else { r.ap = (r.ap || []).concat(db).slice(-10); say(p, name + " は次回の参加時に所属します", name + " will join next time they are online", "#7CFC8A") }
  agRefresh(r)
}
function agTell(r, jp, en, c) { for (const id in P) if (P[id].ag && P[id].ag.id === r.id) say(P[id], jp, en, c) }
function agLeave(p) {
  const r = agOf(p)
  if (!r) return say(p, "事務所に所属していません", "You are not in an agency", "#FFB347")
  if (isOwner(p)) return say(p, "代表は脱退できません。解散する場合は !agency disband", "The owner cannot leave. Use !agency disband to close it", "#FFB347")
  agTell(r, p.name + " が事務所を脱退しました", p.name + " left the agency", "#FFB347")
  delete r.m[p.db]; AG.dirty.add(r.id)
  p.ag = null; mark(p, "agency")
  agRefresh()
}
function agKick(p, db) {
  const r = agOf(p)
  if (!r || !isOwner(p) || !r.m[db] || db === p.db) return say(p, "そのメンバーは外せません", "You cannot remove that member", "#FFB347")
  const name = r.m[db].n
  delete r.m[db]
  r.k = (r.k || []).concat(db).slice(-20)
  AG.dirty.add(r.id)
  const q = Object.values(P).find((x) => x.db === db)
  if (q) { q.ag = null; mark(q, "agency"); say(q, "事務所「" + r.n + "」から外されました", "You were removed from " + r.n, "#FF8888") }
  say(p, name + " を外しました", "Removed " + name, "#FFB347")
  agRefresh()
}
function agDisband(p) {
  const r = agOf(p)
  if (!r || !isOwner(p)) return say(p, "解散できるのは代表だけです", "Only the owner can disband the agency", "#FFB347")
  agTell(r, "事務所「" + r.n + "」は解散しました", "The agency " + r.n + " was disbanded", "#FF8888")
  for (const id in P) if (P[id].ag && P[id].ag.id === r.id) { P[id].ag = null; mark(P[id], "agency") }
  delete AG.rec[r.id]
  AG.idx = AG.idx.filter((x) => x !== r.id); AG.dead.push(r.id); AG.idxDirty = true; AG.dirty.add(r.id)
  agRefresh()
}
function agRankLines(p, max) {
  const L = agencyTop().slice(0, max)
  return L.length ? L.map((r, i) => (i + 1) + ". " + r.n + "  " + fmt(p, agSum(r)) + t(p.id, "人", " subs") + "  (" + agCount(r) + t(p.id, "名", " members") + ")") : [t(p.id, "まだ事務所がありません", "No agencies yet")]
}

/* ============================ 承認リクエスト・コラボ ============================ */
function ask(q, kind, from, extra, jp, en) {
  if (q.req && nowMs() < q.req.exp) return false
  const ui = call("addUiRequest", q.id, { type: "standard", title: t(q.id, jp, en) }, 25000)
  q.req = Object.assign({ kind, from: from.id, ui, exp: nowMs() + 25000 }, extra)
  say(q, jp + "  右上のボタン、または !accept / !deny", en + "  Use the top-right buttons, or !accept / !deny", "#FFD700")
  sound(q, "messageReceive")
  return true
}
function answer(p, yes) {
  const R = p.req
  if (!R || nowMs() > R.exp) { p.req = null; return say(p, "回答する確認はありません", "There is nothing to answer", "#FFB347") }
  p.req = null
  if (R.ui !== undefined) call("deleteUiRequest", p.id, R.ui)
  const q = P[R.from]
  if (R.kind === "build") { if (yes) startBuild(p); return }
  if (R.kind === "apply") { const r = AG.rec[R.ag]; if (r && q) agDecide(p, q.db, yes); return }
  if (!q) return say(p, "相手が退出しました", "The other player left", "#FFB347")
  if (!yes) return say(q, p.name + " に断られました", p.name + " declined", "#FFB347")
  if (R.kind === "invite") {
    const r = AG.rec[R.ag]
    if (!r || p.ag || agCount(r) >= CFG.agencyMaxMembers) return say(p, "参加できませんでした", "Could not join", "#FF8888")
    agAdd(r, p)
    return agTell(r, p.name + " が事務所に加入しました", p.name + " joined the agency", "#7CFC8A")
  }
  if (R.kind === "collab") {
    for (const [a, b] of [[p, q], [q, p]]) {
      a.misc.collab = { n: b.name }
      mark(a, "misc"); deskDirty(a); sound(a, "levelup")
      big(a, "コラボ成立", "COLLAB!", "#FF9BD2", 2500)
      say(a, b.name + " とのコラボ成立。次の動画の再生数・登録者数 +50%", "Collab with " + b.name + "! Your next video gets +50% views and subs", "#FF9BD2")
    }
  }
}
function collab(p) {
  if (p.misc.collab) return say(p, "コラボ済みです。次の動画に適用されます", "A collab is ready for your next video", "#FFB347")
  const a = call("getPosition", p.id)
  let best = null, bd = CFG.collabRadius
  if (a) for (const id in P) {
    const q = P[id]
    if (q === p || !q.loaded || !q.lang || q.misc.collab) continue
    const b = call("getPosition", id)
    if (!b) continue
    const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (d <= bd) { bd = d; best = q }
  }
  if (!best) return say(p, "半径5ブロック以内にコラボできる相手がいません", "Nobody to collab with inside 5 blocks", "#FFB347")
  if (ask(best, "collab", p, {}, p.name + " とコラボ撮影しますか？（次の動画 +50%）", "Collab with " + p.name + "? (+50% on your next video)")) say(p, best.name + " にコラボを申し込みました", "Asked " + best.name + " to collab", "#7CFC8A")
  else say(p, best.name + " は別の確認に回答中です", best.name + " is answering another request", "#FFB347")
}

/* ============================ ショップUI ============================ */
const CATS = [
  ["gear", "機材", "Gear", 70], ["furn", "家具", "Furniture", 60],
  ["place", "配置", "Place", 50], ["agency", "事務所", "Agency", 40], ["travel", "移動", "Travel", 30], ["lang", "Language / 言語", "Language / 言語", 20]
]
function dirtyShop(p, ...cats) { for (const c of cats) p.shopDirty.add(c) }
function shopSync(p, cat, list) {
  const had = p.shop[cat] || (p.shop[cat] = {}), keep = {}
  for (const [key, item] of list) {
    keep[key] = true
    const s = JSON.stringify(item)
    if (had[key] === s) continue
    if (did("createShopItemForPlayer", p.id, cat, key, item)) had[key] = s
    else dirtyShop(p, cat)
  }
  for (const key in had) if (!keep[key]) { delete had[key]; call("resetShopItemForPlayer", p.id, cat, key) }
}
function tickShop(p) {
  if (!p.curOk) p.curOk = did("setCurrency", p.id, CUR, { amount: p.coins, icon: "coins", iconColour: "gold", persistent: false })
  if (!p.curOk) return
  const c = p.shopDirty.values().next().value
  if (!c) return
  p.shopDirty.delete(c)
  if (!p.lang && c !== "lang") return
  shopSync(p, c, SHOP[c](p))
  if (p.catLang[c] !== p.lang) {
    const k = CATS.find((x) => x[0] === c)
    if (did("configureShopCategoryForPlayer", p.id, c, { customTitle: p.lang === "en" ? k[2] : k[1], sortPriority: k[3] })) p.catLang[c] = p.lang
    else dirtyShop(p, c)
  }
}
const btn = (image, title, description, button, more) => Object.assign({ image, customTitle: title, description, buyButtonText: button, canBuy: true }, more)
const SHOP = {
  lang: (p) => [
    ["jp", btn("comment-dots", "日本語", "表示を日本語にします", "日本語にする", { isSelected: (p.lang || p.oldLang) === "jp", sortPriority: 2 })],
    ["en", btn("globe", "English", "Show everything in English", "Use English", { isSelected: (p.lang || p.oldLang) === "en", sortPriority: 1 })]
  ],
  gear: (p) => shopItems(p, "gear"),
  furn: (p) => shopItems(p, "furn"),
  place: (p) => p.items.map((it, i) => {
    const T = (a, b) => t(p.id, a, b), opts = freeSlots(p, it).map((s) => slotName(p, s))
    opts.unshift(T("自動で置く", "Auto"), T("今の立ち位置に置く", "Where I stand"))
    if (it.u != null) opts.push(T("収納する", "Put away"))
    const si = SLOTS.findIndex((s) => s[0] === it.u && s[1] === it.v)
    return ["i" + i, btn(ITEMS[it.t].img, itemName(p, it), (it.u == null ? T("収納中（効果なし）", "Stored (no effect)") : T("配置中: ", "Placed: ") + (si >= 0 ? slotName(p, si) : it.u + "," + it.v)) + "\n" + effText(p, it),
      it.u == null ? T("配置する", "Place") : T("移動・収納", "Move / store"), { sortPriority: 100 - i, userInput: { type: "dropdown", dropdownOptions: opts, shouldResetSelectionOnOptionsChange: true } })]
  }),
  agency: (p) => {
    const T = (a, b) => t(p.id, a, b), r = agOf(p), a = []
    if (!r) {
      a.push(["create", btn("users-crown", T("事務所を設立する", "Found an agency"), T("事務所名を入力（2〜16文字）。所属2名以上で登録者・収益 +15%", "Enter a name (2-16 letters). +15% subs and income with 2 or more members"), T("設立", "Found"), { cost: CFG.agencyCost, currency: CUR, sortPriority: 9, userInput: { type: "text", placeholderText: T("事務所名", "Agency name") } })])
      const L = agencyTop().filter((x) => agCount(x) < CFG.agencyMaxMembers).map((x) => x.n)
      if (L.length) a.push(["join", btn("user-plus", T("事務所に参加申請する", "Ask to join an agency"), T("代表が承認すると所属します", "You join when the owner accepts"), T("申請", "Ask"), { sortPriority: 8, userInput: { type: "dropdown", dropdownOptions: L, shouldResetSelectionOnOptionsChange: true } })])
    } else {
      const own = isOwner(p), names = (o) => Object.keys(o || {})
      a.push(["info", btn("user-group", r.n, T("メンバー ", "Members ") + agCount(r) + "/" + CFG.agencyMaxMembers + ": " + names(r.m).map((d) => r.m[d].n + (d === r.o ? T("(代表)", "(owner)") : "") + " " + fmt(p, r.m[d].s)).join(", ") + "\n"
        + (agencyBonus(p) ? T("事務所ボーナス +15% 有効", "Agency bonus +15% active") : T("2名以上で +15% ボーナス", "+15% bonus with 2 or more members")), T("更新", "Refresh"), { sortPriority: 9 })])
      if (own) {
        a.push(["invite", btn("user-plus", T("プレイヤーを招待", "Invite a player"), T("サーバー内のプレイヤーを選択", "Pick a player in this server"), T("招待", "Invite"), { sortPriority: 8, userInput: { type: "player" } })])
        const q = names(r.q)
        if (q.length) {
          const L = q.map((d) => r.q[d])
          a.push(["ok", btn("user-check", T("参加申請を承認", "Accept a request"), L.join(", "), T("承認", "Accept"), { sortPriority: 7, redDot: true, userInput: { type: "dropdown", dropdownOptions: L, shouldResetSelectionOnOptionsChange: true } })])
          a.push(["ng", btn("user-minus", T("参加申請を断る", "Decline a request"), L.join(", "), T("断る", "Decline"), { sortPriority: 6, userInput: { type: "dropdown", dropdownOptions: L, shouldResetSelectionOnOptionsChange: true } })])
        }
        const m = names(r.m).filter((d) => d !== p.db).map((d) => r.m[d].n)
        if (m.length) a.push(["kick", btn("user-slash", T("メンバーを外す", "Remove a member"), T("選んだメンバーの所属を解除", "Remove the selected member"), T("外す", "Remove"), { sortPriority: 5, userInput: { type: "dropdown", dropdownOptions: m, shouldResetSelectionOnOptionsChange: true } })])
      } else a.push(["leave", btn("door-open", T("事務所を脱退", "Leave the agency"), r.n, T("脱退", "Leave"), { sortPriority: 4 })])
    }
    a.push(["rank", btn("trophy", T("事務所ランキング（総登録者数）", "Agency ranking (total subs)"), agRankLines(p, 10).join("\n"), T("更新", "Refresh"), { sortPriority: 1 })])
    return a
  },
  travel: (p) => {
    const T = (a, b) => t(p.id, a, b)
    return [["home", btn("house", T("自分の部屋", "My room"), "!home", T("移動", "Go"), { sortPriority: 9 })], ["town", btn("store", T("街の広場", "Town plaza"), "!town", T("移動", "Go"), { sortPriority: 8 })]].concat(
      SPOTS.map((g, i) => ["g" + g, btn(GENRES[g].icon, (i + 1) + ". " + tp(p, GENRES[g].place), gName(p, g) + "\n" + tp(p, GENRES[g].how), T("移動", "Go"), { sortPriority: 7 - i })]))
  }
}
function shopItems(p, cat) {
  const T = (a, b) => t(p.id, a, b)
  return Object.keys(ITEMS).filter((k) => ITEMS[k].cat === cat).map((k, i) => {
    const d = ITEMS[k], own = p.items.filter((x) => x.t === k).length, pc = k === "pc" ? p.items.find((x) => x.t === "pc") : null, full = pc ? pc.lv >= 5 : own >= d.max, price = priceOf(p, k)
    const title = T(d.jp, d.en) + (pc ? " Lv" + pc.lv + (full ? " (MAX)" : " -> Lv" + (pc.lv + 1)) : "")
    const desc = effText(p, { t: k, lv: 1 }, pc && !full ? pc.lv + 1 : pc ? pc.lv : 1) + "\n" + (pc ? T("購入するとその場で強化されます", "Upgrades instantly") : T("所持 ", "Owned ") + own + "/" + d.max)
    const o = btn(d.img, title, desc, full ? T("上限です", "Max") : T("購入", "Buy"), { sortPriority: 50 - i, canBuy: !full })
    if (!full) { o.cost = price; o.currency = CUR }
    return [k, o]
  })
}
function closeShop(p) { if (p.shopOpen) { call("openShop", p.id, true); p.shopOpen = false } }
function findPlayer(s) {
  if (s == null) return null
  if (P[s]) return P[s]
  const k = String(s).trim().toLowerCase()
  if (!k) return null
  const L = Object.values(P)
  return L.find((p) => p.name.toLowerCase() === k) || L.find((p) => p.name.toLowerCase().startsWith(k)) || null
}
function handleBuy(p, cat, key, input) {
  if (cat === "lang") return setLang(p, key)
  if (!p.loaded || !p.lang) return
  if (cat === "gear" || cat === "furn") { if (ITEMS[key]) buyItem(p, key); return }
  if (cat === "place") {
    const it = p.items[Number(key.slice(1))], s = String(input == null ? "" : input), n = parseInt(s, 10)
    if (!it) return
    if (s === "収納する" || s === "Put away") return storeItem(p, it)
    if (s === "今の立ち位置に置く" || s === "Where I stand") return placeItem(p, it, "here")
    return placeItem(p, it, n >= 1 ? n - 1 : "auto")
  }
  if (cat === "agency") {
    const r = agOf(p), byName = (o) => Object.keys(o || {}).find((d) => (typeof o[d] === "string" ? o[d] : o[d].n) === input), top = agencyTop().filter((x) => agCount(x) < CFG.agencyMaxMembers)
    if (key === "create") return agCreate(p, input)
    if (key === "join") return agApply(p, input ? top.find((x) => x.n === input) : top[0])
    if (key === "invite") return agInvite(p, findPlayer(input))
    if (r && (key === "ok" || key === "ng")) return agDecide(p, input ? byName(r.q) : Object.keys(r.q || {})[0], key === "ok")
    if (r && key === "kick") return agKick(p, byName(r.m))
    if (key === "leave") return agLeave(p)
    return dirtyShop(p, "agency")
  }
  if (cat === "travel") {
    closeShop(p)
    if (key === "home") return goHome(p)
    if (key === "town") return goTown(p)
    return goSpot(p, Number(key.slice(1)))
  }
}

/* ============================ HUD・ランキング ============================ */
/* 次の目標。[登録者数, 起きること] */
const STEPS = [[100, "企業案件", "sponsors"], [1000, "1,000人達成", "1,000 subs"], [10000, "ライブ配信", "live streams"], [100000, "銀の盾", "Silver Award"], [1000000, "金の盾と殿堂入り", "Gold Award"], [10000000, "ダイヤの盾", "Diamond Award"]]
function hud(p, now) {
  const T = (a, b) => t(p.id, a, b), L = [], g = trendAt(now), r = agOf(p), row = (k, v, c) => L.push(st(k + ": " + v + "\n", c || "#FFFFFF", 13))     /* 1行を1つの部品にして、データを小さくする */
  L.push(st("YOUTUBER SIM\n", "#FF4444", 17, "700"))
  row(T("登録者", "Subs"), fmt(p, p.subs - hidden(p, "subs")) + T("人", ""), "#FFD700")
  const shown = p.subs - hidden(p, "subs"), S = STEPS.findIndex((x) => shown < x[0]), to = STEPS[S]
  if (to) { const lo = S ? STEPS[S - 1][0] : 0, k = Math.floor((shown - lo) / (to[0] - lo) * 12); L.push(st("|".repeat(k) + ".".repeat(12 - k) + " " + T("あと" + fmt(p, to[0] - shown) + "人で" + to[1], fmt(p, to[0] - shown) + " to " + to[2]) + "\n", "#7CFC8A", 13)) }
  row(T("コイン", "Coins"), fmt(p, p.coins - hidden(p, "coins")), "#FFB347")
  row(T("事務所", "Agency"), r ? r.n + (agencyBonus(p) ? " +15%" : "") : T("なし", "None"))
  row(T("トレンド", "Trend"), gName(p, g) + " x2.0 (" + clock(trendLeft(now)) + ")", GENRES[g].color)
  const tot = (g) => [0, 1, 2, 3].map((j) => p.mats[g][j] + xList(g).reduce((a, _, i) => a + matRow(p, g, i + 1)[j], 0)), have = PLAY.map((g) => [g, tot(g)]).filter((x) => x[1].some((n) => n))     /* 持っている物だけ出す */
  L.push(st(T("素材", "Footage") + ": " + (have.length ? "" : T("なし", "None")) + "\n", "#AAAAAA", 13))
  for (const [k, m] of have.slice(0, 3)) L.push(st("  " + gName(p, k) + " " + m.map((n, j) => (n ? RARES[j].n + n : "")).filter(Boolean).join(" ") + "\n", "#CFE8FF", 12))
  if (have.length > 3) L.push(st(T("  ほか " + (have.length - 3) + " ジャンル（PCの動画編集で見られます）", "  +" + (have.length - 3) + " more kinds (see Video editor)") + "\n", "#CFE8FF", 12))
  const s = p.misc.spon
  row(T("企業案件", "Sponsor"), s ? gName(p, s.g) + " +" + fmt(p, s.r) + " (" + clock(s.exp - now) + ")" : T("なし", "None"), s ? "#7CFC8A" : null)
  row(T("部屋", "Room"), p.room >= 0 ? "No." + (p.room + 1) : T("空き待ち", "Waiting"))
  if (p.misc.collab) row(T("コラボ", "Collab"), p.misc.collab.n + " +50%", "#FF9BD2")
  if (p.misc.flame) row(T("炎上中", "Backlash"), T("PCで謝罪 ", "Apologize at PC ") + clock(p.misc.flame.until - now), "#FF6666")
  const key = JSON.stringify(L)
  if (key !== p.hudKey) { p.hudKey = key; call("setClientOption", p.id, "RightInfoText", pack(L)) }
}
function leaderCols(p) {
  const T = (a, b) => t(p.id, a, b)
  call("setClientOption", p.id, "lobbyLeaderboardInfo", {
    name: { displayName: T("名前", "Name"), sortPriority: 0 },
    subs: { displayName: T("登録者数", "Subs"), sortPriority: 3 },
    views: { displayName: T("総再生数", "Total views"), sortPriority: 2 },
    coins: { displayName: T("コイン", "Coins"), sortPriority: 1 }
  })
}
function leaderVals(p) {
  const v = { subs: Math.floor(p.subs - hidden(p, "subs")), views: Math.floor(p.totalViews - hidden(p, "views")), coins: Math.floor(p.coins - hidden(p, "coins")) }
  const k = v.subs + "," + v.views + "," + v.coins
  if (k === p.lbKey) return
  if (did("setTargetedPlayerSettingForEveryone", p.id, "lobbyLeaderboardValues", v, true)) p.lbKey = k
}
const online = () => Object.values(P).filter((p) => p.loaded)
function rankLines(p, key, unit) { return online().sort((a, b) => b[key] - a[key]).slice(0, 10).map((q, i) => (i + 1) + ". " + q.name + "  " + fmt(p, q[key]) + unit) }
function refreshBoards() {
  for (const b of boards) for (const id in P) {
    const p = P[id]
    if (!p.loaded) continue
    const c = b.make(p), k = JSON.stringify(c)
    if (b.last[id] === k) continue
    if (did("setOtherEntitySetting", id, b.eid, "multilineTextBox", { content: c, backgroundColor: "rgba(0, 0, 0, 0.75)", animateIn: false, visibleThroughWalls: true })) b.last[id] = k
  }
}
function showVideos(p) {
  say(p, "動画 " + p.videos + "本 / 総再生 " + comma(p.totalViews) + "。詳細は !video 番号", p.videos + " videos / " + comma(p.totalViews) + " total views. Use !video <number> for details", "#FFFFFF")
  for (const v of p.vids.slice(-8).reverse()) call("sendMessage", p.id, "#" + v.n + " " + vTitle(p, v) + " | " + t(p.id, "視聴 ", "Views ") + fmt(p, v.v) + " | " + t(p.id, "高評価 ", "Likes ") + fmt(p, v.l) + " | " + t(p.id, "低評価 ", "Dislikes ") + fmt(p, v.d) + " | " + t(p.id, "コメント ", "Comments ") + fmt(p, v.c), { color: GENRES[v.g].color })
}

/* ============================ 参加・言語・チュートリアル ============================ */
function join(id, keepLang) {
  if (P[id]) return
  const p = {
    id, keepLang: !!keepLang, oldLang: null, db: String(call("getPlayerDbId", id) || id), name: String(call("getEntityName", id) || "Player"), lang: null, loaded: false, tries: 0, nextLoad: 0,
    room: -1, subs: 0, coins: 0, totalViews: 0, videos: 0, shields: 0, mats: newMats(), xm: {}, games: { 1: [0, 0] }, desk: null, holdAt: 0, items: [], vids: [], misc: {}, gd: newGoals(), ag: null,
    dirty: new Set(), dirtyAt: 0, vlogLast: {}, shop: {}, catLang: {}, shopDirty: new Set(), shopOpen: false, cd: {}, run: null, edit: null, live: null, rev: null, qte: null, req: null,
    pc: { st: "off", away: 0 }, job: null, nextSpon: nowMs() + rnd(45, 90) * 1000, lastAct: 0, clickLock: 0, lowerEnd: 0
  }
  P[id] = p
  call("setClientOptions", id, { invincible: true, fallDamage: false, canCraft: false, canSeeNametagsThroughWalls: false, showKillfeed: false })
  if (!isAdmin(p)) call("setClientOption", id, "canChange", false)
  tryLoad(p)
}
function tryLoad(p) {
  p.nextLoad = nowMs() + 2000
  try { loadPlayer(p) } catch (e) {
    logErr("load", e)
    if (++p.tries < 5) return
    p.noSave = true; p.loaded = true; p.items = [{ t: "pc", lv: 1, u: 6, v: 9 }]; p.coins = CFG.startCoins
    p.misc = { tut: 0, flame: null, spon: null, collab: null, th: 0, pc: { cpu: 1, gpu: 1, ram: 1, ssd: 1 } }
    p.gd = newGoals()
    say(p, "セーブデータを読み込めませんでした。今回の進行は保存されません。入り直してください", "Your save could not be loaded. Progress will not be saved. Please rejoin", "#FF6666")
  }
  if (p.isNew && !p.noSave) mark(p, "coins", "items", "misc", "goals")
  dirtyShop(p, "lang")
  /* 入るたびに言語を選んでもらう。前に選んだ言語は印を付けて出す。ゲームのリセットで入り直した時だけは聞かない */
  p.oldLang = p.lang
  if (!p.keepLang) p.lang = null
  if (!p.lang) { if (W.ready) warp(p, mid(CFG.town.spawn), CFG.town.look); return askLang(p) }
  enter(p)
}
/* 最初の言語選択。ショップ・ボタン(J/K)・チャットのどれでも選べる */
function askLang(p) {
  const last = (l) => (p.oldLang === l ? (l === "jp" ? "（前回）" : " (last used)") : "")
  call("setClientOption", p.id, "middleTextUpper", [st("言語を選んでください / Choose your language", "#FFFFFF", 24, "700")])
  call("setClientOption", p.id, "customButtons", [
    { id: "lang_jp", icon: "comment-dots", keycode: "KeyJ", description: "日本語" + last("jp") }, { id: "lang_en", icon: "globe", keycode: "KeyK", description: "English" + last("en") }
  ])
  call("sendMessage", p.id, "[J] 日本語 / [K] English   (!lang jp / !lang en)", { color: "#FFD700" })
  laterFor(p, 1200, () => { if (!p.lang) call("openShop", p.id, false, "lang") })
}
function setLang(p, l) {
  if (l !== "jp" && l !== "en") return say(p, "使い方: !lang jp または !lang en", "Usage: !lang jp or !lang en", "#FFB347")
  if (!p.loaded) return
  const first = !p.lang
  p.lang = l
  mark(p, "lang"); flush(p)
  if (first) { call("setClientOption", p.id, "middleTextUpper", ""); closeShop(p); return enter(p) }
  setupUi(p)
  say(p, "言語を日本語に変更しました", "Language set to English", "#7CFC8A")
}
function mainButtons(p) {
  p.solo = Object.keys(P).length < 2
  const T = (a, b) => t(p.id, a, b)
  call("setClientOption", p.id, "customButtons", [
    { id: "home", icon: "house", keycode: "KeyH", description: T("自分の部屋へ", "My room") }, { id: "town", icon: "store", keycode: "KeyJ", description: T("街へ", "Town") },
    { id: "menu", icon: "shopping-cart", keycode: "KeyL", description: T("買い物・配置", "Shop and place") }
  ].concat(p.solo ? [] : { id: "collab", icon: "user-group", keycode: "KeyK", description: T("近くの人とコラボ", "Collab nearby") },     /* 1人の時は使えないので出さない */
    { id: "next", icon: "arrow-right", keycode: "KeyY", description: tutOn(p) ? T("次の説明・おまかせ", "Next tip / do it") : T("おまかせで進む", "Do next step") },
    tutOn(p) ? { id: "skip", icon: "xmark", keycode: "KeyU", description: T("説明を終了", "Skip tutorial") } : []))
}
function setupUi(p) {
  closeDesk(p)
  p.hudKey = ""; p.tutKey = "-"
  leaderCols(p)
  mainButtons(p)
  call("setClientOptions", p.id, { gameCamera: { mode: "default" }, blockReach: REACH, dialogue: null })     /* PCを操作中にコードが保存し直された時の戻し忘れ対策 */
  dirtyShop(p, "gear", "furn", "place", "agency", "travel", "lang")
  showAllLabels(p)
}
function enter(p) {
  setupUi(p)
  agJoinSync(p)
  leaderVals(p)
  if (W.ready) goHome(p)
  else if (W.checked && isAdmin(p)) askTown(p)
  else if (W.checked) say(p, "街の準備ができるまでお待ちください", "Please wait until the town is ready", "#FFD700")
  big(p, "YOUTUBER SIM", "YOUTUBER SIM", "#FF4444", 2500)
  say(p, "ようこそ " + p.name + " さん。コマンド一覧は !help", "Welcome " + p.name + ". Type !help for commands", "#FFFFFF")
  const g = trendAt(nowMs())
  say(p, "[トレンド] 今は「" + GENRES[g].jp + "」が再生数 2.0倍", "[Trend] " + GENRES[g].en + " gets x2.0 views right now", GENRES[g].color)
  rollGoals(p, nowMs())
  if (tutOn(p)) laterFor(p, 2600, () => tutHint(p))
  tutShow(p)
}
/* ---- 最初のチュートリアル ----
   p.misc.tut が今の手順。TUT の並び順に進む。4 は完了（以前のセーブデータとの互換のため番号は変えない）。
   画面の上に「今やること」を1つだけ出し、行き先は矢印で、PCの中では押すボタンの点滅と説明文で示す。
   どの画面にいても、次に押す物が分かるようにする。マネージャーの会話は Y キーで先へ送れる */
const TUT_ORDER = [0, 1, 10, 2, 3, 5, 6, 11, 12, 13, 14], TUT_END = TUT_ORDER.length, TUT = {}     /* 手順の番号 -> 何番目か */
TUT_ORDER.forEach((n, i) => { TUT[n] = i + 1 })
const TUT_TALK = {
  0: [["はじめまして、マネージャーです。撮影、編集、投稿をくり返して、登録者を増やしていくゲームです", "Hello, I'm your manager. In this game you film, edit and post videos to gain subscribers"],
    ["画面の右の表で、登録者、コイン、持っている素材、今のトレンドがいつでも見られます", "The panel on the right always shows your subs, coins, footage and the current trend"],
    ["H で自分の部屋、J で街、L でメニューです。私の話は Y で先へ進み、U を2回押すと説明を終わります", "H is your room, J is town and L is the menu. Press Y to skip ahead, or U twice to end this tutorial"],
    ["ではさっそく1本目です。地面の矢印の先にあるパソコンを、右クリックしてください", "Time for your first video. Follow the arrows on the ground and right-click your PC"]],
  1: [["撮影おつかれさまでした。今とれたのが「素材」です。動画のもとになります", "Nice work. What you just got is footage. Every video starts from it"],
    ["素材は N、R、SR、SSR の順に珍しくなります。珍しいほど再生数が増えます", "Footage comes in N, R, SR and SSR. Rarer footage gets more views"],
    ["次は編集です。もう一度パソコンに座って「動画編集」を開きましょう", "Next is editing. Sit at your PC again and open Video editor"]],
  10: [["初投稿おめでとうございます。再生数、登録者、コインが増えました", "Congratulations on your first video. You gained views, subs and coins"],
    ["投稿した動画は、1本ずつ細かい数字を見られます。パソコンの「動画と分析」を開きましょう", "You can check detailed numbers for every video. Open Analytics on your PC"]],
  2: [["もらったコインで、機材と家具を買えます。部屋に置くと、次の動画がもっと伸びます", "Use your coins to buy gear and furniture. They make your next videos do better"],
    ["L のメニューには、機材、家具、配置、事務所、移動があります", "The L menu has Gear, Furniture, Place, Agency and Travel"],
    ["最初は「家具」の観葉植物がおすすめです。安くて、登録者が増えやすくなります", "Start with the House plant in Furniture. It is cheap and helps you gain subs"]],
  3: [["買っただけでは効果が出ません。部屋に置いて、はじめて効果が出ます", "Buying is not enough. An item only works once it is in your room"],
    ["L のメニューの「配置」で、買った物を選びます。場所は「自動」のままで大丈夫です", "Open Place in the L menu and pick your item. You can leave the spot on Auto"]],
  5: [["毎日のミッションや実績を達成すると、報酬のコインがたまっていきます", "Daily missions and achievements save up coin rewards for you"],
    ["受け取る場所は、パソコンの「やりこみ」です。見に行きましょう", "You collect them in Goals on your PC. Let's go and see"]],
  6: [["家での撮影はここまでです。次は外へ出てみましょう", "That's it for filming at home. Let's go outside"],
    ["J で街へ行けます。8つのロケ地があり、家では撮れないジャンルもたくさんあります", "Press J for town. It has 8 spots with many kinds of footage you can't film at home"]],
  11: [["ここが街です。道の両側に、ロケ地が8つ並んでいます。入口の看板に、遊び方が書いてあります", "This is the town. 8 filming spots line the street, with instructions on the sign at each one"],
    ["今日はゲームセンターで撮ってみましょう。矢印の先のゲーム筐体を右クリックしてください", "Today we film at the arcade. Follow the arrows and right-click the game cabinet"],
    ["遠い時は、メニューの「移動」や !go 4 ですぐに行けます", "If it is far, use Travel in the menu or type !go 4"]],
  12: [["ロケ地でも、うまくできた数が多いほど珍しい素材が出ます", "At the spots too, the better you do, the rarer the footage"],
    ["次は長尺動画に挑戦です。ショートより時間はかかりますが、コインが多くもらえます", "Now try a long video. It takes more time than a Short but pays more coins"],
    ["右の表の「トレンド」と同じジャンルの動画は、再生数が2倍です。5分ごとに変わるので、いつも見ておきましょう", "Videos that match the Trend on the right get double views. It changes every 5 minutes, so keep an eye on it"]],
  13: [["いい調子です。最後に、パソコンの便利なアプリを2つ紹介します", "You're doing great. Finally, let me show you two useful apps"],
    ["1つ目は「ゲーム」です。好きなゲームを買って、実況動画を撮れます", "The first is Games. Buy games you like and record playthroughs"]],
  14: [["2つ目は「PCの管理」です。パソコンを強くすると、撮影も編集も楽になります", "The second is System. A stronger PC makes filming and editing easier"]]
}
const TUT_LAST = [["これで基本は全部です。迷った時は、画面の上の「次にやること」を見て、Y を押せば進みます", "That covers the basics. Not sure what to do? Look at Next at the top and press Y"],
  ["登録者100人から企業案件が届き、1万人でライブ配信ができます。炎上した時は「受信メール」から謝りましょう", "Sponsors write to you from 100 subs, and live streams unlock at 10,000. If there is a backlash, apologize from Mail"],
  ["近くの人とは K でコラボ、メニューの「事務所」では仲間を集められます。どちらも動画が伸びます", "Press K near someone to collab, or team up in Agency in the menu. Both help your videos grow"],
  ["まずは登録者10万人の銀の盾が目標です。応援しています", "Your first big goal is the Silver Award at 100,000 subs. I'm cheering for you"]]
const TUT_COINS = { 0: 50, 1: 100, 10: 50, 2: 50, 3: 100, 5: 100, 6: 50, 11: 200, 12: 200, 13: 50, 14: 300 }
/* ミニゲームの遊び方 */
const TUT_HOW = {
  mash: ["クリックを連打して、ゲージをいっぱいにする", "Click fast to fill the bar"], beat: ["縮む円が内側の円に重なった瞬間にクリック", "Click when the shrinking circle meets the inner one"], stop: ["動く印が色の付いた枠に入った瞬間にクリック", "Click when the marker is inside the coloured zone"],
  react: ["合図が出たら、時間内にすぐクリック", "Click as soon as the prompt appears"], keep: ["押すと枠が上がり、離すと下がる。動く絵を枠に入れ続ける", "Hold to raise the zone, let go to lower it. Keep the icon inside"]
}
const tutOn = (p) => TUT[p.misc.tut] !== undefined
/* 今やること。{ jp, en, hl: 光らせるボタン(項目を選ぶ関数か "back"), to: 矢印の行き先 [立つ所, 押す物], tip: PCの画面に出す説明 [日本語, 英語] の配列, leave: このページを離れたら進む手順 } */
function tutGoal(p) {
  const n = p.misc.tut, D = p.desk, at = D ? D.page : "", home = p.room >= 0 && inRoom(p, p.room), G = (jp, en, o) => Object.assign({ jp, en }, o), go = (k) => (q) => !!q.go && q.go[0] === k, R = p.run
  const back = () => G("左上の「戻る」を押す", "Press Back at the top left", { hl: "back" }), app = (k, jp, en, ...tip) => G("点滅している「" + jp + "」を押す", "Press the blinking " + en, { hl: go(k), tip })
  const read = (leave, ...tip) => G("説明を読んだら、左上の「戻る」を押す", "Read this, then press Back at the top left", { hl: "back", leave, tip }), stand = () => G("H キーで席を立つ", "Press H to leave the PC", { hl: "back" })
  const sit = () => {
    const pc = pcItem(p)
    if (p.pc.st === "boot") return G("パソコンの起動を待つ（数秒）", "Wait a few seconds for your PC to start")
    if (!home) return G("H キーで自分の部屋に帰る", "Press H to go to your room", { go: () => goHome(p) })
    if (!pc) return G("L キーのメニューの「配置」で、PCを部屋に置く", "Press L, open Place and put your PC in the room")
    return G("矢印の先のPCを右クリック（スマホはタップ）して座る", "Right-click (or tap) the PC at the arrow to sit down", { go: () => goDesk(p), to: [roomRel(p.room, pc.u, 1, Math.max(1, pc.v - 1)), roomRel(p.room, pc.u, 2, pc.v)] })
  }
  const how = (i, k) => G("ミニゲーム " + (i + 1) + "/3: " + TUT_HOW[k][0], "Mini game " + (i + 1) + "/3: " + TUT_HOW[k][1])
  const running = () => (R.k === "home" ? how(Math.min(2, R.i), R.steps[Math.min(2, R.i)][0]) : R.k === "gaming" ? how(Math.min(2, R.stage), ["mash", "beat", "stop"][Math.min(2, R.stage)]) : G("ロケ地の案内どおりに撮影する", "Follow the steps at this filming spot"))
  /* 家で素材を撮る */
  const film = () => {
    if (R) return running()
    if (p.room < 0) return G("J キーで街へ行き、ロケ地で撮影する", "Press J for town and film at any spot")
    if (!D) return sit()
    if (at === "home") return app("studio", "おうち撮影", "Home studio", ["これがパソコンの画面です。四角い絵がアプリです", "This is your PC. Each square is an app"], ["点滅しているアプリを、クリックかタップで開きます", "Click or tap the blinking app to open it"], ["キーなら U 上、K 下、L 決定、J 戻る、H 席を立つ", "Keys: U up, K down, L select, J back, H leave"])
    if (at === "studio") return G("点滅している「雑談・質問」を押す", "Press the blinking Talk", { hl: (q) => !!q.go && q.go[1] === TALK, tip: [["家で撮れるジャンルです。雑談は何も用意しなくて大丈夫です", "These can be filmed at home. Talk needs nothing"], ["歌はマイク、開封は商品代、イラストはソフトが必要です", "Singing needs a mic, Unboxing costs money and Drawing needs software"]] })
    if (at === "shoot" && D.arg === TALK) return G("好きな話題を押す（どれでも同じです）", "Press any topic. They all work the same", { hl: (q) => !!q.run, tip: [["押すとすぐに撮影が始まり、ミニゲームが3回続きます", "Filming starts at once with 3 mini games"], ["うまくいった数が多いほど、珍しい素材が出やすくなります", "The more you clear, the better your chance of rare footage"], ["失敗しても最後まで撮れるので、気楽にどうぞ", "You still get footage if you miss, so relax"]] })
    return back()
  }
  /* 編集して投稿する。long = 長尺動画 */
  const make = (long) => {
    if (p.edit) return G("編集 " + Math.min(3, p.edit.round + 1) + "/3: " + TUT_HOW.stop[0], "Edit " + Math.min(3, p.edit.round + 1) + "/3: " + TUT_HOW.stop[1])
    if (p.job) return p.job.up ? G("動画をアップロード中。終わると自動で公開されます", "Uploading. Your video goes live by itself") : G("動画を書き出し中。そのまま待つ", "Rendering your video. Please wait")
    if (p.rev) return G("公開されました。再生数、登録者、収益が伸びるのを見る", "It's live. Watch your views, subs and coins grow")
    if (R || !matList(p).length) return film()
    if (!D) return sit()
    if (at === "home") return app("edit", "動画編集", "Video editor", ["アプリの絵に付いた数字は、使える素材の数です", "The number on the app is how much footage you have"])
    if (at === "edit") return G("使う素材を押す", "Press the footage to use", { hl: go("style"), tip: [["持っている素材の一覧です。[ ] の中がレア度、x の後が個数です", "This is your footage. [ ] shows the rarity and x the amount"], ["「トレンド」と付いた素材は、今なら再生数が2倍です", "Footage marked Trending gets double views right now"]] })
    if (at === "style") return long ? G("点滅している「長尺動画を作る」を押す", "Press the blinking Make a long video", { hl: (q) => q.i === "film", tip: [["サムネイルは下の3つから選べます。押すと切り替わります", "Pick a thumbnail from the 3 below. Press one to switch"], ["派手はバズりやすく、釣りタイトルは再生数が多い代わりに炎上しやすくなります", "Flashy goes viral more. Clickbait gets more views but risks a backlash"], ["長尺はコインが多くもらえます", "Long videos pay more coins"]] })
      : G("点滅している「ショート動画を作る」を押す", "Press the blinking Make a Short", { hl: (q) => q.i === "mobile-screen-button", tip: [["ショートは早くできて、登録者が増えやすい動画です", "Shorts are quick to make and good for subs"], ["次の画面で編集を3回します。成功した数で品質が C、B、A、S に決まります", "Next come 3 edits. Your hits decide the quality: C, B, A or S"], ["品質Sなら再生数は2.4倍です", "Quality S gets 2.4 times the views"]] })
    return back()
  }
  /* チュートリアルのあとの「次にやること」。go は、おまかせボタン(Y)を押した時にすること */
  if (!tutOn(p)) {
    const T = (a, b) => t(p.id, a, b), owned = p.room >= 0, plain = (g) => { if (g) g.tip = null; return g }, desk = (page, arg) => () => goDesk(p, page, arg)
    if (p.edit) return make(false)
    if (R) return R.k === "home" || R.k === "gaming" ? running() : null     /* ほかのロケ地は、それぞれの案内が出る */
    if (p.live || p.rev || p.pc.st === "boot") return null
    if (p.gd.bank) {
      if (!D) return G("たまった報酬 " + comma(p.gd.bank) + " コインを受け取る", "Collect your " + comma(p.gd.bank) + " coin reward", { go: () => claimGoals(p) })
      if (at === "goals") return G("「報酬を受け取る」を押す", "Press Collect rewards", { hl: (q) => q.i === "gift" })
    }
    const it = !D && owned ? p.items.find((x) => x.u == null && x.t !== "pc" && freeSlots(p, x).length) : null
    if (it) return G("買った「" + ITEMS[it.t].jp + "」を部屋に置く", "Put your " + ITEMS[it.t].en + " in the room", { go: () => { if (!inRoom(p, p.room)) goHome(p); placeItem(p, it, "auto") } })
    const mats = owned && !p.job ? matList(p) : [], g = trendAt(nowMs())
    if (mats.length) {
      const m = mats.find((x) => x[0] === g) || mats[0]     /* トレンドの素材、なければ一番珍しい素材 */
      if (!D) return G("撮った素材を編集して、動画にする", "Turn your footage into a video", { go: desk("edit") })
      if (at === "home") return plain(app("edit", "動画編集", "Video editor"))
      if (at === "edit") return G("光っている素材が今のおすすめ", "The blinking footage is the best pick now", { hl: (q) => !!q.go && q.go[0] === "style" && q.go[1].join() === m.join() })
      if (at === "style") return G("「ショート」は登録者、「長尺」はコインが増えやすい", "Shorts bring subs, long videos bring coins", { hl: (q) => q.i === "mobile-screen-button" || q.i === "film" })
    }
    if (!D && p.videos && p.videos % 3 === 0 && p.navBuy !== p.videos) {
      const k = Object.keys(ITEMS).filter((x) => (x === "pc" ? pcItem(p) && pcItem(p).lv < 5 : p.items.filter((q) => q.t === x).length < ITEMS[x].max) && priceOf(p, x) <= p.coins).sort((a, b) => priceOf(p, a) - priceOf(p, b))[0]
      if (k) return G("コインで機材や家具を買って、動画を伸ばす", "Spend coins on gear to grow faster", { go: () => { p.navBuy = p.videos; call("openShop", p.id, false, ITEMS[k].cat || "gear") } })
    }
    const inHome = owned && GENRES[g].home && !homeBlock(p, g, 1), h = inHome ? g : TALK
    if (owned && (inHome || GENRES[g].home)) {
      if (!D) return G("部屋で「" + GENRES[h].jp + "」を撮影する" + (inHome ? "（トレンドで再生数2倍）" : ""), "Film " + GENRES[h].en + " in your room" + (inHome ? " (trending: 2x views)" : ""), { go: desk("shoot", h) })
      if (at === "home") return plain(app("studio", "おうち撮影", "Home studio"))
      if (at === "studio") return G("光っている「" + GENRES[h].jp + "」を押す", "Press the blinking " + GENRES[h].en, { hl: (q) => !!q.go && q.go[1] === h })
      if (at === "shoot" && D.arg === h) return G("好きな内容を選ぶと、撮影が始まる", "Pick any one to start filming", { hl: (q) => !!q.run && !q.off })
      return null
    }
    if (GENRES[g].home || (D && at !== "home")) return null
    const S = CFG.spots[GENRES[g].k], go = S.start || S.rod || [S.cabinets[0], 1, S.cabZ + 1], pos = call("getPosition", p.id), m = mid(go), tp0 = mid(S.tp)
    if (!D && pos && Math.min(Math.hypot(pos[0] - m[0], pos[2] - m[2]), Math.hypot(pos[0] - tp0[0], pos[2] - tp0[2])) < 14) return G("矢印の先を右クリック（タップ）して、撮影を始める", "Right-click (or tap) at the arrow to start filming", { to: [go, S.cabinets ? [go[0], 2, S.cabZ] : go] })
    return G("「" + GENRES[g].place[0] + "」へ撮影に行く（トレンドで再生数2倍）", "Go film at the " + GENRES[g].place[1] + " (trending: 2x views)", { hl: "back", go: () => { closeDesk(p); goSpot(p, g) } })
  }
  if (n === 0) return p.edit || p.job || p.rev ? make(false) : film()
  if (n === 1) return make(false)
  if (n === 10) {
    if (R || p.edit || p.job || p.rev) return make(false)
    if (!D) return sit()
    if (at === "home") return app("videos", "動画と分析", "Analytics", ["投稿した動画の成績が見られるアプリです", "This app shows how your videos did"])
    if (at === "videos") return G("点滅している動画を押す", "Press the blinking video", { hl: go("video"), tip: [["投稿した動画の一覧です。上の「並び順」で並べ替えられます", "All your videos. Use Sort at the top to reorder them"]] })
    if (at !== "video") return back()
    const k = D.arg ? D.arg.k : 0
    return k === 6 ? read(p.items.length > 1 ? 5 : 2, ["ここには、次の動画で直すとよい点が出ます。困ったら見に来てください", "This tab tells you what to improve next. Come back when you are stuck"])
      : k === 1 ? G("点滅している「比較と改善点」を押す", "Press the blinking Compare", { hl: (q) => q.i === "trophy", tip: [["クリック率は、サムネイルを見た人のうち動画を開いた人の割合です", "Click rate is how many people opened the video after seeing its thumbnail"]] })
      : G("点滅している「リーチと流入元」を押す", "Press the blinking Reach", { hl: (q) => q.i === "globe", tip: [["視聴回数、高評価、低評価、コメントの数はここで見られます", "Views, likes, dislikes and comments are shown here"]] })
  }
  if (n === 2) return D ? stand() : R ? running() : p.coins < 150 ? G("コインが足りません。PCで動画をもう1本作る（必要: 150）", "Not enough coins (150 needed). Make one more video on your PC") : G("L キーでメニューを開き、「家具」の観葉植物を買う", "Press L for the menu and buy a House plant in Furniture")
  if (n === 3) return D ? stand() : R ? running() : G("L キーのメニューの「配置」で、買った物を部屋に置く", "Press L, open Place and put your item in the room")
  if (n === 5) {
    if (!D) return R ? running() : sit()
    if (at === "home") return app("goals", "やりこみ", "Goals", ["長く遊ぶほど強くなれるアプリです", "This app rewards you for playing on"], ["「報酬」と付いている時は、コインを受け取れます", "When it says Gift, there are coins to collect"])
    if (at === "goals") return p.gd.bank ? G("点滅している「報酬を受け取る」を押す", "Press the blinking Collect rewards", { hl: (q) => q.i === "gift", tip: [["たまった報酬は、ここでまとめて受け取ります。期限はありません", "Collect all your rewards here. They never expire"]] })
      : G("点滅している「ミッション」を押す", "Press the blinking Missions", { hl: go("missions"), tip: [["実績が増えると称号が上がり、再生数も少しずつ増えます", "Achievements raise your rank and add a little to your views"], ["図鑑、熟練度、殿堂入りも、ここから見られます", "Collection, mastery and the Hall of Fame are here too"]] })
    if (at === "missions") return read(6, ["今日の目標が3つ、今週の目標が2つあります。普通に遊ぶだけでも進みます", "There are 3 goals for today and 2 for this week. Just playing moves them along"])
    return back()
  }
  if (n === 6) return D ? stand() : R ? running() : G("J キーで街へ行く", "Press J to go to town")
  if (n === 11) {
    if (D) return stand()
    if (R) return running()
    if (home) return G("J キーで街へ行く", "Press J to go to town")
    const c = CFG.spots.gaming
    return G("矢印の先のゲーム筐体を右クリック（スマホはタップ）", "Right-click (or tap) the game cabinet at the arrow", { to: [[c.cabinets[0], 1, c.cabZ + 1], [c.cabinets[0], 2, c.cabZ]] })
  }
  if (n === 12) return make(true)
  if (n === 13 || n === 14) {
    if (R || p.edit || p.job || p.rev) return make(true)
    if (!D) return sit()
    if (at === "home") return n === 13 ? app("games", "ゲーム", "Games", ["実況するゲームを買うお店です", "The store for games to play on your channel"]) : app("system", "PCの管理", "System", ["パソコンの調子を見たり、強くしたりするアプリです", "Check your PC here and make it stronger"])
    if (n === 13 && at === "games") return read(14, ["最初の1本は無料で持っています。押すと実況を撮れます", "You already own the first game. Open it to record"], ["「話題」のゲームは再生数1.5倍、「セール」は30%引き。10分ごとに変わります", "Hot games get 1.5x views and Sale is 30% off. They change every 10 minutes"])
    if (n === 14 && at === "system") return read(4, ["PC本体を強化すると再生数が増え、遊べるゲームも増えます", "Upgrading the PC adds views and unlocks more games"], ["パーツは、CPUが書き出しの速さ、GPUが再生数、メモリが編集のしやすさに効きます", "CPU speeds up rendering, GPU adds views and RAM makes editing easier"])
    return back()
  }
  return null
}
/* 今出す案内。チュートリアルのあとは、!guide で消せる */
function navGoal(p) { return p.lang && W.ready && (tutOn(p) || !p.misc.navOff) ? tutGoal(p) : null }
/* PCへ移動して座り、使うページを開く。電源が切れていれば、起動してから開く */
function goDesk(p, page, arg) {
  if (p.desk || p.run || busy(p) || p.pc.st === "boot") return
  if (p.room < 0 || !inRoom(p, p.room)) goHome(p)
  const it = pcItem(p)
  if (p.room < 0 || !it) return
  warp(p, mid(roomRel(p.room, it.u, 1, Math.max(1, it.v - 2))))
  p.navTo = page ? { page, arg: arg === undefined ? null : arg, end: nowMs() + 15000 } : null
  withPc(p, () => openDesk(p))
}
/* おまかせボタン。会話中は次の説明へ、それ以外は「次にやること」を代わりに進める */
function navNext(p) {
  if (nowMs() < (p.navAt || 0) || p.qte) return
  p.navAt = nowMs() + 400
  if (p.talkQ && !p.desk) return talkNext(p)
  const g = navGoal(p), D = p.desk
  if (!g) return say(p, "今はそのまま進めてください", "Just keep going for now", "#BBBBBB")
  if (g.go) { g.go(); return tutShow(p) }
  if (D && g.hl === "back") return deskInput(p, "back")
  if (D && g.hl) {
    const i = D.items.findIndex((q) => !q.off && g.hl(q))
    if (i >= 0) { D.sel = i; D.off = Math.floor(i / D.per) * D.per; return deskInput(p, "ok") }
  }
  say(p, t(p.id, g.jp, g.en), t(p.id, g.jp, g.en), "#7CFC8A")
}
/* 画面の上の「今やること」と矢印を、変わった時だけ送る */
function tutShow(p) {
  const on = tutOn(p) && p.lang && W.ready
  /* 会話の欄がPCの画面やミニゲームに重なるので、その間は消す */
  if (p.desk || p.run || p.edit) talk(p, null)
  else if (on && p.talkDue === p.misc.tut && !p.rev) { p.talkDue = -1; talk(p, TUT_TALK[p.misc.tut]) }
  /* 説明のページを読み終えて離れたら、次の手順へ */
  const V = p.tutRead
  if (V && (!on || p.misc.tut !== V.n)) p.tutRead = null
  else if (V && (p.desk ? p.desk.page : "") !== V.at) { p.tutRead = null; return setTut(p, V.n, V.to) }
  const g = navGoal(p), key = g ? p.lang + p.misc.tut + g.jp + (g.to ? g.to.join() : "") : ""
  if (g && g.leave !== undefined) p.tutRead = { n: p.misc.tut, at: p.desk.page, to: g.leave }
  if (key === (p.tutKey || "")) return
  if (!did("setClientOption", p.id, "middleTextTop", g ? [st(on ? t(p.id, "チュートリアル ", "Tutorial ") + TUT[p.misc.tut] + "/" + TUT_END + "   " : t(p.id, "次にやること   ", "Next   "), "#7CFC8A", 18, "700"), st(t(p.id, g.jp, g.en), "#FFFFFF", 20, "700")].concat(!on && (g.go || g.hl) ? st(t(p.id, "   [Y] おまかせ", "   [Y] Do it"), "#FFD700", 18, "700") : []) : "")) return
  p.tutKey = key
  call("setClientOption", p.id, "groundArrowPath", g && g.to ? { target: mid(g.to[0]), colour: "#ffd700" } : null)
  if (g && g.to) arrow(p, "tut", g.to[1], t(p.id, "ここをクリック", "Click here"), "#FFD700"); else noArrow(p, "tut")
}
/* 下の会話欄。pages = [[日本語, 英語], ...] を順番に見せる。null なら消す */
function talk(p, pages) {
  if (!pages) { p.talkQ = null; if (p.talkEnd) { p.talkEnd = 0; call("setClientOption", p.id, "dialogue", null) } return }
  p.talkQ = pages.slice()
  talkNext(p)
}
function talkNext(p) {
  const l = p.talkQ && p.talkQ.shift()
  if (!l) return talk(p, null)
  const s = tp(p, l)
  did("setClientOption", p.id, "dialogue", { line: s, speakerName: t(p.id, "マネージャー", "Manager") + (p.talkQ.length && tutOn(p) ? t(p.id, "  [Y] 次へ", "  [Y] Next") : ""), voice: "soft" })
  p.talkEnd = nowMs() + clamp(2500 + s.length * (p.lang === "en" ? 65 : 120), 5500, 12000)     /* 長い文ほど長く出す */
}
function tutHint(p) {
  const L = TUT_TALK[p.misc.tut]
  if (!L) return
  p.talkDue = p.misc.tut     /* 座っている時は、席を立ってから話す */
  L.forEach((l, i) => say(p, (i ? "  " : "[チュートリアル " + TUT[p.misc.tut] + "/" + TUT_END + "] ") + l[0], (i ? "  " : "[Tutorial " + TUT[p.misc.tut] + "/" + TUT_END + "] ") + l[1], "#7CFC8A"))
  tutShow(p)
}
/* 手順 n から m へ。最初の1回だけ、手順ごとにコインがもらえる */
function setTut(p, n, m) {
  if (p.misc.tut !== n) return
  p.misc.tut = m
  if (!p.misc.tutPaid) { earn(p, TUT_COINS[n]); say(p, "手順 " + TUT[n] + " クリア。ごほうび +" + TUT_COINS[n] + " コイン", "Step " + TUT[n] + " done. Reward +" + TUT_COINS[n] + " coins", "#FFD700") }
  if (m === 4) endTut(p, true)
  else { sound(p, "levelup", 0.5); laterFor(p, 1500, () => { if (p.misc.tut === m) tutHint(p) }) }
  mark(p, "misc")
  if (!p.desk) mainButtons(p)
  tutShow(p); deskDirty(p)
}
function endTut(p, clear) {
  p.misc.tut = 4; p.misc.tutPaid = 1
  mark(p, "misc")
  if (clear) {
    closeDesk(p)
    big(p, "チュートリアル完了", "TUTORIAL COMPLETE", "#FFD700", 4000)
    sound(p, "crowdCheer", 0.7)
    talk(p, TUT_LAST)
    for (const l of TUT_LAST) say(p, "  " + l[0], "  " + l[1], "#7CFC8A")
    say(p, "チュートリアル完了。もう一度見る時は !tutorial、操作の一覧は !help", "Tutorial complete. Replay it with !tutorial, or see commands with !help", "#FFD700")
  } else { talk(p, null); say(p, "チュートリアルを終了しました。!tutorial でいつでも見られます", "Tutorial skipped. Type !tutorial to see it any time", "#DDDDDD") }
  tutShow(p); deskDirty(p)
}
function startTut(p) { p.misc.tut = 0; mark(p, "misc"); closeDesk(p); mainButtons(p); tutHint(p); deskDirty(p) }
/* 間違って押しても終わらないように、2回押したら終わる */
function skipTut(p) {
  if (!tutOn(p)) return
  if (nowMs() > (p.skipAt || 0)) { p.skipAt = nowMs() + 5000; return say(p, "もう一度押すと、チュートリアルを終了します", "Press again to skip the tutorial", "#FFB347") }
  endTut(p)
  if (!p.desk) mainButtons(p)
}
function leave(id) {
  const p = P[id]
  if (!p) return
  if (p.edit) { const e = p.edit; p.edit = null; commitVideo(p, e) }     /* 編集中に抜けても素材を無駄にしない */
  if (p.job) { const e = p.job.e; p.job = null; commitVideo(p, e) }
  if (p.live) endLive(p)
  if (p.run) cancelRun(p)
  closeDesk(p)
  p.rev = null
  const r = agOf(p)
  if (r && r.m[p.db]) { r.m[p.db].s = p.subs; AG.dirty.add(r.id) }
  flush(p)
  delete P[id]
  freeRoom(p)
  for (const e in labels) delete labels[e].last[id]
  for (const b of boards) delete b.last[id]
  /* 空いた部屋を待っている人へ */
  for (const k in P) if (P[k].loaded && P[k].lang && P[k].room < 0 && W.ready) { if (assignRoom(P[k])) say(P[k], "部屋が空きました。!home で移動できます", "A room is free now. Use !home", "#7CFC8A"); break }
}
function isAdmin(p) {
  let owner = null
  try { owner = api.ownerDbId } catch (e) { logErr("ownerDbId", e) }
  return (owner !== null && owner !== undefined && String(owner) === p.db) || CFG.adminNames.includes(p.name) || call("getClientOption", p.id, "canEditCode") === true
}

/* ============================ 操作の入口 ============================ */
function interact(p, info) {
  const now = nowMs()
  if (info.k === "ui") {
    if (!p.desk || p.desk.r !== info.r) { if (now - p.lastAct > 1500 && rooms[info.r].owner !== p.id) { p.lastAct = now; say(p, "これは他の人のPCです", "This is someone else's PC", "#FFB347") } return }
    return p.held ? undefined : deskInput(p, info.b, info.i)
  }
  if (now - p.lastAct < 600 || now < p.clickLock || p.qte) return
  p.lastAct = now
  if (!p.loaded || !p.lang) return
  switch (info.k) {
    case "pc":
      if (rooms[info.r].owner !== p.id) return say(p, "これは他の人のPCです", "This is someone else's PC", "#FFB347")
      if (p.edit || p.desk) return
      return withPc(p, () => openDesk(p))
    case "ch": return startChallenge(p)
    case "chcam": return shootChallenge(p, info.i)
    case "ck": return startCooking(p)
    case "ckcam": return shootCooking(p)
    case "hr": return startHorror(p)
    case "hrcam": return shootHorror(p)
    case "gm": return startGaming(p)
    case "fish": return startFishing(p)
    case "dance": return startDance(p)
    case "race": return startRace(p)
    case "lab": return startLab(p)
    case "flask": return pickFlask(p, info.i)
    case "guide": return help(p)
  }
}
function act(id, x, y, z, eid) {
  const p = P[id]
  if (!p) return
  /* 押しっぱなしの間は同じ操作が何度も届くので、間が空いた時だけ「押した」と数える */
  const now = nowMs()
  p.held = now - p.holdAt < 220
  p.holdAt = now
  if (eid !== null && eid !== undefined && inter[eid]) return interact(p, inter[eid])
  if (typeof x !== "number") return
  for (let r = 0; r < rooms.length; r++) {
    const [u, v] = roomUV(r, [x, y, z])
    if (u < 1 || u > 11 || v < 1 || v > 9 || y - CFG.origin[1] < 1 || y - CFG.origin[1] > 5) continue
    const q = rooms[r].owner ? P[rooms[r].owner] : null, pc = q ? pcItem(q) : null
    if (pc && footprint("pc", pc.u, pc.v).some((c) => c[0] === u && c[1] === v)) interact(p, { k: "pc", r })
    return
  }
}

/* ============================ チャットコマンド ============================ */
function help(p) {
  const L = [
    ["!home 自室 / !town 街 / !go 1-8 ロケ地 / !shop メニュー", "!home my room / !town plaza / !go 1-8 film spots / !shop menu"],
    ["編集・投稿・分析・ゲーム購入・配信は、部屋のPCの前に座って行います", "Edit, post, check analytics, buy games and stream by sitting at the PC in your room"],
    ["!videos 動画一覧 / !video 番号 詳細 / !rank ランキング / !stats 機材効果", "!videos list / !video <n> details / !rank rankings / !stats gear effects"],
    ["!items 所持家具 / !place 番号 [スロット番号|here] 配置 / !store 番号 収納", "!items owned / !place <n> [slot|here] / !store <n>"],
    ["!collab 近くの人とコラボ / !accept 承諾 / !deny 拒否 / !lang jp|en 言語", "!collab with someone near / !accept / !deny / !lang jp|en"],
    ["!agency create 名前 | invite 名前 | join 事務所名 | accept 名前 | kick 名前 | leave | disband | rank", "!agency create <name> | invite <player> | join <agency> | accept <player> | kick <player> | leave | disband | rank"]
  ]
  L.push(["迷ったら画面の上の「次にやること」を見て Y / !guide 案内の表示と非表示 / !tutorial 説明をもう一度 / !skip 説明を終了", "Not sure? Look at Next at the top and press Y / !guide show or hide it / !tutorial replay / !skip end it"])
  for (const l of L) say(p, l[0], l[1], "#DDDDDD")
  if (isAdmin(p)) say(p, "管理者: !buildworld 街の自動建築 / !buildworld stop 中止 / !dev coins|subs 数値 / !dev mats 動作確認用 / !pctext 高さ 大きさ PC画面の文字調整", "Admin: !buildworld / !buildworld stop / !dev coins|subs <n> / !dev mats for testing / !pctext <up> <size> PC text", "#FFD700")
}
function command(p, text) {
  const a = text.slice(1).trim().split(/\s+/), c = (a[0] || "").toLowerCase(), rest = a.slice(1).join(" ")
  if (!p.loaded) return
  if (c === "lang") return setLang(p, rest ? rest.toLowerCase() : p.lang === "jp" ? "en" : "jp")
  if (!p.lang) return
  switch (c) {
    case "help": return help(p)
    case "home": return goHome(p)
    case "tutorial": return startTut(p)
    case "guide": p.misc.navOff = p.misc.navOff ? 0 : 1; mark(p, "misc"); tutShow(p); deskDirty(p); return say(p, "「次にやること」の案内を" + (p.misc.navOff ? "消しました。もう一度 !guide で出ます" : "出しました"), "Next step guide is " + (p.misc.navOff ? "off. Type !guide to turn it back on" : "on"), "#7CFC8A")
    case "skip": return tutOn(p) ? endTut(p) : undefined
    case "town": case "hub": return goTown(p)
    case "go": { const n = parseInt(rest, 10); if (SPOTS[n - 1] !== undefined) return goSpot(p, SPOTS[n - 1]); return say(p, "!go " + SPOTS.map((g, i) => (i + 1) + " " + GENRES[g].place[0]).join(" / "), "!go " + SPOTS.map((g, i) => (i + 1) + " " + GENRES[g].place[1]).join(" / "), "#FFB347") }
    case "shop": case "menu": return call("openShop", p.id, false)
    case "videos": return showVideos(p)
    case "video": {
      const v = p.vids.find((x) => x.n === parseInt(rest, 10))
      if (!v) return say(p, "その番号の動画はありません（直近 " + CFG.videoKeep + " 本まで）", "No video with that number (last " + CFG.videoKeep + " are kept)", "#FFB347")
      for (const l of videoLines(p, v)) call("sendMessage", p.id, l[0], { color: l[1] })
      return
    }
    case "rank":
      say(p, "-- 登録者数 --", "-- Subscribers --", "#FFD700"); rankLines(p, "subs", "").forEach((l) => call("sendMessage", p.id, l, { color: "#FFFFFF" }))
      say(p, "-- 総再生数 --", "-- Total views --", "#6EC6FF"); rankLines(p, "totalViews", "").forEach((l) => call("sendMessage", p.id, l, { color: "#FFFFFF" }))
      say(p, "-- コイン --", "-- Coins --", "#FFB347"); rankLines(p, "coins", "").forEach((l) => call("sendMessage", p.id, l, { color: "#FFFFFF" }))
      say(p, "-- 事務所 --", "-- Agencies --", "#C58BFF"); agRankLines(p, 5).forEach((l) => call("sendMessage", p.id, l, { color: "#FFFFFF" }))
      return
    case "stats": return call("sendMessage", p.id, statsText(p), { color: "#6EC6FF" })
    case "items": return p.items.forEach((it, i) => call("sendMessage", p.id, (i + 1) + ". " + itemName(p, it) + "  " + (it.u == null ? t(p.id, "収納中", "stored") : t(p.id, "配置中", "placed")) + "  " + effText(p, it), { color: it.u == null ? "#999999" : "#FFFFFF" }))
    case "place": case "store": {
      const it = p.items[parseInt(a[1], 10) - 1]
      if (!it) return say(p, "番号を指定してください。!items で確認できます", "Give an item number. See !items", "#FFB347")
      if (c === "store") return storeItem(p, it)
      const w = (a[2] || "auto").toLowerCase(), n = parseInt(w, 10)
      return placeItem(p, it, w === "here" ? "here" : n >= 1 ? n - 1 : "auto")
    }
    case "collab": return collab(p)
    case "accept": return answer(p, true)
    case "deny": return answer(p, false)
    case "agency": return agencyCmd(p, (a[1] || "").toLowerCase(), a.slice(2).join(" "))
    case "pctext": {
      if (!isAdmin(p)) return say(p, "このコマンドは管理者専用です", "Admins only", "#FF8888")
      const a = rest.split(/\s+/).filter(Boolean).map(Number)
      if (!a.length || a.some((n) => !isFinite(n))) return say(p, "PCの文字の位置と大きさ: !pctext 高さ 大きさ（例: !pctext -0.2 0.8）。今は " + W.pcText.join(" "), "PC text position and size: !pctext <up> <size> (e.g. !pctext -0.2 0.8). Now " + W.pcText.join(" "))
      W.pcText = [clamp(a[0], -3, 3), clamp(a[1] || W.pcText[1], 0.2, 4)]
      call("setLobbyDbValue", KEY("pctext2"), JSON.stringify(W.pcText))
      for (const id in P) deskRetext(P[id])
      return say(p, "PCの文字を 高さ " + W.pcText[0] + "、大きさ " + W.pcText[1] + " にしました", "PC text set to up " + W.pcText[0] + ", size " + W.pcText[1], "#7CFC8A")
    }
    case "buildworld":
      if (!isAdmin(p)) return say(p, "管理者専用コマンドです", "Admins only", "#FF8888")
      if (rest === "stop") return stopBuild(p)
      return askBuild(p)
    case "dev":
      if (!isAdmin(p)) return say(p, "管理者専用コマンドです", "Admins only", "#FF8888")
      return dev(p, a[1], parseInt(a[2], 10))
  }
  say(p, "不明なコマンドです。!help で一覧を表示", "Unknown command. Type !help", "#FFB347")
}
function agencyCmd(p, s, arg) {
  const r = agOf(p), k = arg.trim().toLowerCase()
  if (s === "create") return agCreate(p, arg)
  if (s === "invite") return agInvite(p, findPlayer(arg))
  if (s === "join") return agApply(p, agencyTop().find((x) => x.n.toLowerCase() === k))
  if (s === "leave") return agLeave(p)
  if (s === "disband") return agDisband(p)
  if (s === "rank") return agRankLines(p, 10).forEach((l) => call("sendMessage", p.id, l, { color: "#C58BFF" }))
  if ((s === "accept" || s === "deny") && r) return agDecide(p, Object.keys(r.q || {}).find((d) => r.q[d].toLowerCase() === k), s === "accept")
  if (s === "kick" && r) return agKick(p, Object.keys(r.m).find((d) => r.m[d].n.toLowerCase() === k))
  if (r) return call("sendMessage", p.id, SHOP.agency(p)[0][1].customTitle + "  " + SHOP.agency(p)[0][1].description, { color: "#C58BFF" })
  say(p, "事務所に所属していません。!agency create 名前 で設立（" + comma(CFG.agencyCost) + " コイン）", "You are not in an agency. Found one with !agency create <name> (" + comma(CFG.agencyCost) + " coins)", "#FFB347")
}
function dev(p, k, n) {
  if (k === "coins" && n >= 0) { p.coins = n; mark(p, "coins"); syncCoins(p) }
  else if (k === "subs" && n >= 0) { p.subs = n; mark(p, "subs"); checkAwards(p) }
  else if (k === "mats") { for (const g of PLAY) for (let r = 0; r < 4; r++) p.mats[g][r] = Math.min(CFG.matCap, p.mats[g][r] + 3); mark(p, "mats") }
  else return say(p, "!dev coins 数値 / !dev subs 数値 / !dev mats", "!dev coins <n> / !dev subs <n> / !dev mats", "#FFB347")
  dirtyShop(p, "gear", "furn"); deskDirty(p)
  say(p, "変更しました", "Done", "#7CFC8A")
}

/* ============================ 街の設計図 ============================ */
/* アスレチックの足場 i の「立つ位置」。らせん状に1段ずつ高くなる */
function stepPos(i) {
  const s = CFG.spots.challenge, a = -0.5 + i * 0.4
  return [Math.round(s.center[0] + Math.cos(a) * s.radius), 2 + i, Math.round(s.center[1] + Math.sin(a) * s.radius)]
}
/* お化け屋敷の迷路。シード固定なので建築と判定で必ず同じ形になる */
const MAZE = (() => {
  const s = CFG.spots.horror, n = s.cells
  let seed = s.seed
  const r = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216 }
  const open = new Set(), seen = new Set(["0,0"]), stack = [[0, 0]], link = (a, b) => [a.join(), b.join()].sort().join("|")
  while (stack.length) {
    const c = stack[stack.length - 1]
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((d) => [c[0] + d[0], c[1] + d[1]]).filter((q) => q[0] >= 0 && q[1] >= 0 && q[0] < n && q[1] < n && !seen.has(q.join()))
    if (!next.length) { stack.pop(); continue }
    const q = next[Math.floor(r() * next.length)]
    open.add(link(c, q)); seen.add(q.join()); stack.push(q)
  }
  const isOpen = (a, b) => open.has(link(a, b))
  const path = (from, to) => {
    const prev = { [from.join()]: null }, queue = [from]
    while (queue.length) {
      const c = queue.shift()
      if (c.join() === to.join()) { const out = []; for (let k = c.join(); k; k = prev[k]) out.unshift(k.split(",").map(Number)); return out }
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = [c[0] + d[0], c[1] + d[1]]; if (isOpen(c, q) && !(q.join() in prev)) { prev[q.join()] = c.join(); queue.push(q) } }
    }
    return []
  }
  const way = path([n - 1, s.enterRow], s.camCell), out = path(s.camCell, [n - 1, s.exitRow])
  const at = (list, f) => list[Math.floor((list.length - 1) * f)].join()
  const back = out.filter((c) => !way.some((d) => d.join() === c.join()))     /* 帰り道だけで通るマス */
  return { n, isOpen, way, out, scares: new Set([at(way, 0.3), at(way, 0.75), at(back, 0.5)]), hurdles: [at(way, 0.45), at(back, 0.7)], webs: [at(way, 0.6), at(back, 0.3)] }
})()
const mazeCell = (c) => [CFG.spots.horror.min[0] + c[0] * 3 + 1, 1, CFG.spots.horror.min[1] + c[1] * 3 + 1]

/* 建築手順を [最小, 最大, ブロック] の列で返す。すべて街の相対座標 */
function plan() {
  const ops = [], check = { rooms: [], spots: [] }
  /* 建てた直後はまだ読み込まれているので、確認もその場で行う */
  const verify = (kind, list) => { check[kind].push(list); ops.push({ kind, list }) }
  const R = (x1, y1, z1, x2, y2, z2, b) => {
    const lo = [Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)], hi = [Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)]
    for (let x = lo[0]; x <= hi[0]; x += 16) for (let y = lo[1]; y <= hi[1]; y += 8) for (let z = lo[2]; z <= hi[2]; z += 16)
      ops.push([[x, y, z], [Math.min(x + 15, hi[0]), Math.min(y + 7, hi[1]), Math.min(z + 15, hi[2])], b])
  }
  const B = (x, y, z, b) => R(x, y, z, x, y, z, b)
  const walls = (x1, z1, x2, z2, y1, y2, b) => { R(x1, y1, z1, x2, y2, z1, b); R(x1, y1, z2, x2, y2, z2, b); R(x1, y1, z1, x1, y2, z2, b); R(x2, y1, z1, x2, y2, z2, b) }

  /* 地面 -> 空間を空ける -> 外周の見えない壁 */
  const X = AREA.x, Z = AREA.z
  R(X[0], -1, Z[0], X[1], -1, Z[1], "Smooth Stone")
  R(X[0], 0, Z[0], X[1], 0, Z[1], "Grass Block")
  R(X[0], 1, Z[0], X[1], AREA.y[1], Z[1], "Air")
  walls(X[0], Z[0], X[1], Z[1], 1, 5, "Invisible Solid")

  /* 通りと広場 */
  R(-40, 0, 20, 40, 0, 26, "Gray Concrete")
  for (let x = -38; x <= 38; x += 4) R(x, 0, 23, x + 1, 0, 23, "White Concrete")
  R(3, 0, 9, 9, 0, 19, "Smooth Stone")
  R(-15, 0, -110, 15, 0, 8, "Smooth Stone")
  R(-2, 0, -110, 14, 0, 8, "Light Gray Concrete")
  for (const x of [-36, -21, -8, 6, 21, 36]) for (const z of [20, 26]) { if (x === 6 && z === 20) continue; R(x, 1, z, x, 3, z, "Pine Fence"); B(x, 4, z, "Glow Lamp") }
  for (const p of [[-12, 5], [14, 5], [-12, -14], [14, -14], [-12, -24], [14, -24], [-12, -40], [14, -40], [-12, -56], [14, -56], [-12, -72], [14, -72], [-12, -86], [14, -86], [-12, -102], [14, -102]]) { R(p[0], 1, p[1], p[0], 3, p[1], "Pine Fence"); B(p[0], 4, p[1], "Glow Lamp") }
  for (const p of [[-8, 4], [-8, -14], [-8, -28], [-8, -38], [-8, -52], [-8, -66], [-8, -80], [-8, -94]]) {
    R(p[0] - 2, 4, p[1] - 2, p[0] + 2, 5, p[1] + 2, "Maple Leaves"); R(p[0] - 1, 6, p[1] - 1, p[0] + 1, 6, p[1] + 1, "Maple Leaves"); R(p[0], 1, p[1], p[0], 4, p[1], "Maple Log")
  }
  /* 噴水 */
  R(1, 0, -26, 7, 0, -20, "Smooth Stone"); walls(1, -26, 7, -20, 1, 1, "Block of Quartz"); R(2, 1, -25, 6, 1, -21, "Water"); R(4, 1, -23, 4, 3, -23, "Block of Quartz"); B(4, 4, -23, "Glow Lamp")
  /* 街並み */
  for (const b of [[-13, -5, "Orange Concrete", 9, "Yellow Neon"], [-4, 4, "Light Blue Concrete", 13, "Red Neon"], [5, 13, "Pink Concrete", 10, "Cyan Neon"]]) {
    R(b[0], 1, -110, b[1], b[3], -105, b[2])
    for (let y = 3; y < b[3] - 1; y += 3) R(b[0] + 1, y, -105, b[1] - 1, y + 1, -105, "Light Blue Glass")
    R(b[0] + 1, b[3], -105, b[1] - 1, b[3], -105, b[4])
  }
  /* 掲示板と案内の土台 */
  for (const x of [1, 11]) { R(x - 1, 1, -5, x + 1, 1, -5, "Block of Quartz"); R(x - 1, 2, -5, x + 1, 4, -5, "Black Concrete") }

  /* 部屋10区画 */
  CFG.rooms.forEach((c, r) => {
    const Q = (u1, y1, v1, u2, y2, v2, b) => { const a = roomRel(r, u1, y1, v1), d = roomRel(r, u2, y2, v2); R(a[0], a[1], a[2], d[0], d[1], d[2], b) }
    Q(0, 0, 0, 12, 0, 10, "Smooth Stone"); Q(1, 0, 1, 11, 0, 9, "Maple Wood Planks"); Q(5, 0, 0, 7, 0, 0, c.accent)
    Q(0, 1, 0, 12, 5, 0, "White Concrete"); Q(0, 1, 1, 0, 5, 9, "White Concrete"); Q(12, 1, 1, 12, 5, 9, "White Concrete"); Q(0, 1, 10, 12, 5, 10, c.accent)
    Q(0, 6, 0, 12, 6, 10, "Smooth Stone"); Q(0, 5, 0, 12, 5, 0, c.accent)
    Q(5, 1, 0, 7, 3, 0, "Air"); Q(1, 2, 0, 3, 3, 0, "Glass"); Q(9, 2, 0, 11, 3, 0, "Glass")
    for (const p of [[3, 3], [9, 3], [3, 7], [9, 7]]) Q(p[0], 6, p[1], p[0], 6, p[1], "Glow Lamp")
    verify("rooms", [[roomRel(r, 6, 5, 10), c.accent], [roomRel(r, 6, 0, 5), "Maple Wood Planks"], [roomRel(r, 6, 2, 0), "Air"], [roomRel(r, 0, 2, 5), "White Concrete"]])
  })

  /* 1. アスレチック */
  const A = CFG.spots.challenge
  R(-40, 0, -22, -16, 0, 8, "Lime Concrete"); R(-36, 0, -16, -20, 0, 0, "Green Concrete"); R(A.center[0], 1, A.center[1], A.center[0], 24, A.center[1], "White Concrete")
  R(-16, 1, -22, -16, 1, -11, "Pine Fence"); R(-16, 1, -2, -16, 1, 8, "Pine Fence")
  B(A.center[0], 25, A.center[1], "Red Neon")
  const colors = ["Red Concrete", "Orange Concrete", "Yellow Concrete", "Light Blue Concrete", "Magenta Concrete"]
  for (let i = 0; i < A.steps; i++) {
    const p = stepPos(i), y = p[1] - 1
    if (A.camSteps.includes(i)) { R(p[0] - 1, y, p[2] - 1, p[0] + 1, y, p[2] + 1, "Block of Quartz"); B(p[0], y + 1, p[2], "Maple Fence") }
    else if (i < 11) R(p[0], y, p[2], p[0] + 1, y, p[2] + 1, colors[i % 5])
    else B(p[0], y, p[2], colors[i % 5])
  }
  verify("spots", [[[A.center[0], 20, A.center[1]], "White Concrete"], [stepPos(21).map((v, i) => (i === 1 ? v - 1 : v)), "Block of Quartz"]])

  /* 2. レストラン */
  const K = CFG.spots.cooking
  R(16, 0, -22, 40, 0, 8, "White Concrete")
  for (let x = 17; x < 40; x += 4) for (let z = -21; z < 8; z += 4) R(x, 0, z, x + 1, 0, z + 1, "Red Concrete")
  walls(16, -22, 40, 8, 1, 5, "Bricks"); R(16, 6, -22, 40, 6, 8, "Dark Red Brick"); R(16, 1, -10, 16, 3, -6, "Air"); R(16, 5, -20, 16, 5, 6, "Yellow Neon")
  for (const z of [-20, -13, -3, 5]) R(16, 2, z, 16, 3, z + 1, "Glass")
  R(20, 1, -16, 27, 1, -16, "Kitchen Worktop"); R(33, 1, -16, 38, 1, -16, "Kitchen Worktop"); B(22, 1, -16, "Hob Frying"); B(25, 1, -16, "Hob Boiling"); B(35, 1, -16, "Hob Frying")
  R(23, 1, -8, 33, 1, -8, "Kitchen Worktop"); B(26, 2, -8, "Melon"); B(30, 2, -8, "Bread Block")
  R(20, 1, 0, 27, 1, 0, "Kitchen Worktop"); R(33, 1, 0, 38, 1, 0, "Kitchen Worktop"); B(24, 1, 0, "Hob Boiling"); B(36, 1, 0, "Hob Frying")
  for (const x of [20, 28, 36]) for (const z of [-19, -10, -2, 5]) B(x, 6, z, "Glow Lamp")
  B(K.cam[0], 1, K.cam[2], "Maple Fence")
  verify("spots", [[[16, 4, 0], "Bricks"], [[24, 1, -8], "Kitchen Worktop"], [[16, 2, -8], "Air"]])

  /* 3. お化け屋敷（迷路） */
  const H = CFG.spots.horror, hx = H.min[0], hz = H.min[1]
  R(hx, 0, hz, hx + 24, 0, hz + 24, "Darkstone Bricks"); R(hx, 5, hz, hx + 24, 5, hz + 24, "Darkstone Bricks")
  for (let c = 0; c <= H.cells; c++) for (let q = 0; q <= H.cells; q++) R(hx + c * 3, 1, hz + q * 3, hx + c * 3, 4, hz + q * 3, "Cracked Darkstone Bricks")
  for (let c = 0; c < H.cells; c++) for (let q = 0; q <= H.cells; q++) if (q === 0 || q === H.cells || !MAZE.isOpen([c, q - 1], [c, q])) R(hx + c * 3 + 1, 1, hz + q * 3, hx + c * 3 + 2, 4, hz + q * 3, "Darkstone Bricks")
  for (let q = 0; q < H.cells; q++) for (let c = 0; c <= H.cells; c++) {
    if (c === H.cells && (q === H.enterRow || q === H.exitRow)) { R(hx + 24, 1, hz + q * 3 + 1, hx + 24, 3, hz + q * 3 + 2, "Air"); R(hx + 24, 4, hz + q * 3 + 1, hx + 24, 4, hz + q * 3 + 2, "Darkstone Bricks"); continue }
    if (c === 0 || c === H.cells || !MAZE.isOpen([c - 1, q], [c, q])) R(hx + c * 3, 1, hz + q * 3 + 1, hx + c * 3, 4, hz + q * 3 + 2, "Darkstone Bricks")
  }
  for (let c = 0; c < H.cells; c++) for (let q = 0; q < H.cells; q++) if ((c * 3 + q * 5) % 7 === 0) B(hx + c * 3 + 1, 5, hz + q * 3 + 1, "Jack o'Lantern")     /* 真っ暗で詰まない程度の明かり */
  for (const k of MAZE.hurdles) { const m = mazeCell(k.split(",").map(Number)); R(m[0], 1, m[2], m[0] + 1, 1, m[2] + 1, "Mossy Stone Bricks") }
  for (const k of MAZE.webs) { const m = mazeCell(k.split(",").map(Number)); R(m[0], 1, m[2], m[0], 2, m[2], "Cobweb"); R(m[0] + 1, 1, m[2] + 1, m[0] + 1, 2, m[2] + 1, "Cobweb") }
  R(hx + 24, 6, hz + 2, hx + 24, 7, hz + 22, "Darkstone Bricks"); R(hx + 24, 7, hz + 9, hx + 24, 7, hz + 15, "Purple Neon")
  const hc = mazeCell(H.camCell)
  B(hc[0], 1, hc[2], "Maple Fence")
  verify("spots", [[[hx, 2, hz], "Cracked Darkstone Bricks"], [[hx + 24, 2, hz + H.enterRow * 3 + 1], "Air"], [[hx + 5, 5, hz + 5], "Darkstone Bricks"]])

  /* 4. ゲームセンター */
  const G = CFG.spots.gaming
  R(16, 0, -50, 40, 0, -26, "Black Concrete")
  for (let x = 18; x < 40; x += 4) R(x, 0, -48, x, 0, -28, "Purple Concrete")
  walls(16, -50, 40, -26, 1, 5, "Blue Concrete"); R(16, 6, -50, 40, 6, -26, "Black Concrete"); R(16, 1, -40, 16, 3, -36, "Air")
  R(16, 5, -48, 16, 5, -28, "Cyan Neon"); R(17, 5, -49, 39, 5, -49, "Pink Neon"); R(17, 5, -27, 39, 5, -27, "Lime Neon")
  for (const x of G.cabinets) { R(x - 1, 1, G.cabZ - 1, x + 1, 3, G.cabZ - 1, "Black Concrete"); R(x, 1, G.cabZ, x, 1, G.cabZ, "Purple Concrete"); R(x - 1, 4, G.cabZ - 1, x + 1, 4, G.cabZ - 1, "Purple Neon") }
  R(24, 0, -34, 38, 0, -29, "Bowling Alley Floor"); for (const x of [26, 31, 36]) B(x, 1, -29, "Coloured Wheel")
  for (const x of [20, 28, 36]) for (const z of [-44, -36, -30]) B(x, 6, z, "Glow Lamp")
  verify("spots", [[[40, 3, -40], "Blue Concrete"], [[G.cabinets[0], 3, G.cabZ - 1], "Black Concrete"], [[16, 2, -38], "Air"]])

  /* 5. 釣り桟橋 */
  const F = CFG.spots.travel, fz = F.rod[2]
  R(-40, 0, -80, -16, 0, -56, "Sand"); R(-40, -1, -80, -23, -1, -56, "Sand"); R(-40, 0, -80, -23, 0, -56, "Water")
  R(-39, 0, fz - 1, -16, 0, fz + 1, "Palm Wood Planks")
  for (let x = -38; x <= -23; x += 5) for (const z of [fz - 2, fz + 2]) { R(x, -1, z, x, 1, z, "Palm Log"); B(x, 2, z, "Glow Lamp") }
  for (const q of [[-19, -59], [-20, -76]]) {
    R(q[0] - 2, 6, q[1], q[0] + 2, 6, q[1], "Palm Leaves"); R(q[0], 6, q[1] - 2, q[0], 6, q[1] + 2, "Palm Leaves"); R(q[0] - 1, 7, q[1] - 1, q[0] + 1, 7, q[1] + 1, "Palm Leaves"); R(q[0], 1, q[1], q[0], 6, q[1], "Palm Log")
  }
  for (const q of [[-19, -64, "Red Concrete"], [-19, -72, "Light Blue Concrete"]]) { R(q[0], 1, q[1], q[0], 2, q[1], "Palm Fence"); R(q[0] - 1, 3, q[1] - 1, q[0] + 1, 3, q[1] + 1, "White Concrete"); R(q[0] - 1, 3, q[1], q[0] + 1, 3, q[1], q[2]); R(q[0], 3, q[1] - 1, q[0], 3, q[1] + 1, q[2]) }
  R(-40, 0, -80, -35, 0, -75, "Sand")     /* 灯台 */
  for (let y = 1; y < 13; y += 3) R(-39, y, -79, -36, y + 2, -76, y % 2 ? "White Concrete" : "Red Concrete")
  R(-40, 13, -80, -35, 13, -75, "Smooth Stone"); R(-39, 14, -79, -36, 15, -76, "Yellow Neon"); R(-39, 16, -79, -36, 16, -76, "Red Concrete")
  verify("spots", [[[-30, 0, fz], "Palm Wood Planks"], [[-30, 0, fz + 6], "Water"], [[-37, 14, -78], "Yellow Neon"]])

  /* 6. ライブステージ */
  const D = CFG.spots.music.pad, sx = D[0], sz = D[1]
  R(16, 0, -80, 40, 0, -56, "Gray Concrete"); R(17, 0, -69, 39, 0, -57, "Black Concrete")
  R(sx - 5, 1, sz - 2, sx + 10, 1, sz + 6, "Black Concrete")
  for (let i = 0; i < 9; i++) { const x = sx + (i % 3) * 2, z = sz + Math.floor(i / 3) * 2; R(x, 1, z, x + 1, 1, z + 1, i % 2 ? "Light Gray Concrete" : "White Concrete") }
  R(sx - 5, 1, sz + 6, sx + 10, 1, sz + 6, "Purple Neon")
  R(sx - 5, 2, sz - 3, sx + 10, 9, sz - 3, "Black Concrete"); R(sx - 2, 4, sz - 3, sx + 7, 8, sz - 3, "Purple Neon"); R(sx - 1, 5, sz - 3, sx + 6, 7, sz - 3, "Pink Neon")     /* 大型スクリーン */
  for (const x of [sx - 5, sx + 10]) { R(x, 2, sz + 5, x, 9, sz + 5, "Block of Iron"); R(x, 9, sz - 2, x, 9, sz + 5, "Block of Iron"); R(x, 2, sz - 2, x, 6, sz - 1, "Black Concrete"); B(x, 3, sz - 1, "Cyan Neon"); B(x, 5, sz - 1, "Cyan Neon") }
  R(sx - 5, 9, sz + 5, sx + 10, 9, sz + 5, "Block of Iron"); for (let x = sx - 3; x <= sx + 9; x += 4) B(x, 8, sz + 5, "Glow Lamp")
  for (const z of [-66, -62, -58]) for (let x = 24; x <= 38; x += 5) R(x, 1, z, x + 2, 1, z, "Maple Wood Planks")     /* 客席 */
  verify("spots", [[[sx + 2, 1, sz + 2], "White Concrete"], [[sx, 6, sz - 3], "Pink Neon"], [[sx - 5, 1, sz], "Black Concrete"]])

  /* 7. 陸上トラック */
  const TR = CFG.spots.sports
  R(-40, 0, -108, -16, 0, -84, "Red Baked Clay"); R(-37, 0, -105, -19, 0, -87, "Lime Concrete")
  for (let x = -37; x <= -19; x += 6) R(x, 0, -105, Math.min(x + 2, -19), 0, -87, "Green Concrete")
  walls(-37, -105, -19, -87, 1, 1, "Pine Fence"); R(-28, 0, -105, -28, 0, -87, "White Concrete")
  R(-18, 0, TR.gates[0][2], -16, 0, TR.gates[0][2], "Yellow Concrete")
  for (const z of [-101, -90]) R(-18, 1, z, -16, 1, z, "White Concrete")
  for (const z of [-101, -96, -91]) R(-40, 1, z, -38, 1, z, "White Concrete")
  for (const x of [-24, -32]) { R(x, 1, -108, x, 1, -106, "White Concrete"); R(x, 1, -86, x, 1, -84, "White Concrete") }
  for (const x of [-19, -15]) R(x, 1, TR.gates[0][2], x, 5, TR.gates[0][2], "Block of Iron")
  R(-19, 5, TR.gates[0][2], -15, 5, TR.gates[0][2], "Yellow Neon")
  R(-38, 1, -83, -18, 1, -82, "Light Blue Concrete"); R(-38, 2, -82, -18, 2, -82, "Light Blue Concrete")     /* 観客席 */
  for (const q of [[-37, -87], [-19, -87], [-37, -105], [-19, -105]]) { R(q[0], 1, q[1], q[0], 7, q[1], "Block of Iron"); B(q[0], 8, q[1], "Glow Lamp") }
  verify("spots", [[[-39, 0, -98], "Red Baked Clay"], [[-17, 0, TR.gates[0][2]], "Yellow Concrete"], [[-39, 1, -96], "White Concrete"]])

  /* 8. 研究所 */
  const Lb = CFG.spots.science, cz = Lb.flaskZ
  R(16, 0, -108, 40, 0, -84, "White Concrete")
  for (let x = 19; x < 40; x += 4) R(x, 0, -107, x, 0, -85, "Light Gray Concrete")
  walls(16, -108, 40, -84, 1, 5, "White Concrete"); R(16, 6, -108, 40, 6, -84, "Light Gray Concrete"); R(16, 1, -98, 16, 3, -94, "Air"); R(16, 5, -106, 16, 5, -86, "Lime Neon")
  for (const z of [-105, -91]) R(16, 2, z, 16, 3, z + 3, "Light Blue Glass")
  R(Lb.flaskX[0] - 2, 1, cz, Lb.flaskX[3] + 2, 1, cz, "Block of Quartz")
  R(20, 1, -107, 38, 1, -107, "Block of Iron"); for (let x = 20; x <= 38; x += 2) B(x, 2, -107, ["Lime Glass", "Purple Glass", "Orange Glass"][(x / 2) % 3])     /* 薬品棚 */
  R(34, 1, -95, 37, 1, -92, "Block of Iron"); R(34, 2, -95, 37, 4, -92, "Glass"); R(35, 2, -94, 36, 4, -93, "Cyan Neon"); R(34, 5, -95, 37, 5, -92, "Block of Iron")     /* 実験炉 */
  for (const x of [22, 27]) { R(x, 1, -87, x + 2, 1, -86, "Block of Iron"); R(x, 2, -86, x + 2, 3, -86, "Black Concrete"); R(x, 3, -86, x + 2, 3, -86, "Lime Neon") }     /* 計測機 */
  for (const x of [20, 28, 36]) for (const z of [-104, -98, -89]) B(x, 6, z, "Glow Lamp")
  verify("spots", [[[40, 3, -96], "White Concrete"], [[Lb.flaskX[1], 1, cz], "Block of Quartz"], [[16, 2, -96], "Air"]])

  /* 完成の目印は最後に置く。途中で止まった街を完成扱いにしないため */
  ops.push([MARK_POS, MARK_POS, MARK_BLOCK])
  return { ops, check }
}

/* ============================ 自動建築 (!buildworld) ============================ */
function askBuild(p) {
  if (W.build) return say(p, "すでに建築中です。中止は !buildworld stop", "Already building. Use !buildworld stop to cancel", "#FFB347")
  let used = false
  if (!W.ready) for (let x = -40; x <= 40 && !used; x += 10) for (let z = AREA.z[0] + 1; z <= 38 && !used; z += 11) for (const y of [1, 12, 24]) {
    const b = call("getBlock", ...abs([x, y, z]))
    if (b && b !== "Air" && b !== "Unloaded") { used = true; break }
  }
  if (!W.ready && !used) return startBuild(p)
  p.req = null
  ask(p, "build", p, {}, "街を建て直しますか？ 範囲内のブロックは上書きされます", "Rebuild the town? Blocks in the area will be overwritten")
}
function startBuild(p) {
  if (W.build) return
  for (const id in P) { if (P[id].run) cancelRun(P[id], true); closeDesk(P[id]) }
  for (const e of [...meshSet]) rmMesh(e)
  boards.length = 0; W.food.length = 0; W.pads.length = 0; W.roomSigns.length = 0; jobs.length = 0
  for (const r of rooms) { r.mesh = {}; r.cur = null; r.dirty = true }
  W.ready = false
  const pl = plan()
  W.build = { ops: pl.ops, ok: { rooms: 0, spots: 0 }, i: 0, by: p.id, pct: 0, wait: 0, moved: false, tries: 0, skip: 0, t0: nowMs() }
  say(p, "建築を開始します（" + pl.ops.length + " 手順）。完了するまで移動せずにお待ちください", "Building started (" + pl.ops.length + " steps). Please stay here until it finishes", "#7CFC8A")
  for (const id in P) warp(P[id], mid([CFG.town.spawn[0], 2, CFG.town.spawn[2]]), CFG.town.look)
}
function stopBuild(p) {
  if (!W.build) return say(p, "建築は実行されていません", "Nothing is being built", "#FFB347")
  W.build = null
  say(p, "建築を中止しました。再開は !buildworld で最初から行います", "Build cancelled. Run !buildworld to start over", "#FFB347")
}
function opLoaded(o) {
  if (o.kind) return o.list.every((c) => { const b = call("getBlock", ...abs(c[0])); return b !== undefined && b !== "Unloaded" })
  for (const x of [o[0][0], o[1][0]]) for (const y of [o[0][1], o[1][1]]) for (const z of [o[0][2], o[1][2]]) {
    const a = abs([x, y, z])
    if (call("isBlockInLoadedChunk", a[0], a[1], a[2]) !== true) { call("getBlock", a[0], a[1], a[2]); return false }
  }
  return true
}
function tickBuild(now) {
  const b = W.build, by = P[b.by]
  const next = () => { b.i++; b.tries = 0; b.wait = 0; b.moved = false }
  /* 床ができる前に落ちた人を戻す */
  if (W.n % 20 === 0) for (const id in P) { const q = call("getPosition", id); if (q && q[1] < CFG.origin[1] - 2) warp(P[id], mid([CFG.town.spawn[0], 2, CFG.town.spawn[2]])) }
  for (let n = 0; n < CFG.build.perTick && b.i < b.ops.length && !nearLimit(); n++) {
    const o = b.ops[b.i]
    if (!opLoaded(o)) {
      if (!b.wait) b.wait = now
      if (by && !b.moved && now - b.wait > 2000) { b.moved = true; warp(by, mid([(o.kind ? o.list[0][0] : o[0])[0], 26, (o.kind ? o.list[0][0] : o[0])[2]])) }     /* 遠い場所は建築者を近づけて読み込ませる */
      if (now - b.wait > 20000) { b.skip++; next(); continue }
      return
    }
    if (o.kind) { if (o.list.every((c) => call("getBlock", ...abs(c[0])) === c[1])) b.ok[o.kind]++; next(); continue }
    /* 時間切れで中断された手順は回数だけ増えて残る。3回目からは半分に割って軽くする */
    const d = [0, 1, 2].sort((x, y) => (o[1][y] - o[0][y]) - (o[1][x] - o[0][x]))[0]
    if (++b.tries > 2 && o[1][d] > o[0][d]) {
      const h1 = o[1].slice(), l2 = o[0].slice()
      h1[d] = Math.floor((o[0][d] + o[1][d]) / 2); l2[d] = h1[d] + 1
      b.ops.splice(b.i, 1, [o[0], h1, o[2]], [l2, o[1], o[2]])
      b.tries = 0
      return
    }
    if (b.tries > 20) { b.skip++; next(); continue }
    try { api.setBlockRect(abs(o[0]), abs(o[1]), o[2]); next() } catch (e) { logErr("build " + o[2], e); if (b.tries >= 2) { b.skip++; next() } }
  }
  const pct = Math.floor((b.i / b.ops.length) * 10) * 10
  if (pct > b.pct) { b.pct = pct; if (by && pct < 100) say(by, "建築中 " + pct + "%", "Building " + pct + "%", "#AAAAAA") }
  if (b.i >= b.ops.length) finishBuild(now)
}
function finishBuild(now) {
  const b = W.build, by = P[b.by]
  W.build = null
  const nr = b.ok.rooms, ns = b.ok.spots, all = SPOTS.length, good = nr === 10 && ns === all && !b.skip
  if (by) say(by, "建築完了: 部屋 " + nr + "/10、ロケ地 " + ns + "/" + all + "、失敗 " + b.skip + " 件（" + Math.round((now - b.t0) / 1000) + "秒）" + (good ? "" : "。もう一度 !buildworld を実行してください"),
    "Build finished: rooms " + nr + "/10, spots " + ns + "/" + all + ", failed steps " + b.skip + " (" + Math.round((now - b.t0) / 1000) + "s)" + (good ? "" : ". Please run !buildworld again"), good ? "#7CFC8A" : "#FF8888")
  worldReady()
}
/* 街が使える状態になった時に1回だけ呼ぶ */
function worldReady() {
  W.ready = W.checked = true
  for (const r of rooms) { r.cur = null; r.dirty = true }
  townMeshes()
  for (const id in P) if (P[id].loaded) { if (P[id].lang) goHome(P[id]); else warp(P[id], mid(CFG.town.spawn), CFG.town.look) }
}
function checkWorld() {
  const b = call("getBlock", ...abs(MARK_POS))
  if (b === undefined || b === "Unloaded") return
  W.checked = true
  if (b === MARK_BLOCK) return worldReady()
  W.old = OLD_MARKS.includes(b)
  for (const id in P) if (P[id].loaded && P[id].lang && isAdmin(P[id])) askTown(P[id])
}
function askTown(p) {
  if (W.old) say(p, "ロケ地が8か所に増えました。!buildworld で街を建て直してください（セーブデータはそのまま残ります）", "There are 8 film spots now. Run !buildworld to rebuild the town (save data is kept)", "#FFD700")
  else say(p, "街がまだありません。!buildworld で自動建築できます", "The town is not built yet. Run !buildworld", "#FFD700")
}

/* ============================ 街のメッシュ（看板・受付・カメラ） ============================ */
function townMeshes() {
  const at = (x, y, z) => { const a = abs([0, 0, 0]); return [a[0] + x, a[1] + y, a[2] + z] }
  const add = (fn) => jobs.push(fn)
  const T = (jp, en) => (p) => t(p.id, jp, en)
  const npc = (pos, head, title, sub, prompt, info, color) => add(() => {
    const e = mkMesh("Person", { size: 1, pose: "standing", textures: { head }, hideDist: 60 }, pos, title({ id: "" }))
    setInter(e, info); setLabel(e, title, sub, prompt, color)
  })
  const cam = (x, y, z, title, prompt, info, color) => add(() => {
    const e = box(at(x + 0.5, y + 1.75, z + 0.5), 0.6, 0.5, 0.8, [24, 24, 30], null, title({ id: "" }))
    setInter(e, info); setLabel(e, title, null, prompt, color)
  })
  /* 部屋の表札 */
  CFG.rooms.forEach((c, r) => add(() => {
    const m = mid(roomRel(r, 6, 4, 0)), d = c.face === "S" ? -0.6 : 0.6
    const e = box([m[0], m[1] + 0.5, m[2] + d], 2.6, 0.6, 0.12, [30, 30, 36], [60, 60, 70], "No." + (r + 1))
    if (e === null) return
    W.roomSigns.push(e)
    const own = () => (rooms[r].owner ? P[rooms[r].owner] : null)
    setLabel(e, (p) => "No." + (r + 1) + " " + (own() ? own().name : t(p.id, "空室", "Vacant")), (p) => (own() ? t(p.id, "登録者 ", "Subs ") + fmt(p, own().subs) : ""), null, "#FFD700")
  }))
  /* ロケ地の看板 */
  SPOTS.forEach((g, i) => add(() => {
    const G = GENRES[g], m = mid(CFG.spots[G.k].sign), n = (i + 1) + ". "
    setLabel(box([m[0], m[1] + 1.6, m[2]], 0.5, 1.2, 0.5, [40, 40, 48], [70, 70, 90], G.place[0] + " / " + G.place[1]), T(n + G.place[0] + "（" + G.jp + "）", n + G.place[1] + " (" + G.en + ")"), T(G.how[0], G.how[1]), null, G.color)
  }))
  npc(mid([6, 1, -4]), "general", T("案内係", "Guide"), T("右クリックで遊び方", "Interact for help"), T("遊び方を聞く", "Ask for help"), { k: "guide" }, "#7CFC8A")
  /* 掲示板。文字は小さな箱の右 0.6 ブロックから始まり、箱の 2.1 ブロック上が上端になるので、箱は黒い板の左外に置く。
     斜めから見ると板にめり込むため、壁越しに表示し、遠くでは消す */
  const board = (x, title, make) => add(() => {
    const e = mkMesh("Box", boxOpts(0.02, 0.02, 0.02, [20, 20, 24], null, 20), at(x + 2.45, 2.75, -3.6), title[0] + " / " + title[1])
    if (e === null) return
    boards.push({ eid: e, last: {}, make: (p) => [st(tp(p, title) + "\n", "#FFD700", 46, "700")].concat(make(p)) })
  })
  board(1, ["事務所ランキング（総登録者数）", "Agency ranking (total subs)"], (p) => agRankLines(p, 6).map((l) => st(l + "\n", "#FFFFFF", 38)))
  board(11, ["クリエイターランキング", "Top creators"], (p) => {
    const now = nowMs(), g = trendAt(now)
    return [st(t(p.id, "今のトレンド: ", "Trending: ") + gName(p, g) + " x2.0\n", GENRES[g].color, 38, "700")].concat(rankLines(p, "subs", t(p.id, "人", " subs")).map((l) => st(l + "\n", "#FFFFFF", 38)))
  })
  /* 1. アスレチック */
  npc(mid(CFG.spots.challenge.start), "trader_blue", T("アスレチック受付", "Obby desk"), T("ここから挑戦開始", "Start the climb here"), T("挑戦を始める", "Start climbing"), { k: "ch" }, GENRES[0].color)
  CFG.spots.challenge.camSteps.forEach((n, i) => {
    const s = stepPos(n), r = [["N", "R"], ["R", "SR"], ["SR", "SSR"], ["SSR", "SSR"]][i]
    cam(s[0], s[1], s[2], T("カメラ" + (i + 1) + "  狙い目 " + (r[0] === r[1] ? r[0] : r[0] + "-" + r[1]), "Camera " + (i + 1) + "  Aim " + (r[0] === r[1] ? r[0] : r[0] + "-" + r[1])), T("撮影する", "Film"), { k: "chcam", i }, GENRES[0].color)
  })
  /* 2. レストラン */
  npc(mid(CFG.spots.cooking.start), "chef", T("シェフ", "Chef"), T("40秒の食材集め", "40-second food hunt"), T("撮影を始める", "Start filming"), { k: "ck" }, GENRES[1].color)
  cam(CFG.spots.cooking.cam[0], 1, CFG.spots.cooking.cam[2], T("撮影台", "Filming stand"), T("撮影する", "Film"), { k: "ckcam" }, GENRES[1].color)
  CFG.spots.cooking.points.forEach((q, i) => add(() => {
    const m = mid(q), e = mkMesh("BloxdBlock", { blockName: FOODS[i], size: 0.7, autoRotate: true, hideDist: 50 }, [m[0], m[1] + 0.6, m[2]])
    if (e === null) return
    W.food[i] = e
    call("setTargetedPlayerSettingForEveryone", e, "canAttack", false, true)
    call("setTargetedPlayerSettingForEveryone", e, "canSee", false, true)
  }))
  /* 3. お化け屋敷 */
  npc(mid(CFG.spots.horror.start), "wizard", T("お化け屋敷受付", "Haunted house desk"), T("速い脱出ほど高レア", "Faster escape, rarer footage"), T("撮影を始める", "Start filming"), { k: "hr" }, GENRES[2].color)
  const hc = mazeCell(CFG.spots.horror.camCell)
  cam(hc[0], 1, hc[2], T("最深部のカメラ", "Deepest camera"), T("撮影する", "Film"), { k: "hrcam" }, GENRES[2].color)
  /* 4. ゲームセンター */
  for (const x of CFG.spots.gaming.cabinets) add(() => {
    const m = mid([x, 2, CFG.spots.gaming.cabZ]), e = box([m[0], m[1] + 0.45, m[2] - 0.2], 1.6, 1.1, 0.5, [15, 15, 22], [60, 130, 255], "GAME")
    setInter(e, { k: "gm" }); setLabel(e, T("ゲーム筐体", "Game cabinet"), null, T("プレイして撮影", "Play and film"), GENRES[3].color)
  })
  /* 5. 釣り桟橋 */
  npc(mid(CFG.spots.travel.rod), "farmer_gill", T("釣り名人", "Fishing master"), T("大物ほど高レア", "Bigger fish, rarer footage"), T("釣りを撮影する", "Film fishing"), { k: "fish" }, GENRES[5].color)
  /* 6. ライブステージ。光るパネルは挑戦中の本人にだけ見せる */
  npc(mid(CFG.spots.music.start), "tentacle_girl", T("ライブ監督", "Stage director"), T("光るパネルを10回踏む", "Step on 10 glowing panels"), T("ステージに立つ", "Get on stage"), { k: "dance" }, GENRES[6].color)
  for (let i = 0; i < 9; i++) add(() => {
    const q = padPos(i), e = box(at(q[0], q[1] + 0.07, q[2]), 1.9, 0.14, 1.9, [255, 120, 210], [255, 90, 200])
    if (e === null) return
    W.pads[i] = e
    call("setTargetedPlayerSettingForEveryone", e, "canAttack", false, true)
    call("setTargetedPlayerSettingForEveryone", e, "canSee", false, true)
  })
  /* 7. 陸上トラック */
  npc(mid(CFG.spots.sports.start), "trader", T("陸上コーチ", "Track coach"), T("1周のタイムを計測", "One timed lap"), T("レースを始める", "Start the race"), { k: "race" }, GENRES[7].color)
  /* 8. 研究所 */
  npc(mid(CFG.spots.science.start), "portal_mage", T("研究員", "Scientist"), T("順番を覚えて調合", "Remember the order and mix"), T("実験を始める", "Start the experiment"), { k: "lab" }, GENRES[8].color)
  FLASKS.forEach((f, i) => add(() => {
    const m = mid([CFG.spots.science.flaskX[i], 2, CFG.spots.science.flaskZ]), e = mkMesh("BloxdBlock", { blockName: f[2], size: [0.55, 0.75, 0.55], hideDist: 50 }, [m[0], m[1] + 0.375, m[2]])
    setInter(e, { k: "flask", i }); setLabel(e, T(f[0], f[1]), null, T("この薬品を入れる", "Add this one"), f[3])
  }))
}

/* ============================ メインループ ============================ */
function init() {
  W.inited = true
  sweepMeshes()
  call("setMaxPlayers", 9, 10)
  tryAgencies()
}
function tryAgencies() {
  if (AG.ok) return
  try { loadAgencies() } catch (e) { logErr("load.agency", e); return later(3000, tryAgencies) }
  for (const id in P) if (P[id].loaded && P[id].lang) agJoinSync(P[id])
}
function mainTick() {
  const now = nowMs(), n = W.n++
  if (!W.inited) init()
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= now) { const f = timers[i].fn; timers.splice(i, 1); guard("timer", f)() }
  if (W.build) guard("build", tickBuild)(now)
  else if (!W.checked && n % 10 === 0) checkWorld()
  for (let i = 0; i < 3 && jobs.length && !nearLimit(); i++) guard("job", jobs.shift())()
  if (W.ready && n % 5 === 0) { const r = rooms.findIndex((x, i) => x.dirty && (i + n) % 3 === 0); if (r >= 0) renderRoom(r) }
  if (n % 40 === 0) syncPlayers()
  if (n % 20 === 0) { tickTrend(now); leanCheck() }
  if (n % 60 === 7) refreshBoards()
  if (n % 200 === 11) refreshRoomSigns()
  if (n % 200 === 101) saveAgencies()
  let k = 0
  for (const id in P) { const p = P[id]; guard("player", tickPlayer)(p, now, n + k++ * 3); if (nearLimit()) break }
}
/* 参加・退出のコールバックを取りこぼした時（コード保存直後など）の補正 */
function syncPlayers() {
  const ids = call("getPlayerIds")
  if (!Array.isArray(ids)) return
  for (const id of ids) if (!P[id]) join(id)
  for (const id in P) if (!ids.includes(id)) leave(id)
}
function tickPlayer(p, now, n) {
  if (!p.loaded) { if (now >= p.nextLoad) tryLoad(p); return }
  if (p.shopDirty.size) tickShop(p)
  if (p.qte && now > p.qte.exp) { call("deleteQTE", p.id, p.qte.id); endQte(p, false) }
  if (p.rev && n % 2 === 0) tickReveal(p, now)
  if (p.run && n % 4 === 0 && RUN_TICK[p.run.k]) RUN_TICK[p.run.k](p, now)
  if (p.pc.st === "boot" && n % 4 === 0) tickBoot(p, now)
  if (p.job && n % 6 === 0) tickJob(p, now)
  if (p.desk && n % 5 === 0) tickDesk(p, n)
  if (p.lowerEnd && now > p.lowerEnd) clearLower(p)
  if (n % 20 !== 0) return
  /* ここから下は1秒ごと */
  if (p.live) tickLive(p, now)
  if (p.misc.flame && now > p.misc.flame.until && !p.rev) {
    p.misc.flame = null; mark(p, "misc"); deskDirty(p)
    say(p, "炎上が落ち着きました（失った登録者は戻りません）", "The backlash faded (lost subs did not return)", "#BBBBBB")
  }
  if (p.req && now > p.req.exp) p.req = null
  if (p.dirtyAt && now - p.dirtyAt > 4000) flush(p)
  if (!p.lang) return
  tickSponsor(p, now)
  tickPc(p, now)
  if (!p.rev && !p.live) checkFeats(p)
  tutShow(p)
  if (p.talkEnd && now > p.talkEnd) talkNext(p)
  if (!p.desk && p.solo !== Object.keys(P).length < 2) mainButtons(p)
  hud(p, now)
  leaderVals(p)
  const r = agOf(p)
  if (r && r.m[p.db] && r.m[p.db].s !== p.subs) { r.m[p.db].s = p.subs; AG.dirty.add(r.id) }
  if (!W.ready) return
  const pos = call("getPosition", p.id)
  if (pos && pos[1] < CFG.origin[1] - 15) goTown(p)
}

/* ============================ Bloxd コールバック ============================ */
tick = guard("tick", mainTick)
onPlayerJoin = guard("join", (id, fromGameReset) => { const keep = !!(fromGameReset && P[id] && P[id].lang); if (fromGameReset && P[id]) leave(id); join(id, keep) })
onPlayerLeave = guard("leave", (id) => leave(id))
onPlayerChat = guard("chat", (id, msg) => {
  const p = P[id]
  if (!p || typeof msg !== "string" || msg[0] !== "!") return
  command(p, msg)
  return false
})
onPlayerAltAction = guard("altAction", (id, x, y, z, block, eid) => act(id, x, y, z, eid))
onPlayerClick = guard("click", (id, alt, x, y, z, block, eid) => act(id, x, y, z, eid))
onPlayerFinishQTE = guard("qte", (id, qid, result) => { const p = P[id]; if (p && p.qte && p.qte.id === qid) endQte(p, !!result) })
onPlayerBoughtShopItem = guard("buy", (id, cat, key, item, input) => {
  const p = P[id]
  if (!p) return
  guard("handleBuy", handleBuy)(p, cat, key, input)
  if (p.loaded) syncCoins(p)     /* 購入が成立しなかった時も、画面の残高を本当の値に戻す */
})
onPlayerToggledShopMenu = guard("shopMenu", (id, open) => {
  const p = P[id]
  if (!p) return
  p.shopOpen = !!open
  if (!open && p.loaded && !p.lang && (p.asked = (p.asked || 0) + 1) <= 3) laterFor(p, 4000, () => { if (!p.lang) call("openShop", p.id, false, "lang") })
})
onPlayerPressedButton = guard("button", (id, b) => {
  const p = P[id]
  if (!p || !p.loaded) return
  if (b === "lang_jp" || b === "lang_en") return setLang(p, b.slice(5))
  if (!p.lang) return
  if (b === "pc_next") return navNext(p)
  if (b.startsWith("pc_")) return deskInput(p, b.slice(3))
  if (b === "home") goHome(p)
  else if (b === "town") goTown(p)
  else if (b === "collab") collab(p)
  else if (b === "menu") call("openShop", p.id, true)
  else if (b === "skip") skipTut(p)
  else if (b === "next") navNext(p)
})
onUiRequestResponded = guard("uiRequest", (id, rid, yes) => { const p = P[id]; if (p && p.req && p.req.ui === rid) { p.req.ui = undefined; answer(p, !!yes) } })
onRespawnRequest = guard("respawn", (id) => { const p = P[id]; if (p && W.ready) return p.room >= 0 ? homePos(p) : mid(CFG.town.spawn) })
onPlayerDamagingOtherPlayer = () => "preventDamage"
doPeriodicSave = guard("save", flushAll)
onClose = guard("close", () => { for (const id of Object.keys(P)) leave(id); flushAll() })

// NEXUS - Khai thác tài nguyên: /chop (chặt gỗ, hồi chiêu 30 giây) và /mine (đào quặng, hồi chiêu 60 giây)
// Dữ liệu cân bằng nằm ở đầu file để dễ chỉnh. Phần ghi database làm theo kiểu "so sánh rồi đổi" giống /cauca.

import { ITEMS, ITEM_BY_ID, RARITY, findItem, normalize } from "./items.js";

// ---------- Hằng số (chỉnh ở đây) ----------
export const GATHER_CFG = {
  chopCooldownMs: 30e3,
  mineCooldownMs: 60e3,
  baseWood: 2, // số gỗ mỗi lần chặt trước khi cộng buff (theo ví dụ "được 2 gỗ + 4 gỗ buff")
  baseOre: 1, // số quặng chính mỗi lần đào trước khi cộng buff
  gemChance: 0.01, // Ngọc Cổ Thụ: 1% (trọng số 10)
};

export const GATHER_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS cooldowns (user_id TEXT NOT NULL, kind TEXT NOT NULL, last_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, kind))",
];

// ---------- Luật rìu ----------
// bonus: gỗ cộng thêm; doubleChance: x2 số gỗ; coalChance: nung gỗ thành quặng than;
// saveDur: không mất độ bền; restoreChance/restoreAmount: hồi độ bền; gemBonus: cộng thêm tỉ lệ Ngọc Cổ Thụ
export const AXE_RULES = {
  axe_stone: { bonus: 0 },
  axe_copper: { bonus: 1 },
  axe_iron: { bonus: 2 },
  axe_steel: { bonus: 3, saveDur: 0.2 },
  axe_mithril: { bonus: 4, doubleChance: 0.15 },
  axe_dragon: { bonus: 5, coalChance: 0.4 },
  axe_pangu: { bonus: 6, restoreChance: 0.2, restoreAmount: 2, doubleChance: 0.05, gemBonus: 0.04 },
};

// ---------- Luật cúp ----------
// bonus: số khoáng sản cộng thêm theo độ hiếm; saveDur: không mất độ bền;
// oreBoost: cộng thêm tỉ lệ cho từng loại quặng; groupBoost: cộng thêm tỉ lệ cho cả nhóm độ hiếm
export const PICK_RULES = {
  pick_wood: {},
  pick_stone: {},
  pick_iron: { bonus: { common: 1 } },
  pick_diamond: { bonus: { uncommon: 1 }, saveDur: 0.1 },
  pick_titan: { bonus: { uncommon: 2 }, saveDur: 0.1 },
  pick_magma: { bonus: { rare: 1, uncommon: 2 }, saveDur: 0.2, oreBoost: { mat_magma: 0.095 } },
  pick_god: { bonus: { rare: 2, uncommon: 2 }, saveDur: 0.25, groupBoost: { epic: 0.1, legendary: 0.05 } },
};

// Trọng số khi đào (tổng 1000 = 100%)
export const ORE_WEIGHTS = {
  mat_pebble: 250, mat_coal: 200, mat_copper: 150, mat_iron_ore: 120, mat_silver: 80, mat_gold_ore: 65,
  mat_amethyst: 50, mat_titanium: 40, mat_diamond: 25, mat_mithril: 15, mat_magma: 5,
};
const ORE_IDS = Object.keys(ORE_WEIGHTS);
const oreRarity = id => ITEM_BY_ID[id].rarity;

const pickWeighted = (ids, weightOf, rng) => {
  const total = ids.reduce((a, id) => a + weightOf(id), 0);
  let x = rng() * total;
  for (const id of ids) {
    x -= weightOf(id);
    if (x < 0) return id;
  }
  return ids[ids.length - 1];
};

// Cộng thêm xác suất cho các nhóm quặng cùng lúc (mỗi nhóm được cộng đúng số điểm phần trăm đã ghi),
// các quặng còn lại co lại tương ứng để tổng vẫn bằng 100%
function boostAll(P, boosts) {
  const groups = boosts.map(b => ({ ids: b.ids, S: b.ids.reduce((a, id) => a + (P[id] || 0), 0), d: b.delta })).filter(g => g.S > 0);
  if (!groups.length) return;
  let S2 = groups.map(g => Math.min(1, g.S + g.d));
  const sum2 = S2.reduce((a, b) => a + b, 0);
  if (sum2 > 1) S2 = S2.map(x => x / sum2);
  const inGroup = new Set(groups.flatMap(g => g.ids));
  const otherOld = Object.keys(P).filter(id => !inGroup.has(id)).reduce((a, id) => a + P[id], 0);
  const otherNew = Math.max(0, 1 - S2.reduce((a, b) => a + b, 0));
  const down = otherOld > 0 ? otherNew / otherOld : 0;
  for (const id of Object.keys(P)) if (!inGroup.has(id)) P[id] *= down;
  groups.forEach((g, i) => g.ids.forEach(id => (P[id] *= S2[i] / g.S)));
}

// Xác suất đào ra từng loại quặng với một chiếc cúp (đã tính giới hạn nhóm và buff)
export function mineProbabilities(pick) {
  const R = PICK_RULES[pick.id] || {};
  const allowed = ORE_IDS.filter(id => pick.mines.includes(oreRarity(id)));
  const total = allowed.reduce((a, id) => a + ORE_WEIGHTS[id], 0);
  const P = Object.fromEntries(allowed.map(id => [id, ORE_WEIGHTS[id] / total]));
  const boosts = [
    ...Object.entries(R.oreBoost || {}).map(([id, delta]) => ({ ids: [id], delta })),
    ...Object.entries(R.groupBoost || {}).map(([rarity, delta]) => ({ ids: allowed.filter(id => oreRarity(id) === rarity), delta })),
  ];
  boostAll(P, boosts);
  return P;
}

// ---------- Mô phỏng một lượt chặt / đào (chưa ghi database) ----------
export function rollChop(axe, rng = Math.random) {
  const R = AXE_RULES[axe.id] || { bonus: 0 };
  const notes = [];
  let wood = GATHER_CFG.baseWood + R.bonus;
  if (R.doubleChance && rng() < R.doubleChance) {
    wood *= 2;
    notes.push("✌️ **Nhân đôi!** Số gỗ chặt được tăng gấp đôi.");
  }
  const gains = {};
  if (R.coalChance && rng() < R.coalChance) {
    gains.mat_coal = wood;
    notes.push("🔥 **Hơi thở rồng:** gỗ đã được nung thành Quặng Than!");
  } else gains.mat_wood = wood;
  if (rng() < GATHER_CFG.gemChance + (R.gemBonus || 0)) {
    gains.mat_ancient_gem = 1;
    notes.push("✨ **Hiếm có!** Bạn tìm thấy một Ngọc Cổ Thụ giữa thân cây.");
  }
  let durLoss = 1;
  if (R.saveDur && rng() < R.saveDur) {
    durLoss = 0;
    notes.push("🛡️ Rìu **không mất độ bền** lượt này.");
  }
  let durGain = 0;
  if (R.restoreChance && rng() < R.restoreChance) {
    durGain = R.restoreAmount;
    notes.push(`💚 Rìu tự **hồi ${R.restoreAmount} độ bền**.`);
  }
  return { gains, durLoss, durGain, notes, main: "mat_wood" };
}

export function rollMine(pick, rng = Math.random) {
  const R = PICK_RULES[pick.id] || {};
  const P = mineProbabilities(pick);
  const ids = Object.keys(P);
  const main = pickWeighted(ids, id => P[id], rng);
  const gains = { [main]: GATHER_CFG.baseOre };
  const notes = [];
  // Khoáng sản cộng thêm: chọn ngẫu nhiên trong nhóm độ hiếm theo trọng số gốc
  const extras = [];
  for (const [rarity, count] of Object.entries(R.bonus || {})) {
    const pool = ORE_IDS.filter(id => oreRarity(id) === rarity);
    for (let i = 0; i < count; i++) {
      const id = pickWeighted(pool, x => ORE_WEIGHTS[x], rng);
      gains[id] = (gains[id] || 0) + 1;
      extras.push(id);
    }
  }
  if (extras.length) notes.push(`🎁 **Cúp tặng thêm:** ${extras.map(id => `${ITEM_BY_ID[id].icon} ${ITEM_BY_ID[id].name}`).join(", ")}.`);
  let durLoss = 1;
  if (R.saveDur && rng() < R.saveDur) {
    durLoss = 0;
    notes.push("🛡️ Cúp **không mất độ bền** lượt này.");
  }
  return { gains, durLoss, durGain: 0, notes, main };
}

// Mô tả cúp đào được những nhóm nào (dùng chung với /item view)
export const mineCapability = pick => pick.mines.map(r => RARITY[r].n).join(", ");

// ---------- Giao diện ----------
const secret = content => ({ content, flags: 64 });
const fmt = n => Number(n).toLocaleString("vi-VN");
const eta = ms => `<t:${Math.ceil(ms / 1000)}:R>`;
const RARITY_COLOR = { common: 0x9ca3af, uncommon: 0x22c55e, rare: 0x3b82f6, epic: 0xa855f7, legendary: 0xf59e0b, mythic: 0xef4444 };

const KINDS = {
  chop: { type: "axe", cd: GATHER_CFG.chopCooldownMs, label: "rìu", tool: "🪓", title: "🪓 CHẶT GỖ", cmd: "chop", opt: "riu", color: 0x65a30d },
  mine: { type: "pickaxe", cd: GATHER_CFG.mineCooldownMs, label: "cúp", tool: "⛏️", title: "⛏️ ĐÀO QUẶNG", cmd: "mine", opt: "cup", color: 0x94a3b8 },
};

const gainLine = (id, qty) => {
  const it = ITEM_BY_ID[id];
  return `${RARITY[it.rarity].e} ${it.icon} **${it.name}** ×**${fmt(qty)}**`;
};

// ---------- Lệnh /chop và /mine ----------
export async function gather(db, me, kind, toolIn, rng = Math.random) {
  const K = KINDS[kind];
  const { results } = await db
    .prepare("SELECT item_id, qty, durability FROM inventory WHERE user_id = ? AND qty > 0 AND durability > 0")
    .bind(me.id)
    .all();
  const owned = results.filter(r => ITEM_BY_ID[r.item_id] && ITEM_BY_ID[r.item_id].type === K.type);

  let row;
  if (toolIn) {
    const it = findItem(toolIn);
    if (!it || it.type !== K.type) return secret(`❌ Hãy chọn một **${K.label}** từ danh sách gợi ý.`);
    row = owned.find(r => r.item_id === it.id);
    if (!row) return secret(`❌ Bạn không có **${it.name}** hoặc nó đã hỏng.`);
  } else {
    // Không chọn thì dùng chiếc tốt nhất đang có (giá cao nhất)
    row = owned.sort((a, b) => ITEM_BY_ID[b.item_id].price - ITEM_BY_ID[a.item_id].price)[0];
    if (!row) return secret(`❌ Bạn chưa có ${K.label} nào còn dùng được. Hãy xem \`/shop view\` để mua nhé.`);
  }
  const tool = ITEM_BY_ID[row.item_id];

  // Hồi chiêu: chiếm lượt nguyên tử để bấm nhanh liên tiếp không qua mặt được
  const now = Date.now();
  const cd = await db
    .prepare("INSERT INTO cooldowns (user_id, kind, last_at) VALUES (?, ?, ?) ON CONFLICT (user_id, kind) DO UPDATE SET last_at = excluded.last_at WHERE cooldowns.last_at <= ?")
    .bind(me.id, kind, now, now - K.cd)
    .run();
  if (cd.meta.changes === 0) {
    const last = (await db.prepare("SELECT last_at FROM cooldowns WHERE user_id = ? AND kind = ?").bind(me.id, kind).first()).last_at;
    return secret(`⏳ Bạn đang nghỉ tay, thử lại ${eta(last + K.cd)}.`);
  }

  const out = kind === "chop" ? rollChop(tool, rng) : rollMine(tool, rng);
  const newDur = Math.min(tool.durability, Math.max(0, row.durability - out.durLoss + out.durGain));
  const stmts = [db.prepare("UPDATE inventory SET durability = ? WHERE user_id = ? AND item_id = ? AND qty > 0 AND durability = ?").bind(newDur, me.id, tool.id, row.durability)];
  for (const [id, qty] of Object.entries(out.gains)) {
    stmts.push(
      db
        .prepare("INSERT INTO inventory (user_id, item_id, qty, durability) SELECT ?, ?, ?, 0 WHERE changes() > 0 ON CONFLICT (user_id, item_id) DO UPDATE SET qty = qty + excluded.qty")
        .bind(me.id, id, qty)
    );
  }
  stmts.push(db.prepare("DELETE FROM inventory WHERE user_id = ? AND item_id = ? AND durability <= 0").bind(me.id, tool.id));
  const res = await db.batch(stmts);
  if (res[0].meta.changes !== 1) return secret("⚠️ Kho đồ của bạn vừa thay đổi nên lượt này không được tính. Bạn thử lại nhé.");

  const rank = id => Object.keys(RARITY_COLOR).indexOf(ITEM_BY_ID[id].rarity);
  const lines = Object.entries(out.gains).sort((a, b) => rank(b[0]) - rank(a[0])).map(([id, qty]) => gainLine(id, qty)); // hiếm nhất lên đầu
  const topRarity = Object.keys(out.gains).map(id => ITEM_BY_ID[id].rarity).sort((a, b) => Object.keys(RARITY_COLOR).indexOf(b) - Object.keys(RARITY_COLOR).indexOf(a))[0];
  const broke = newDur <= 0 ? `\n\n🪦 **${tool.name}** đã hỏng và biến mất khỏi kho đồ, bạn cần mua cái mới.` : "";
  const mainItem = ITEM_BY_ID[out.main];
  const headline = kind === "mine" ? `Bạn đào trúng ${RARITY[mainItem.rarity].e} **${mainItem.name}** (${RARITY[mainItem.rarity].n})!` : `Bạn chặt được ${fmt(out.gains.mat_wood || out.gains.mat_coal)} khúc gỗ.`;
  return {
    embeds: [
      {
        author: { name: "NEXUS • Khai thác" },
        title: K.title,
        description: `${headline}\n\n${lines.join("\n")}${out.notes.length ? "\n\n" + out.notes.join("\n") : ""}${broke}`,
        color: topRarity === "mythic" || topRarity === "legendary" || topRarity === "epic" ? RARITY_COLOR[topRarity] : K.color,
        fields: [
          { name: `${K.tool} Độ bền ${K.label}`, value: newDur > 0 ? `**${newDur}/${tool.durability}**` : "**Đã hỏng**", inline: true },
          { name: "⏳ Lần sau", value: eta(now + K.cd), inline: true },
        ],
        footer: { text: `Hồi chiêu ${K.cd / 1000} giây • Xem nguyên liệu bằng /balance` },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

// ---------- Gợi ý tự động ----------
export async function gatherAutocomplete(db, uid, command, focused) {
  const K = KINDS[command];
  if (!K || focused.name !== K.opt) return null;
  const q = normalize(focused.value || "");
  const { results } = await db.prepare("SELECT item_id, durability FROM inventory WHERE user_id = ? AND qty > 0 AND durability > 0").bind(uid).all();
  return results
    .map(r => ({ item: ITEM_BY_ID[r.item_id], d: r.durability }))
    .filter(r => r.item && r.item.type === K.type && (!q || normalize(r.item.name).includes(q)))
    .slice(0, 25)
    .map(r => ({ name: `${r.item.icon} ${r.item.name} (độ bền ${r.d}/${r.item.durability})`.slice(0, 100), value: r.item.id }));
}

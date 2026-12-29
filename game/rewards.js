// NEXUS - Hoa Hồng Bạc / Hoa Hồng Vàng, đăng nhập hằng ngày trên web, giới thiệu bạn bè,
// bảng xếp hạng vượt link theo tuần, quỹ USD và rút tiền.
// Mọi thay đổi số dư đều đi qua batch D1 có điều kiện (changes() > 0) nên không thể cộng/trừ hai lần.

// ---------- Cấu hình (chỉnh ở đây) ----------
export const R_CFG = {
  mainGuild: "1171486374499725312",
  testGuild: "1437783494578274407",
  boosterRole: "1435512388911890452", // role Server Booster do Discord tạo
  level4Role: "1429183958943531179", // chỉ kiểm tra ở server chính
  daily: { silver: 2, streakFrom: 3, streakGold: 1, vipGold: 2 },
  link: { perProviderPerDay: 2, gold: 10, usdCents: 10 },
  referral: { gold: 200 },
  withdraw: { goldPerVnd: 2, minVnd: 10000, stepVnd: 1000, minTreasuryCents: 3500, defaultVndPerUsd: 26000 },
  // Thưởng bảng xếp hạng vượt link theo tuần (Hoa Hồng Vàng): top 1, 2, 3, rồi top 4-10
  weeklyPrizes: [1000, 700, 500, 100, 100, 100, 100, 100, 100, 100],
};

// Phần thưởng và tên từng nền tảng vượt link
export const LINK_PROVIDERS = {
  link4m: { name: "Link4m", token: 1000 },
  linkvertise: { name: "Linkvertise", token: 2000 },
  layma: { name: "Layma", token: 1500 },
};

export const REWARD_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS roses (user_id TEXT PRIMARY KEY, silver INTEGER NOT NULL DEFAULT 0, gold INTEGER NOT NULL DEFAULT 0)",
  `CREATE TABLE IF NOT EXISTS rose_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL,
    silver INTEGER NOT NULL DEFAULT 0, gold INTEGER NOT NULL DEFAULT 0, note TEXT, created_at INTEGER NOT NULL)`,
  "CREATE INDEX IF NOT EXISTS idx_rose_log_user ON rose_log (user_id, id)",
  "CREATE TABLE IF NOT EXISTS web_daily (user_id TEXT PRIMARY KEY, last_day INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, last_vip_day INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS treasury (id INTEGER PRIMARY KEY CHECK (id = 1), cents INTEGER NOT NULL DEFAULT 0)",
  `CREATE TABLE IF NOT EXISTS link_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, day INTEGER NOT NULL, week INTEGER NOT NULL,
    provider TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  "CREATE INDEX IF NOT EXISTS idx_link_log_day ON link_log (user_id, day, provider)",
  "CREATE INDEX IF NOT EXISTS idx_link_log_week ON link_log (week, user_id)",
  "CREATE TABLE IF NOT EXISTS referral_codes (user_id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE)",
  `CREATE TABLE IF NOT EXISTS referrals (
    invitee_id TEXT PRIMARY KEY, invitee_name TEXT, inviter_id TEXT NOT NULL, code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', reason TEXT, created_at INTEGER NOT NULL,
    checked_at INTEGER NOT NULL DEFAULT 0, confirmed_at INTEGER)`,
  "CREATE INDEX IF NOT EXISTS idx_referrals_inviter ON referrals (inviter_id)",
  "CREATE TABLE IF NOT EXISTS weekly_settled (week INTEGER PRIMARY KEY, settled_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS weekly_awards (week INTEGER NOT NULL, rank INTEGER NOT NULL, user_id TEXT NOT NULL, name TEXT, count INTEGER NOT NULL, gold INTEGER NOT NULL, PRIMARY KEY (week, rank))",
  `CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, user_name TEXT, vnd INTEGER NOT NULL, gold INTEGER NOT NULL,
    cost_cents INTEGER NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL, decided_at INTEGER, decided_by TEXT)`,
  "CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals (user_id, id)",
];

// ---------- Thời gian (giờ Việt Nam) ----------
export const VN_OFFSET = 7 * 3600e3;
export const DAY = 86400e3;
export const dayKey = (t = Date.now()) => Math.floor((t + VN_OFFSET) / DAY);
// Tuần bắt đầu 00:00 thứ Hai giờ Việt Nam (ngày 0 của hệ thống là thứ Năm 1/1/1970)
export const weekOfDay = d => Math.floor((d + 3) / 7);
export const weekKey = (t = Date.now()) => weekOfDay(dayKey(t));
export const weekStartMs = w => (w * 7 - 3) * DAY - VN_OFFSET;
export const weekEndMs = w => weekStartMs(w + 1);

// ---------- Định dạng ----------
export const fmtN = n => Number(n).toLocaleString("vi-VN");
export const fmtUsd = cents => "$" + (Number(cents) / 100).toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cleanName = s => String(s || "Người chơi").replace(/[\\*_~`|>@]/g, "").slice(0, 40);
const SILVER = "🌹";
const GOLD = "🌹✨";

// ---------- Discord (kiểm tra thành viên, nhắn riêng) ----------
const DAPI = "https://discord.com/api/v10";
const botHeaders = env => ({ Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" });

// state: "in" | "out" | "error"
export async function discordMember(env, guildId, userId) {
  if (!env.DISCORD_BOT_TOKEN) return { state: "error" };
  try {
    const res = await fetch(`${DAPI}/guilds/${guildId}/members/${userId}`, { headers: botHeaders(env), signal: AbortSignal.timeout(6000) });
    if (res.status === 200) {
      const m = await res.json();
      return { state: "in", roles: m.roles || [], premium: !!m.premium_since };
    }
    if (res.status === 404) {
      const j = await res.json().catch(() => ({}));
      return j.code === 10004 ? { state: "error" } : { state: "out" }; // 10004 = bot không ở trong server này
    }
    return { state: "error" };
  } catch {
    return { state: "error" };
  }
}

const boosterCache = new Map(); // nhớ kết quả 60 giây để không gọi Discord mỗi lần mở trang
export async function isBooster(env, userId) {
  const hit = boosterCache.get(userId);
  if (hit && hit.until > Date.now()) return hit.value;
  const m = await discordMember(env, R_CFG.mainGuild, userId);
  const value = m.state === "error" ? null : m.state === "in" && (m.premium || m.roles.includes(R_CFG.boosterRole));
  if (value !== null) boosterCache.set(userId, { value, until: Date.now() + (value ? 60e3 : 10e3) }); // chưa boost thì chỉ nhớ 10 giây để vừa boost xong là nhận được ngay
  return value; // null = không kiểm tra được
}

export async function sendDm(env, userId, payload) {
  if (!env.DISCORD_BOT_TOKEN) return false;
  try {
    const ch = await fetch(`${DAPI}/users/@me/channels`, { method: "POST", headers: botHeaders(env), body: JSON.stringify({ recipient_id: userId }), signal: AbortSignal.timeout(6000) });
    if (!ch.ok) return false;
    const { id } = await ch.json();
    const r = await fetch(`${DAPI}/channels/${id}/messages`, { method: "POST", headers: botHeaders(env), body: JSON.stringify(payload.embeds ? payload : { embeds: [payload] }), signal: AbortSignal.timeout(6000) });
    return r.ok;
  } catch (err) {
    console.error("Không gửi được DM:", err.message);
    return false;
  }
}

// ---------- Dữ liệu cơ bản ----------
export async function getRoses(db, id) {
  const r = await db.prepare("SELECT silver, gold FROM roses WHERE user_id = ?").bind(id).first();
  return { silver: r ? r.silver : 0, gold: r ? r.gold : 0 };
}

export async function treasuryCents(env) {
  const start = Math.max(0, Math.floor(Number(env.TREASURY_START_CENTS) || 0));
  await env.DB.prepare("INSERT OR IGNORE INTO treasury (id, cents) VALUES (1, ?)").bind(start).run();
  return (await env.DB.prepare("SELECT cents FROM treasury WHERE id = 1").first()).cents;
}

const pendingCostCents = async db => (await db.prepare("SELECT COALESCE(SUM(cost_cents), 0) AS c FROM withdrawals WHERE status = 'pending'").first()).c;

export async function linkCountsToday(db, uid, day = dayKey()) {
  const { results } = await db.prepare("SELECT provider, COUNT(*) AS n FROM link_log WHERE user_id = ? AND day = ? GROUP BY provider").bind(uid, day).all();
  return Object.fromEntries(results.map(r => [r.provider, r.n]));
}

// Tổng lượt vượt link: gồm cả các lượt cũ ghi ở bảng earn_log trước khi có bảng mới
export async function linkTotals(db, uid) {
  const legacy = (await db.prepare("SELECT COUNT(*) AS n FROM earn_log WHERE user_id = ?").bind(uid).first()).n;
  const now = (await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN week = ? THEN 1 ELSE 0 END), 0) AS w FROM link_log WHERE user_id = ?").bind(weekKey(), uid).first());
  return { total: legacy + now.n, week: now.w };
}

// ---------- Thưởng vượt link ----------
// Gọi sau khi mã đã được xác minh. Toàn bộ trong 1 giao dịch: đánh dấu dùng mã, ghi nhật ký (tối đa 2 lượt mỗi nền tảng mỗi ngày),
// cộng Token Cá + Hoa Hồng Vàng + quỹ USD, ghi lịch sử.
export async function applyLinkReward(env, auth, provider, token, now = Date.now()) {
  const P = LINK_PROVIDERS[provider];
  if (!P) return { status: 400, error: "provider_unavailable" };
  const db = env.DB;
  const day = dayKey(now);
  const L = R_CFG.link;
  await treasuryCents(env); // đảm bảo hàng quỹ đã tồn tại
  await db.prepare("INSERT OR IGNORE INTO roses (user_id) VALUES (?)").bind(auth.userId).run();

  const [used, logged, , , , , , bal, rose, tre, cnt] = await db.batch([
    db.prepare("UPDATE claims SET used = 1 WHERE token = ? AND used = 0").bind(token),
    db
      .prepare(
        "INSERT INTO link_log (user_id, day, week, provider, created_at) SELECT ?, ?, ?, ?, ? WHERE changes() > 0 AND (SELECT COUNT(*) FROM link_log WHERE user_id = ? AND day = ? AND provider = ?) < ?"
      )
      .bind(auth.userId, day, weekOfDay(day), provider, now, auth.userId, day, provider, L.perProviderPerDay),
    db.prepare("UPDATE users SET balance = balance + ? WHERE id = ? AND changes() > 0").bind(P.token, auth.userId),
    db.prepare("INSERT INTO transactions (user_id, amount, type, note, created_at) SELECT ?, ?, 'link', ?, ? WHERE changes() > 0").bind(auth.userId, P.token, `Vượt link ${P.name}`, now),
    db.prepare("UPDATE roses SET gold = gold + ? WHERE user_id = ? AND changes() > 0").bind(L.gold, auth.userId),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'link', 0, ?, ?, ? WHERE changes() > 0").bind(auth.userId, L.gold, `Vượt link ${P.name}`, now),
    db.prepare("UPDATE treasury SET cents = cents + ? WHERE id = 1 AND changes() > 0").bind(L.usdCents),
    db.prepare("SELECT balance FROM users WHERE id = ?").bind(auth.userId),
    db.prepare("SELECT gold FROM roses WHERE user_id = ?").bind(auth.userId),
    db.prepare("SELECT cents FROM treasury WHERE id = 1"),
    db.prepare("SELECT COUNT(*) AS n FROM link_log WHERE user_id = ? AND day = ? AND provider = ?").bind(auth.userId, day, provider),
  ]);
  if (used.meta.changes === 0) return { status: 409, error: "used" };
  if (logged.meta.changes === 0) return { status: 409, error: "limit_reached", provider };
  return {
    status: 200,
    ok: true,
    provider,
    providerName: P.name,
    token: P.token,
    gold: L.gold,
    usdCents: L.usdCents,
    balance: bal.results[0].balance,
    goldBalance: rose.results[0].gold,
    treasuryCents: tre.results[0].cents,
    used: cnt.results[0].n,
    limit: L.perProviderPerDay,
  };
}

// Embed gửi riêng sau khi vượt link thành công (theo mẫu của bạn)
export function linkSuccessEmbed(r) {
  const left = r.limit - r.used;
  return {
    title: "Cảm ơn bạn đã vượt link!",
    description: `💌 Cảm ơn bạn đã hoàn thành liên kết!\nBạn vừa nhận được phần thưởng:\n**+${fmtN(r.token)} Token Cá 🪙**\n**+${fmtN(r.gold)} Hoa Hồng Vàng ${GOLD}**`,
    color: 0x35c4dc,
    fields: [
      { name: "Số dư hiện tại", value: `Token Cá: **${fmtN(r.balance)}** 🪙\nHoa Hồng Vàng: **${fmtN(r.goldBalance)}** ${GOLD}` },
      { name: "Đóng góp cho NEXUS", value: `Lượt này: **+${fmtUsd(r.usdCents)}**\nTổng kho hiện tại: **${fmtUsd(r.treasuryCents)}**` },
    ],
    footer: {
      text:
        `Cảm ơn bạn đã dành thời gian ủng hộ NEXUS ❤️\n` +
        (left > 0 ? `Lượt vượt ${r.providerName} hôm nay: ${r.used}/${r.limit} (còn ${left} lượt)` : "Hẹn gặp lại bạn vào ngày mai sau 00:00!"),
    },
    timestamp: new Date().toISOString(),
  };
}

// ---------- Đăng nhập hằng ngày trên web ----------
export async function dailyStatus(env, auth) {
  const db = env.DB;
  const today = dayKey();
  const row = await db.prepare("SELECT last_day, streak, last_vip_day FROM web_daily WHERE user_id = ?").bind(auth.userId).first();
  const roses = await getRoses(db, auth.userId);
  const last = row ? row.last_day : 0;
  const claimedToday = last === today;
  const alive = last === today || last === today - 1; // bỏ lỡ 1 ngày thì chuỗi bị đặt lại
  const streak = row && alive ? row.streak : 0;
  const nextStreak = claimedToday ? streak : streak + 1;
  const booster = await isBooster(env, auth.userId);
  const D = R_CFG.daily;
  return {
    today,
    claimedToday,
    streak,
    nextStreak,
    fire: nextStreak >= D.streakFrom, // có "lửa đăng nhập" 🔥 từ ngày thứ 3
    normalReward: { silver: D.silver, gold: nextStreak >= D.streakFrom ? D.streakGold : 0 },
    vip: { booster, claimedToday: !!row && row.last_vip_day === today, gold: D.vipGold },
    roses,
    resetInMs: (today + 1) * DAY - VN_OFFSET - Date.now(),
  };
}

export async function dailyClaim(env, auth, type) {
  const db = env.DB;
  const now = Date.now();
  const today = dayKey(now);
  const D = R_CFG.daily;

  if (type === "vip") {
    const booster = await isBooster(env, auth.userId);
    if (booster === null) return { status: 503, error: "discord_unavailable" };
    if (!booster) return { status: 403, error: "not_booster" };
    const [claimed] = await db.batch([
      db
        .prepare("INSERT INTO web_daily (user_id, last_day, streak, last_vip_day) VALUES (?, 0, 0, ?) ON CONFLICT (user_id) DO UPDATE SET last_vip_day = excluded.last_vip_day WHERE web_daily.last_vip_day < excluded.last_vip_day")
        .bind(auth.userId, today),
      db.prepare("INSERT INTO roses (user_id, silver, gold) SELECT ?, 0, ? WHERE changes() > 0 ON CONFLICT (user_id) DO UPDATE SET gold = gold + excluded.gold").bind(auth.userId, D.vipGold),
      db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'daily_vip', 0, ?, 'Đăng nhập VIP', ? WHERE changes() > 0").bind(auth.userId, D.vipGold, now),
    ]);
    if (claimed.meta.changes === 0) return { status: 409, error: "already_claimed" };
    return { status: 200, ok: true, type, gold: D.vipGold, silver: 0, roses: await getRoses(db, auth.userId) };
  }

  const row = await db.prepare("SELECT last_day, streak FROM web_daily WHERE user_id = ?").bind(auth.userId).first();
  if (row && row.last_day === today) return { status: 409, error: "already_claimed" };
  const streak = row && row.last_day === today - 1 ? row.streak + 1 : 1; // bỏ lỡ một ngày thì quay về ngày 1
  const gold = streak >= D.streakFrom ? D.streakGold : 0;
  const [claimed] = await db.batch([
    db
      .prepare("INSERT INTO web_daily (user_id, last_day, streak, last_vip_day) VALUES (?, ?, ?, 0) ON CONFLICT (user_id) DO UPDATE SET last_day = excluded.last_day, streak = excluded.streak WHERE web_daily.last_day < excluded.last_day")
      .bind(auth.userId, today, streak),
    db.prepare("INSERT INTO roses (user_id, silver, gold) SELECT ?, ?, ? WHERE changes() > 0 ON CONFLICT (user_id) DO UPDATE SET silver = silver + excluded.silver, gold = gold + excluded.gold").bind(auth.userId, D.silver, gold),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'daily', ?, ?, ?, ? WHERE changes() > 0").bind(auth.userId, D.silver, gold, `Đăng nhập ngày ${streak}`, now),
  ]);
  if (claimed.meta.changes === 0) return { status: 409, error: "already_claimed" };
  return { status: 200, ok: true, type, streak, silver: D.silver, gold, roses: await getRoses(db, auth.userId) };
}

// ---------- Giới thiệu bạn bè ----------
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // bỏ các ký tự dễ nhầm (0/O, 1/l/I)
function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return "NEXUS-" + Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

export async function ensureReferralCode(db, uid) {
  const have = await db.prepare("SELECT code FROM referral_codes WHERE user_id = ?").bind(uid).first();
  if (have) return have.code;
  for (let i = 0; i < 8; i++) {
    const code = randomCode();
    // Mã là duy nhất không phân biệt hoa thường; trùng thì thử mã khác
    const r = await db.prepare("INSERT OR IGNORE INTO referral_codes (user_id, code) VALUES (?, ?)").bind(uid, code).run();
    if (r.meta.changes === 1) return code;
    const again = await db.prepare("SELECT code FROM referral_codes WHERE user_id = ?").bind(uid).first();
    if (again) return again.code;
  }
  throw new Error("Không tạo được mã giới thiệu");
}

const REASONS = {
  not_in_server: "Bạn cần tham gia server Discord NEXUS.",
  need_level4: "Bạn cần có role Level 4 ở server chính.",
  discord_unavailable: "Chưa kiểm tra được với Discord, hãy thử lại sau ít phút.",
};

// Tài khoản "mới với NEXUS": chưa từng có giao dịch, vật phẩm hay lượt vượt link
async function isNewToNexus(db, uid) {
  const q = async sql => (await db.prepare(sql).bind(uid).first()).n;
  if ((await q("SELECT COUNT(*) AS n FROM transactions WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM inventory WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM earn_log WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM link_log WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM referrals WHERE inviter_id = ?")) > 0) return false;
  return true;
}

export async function referralInfo(env, ctx, auth) {
  const db = env.DB;
  const code = await ensureReferralCode(db, auth.userId);
  // Kiểm tra lại các lời mời đang chờ xác minh của bạn (tối đa 3 người mỗi lần, mỗi người cách nhau 30 giây)
  const { results: pend } = await db.prepare("SELECT invitee_id FROM referrals WHERE inviter_id = ? AND status = 'pending' AND checked_at < ? ORDER BY created_at LIMIT 3").bind(auth.userId, Date.now() - 30e3).all();
  for (const p of pend) await referralVerify(env, ctx, p.invitee_id);

  const confirmed = (await db.prepare("SELECT COUNT(*) AS n FROM referrals WHERE inviter_id = ? AND status = 'confirmed'").bind(auth.userId).first()).n;
  const { results: hist } = await db
    .prepare("SELECT invitee_name, status, reason, created_at FROM referrals WHERE inviter_id = ? ORDER BY created_at DESC LIMIT 20")
    .bind(auth.userId)
    .all();
  const mine = await db.prepare("SELECT r.status, r.reason, r.created_at, (SELECT name FROM users WHERE id = r.inviter_id) AS inviter_name FROM referrals r WHERE r.invitee_id = ?").bind(auth.userId).first();
  return {
    code,
    confirmed,
    goldEarned: confirmed * R_CFG.referral.gold,
    reward: R_CFG.referral.gold,
    history: hist.map(h => ({ name: cleanName(h.invitee_name), status: h.status, reward: h.status === "confirmed" ? R_CFG.referral.gold : 0, reason: h.status === "pending" ? REASONS[h.reason] || null : null, at: h.created_at })),
    mine: mine ? { status: mine.status, reason: mine.status === "pending" ? REASONS[mine.reason] || null : null, inviter: mine.inviter_name ? cleanName(mine.inviter_name) : null } : null,
  };
}

export async function referralUse(env, ctx, auth, rawCode) {
  const db = env.DB;
  const code = String(rawCode || "").trim();
  if (!/^NEXUS-[A-Za-z0-9]{6,16}$/i.test(code)) return { status: 400, error: "bad_code" };
  const owner = await db.prepare("SELECT user_id FROM referral_codes WHERE code = ?").bind(code).first();
  if (!owner) return { status: 404, error: "code_not_found" };
  if (owner.user_id === auth.userId) return { status: 400, error: "self_referral" }; // tự dùng mã của mình
  const have = await db.prepare("SELECT 1 AS x FROM referrals WHERE invitee_id = ?").bind(auth.userId).first();
  if (have) return { status: 409, error: "already_referred" }; // đã gắn với một người giới thiệu
  if (!(await isNewToNexus(db, auth.userId))) return { status: 403, error: "not_new_account" };

  const ins = await db
    .prepare("INSERT OR IGNORE INTO referrals (invitee_id, inv? WHERE id = 1 AND changes() > 0").bind(L.usdCents),
    db.prepare("SELECT balance FROM users WHERE id = ?").bind(auth.userId),
    db.prepare("SELECT gold FROM roses WHERE user_id = ?").bind(auth.userId),
    db.prepare("SELECT cents FROM treasury WHERE id = 1"),
    db.prepare("SELECT COUNT(*) AS n FROM link_log WHERE user_id = ? AND day = ? AND provider = ?").bind(auth.userId, day, provider),
  ]);
  if (used.meta.changes === 0) return { status: 409, error: "used" };
  if (logged.meta.changes === 0) return { status: 409, error: "limit_reached", provider };
  return {
    status: 200,
    ok: true,
    provider,
    providerName: P.name,
    token: P.token,
    gold: L.gold,
    usdCents: L.usdCents,
    balance: bal.results[0].balance,
    goldBalance: rose.results[0].gold,
    treasuryCents: tre.results[0].cents,
    used: cnt.results[0].n,
    limit: L.perProviderPerDay,
  };
}

// Embed gửi riêng sau khi vượt link thành công (theo mẫu của bạn)
export function linkSuccessEmbed(r) {
  const left = r.limit - r.used;
  return {
    title: "Cảm ơn bạn đã vượt link!",
    description: `💌 Cảm ơn bạn đã hoàn thành liên kết!\nBạn vừa nhận được phần thưởng:\n**+${fmtN(r.token)} Token Cá 🪙**\n**+${fmtN(r.gold)} Hoa Hồng Vàng ${GOLD}**`,
    color: 0x35c4dc,
    fields: [
      { name: "Số dư hiện tại", value: `Token Cá: **${fmtN(r.balance)}** 🪙\nHoa Hồng Vàng: **${fmtN(r.goldBalance)}** ${GOLD}` },
      { name: "Đóng góp cho NEXUS", value: `Lượt này: **+${fmtUsd(r.usdCents)}**\nTổng kho hiện tại: **${fmtUsd(r.treasuryCents)}**` },
    ],
    footer: {
      text:
        `Cảm ơn bạn đã dành thời gian ủng hộ NEXUS ❤️\n` +
        (left > 0 ? `Lượt vượt ${r.providerName} hôm nay: ${r.used}/${r.limit} (còn ${left} lượt)` : "Hẹn gặp lại bạn vào ngày mai sau 00:00!"),
    },
    timestamp: new Date().toISOString(),
  };
}

// ---------- Đăng nhập hằng ngày trên web ----------
export async function dailyStatus(env, auth) {
  const db = env.DB;
  const today = dayKey();
  const row = await db.prepare("SELECT last_day, streak, last_vip_day FROM web_daily WHERE user_id = ?").bind(auth.userId).first();
  const roses = await getRoses(db, auth.userId);
  const last = row ? row.last_day : 0;
  const claimedToday = last === today;
  const alive = last === today || last === today - 1; // bỏ lỡ 1 ngày thì chuỗi bị đặt lại
  const streak = row && alive ? row.streak : 0;
  const nextStreak = claimedToday ? streak : streak + 1;
  const booster = await isBooster(env, auth.userId);
  const D = R_CFG.daily;
  return {
    today,
    claimedToday,
    streak,
    nextStreak,
    fire: nextStreak >= D.streakFrom, // có "lửa đăng nhập" 🔥 từ ngày thứ 3
    normalReward: { silver: D.silver, gold: nextStreak >= D.streakFrom ? D.streakGold : 0 },
    vip: { booster, claimedToday: !!row && row.last_vip_day === today, gold: D.vipGold },
    roses,
    resetInMs: (today + 1) * DAY - VN_OFFSET - Date.now(),
  };
}

export async function dailyClaim(env, auth, type) {
  const db = env.DB;
  const now = Date.now();
  const today = dayKey(now);
  const D = R_CFG.daily;

  if (type === "vip") {
    const booster = await isBooster(env, auth.userId);
    if (booster === null) return { status: 503, error: "discord_unavailable" };
    if (!booster) return { status: 403, error: "not_booster" };
    const [claimed] = await db.batch([
      db
        .prepare("INSERT INTO web_daily (user_id, last_day, streak, last_vip_day) VALUES (?, 0, 0, ?) ON CONFLICT (user_id) DO UPDATE SET last_vip_day = excluded.last_vip_day WHERE web_daily.last_vip_day < excluded.last_vip_day")
        .bind(auth.userId, today),
      db.prepare("INSERT INTO roses (user_id, silver, gold) SELECT ?, 0, ? WHERE changes() > 0 ON CONFLICT (user_id) DO UPDATE SET gold = gold + excluded.gold").bind(auth.userId, D.vipGold),
      db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'daily_vip', 0, ?, 'Đăng nhập VIP', ? WHERE changes() > 0").bind(auth.userId, D.vipGold, now),
    ]);
    if (claimed.meta.changes === 0) return { status: 409, error: "already_claimed" };
    return { status: 200, ok: true, type, gold: D.vipGold, silver: 0, roses: await getRoses(db, auth.userId) };
  }

  const row = await db.prepare("SELECT last_day, streak FROM web_daily WHERE user_id = ?").bind(auth.userId).first();
  if (row && row.last_day === today) return { status: 409, error: "already_claimed" };
  const streak = row && row.last_day === today - 1 ? row.streak + 1 : 1; // bỏ lỡ một ngày thì quay về ngày 1
  const gold = streak >= D.streakFrom ? D.streakGold : 0;
  const [claimed] = await db.batch([
    db
      .prepare("INSERT INTO web_daily (user_id, last_day, streak, last_vip_day) VALUES (?, ?, ?, 0) ON CONFLICT (user_id) DO UPDATE SET last_day = excluded.last_day, streak = excluded.streak WHERE web_daily.last_day < excluded.last_day")
      .bind(auth.userId, today, streak),
    db.prepare("INSERT INTO roses (user_id, silver, gold) SELECT ?, ?, ? WHERE changes() > 0 ON CONFLICT (user_id) DO UPDATE SET silver = silver + excluded.silver, gold = gold + excluded.gold").bind(auth.userId, D.silver, gold),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'daily', ?, ?, ?, ? WHERE changes() > 0").bind(auth.userId, D.silver, gold, `Đăng nhập ngày ${streak}`, now),
  ]);
  if (claimed.meta.changes === 0) return { status: 409, error: "already_claimed" };
  return { status: 200, ok: true, type, streak, silver: D.silver, gold, roses: await getRoses(db, auth.userId) };
}

// ---------- Giới thiệu bạn bè ----------
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // bỏ các ký tự dễ nhầm (0/O, 1/l/I)
function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return "NEXUS-" + Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

export async function ensureReferralCode(db, uid) {
  const have = await db.prepare("SELECT code FROM referral_codes WHERE user_id = ?").bind(uid).first();
  if (have) return have.code;
  for (let i = 0; i < 8; i++) {
    const code = randomCode();
    // Mã là duy nhất không phân biệt hoa thường; trùng thì thử mã khác
    const r = await db.prepare("INSERT OR IGNORE INTO referral_codes (user_id, code) VALUES (?, ?)").bind(uid, code).run();
    if (r.meta.changes === 1) return code;
    const again = await db.prepare("SELECT code FROM referral_codes WHERE user_id = ?").bind(uid).first();
    if (again) return again.code;
  }
  throw new Error("Không tạo được mã giới thiệu");
}

const REASONS = {
  not_in_server: "Bạn cần tham gia server Discord NEXUS.",
  need_level4: "Bạn cần có role Level 4 ở server chính.",
  discord_unavailable: "Chưa kiểm tra được với Discord, hãy thử lại sau ít phút.",
};

// Tài khoản "mới với NEXUS": chưa từng có giao dịch, vật phẩm hay lượt vượt link
async function isNewToNexus(db, uid) {
  const q = async sql => (await db.prepare(sql).bind(uid).first()).n;
  if ((await q("SELECT COUNT(*) AS n FROM transactions WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM inventory WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM earn_log WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM link_log WHERE user_id = ?")) > 0) return false;
  if ((await q("SELECT COUNT(*) AS n FROM referrals WHERE inviter_id = ?")) > 0) return false;
  return true;
}

export async function referralInfo(env, ctx, auth) {
  const db = env.DB;
  const code = await ensureReferralCode(db, auth.userId);
  // Kiểm tra lại các lời mời đang chờ xác minh của bạn (tối đa 3 người mỗi lần, mỗi người cách nhau 30 giây)
  const { results: pend } = await db.prepare("SELECT invitee_id FROM referrals WHERE inviter_id = ? AND status = 'pending' AND checked_at < ? ORDER BY created_at LIMIT 3").bind(auth.userId, Date.now() - 30e3).all();
  for (const p of pend) await referralVerify(env, ctx, p.invitee_id);

  const confirmed = (await db.prepare("SELECT COUNT(*) AS n FROM referrals WHERE inviter_id = ? AND status = 'confirmed'").bind(auth.userId).first()).n;
  const { results: hist } = await db
    .prepare("SELECT invitee_name, status, reason, created_at FROM referrals WHERE inviter_id = ? ORDER BY created_at DESC LIMIT 20")
    .bind(auth.userId)
    .all();
  const mine = await db.prepare("SELECT r.status, r.reason, r.created_at, (SELECT name FROM users WHERE id = r.inviter_id) AS inviter_name FROM referrals r WHERE r.invitee_id = ?").bind(auth.userId).first();
  return {
    code,
    confirmed,
    goldEarned: confirmed * R_CFG.referral.gold,
    reward: R_CFG.referral.gold,
    history: hist.map(h => ({ name: cleanName(h.invitee_name), status: h.status, reward: h.status === "confirmed" ? R_CFG.referral.gold : 0, reason: h.status === "pending" ? REASONS[h.reason] || null : null, at: h.created_at })),
    mine: mine ? { status: mine.status, reason: mine.status === "pending" ? REASONS[mine.reason] || null : null, inviter: mine.inviter_name ? cleanName(mine.inviter_name) : null } : null,
  };
}

export async function referralUse(env, ctx, auth, rawCode) {
  const db = env.DB;
  const code = String(rawCode || "").trim();
  if (!/^NEXUS-[A-Za-z0-9]{6,16}$/i.test(code)) return { status: 400, error: "bad_code" };
  const owner = await db.prepare("SELECT user_id FROM referral_codes WHERE code = ?").bind(code).first();
  if (!owner) return { status: 404, error: "code_not_found" };
  if (owner.user_id === auth.userId) return { status: 400, error: "self_referral" }; // tự dùng mã của mình
  const have = await db.prepare("SELECT 1 AS x FROM referrals WHERE invitee_id = ?").bind(auth.userId).first();
  if (have) return { status: 409, error: "already_referred" }; // đã gắn với một người giới thiệu
  if (!(await isNewToNexus(db, auth.userId))) return { status: 403, error: "not_new_account" };

  const ins = await db
    .prepare("INSERT OR IGNORE INTO referrals (invitee_id, invitee_name, inviter_id, code, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)")
    .bind(auth.userId, cleanName(auth.name), owner.user_id, code, Date.now())
    .run();
  if (ins.meta.changes === 0) return { status: 409, error: "already_referred" };
  const out = await referralVerify(env, ctx, auth.userId, true);
  return { status: 200, ok: true, referral: { status: out.status, reason: out.status === "pending" ? REASONS[out.reason] || null : null } };
}

// Kiểm tra điều kiện và xác nhận lời mời. Thưởng đúng 1 lần cho mỗi người được mời.
export async function referralVerify(env, ctx, inviteeId, force = false) {
  const db = env.DB;
  const now = Date.now();
  const r = await db.prepare("SELECT * FROM referrals WHERE invitee_id = ?").bind(inviteeId).first();
  if (!r) return { status: "none" };
  if (r.status !== "pending") return { status: r.status };
  if (!force && r.checked_at > now - 30e3) return { status: "pending", reason: r.reason };

  const [main, test] = await Promise.all([discordMember(env, R_CFG.mainGuild, inviteeId), discordMember(env, R_CFG.testGuild, inviteeId)]);
  let reason = null;
  if (main.state === "error" && test.state === "error") reason = "discord_unavailable";
  else if (main.state !== "in" && test.state !== "in") reason = main.state === "error" || test.state === "error" ? "discord_unavailable" : "not_in_server";
  else if (main.state === "in" && !main.roles.includes(R_CFG.level4Role)) reason = "need_level4"; // role Level 4 chỉ kiểm tra ở server chính

  if (reason) {
    await db.prepare("UPDATE referrals SET checked_at = ?, reason = ? WHERE invitee_id = ? AND status = 'pending'").bind(now, reason, inviteeId).run();
    return { status: "pending", reason };
  }

  const G = R_CFG.referral.gold;
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO roses (user_id) VALUES (?)").bind(inviteeId),
    db.prepare("INSERT OR IGNORE INTO roses (user_id) VALUES (?)").bind(r.inviter_id),
  ]);
  const [done] = await db.batch([
    db.prepare("UPDATE referrals SET status = 'confirmed', confirmed_at = ?, checked_at = ?, reason = NULL WHERE invitee_id = ? AND status = 'pending'").bind(now, now, inviteeId),
    db.prepare("UPDATE roses SET gold = gold + ? WHERE user_id = ? AND changes() > 0").bind(G, inviteeId),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'referral', 0, ?, 'Được giới thiệu', ? WHERE changes() > 0").bind(inviteeId, G, now),
    db.prepare("UPDATE roses SET gold = gold + ? WHERE user_id = ? AND changes() > 0").bind(G, r.inviter_id),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'referral', 0, ?, ?, ? WHERE changes() > 0").bind(r.inviter_id, G, `Giới thiệu ${cleanName(r.invitee_name)}`, now),
  ]);
  if (done.meta.changes === 0) return { status: "confirmed" }; // tiến trình khác đã xác nhận trước

  const inviterGold = (await getRoses(db, r.inviter_id)).gold;
  const embed = {
    title: "Giới thiệu thành công!",
    description: "🎉 Chúc mừng! Bạn đã giới thiệu thành công một thành viên mới đến với NEXUS.",
    color: 0x57f287,
    fields: [
      { name: "Thông tin giới thiệu", value: `Người chơi mới: <@${inviteeId}>\nTrạng thái: **Đã xác minh**\nPhần thưởng giới thiệu:\n**+${fmtN(G)} Hoa Hồng Vàng ${GOLD}**` },
      { name: "Số dư Hoa Hồng Vàng hiện tại", value: `**${fmtN(inviterGold)}** ${GOLD}` },
    ],
    footer: { text: "Cảm ơn bạn đã giúp cộng đồng NEXUS ngày càng phát triển! ❤️" },
    timestamp: new Date().toISOString(),
  };
  const task = sendDm(env, r.inviter_id, embed);
  if (ctx && ctx.waitUntil) ctx.waitUntil(task);
  else await task;
  return { status: "confirmed" };
}

// ---------- Bảng xếp hạng vượt link theo tuần ----------
async function settleWeek(env, ctx, w) {
  const db = env.DB;
  const { results: top } = await db
    .prepare(
      `SELECT l.user_id AS user_id, COUNT(*) AS n, MAX(l.created_at) AS last,
              COALESCE((SELECT name FROM users WHERE id = l.user_id), '') AS name
       FROM link_log l WHERE l.week = ? GROUP BY l.user_id ORDER BY n DESC, last ASC LIMIT ?`
    )
    .bind(w, R_CFG.weeklyPrizes.length)
    .all();
  const now = Date.now();
  for (const p of top) await db.prepare("INSERT OR IGNORE INTO roses (user_id) VALUES (?)").bind(p.user_id).run();
  // Đánh dấu đã chốt + trao thưởng trong cùng 1 giao dịch: nếu ai đó đã chốt rồi thì cả chuỗi không làm gì
  const batch = [db.prepare("INSERT OR IGNORE INTO weekly_settled (week, settled_at) VALUES (?, ?)").bind(w, now)];
  const awards = [];
  top.forEach((p, i) => {
    const gold = R_CFG.weeklyPrizes[i];
    batch.push(
      db.prepare("INSERT INTO weekly_awards (week, rank, user_id, name, count, gold) SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0").bind(w, i + 1, p.user_id, cleanName(p.name), p.n, gold),
      db.prepare("UPDATE roses SET gold = gold + ? WHERE user_id = ? AND changes() > 0").bind(gold, p.user_id),
      db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'weekly', 0, ?, ?, ? WHERE changes() > 0").bind(p.user_id, gold, `Hạng ${i + 1} vượt link tuần`, now)
    );
    awards.push({ userId: p.user_id, rank: i + 1, count: p.n, gold });
  });
  const res = await db.batch(batch);
  if (res[0].meta.changes === 0) return []; // tuần này đã được chốt
  for (const a of awards) {
    const task = sendDm(env, a.userId, {
      title: `🏆 Bạn đạt hạng ${a.rank} bảng xếp hạng vượt link tuần!`,
      description: `Bạn đã vượt link **${a.count}** lần trong tuần vừa rồi.\nPhần thưởng: **+${fmtN(a.gold)} Hoa Hồng Vàng ${GOLD}**`,
      color: 0xf59e0b,
    });
    if (ctx && ctx.waitUntil) ctx.waitUntil(task);
  }
  return awards;
}

// Chốt thưởng các tuần đã kết thúc (chạy khi có người xem bảng xếp hạng/mở trang kiếm Token, không cần Cron)
export async function settleWeeks(env, ctx) {
  const db = env.DB;
  const cur = weekKey();
  const firstRow = await db.prepare("SELECT MIN(week) AS w FROM link_log").first();
  if (!firstRow || firstRow.w === null || firstRow.w >= cur) return;
  const latest = (await db.prepare("SELECT MAX(week) AS w FROM weekly_settled").first()).w;
  for (let w = Math.max(firstRow.w, latest === null ? firstRow.w : latest + 1); w < cur; w++) await settleWeek(env, ctx, w);
}

const prizeOf = rank => R_CFG.weeklyPrizes[rank - 1] || 0;

export async function weeklyBoard(env, ctx) {
  const db = env.DB;
  await settleWeeks(env, ctx);
  const w = weekKey();
  const { results } = await db
    .prepare(
      `SELECT u.name AS name, u.avatar AS avatar, COUNT(*) AS n, MAX(l.created_at) AS last
       FROM link_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.week = ?
       GROUP BY l.user_id ORDER BY n DESC, last ASC LIMIT ?`
    )
    .bind(w, R_CFG.weeklyPrizes.length)
    .all();
  const { results: past } = await db.prepare("SELECT week, rank, name, count, gold FROM weekly_awards WHERE week IN (SELECT week FROM weekly_settled ORDER BY week DESC LIMIT 8) ORDER BY week DESC, rank").all();
  const byWeek = new Map();
  for (const a of past) {
    if (!byWeek.has(a.week)) byWeek.set(a.week, []);
    byWeek.get(a.week).push({ rank: a.rank, name: cleanName(a.name), count: a.count, gold: a.gold });
  }
  return {
    type: "links",
    week: { key: w, startsAt: weekStartMs(w), endsAt: weekEndMs(w) },
    prizes: R_CFG.weeklyPrizes,
    top: results.map((r, i) => ({ rank: i + 1, name: cleanName(r.name || "Người chơi"), avatar: r.avatar, count: r.n, prize: prizeOf(i + 1) })),
    history: [...byWeek.entries()].map(([week, top]) => ({ week, startsAt: weekStartMs(week), endsAt: weekEndMs(week), top })),
  };
}

// ---------- Rút tiền ----------
const vndPerUsd = env => Math.max(1000, Number(env.VND_PER_USD) || R_CFG.withdraw.defaultVndPerUsd);
export const costCents = (env, vnd) => Math.ceil((vnd * 100) / vndPerUsd(env));

// Các điều kiện rút tiền (dùng chung cho trang web và lúc gửi yêu cầu)
export function withdrawChecks(env, { gold, treasury, pending, vnd }) {
  const W = R_CFG.withdraw;
  const available = treasury - pending; // kho khả dụng = tổng kho trừ các yêu cầu đang chờ
  const needGold = vnd * W.goldPerVnd;
  const cost = costCents(env, vnd);
  return [
    { key: "gold", label: `Có ít nhất ${fmtN(W.minVnd * W.goldPerVnd)} Hoa Hồng Vàng (tương đương ${fmtN(W.minVnd)}₫)`, ok: gold >= W.minVnd * W.goldPerVnd },
    { key: "treasury", label: `Kho khả dụng có ít nhất ${fmtUsd(W.minTreasuryCents)}`, ok: available >= W.minTreasuryCents },
    { key: "after", label: `Khoản rút không làm kho khả dụng xuống dưới ${fmtUsd(W.minTreasuryCents)}`, ok: available - cost >= W.minTreasuryCents },
    { key: "amount", label: `Số dư đủ cho khoản rút ${fmtN(vnd)}₫ (cần ${fmtN(needGold)} Hoa Hồng Vàng)`, ok: gold >= needGold && vnd >= W.minVnd },
  ];
}

export async function withdrawInfo(env, auth) {
  const db = env.DB;
  const W = R_CFG.withdraw;
  const { gold } = await getRoses(db, auth.userId);
  const treasury = await treasuryCents(env);
  const pending = await pendingCostCents(db);
  const { results } = await db.prepare("SELECT id, vnd, gold, status, created_at, decided_at FROM withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT 10").bind(auth.userId).all();
  const maxVnd = Math.floor(gold / W.goldPerVnd / W.stepVnd) * W.stepVnd;
  return {
    gold,
    vndValue: Math.floor(gold / W.goldPerVnd),
    rate: { gold: W.goldPerVnd, vnd: 1 },
    treasuryCents: treasury,
    pendingCents: pending,
    availableCents: treasury - pending,
    minVnd: W.minVnd,
    stepVnd: W.stepVnd,
    maxVnd,
    minTreasuryCents: W.minTreasuryCents,
    checks: withdrawChecks(env, { gold, treasury, pending, vnd: W.minVnd }), // các điều kiện tối thiểu để rút
    hasPending: results.some(r => r.status === "pending"),
    history: results.map(r => ({ id: r.id, vnd: r.vnd, gold: r.gold, status: r.status, at: r.created_at, decidedAt: r.decided_at })),
  };
}

export async function withdrawRequest(env, ctx, auth, body) {
  const db = env.DB;
  const W = R_CFG.withdraw;
  const vnd = Math.floor(Number(body.vnd));
  const details = String(body.details || "").trim();
  if (!Number.isFinite(vnd) || vnd < W.minVnd || vnd % W.stepVnd !== 0) return { status: 400, error: "bad_amount", min: W.minVnd, step: W.stepVnd };
  if (details.length < 8 || details.length > 300) return { status: 400, error: "bad_details" };
  const goldNeeded = vnd * W.goldPerVnd;
  const cost = costCents(env, vnd);
  const treasury = await treasuryCents(env);
  const pending = await pendingCostCents(db);
  const { gold } = await getRoses(db, auth.userId);
  const failed = withdrawChecks(env, { gold, treasury, pending, vnd }).find(c => !c.ok);
  if (failed) return { status: 403, error: "not_eligible", failed: failed.key };

  const now = Date.now();
  // Một yêu cầu đang chờ mỗi người; trừ Hoa Hồng Vàng ngay khi gửi (giữ chỗ), hoàn lại nếu bị từ chối
  const [made, deducted] = await db.batch([
    db
      .prepare(
        `INSERT INTO withdrawals (user_id, user_name, vnd, gold, cost_cents, details, status, created_at)
         SELECT ?, ?, ?, ?, ?, ?, 'pending', ?
         WHERE (SELECT gold FROM roses WHERE user_id = ?) >= ?
           AND NOT EXISTS (SELECT 1 FROM withdrawals WHERE user_id = ? AND status = 'pending')
           AND (SELECT cents FROM treasury WHERE id = 1) - COALESCE((SELECT SUM(cost_cents) FROM withdrawals WHERE status = 'pending'), 0) - ? >= ?`
      )
      .bind(auth.userId, cleanName(auth.name), vnd, goldNeeded, cost, details, now, auth.userId, goldNeeded, auth.userId, cost, W.minTreasuryCents),
    db.prepare("UPDATE roses SET gold = gold - ? WHERE user_id = ? AND changes() > 0").bind(goldNeeded, auth.userId),
    db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'withdraw', 0, ?, ?, ? WHERE changes() > 0").bind(auth.userId, -goldNeeded, `Yêu cầu rút ${fmtN(vnd)}₫`, now),
  ]);
  if (made.meta.changes === 0) return { status: 409, error: "pending_exists_or_changed" };
  const row = await db.prepare("SELECT id FROM withdrawals WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1").bind(auth.userId).first();
  const task = notifyAdmins(env, { id: row.id, userId: auth.userId, name: auth.name, vnd, gold: goldNeeded, cost, details });
  if (ctx && ctx.waitUntil) ctx.waitUntil(task);
  return { status: 200, ok: true, id: row.id, goldLeft: gold - goldNeeded, deducted: deducted.meta.changes === 1 };
}

// Gửi yêu cầu rút tiền vào kênh quản trị kèm nút Đã thanh toán / Từ chối
async function notifyAdmins(env, w) {
  if (!env.DISCORD_BOT_TOKEN || !env.ADMIN_CHANNEL_ID) return;
  try {
    await fetch(`${DAPI}/channels/${env.ADMIN_CHANNEL_ID}/messages`, {
      method: "POST",
      headers: botHeaders(env),
      body: JSON.stringify({
        embeds: [
          {
            title: `💸 Yêu cầu rút tiền #${w.id}`,
            color: 0xf59e0b,
            fields: [
              { name: "Người chơi", value: `<@${w.userId}> (${cleanName(w.name)})`, inline: true },
              { name: "Số tiền", value: `**${fmtN(w.vnd)}₫**`, inline: true },
              { name: "Hoa Hồng Vàng", value: `${fmtN(w.gold)} ${GOLD}`, inline: true },
              { name: "Chi phí quỹ", value: fmtUsd(w.cost), inline: true },
              { name: "Thông tin nhận tiền", value: "```\n" + w.details.replace(/`/g, "'") + "\n```" },
            ],
            footer: { text: "Chuyển tiền xong thì bấm Đã thanh toán. Từ chối sẽ hoàn lại Hoa Hồng Vàng." },
            timestamp: new Date().toISOString(),
          },
        ],
        components: [{ type: 1, components: [{ type: 2, style: 3, label: "Đã thanh toán", emoji: { name: "✅" }, custom_id: `wd:ok:${w.id}` }, { type: 2, style: 4, label: "Từ chối", emoji: { name: "❌" }, custom_id: `wd:no:${w.id}` }] }],
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (err) {
    console.error("Không gửi được thông báo rút tiền:", err.message);
  }
}

export const isAdmin = (env, body) => {
  const uid = (body.member ? body.member.user : body.user).id;
  const ids = String(env.ADMIN_IDS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (ids.includes(uid)) return true;
  try {
    return (BigInt((body.member && body.member.permissions) || "0") & 8n) !== 0n && ids.length === 0; // chưa đặt ADMIN_IDS thì cho Quản trị viên
  } catch {
    return false;
  }
};

// Admin bấm nút trong kênh quản trị. Trả về dữ liệu để cập nhật tin nhắn.
export async function withdrawDecide(env, ctx, adminId, id, approve) {
  const db = env.DB;
  const now = Date.now();
  const w = await db.prepare("SELECT * FROM withdrawals WHERE id = ?").bind(id).first();
  if (!w) return { error: "not_found" };
  if (w.status !== "pending") return { error: "already_decided", status: w.status };
  let changed;
  if (approve) {
    // Trừ quỹ khi đã thanh toán; không đủ quỹ thì không duyệt
    const [r] = await db.batch([
      db.prepare("UPDATE withdrawals SET status = 'paid', decided_at = ?, decided_by = ? WHERE id = ? AND status = 'pending' AND (SELECT cents FROM treasury WHERE id = 1) >= cost_cents").bind(now, adminId, id),
      db.prepare("UPDATE treasury SET cents = cents - ? WHERE id = 1 AND changes() > 0").bind(w.cost_cents),
      // Xử lý xong thì xóa thông tin tài khoản nhận tiền khỏi database để không lưu dữ liệu nhạy cảm lâu hơn cần thiết
      db.prepare("UPDATE withdrawals SET details = '[đã xóa sau khi xử lý]' WHERE id = ? AND status = 'paid'").bind(id),
    ]);
    changed = r.meta.changes === 1;
    if (!changed) return { error: "treasury_short" };
  } else {
    await db.prepare("INSERT OR IGNORE INTO roses (user_id) VALUES (?)").bind(w.user_id).run();
    const [r] = await db.batch([
      db.prepare("UPDATE withdrawals SET status = 'rejected', decided_at = ?, decided_by = ? WHERE id = ? AND status = 'pending'").bind(now, adminId, id),
      db.prepare("UPDATE roses SET gold = gold + ? WHERE user_id = ? AND changes() > 0").bind(w.gold, w.user_id),
      db.prepare("INSERT INTO rose_log (user_id, kind, silver, gold, note, created_at) SELECT ?, 'withdraw_refund', 0, ?, ?, ? WHERE changes() > 0").bind(w.user_id, w.gold, `Hoàn yêu cầu rút #${id}`, now),
      db.prepare("UPDATE withdrawals SET details = '[đã xóa sau khi xử lý]' WHERE id = ? AND status = 'rejected'").bind(id),
    ]);
    changed = r.meta.changes === 1;
    if (!changed) return { error: "already_decided" };
  }
  const task = sendDm(env, w.user_id, approve
    ? { title: "✅ Yêu cầu rút tiền đã được thanh toán", description: `Khoản **${fmtN(w.vnd)}₫** (yêu cầu #${id}) đã được chuyển tới thông tin bạn cung cấp. Cảm ơn bạn đã ủng hộ NEXUS ❤️`, color: 0x57f287 }
    : { title: "❌ Yêu cầu rút tiền bị từ chối", description: `Yêu cầu **#${id}** (${fmtN(w.vnd)}₫) không được duyệt. **${fmtN(w.gold)}** Hoa Hồng Vàng ${GOLD} đã được hoàn lại vào ví của bạn.`, color: 0xed4245 });
  if (ctx && ctx.waitUntil) ctx.waitUntil(task);
  return { ok: true, approve, w };
}

// ---------- Dữ liệu ví mở rộng ----------
export async function walletExtras(env, auth) {
  const db = env.DB;
  const roses = await getRoses(db, auth.userId);
  const links = await linkTotals(db, auth.userId);
  const { results } = await db.prepare("SELECT kind, silver, gold, note, created_at AS at FROM rose_log WHERE user_id = ? ORDER BY id DESC LIMIT 10").bind(auth.userId).all();
  return { roses, links, roseHistory: results };
}

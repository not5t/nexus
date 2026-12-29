// NEXUS - Đăng nhập hằng ngày trên web: nhận Hoa Hồng Bạc 🌹 và Hoa Hồng Vàng 🌹✨
const dailyUi = { box: document.getElementById("daily-content"), tag: document.getElementById("daily-tag") };

const DAILY_ERRORS = {
  already_claimed: "Bạn đã nhận phần thưởng này hôm nay rồi.",
  not_booster: "Bạn cần đang boost server Discord NEXUS để nhận Daily VIP.",
  discord_unavailable: "Chưa kiểm tra được trạng thái boost với Discord, thử lại sau ít phút.",
};

function dailyCard(cls, icon, title, ...kids) {
  return h("article", { class: "daily-card " + cls }, h("div", { class: "daily-head" }, h("span", { class: "daily-icon", text: icon }), h("h4", { text: title })), ...kids);
}

function dailyChips(...chips) {
  return h("div", { class: "chips" }, chips.filter(Boolean).map(c => h("span", { class: "chip " + (c.cls || ""), text: c.text })));
}

async function dailyClaimNow(type, btn) {
  btn.disabled = true;
  try {
    const { status, data } = await nxCall("/api/daily/claim", { type });
    if (status === 200 && data.ok) {
      const parts = [];
      if (data.silver) parts.push("+" + data.silver + " Hoa Hồng Bạc " + ROSE_S);
      if (data.gold) parts.push("+" + data.gold + " Hoa Hồng Vàng " + ROSE_G);
      nxToast("Nhận thành công: " + parts.join(", "));
    } else if (status === 401) {
      clearToken();
    } else {
      nxToast(DAILY_ERRORS[data.error] || "Có lỗi xảy ra, thử lại sau.");
    }
  } catch {
    nxToast("Không kết nối được bot, thử lại sau.");
  }
  refreshDaily();
}

function renderDaily(d) {
  const fire = d.streak >= 3;
  const hero = h(
    "div",
    { class: "wallet-hero daily-hero" },
    h("p", { class: "wallet-label", text: "CHUỖI ĐĂNG NHẬP" }),
    h("h2", { class: "wallet-balance", text: (fire ? "🔥 " : "") + d.streak + " ngày" }),
    h("p", { class: "muted" }, "Làm mới sau ", h("strong", { "data-until": Date.now() + d.resetInMs, text: "--:--:--" }), " (00:00 giờ Việt Nam)"),
    h("p", { class: "muted" }, "Số dư: " + ROSE_S + " ", h("strong", { text: fmt(d.roses.silver) }), "  •  " + ROSE_G + " ", h("strong", { text: fmt(d.roses.gold) }))
  );

  // 1) /daily trên Discord
  const discord = dailyCard("", "💬", "1. /daily trên Discord", h("p", { class: "muted", text: "Gõ /daily trong server Discord để nhận Token Cá 🪙." }), dailyChips({ text: "Token Cá 🪙" }));

  // 2) Đăng nhập web thường
  const dots = h(
    "div",
    { class: "streak-dots" },
    [1, 2, 3].map(n => h("span", { class: "dot" + (d.streak >= n ? " on" : ""), text: n === 3 ? "Ngày 3+ 🔥" : "Ngày " + n }))
  );
  const normalBtn = h("button", { class: "btn btn-big", text: d.claimedToday ? "Đã nhận hôm nay ✅" : "Nhận phần thưởng", disabled: d.claimedToday });
  normalBtn.addEventListener("click", () => dailyClaimNow("normal", normalBtn));
  const normal = dailyCard(
    "",
    "🌹",
    "2. Đăng nhập thường",
    dailyChips({ text: "+" + d.normalReward.silver + " Bạc " + ROSE_S }, d.normalReward.gold > 0 && { text: "+" + d.normalReward.gold + " Vàng " + ROSE_G + " (lửa 🔥)", cls: "gold" }),
    dots,
    h("p", { class: "muted small", text: "Ngày 1, 2: +2 Bạc. Từ ngày 3: +2 Bạc và +1 Vàng mỗi ngày. Bỏ lỡ một ngày thì chuỗi đặt lại." }),
    normalBtn
  );

  // 3) Đăng nhập VIP (đang boost server)
  const vip = d.vip;
  const vipBtn = h("button", { class: "btn btn-big", text: vip.claimedToday ? "Đã nhận hôm nay ✅" : "Nhận Daily VIP", disabled: vip.claimedToday || vip.booster !== true });
  vipBtn.addEventListener("click", () => dailyClaimNow("vip", vipBtn));
  const vipNote =
    vip.booster === true
      ? "Bạn đang boost server NEXUS, Daily VIP đã mở khóa."
      : vip.booster === false
        ? "🔒 Cần boost server Discord NEXUS để mở khóa. Hết boost thì quyền VIP chấm dứt ngay."
        : "Chưa kiểm tra được trạng thái boost, tải lại trang sau ít phút.";
  const vipCard = dailyCard(
    "vip" + (vip.booster === true ? "" : " locked"),
    "👑",
    "3. Đăng nhập VIP",
    dailyChips({ text: "+" + vip.gold + " Vàng " + ROSE_G, cls: "gold" }),
    h("p", { class: "muted small", text: vipNote }),
    h("p", { class: "muted small", text: "Daily VIP không có lửa đăng nhập riêng. Bạn vẫn nhận được cả Daily thường lẫn Daily VIP trong cùng một ngày." }),
    vipBtn
  );

  dailyUi.tag.textContent = d.claimedToday && (vip.claimedToday || vip.booster !== true) ? "ĐÃ NHẬN" : "SẴN SÀNG";
  dailyUi.box.replaceChildren(hero, h("div", { class: "daily-grid" }, discord, normal, vipCard));
}

let dailyBusy = false;
async function refreshDaily() {
  if (!nxGate(dailyUi.box, dailyUi.tag, "nhận thưởng hằng ngày")) return;
  if (dailyBusy) return;
  dailyBusy = true;
  try {
    const { status, data } = await nxCall("/api/daily/status");
    if (status === 401 || status === 403) {
      clearToken();
      return nxGate(dailyUi.box, dailyUi.tag, "nhận thưởng hằng ngày");
    }
    if (status !== 200) throw new Error("HTTP " + status);
    renderDaily(data);
  } catch (err) {
    console.warn("Không tải được đăng nhập hằng ngày:", err);
    nxMessage(dailyUi.box, dailyUi.tag, "🔌", "Không kết nối được bot", "Thử lại sau ít phút.", "MẤT KẾT NỐI");
  } finally {
    dailyBusy = false;
  }
}

document.addEventListener("nexus:auth", refreshDaily);
document.addEventListener("nexus:api", refreshDaily);
window.addEventListener("hashchange", () => location.hash === "#dang-nhap" && refreshDaily());
refreshDaily();

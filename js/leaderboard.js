// NEXUS - Bảng xếp hạng (2 loại: Token Cá và Vượt link). Dùng getApiUrl, fmt từ dashboard.js
const lbUi = {
  box: document.getElementById("leaderboard-content"),
  tag: document.getElementById("leaderboard-tag"),
  tabs: document.querySelectorAll("[data-lb]"),
};

const LB_TYPES = {
  tokens: { tag: "TOKEN CÁ", empty: "Gõ /daily trong server để là người đầu tiên!", value: p => fmt(p.balance) + " 🪙" },
  links: { tag: "VƯỢT LINK", empty: "Vào trang Kiếm Token Cá để vượt link đầu tiên!", value: p => fmt(p.count) + " lần" },
};

let lbType = "tokens";

function lbMessage(icon, title, text, tag) {
  const box = document.createElement("div");
  box.className = "empty-state";
  for (const [el, value] of [["span", icon], ["h3", title], ["p", text]]) {
    const node = document.createElement(el);
    node.textContent = value;
    box.appendChild(node);
  }
  lbUi.tag.textContent = tag;
  lbUi.box.replaceChildren(box);
}

// Ngày/tháng theo giờ Việt Nam, tự tính để không phụ thuộc định dạng ngày của từng trình duyệt
const vnDate = ms => {
  const d = new Date(ms + 7 * 3600e3);
  return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0");
};
const prizeText = g => "+" + fmt(g) + " " + ROSE_G;

function linkRow(p, withPrize) {
  const medals = ["🥇", "🥈", "🥉"];
  const avatar = h("span", { class: "avatar has-img" });
  if (typeof p.avatar === "string" && p.avatar.startsWith("https://cdn.discordapp.com/")) avatar.appendChild(h("img", { src: p.avatar, alt: "" }));
  else avatar.textContent = "🐟";
  return h(
    "li",
    { class: "tx-item" },
    h("span", { class: "tx-icon", text: medals[p.rank - 1] || "#" + p.rank }),
    avatar,
    h("div", { class: "tx-main" }, h("span", { text: p.name }), withPrize && p.prize ? h("small", { text: "Thưởng tuần: " + prizeText(p.prize) }) : null),
    h("span", { class: "tx-amount", text: fmt(p.count) + " lần" })
  );
}

// Vượt link: bảng theo tuần, reset 00:00 thứ Hai giờ Việt Nam, top 10 có thưởng Hoa Hồng Vàng
function renderLinksBoard(data) {
  const top = Array.isArray(data.top) ? data.top : [];
  const header = h(
    "div",
    { class: "lb-week" },
    h("strong", { text: "Tuần này: " + vnDate(data.week.startsAt) + " – " + vnDate(data.week.endsAt - 1) }),
    h("small", { class: "muted" }, "Reset sau ", h("b", { "data-until": data.week.endsAt, text: "--:--:--" }), " (00:00 thứ Hai giờ Việt Nam)"),
    h("div", { class: "chips" }, [["🥇 Top 1", data.prizes[0]], ["🥈 Top 2", data.prizes[1]], ["🥉 Top 3", data.prizes[2]], ["Top 4-10", data.prizes[3]]].map(([l, g]) => h("span", { class: "chip gold", text: l + ": " + prizeText(g) }))),
    h("small", { class: "muted", text: "Tính tổng lượt vượt link hợp lệ trên cả 3 nền tảng. Hòa lượt thì ai đạt trước xếp trên. Vị trí không có người đạt sẽ bỏ trống, không cộng dồn sang tuần sau." })
  );
  const list = top.length ? h("ul", { class: "tx-list" }, top.map(p => linkRow(p, true))) : h("p", { class: "muted", text: "Tuần này chưa có ai vượt link. Vào trang Kiếm Token Cá để là người đầu tiên!" });
  const hist = (data.history || []).map(w =>
    h("details", { class: "lb-history" }, h("summary", { text: "Tuần " + vnDate(w.startsAt) + " – " + vnDate(w.endsAt - 1) + " (" + w.top.length + " người nhận thưởng)" }), h("ul", { class: "tx-list" }, w.top.map(p => linkRow({ ...p, prize: p.gold }, true))))
  );
  lbUi.tag.textContent = "VƯỢT LINK";
  lbUi.box.replaceChildren(...[header, list, hist.length ? h("h4", { class: "wallet-subtitle", text: "Lịch sử các tuần trước" }) : null, ...hist].filter(Boolean));
}

function renderLeaderboard(data, type) {
  if (type === "links") return renderLinksBoard(data);
  const cfg = LB_TYPES[type];
  const top = Array.isArray(data.top) ? data.top : [];
  if (top.length === 0) return lbMessage("🌊", "Chưa có ai trên bảng", cfg.empty, cfg.tag);

  const medals = ["🥇", "🥈", "🥉"];
  const ul = document.createElement("ul");
  ul.className = "tx-list";

  for (const p of top) {
    const li = document.createElement("li");
    li.className = "tx-item";

    const rank = document.createElement("span");
    rank.className = "tx-icon";
    rank.textContent = medals[p.rank - 1] || "#" + p.rank;

    const avatar = document.createElement("span");
    avatar.className = "avatar has-img";
    if (typeof p.avatar === "string" && p.avatar.startsWith("https://cdn.discordapp.com/")) {
      const img = document.createElement("img");
      img.src = p.avatar;
      img.alt = "";
      avatar.appendChild(img);
    } else {
      avatar.textContent = "🐟";
    }

    const main = document.createElement("div");
    main.className = "tx-main";
    const name = document.createElement("span");
    name.textContent = p.name;
    main.appendChild(name);

    const amount = document.createElement("span");
    amount.className = "tx-amount";
    amount.textContent = cfg.value(p);

    li.append(rank, avatar, main, amount);
    ul.appendChild(li);
  }

  lbUi.tag.textContent = cfg.tag;
  lbUi.box.replaceChildren(ul);
}

let lbBusy = false;

async function refreshLeaderboard() {
  const apiUrl = getApiUrl();
  if (!apiUrl) return lbMessage("🔌", "Chưa kết nối bot", "Chưa có địa chỉ API. Chủ web cần điền vào file js/config.js.", "MẤT KẾT NỐI");
  if (lbBusy) return;

  lbBusy = true;
  const type = lbType;
  try {
    const res = await fetch(apiUrl + "/api/leaderboard?type=" + type, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (type === lbType) renderLeaderboard(data, type); // bỏ qua nếu người dùng đã đổi tab
  } catch (err) {
    console.warn("Không tải được bảng xếp hạng:", err);
    lbMessage("🔌", "Không kết nối được bot", "Thử lại sau ít phút.", "MẤT KẾT NỐI");
  } finally {
    lbBusy = false;
  }
}

for (const tab of lbUi.tabs) {
  tab.addEventListener("click", () => {
    lbType = tab.dataset.lb;
    lbUi.tabs.forEach(t => t.classList.toggle("active", t === tab));
    lbBusy = false;
    refreshLeaderboard();
  });
}

document.addEventListener("nexus:api", refreshLeaderboard);
setInterval(() => {
  if (!document.hidden) refreshLeaderboard();
}, 30000);

refreshLeaderboard();

// NEXUS - Trang Kiếm Token Cá: Vượt Link (Link4m, Linkvertise, Layma) và Giới thiệu bạn bè
// Dùng nxGate/nxCall/h/fmtUsd (ui.js), loadUser/getToken/login (auth.js), getApiUrl/fmt (dashboard.js)
const earnUi = { box: document.getElementById("earn-content"), tag: document.getElementById("earn-tag") };

const EARN_ERRORS = {
  limit_reached: "Bạn đã hết lượt của nền tảng này hôm nay. Quay lại sau 00:00 nhé!",
  provider_unavailable: "Phương thức này chưa sẵn sàng, hãy chọn phương thức khác.",
  too_many_starts: "Bạn tạo link quá nhiều lần hôm nay. Thử lại vào ngày mai.",
  shorten_failed: "Không tạo được link lúc này, thử lại sau hoặc chọn phương thức khác.",
};

const REF_ERRORS = {
  bad_code: "Mã giới thiệu không đúng định dạng (dạng NEXUS-xxxxxxxxx).",
  code_not_found: "Không tìm thấy mã giới thiệu này.",
  self_referral: "Bạn không thể dùng mã giới thiệu của chính mình.",
  already_referred: "Tài khoản của bạn đã được gắn với một người giới thiệu rồi.",
  not_new_account: "Mã giới thiệu chỉ dành cho tài khoản mới tham gia NEXUS (chưa có giao dịch nào).",
};

let earnTab = "links";
let earnStatus = null;

function earnChips(...chips) {
  return h("div", { class: "chips" }, chips.map(c => h("span", { class: "chip " + (c.cls || ""), text: c.text })));
}

function providerCard(key, p) {
  const full = p.used >= p.limit;
  const btn = h("button", { class: "btn btn-big", text: !p.ready ? "Chưa sẵn sàng" : full ? "Hết lượt hôm nay" : "Vượt link bằng " + p.name, disabled: !p.ready || full });
  const note = h("p", { class: "notice" });
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    note.textContent = "Đang tạo link...";
    try {
      const { status, data } = await nxCall("/api/earn/start", { provider: key });
      if (status === 200 && data.url) return location.assign(data.url);
      note.textContent = EARN_ERRORS[data.error] || "Có lỗi xảy ra, thử lại sau.";
    } catch {
      note.textContent = "Không kết nối được bot, thử lại sau.";
    }
    btn.disabled = false;
  });
  return h(
    "article",
    { class: "prov-card" + (full ? " done" : "") },
    h("div", { class: "prov-head" }, h("h4", { text: p.name }), h("span", { class: "prov-count", text: p.used + "/" + p.limit })),
    earnChips({ text: "+" + fmt(p.token) + " Token Cá 🪙" }, { text: "+" + p.gold + " " + ROSE_G, cls: "gold" }, { text: "+" + fmtUsd(p.usdCents) + " vào quỹ", cls: "usd" }),
    btn,
    note
  );
}

function renderLinks(s) {
  const providers = Object.entries(s.providers).map(([k, p]) => providerCard(k, p));
  return h(
    "div",
    {},
    h("div", { class: "prov-grid" }, providers),
    h("p", { class: "muted earn-info" }, "Mỗi nền tảng vượt được tối đa 2 lần mỗi ngày (cộng lại tối đa " + s.limitToday + " lượt), làm mới lúc 00:00 giờ Việt Nam. Link rút gọn có quảng cáo của bên thứ ba, doanh thu giúp duy trì NEXUS. Hãy cẩn thận với quảng cáo lạ và không tải hay cài gì ngoài ý muốn. Vượt link xong, bạn sẽ được đưa tới trang nhận thưởng."),
    h("p", { class: "muted earn-info", text: "Mỗi lượt hợp lệ còn tính vào bảng xếp hạng vượt link theo tuần (xem trang Bảng xếp hạng)." })
  );
}

async function refRequest(path, body, btn) {
  if (btn) btn.disabled = true;
  try {
    const { status, data } = await nxCall(path, body);
    if (status === 401) clearToken();
    return { status, data };
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderReferral(r) {
  const copyBtn = h("button", { class: "btn btn-ghost btn-small", text: "Sao chép" });
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(r.code);
      nxToast("Đã sao chép mã " + r.code);
    } catch {
      nxToast("Không sao chép được, hãy chọn và sao chép thủ công.");
    }
  });
  const head = h(
    "div",
    { class: "ref-card" },
    h("p", { class: "wallet-label", text: "NEXUS REFERRAL" }),
    h("p", { class: "muted", text: "Mã giới thiệu của bạn" }),
    h("div", { class: "ref-code" }, h("code", { text: r.code }), copyBtn),
    h("div", { class: "ref-stats" }, h("div", {}, h("small", { text: "Bạn bè hợp lệ" }), h("strong", { text: fmt(r.confirmed) })), h("div", {}, h("small", { text: "Hoa Hồng Vàng đã nhận" }), h("strong", { text: fmt(r.goldEarned) + " " + ROSE_G })))
  );

  // Phần "Bạn được ai giới thiệu?"
  let mine;
  if (r.mine) {
    const recheck = h("button", { class: "btn btn-ghost btn-small", text: "Kiểm tra lại" });
    recheck.addEventListener("click", async () => {
      const { data } = await refRequest("/api/referral/verify", {}, recheck);
      nxToast(data.state === "confirmed" ? "Đã xác minh! Bạn nhận +" + r.reward + " Hoa Hồng Vàng" : data.reason ? "Chưa đủ điều kiện, xem ghi chú bên dưới." : "Đang xác minh...");
      loadReferral();
    });
    mine = h(
      "div",
      { class: "ref-box" },
      h("h4", { text: "Bạn được giới thiệu" }),
      h("p", { class: "muted", text: r.mine.status === "confirmed" ? "✅ Đã xác nhận" + (r.mine.inviter ? " (người giới thiệu: " + r.mine.inviter + ")" : "") + ". Bạn đã nhận +" + r.reward + " Hoa Hồng Vàng." : "⏳ Đang xác minh" + (r.mine.reason ? ": " + r.mine.reason : "") }),
      r.mine.status === "pending" && recheck
    );
  } else {
    const input = h("input", { class: "input", type: "text", placeholder: "NEXUS-xxxxxxxxx", maxlength: "20", autocomplete: "off" });
    const note = h("p", { class: "notice" });
    const go = h("button", { class: "btn", text: "Nhập mã" });
    go.addEventListener("click", async () => {
      note.textContent = "";
      const { status, data } = await refRequest("/api/referral/use", { code: input.value.trim() }, go);
      if (status === 200 && data.ok) {
        nxToast(data.referral.status === "confirmed" ? "Đã xác nhận! Bạn nhận +" + r.reward + " Hoa Hồng Vàng" : "Đã ghi nhận mã, đang xác minh.");
        return loadReferral();
      }
      note.textContent = REF_ERRORS[data.error] || "Có lỗi xảy ra, thử lại sau.";
    });
    mine = h("div", { class: "ref-box" }, h("h4", { text: "Bạn được bạn bè mời?" }), h("p", { class: "muted", text: "Nhập mã giới thiệu trước khi chơi (tài khoản mới chưa có giao dịch nào) để cả hai cùng nhận thưởng." }), h("div", { class: "ref-form" }, input, go), note);
  }

  const hist = r.history.length
    ? h(
        "ul",
        { class: "tx-list" },
        r.history.map(x =>
          h(
            "li",
            { class: "tx-item" },
            h("span", { class: "tx-icon", text: x.status === "confirmed" ? "✅" : "⏳" }),
            h("div", { class: "tx-main" }, h("span", { text: x.name }), h("small", { text: x.status === "confirmed" ? "Đã xác minh" : "Đang xác minh" + (x.reason ? " · " + x.reason : "") })),
            h("span", { class: "tx-amount", text: x.status === "confirmed" ? "+" + x.reward + " " + ROSE_G : "—" })
          )
        )
      )
    : h("p", { class: "muted", text: "Chưa có ai dùng mã của bạn. Gửi mã cho bạn bè nhé!" });

  const rules = h(
    "div",
    { class: "ref-rules" },
    h("div", {}, h("h4", { text: "Điều kiện nhận thưởng" }), h("ul", {}, [
      "Là tài khoản Discord mới với NEXUS",
      "Tham gia server Discord NEXUS",
      "Liên kết tài khoản Discord với website (đăng nhập Discord)",
      "Có role Level 4 ở server chính",
      "Chưa từng nhận thưởng giới thiệu",
    ].map(t => h("li", { text: t })))),
    h("div", {}, h("h4", { text: "Không được nhận thưởng" }), h("ul", {}, [
      "Tự dùng mã giới thiệu của chính mình",
      "Tài khoản đã được gắn với người giới thiệu khác",
      "Tài khoản đã từng tham gia NEXUS trước đó",
      "Tạo tài khoản giả chỉ nhằm lấy thưởng",
      "Có dấu hiệu gian lận hoặc thao túng hệ thống",
    ].map(t => h("li", { text: t }))))
  );

  return h("div", {}, head, mine, h("h4", { class: "wallet-subtitle", text: "Lịch sử giới thiệu" }), hist, rules, h("p", { class: "muted earn-info", text: "Khi đủ điều kiện, trạng thái chuyển thành Đã xác nhận và cả người mời lẫn người được mời nhận +" + r.reward + " Hoa Hồng Vàng." }));
}

let refBusy = false;
async function loadReferral() {
  if (refBusy) return;
  refBusy = true;
  const area = document.getElementById("earn-view");
  try {
    const { status, data } = await nxCall("/api/referral");
    if (status !== 200) throw new Error("HTTP " + status);
    if (earnTab === "referral" && area) area.replaceChildren(renderReferral(data));
  } catch (err) {
    console.warn("Không tải được giới thiệu:", err);
    if (area) area.replaceChildren(h("p", { class: "muted", text: "Không tải được dữ liệu giới thiệu, thử lại sau." }));
  } finally {
    refBusy = false;
  }
}

function renderEarn(s) {
  earnStatus = s;
  const hero = h(
    "div",
    { class: "wallet-hero" },
    h("p", { class: "wallet-label", text: "LƯỢT VƯỢT LINK HÔM NAY" }),
    h("h2", { class: "wallet-balance", text: s.usedToday + "/" + s.limitToday }),
    h("p", { class: "muted" }, "Làm mới sau ", h("strong", { "data-until": Date.now() + s.resetInMs, text: "--:--:--" }), " • Tổng đã vượt: ", h("strong", { text: fmt(s.links.total) }), " lần (tuần này: " + fmt(s.links.week) + ")")
  );
  const tabs = h("div", { class: "seg" }, [["links", "🔗 Vượt Link"], ["referral", "🎁 Giới thiệu bạn bè"]].map(([k, label]) => h("button", { class: "seg-btn" + (earnTab === k ? " active" : ""), text: label, onclick: () => { earnTab = k; renderEarn(earnStatus); } })));
  const view = h("div", { id: "earn-view", class: "earn-view" });
  earnUi.tag.textContent = s.usedToday >= s.limitToday ? "HẾT LƯỢT" : "SẴN SÀNG";
  earnUi.box.replaceChildren(hero, tabs, view);
  if (earnTab === "links") view.replaceChildren(renderLinks(s));
  else {
    view.replaceChildren(h("p", { class: "muted", text: "Đang tải..." }));
    loadReferral();
  }
}

let earnBusy = false;
async function refreshEarn() {
  if (!nxGate(earnUi.box, earnUi.tag, "kiếm Token Cá")) return;
  if (earnBusy) return;
  earnBusy = true;
  try {
    const { status, data } = await nxCall("/api/earn/status");
    if (status === 401 || status === 403) {
      clearToken();
      return nxGate(earnUi.box, earnUi.tag, "kiếm Token Cá");
    }
    if (status !== 200) throw new Error("HTTP " + status);
    renderEarn(data);
  } catch (err) {
    console.warn("Không tải được trạng thái kiếm Token:", err);
    nxMessage(earnUi.box, earnUi.tag, "🔌", "Không kết nối được bot", "Thử lại sau ít phút.", "MẤT KẾT NỐI");
  } finally {
    earnBusy = false;
  }
}

document.addEventListener("nexus:auth", refreshEarn);
document.addEventListener("nexus:api", refreshEarn);
window.addEventListener("hashchange", () => location.hash === "#kiem-token" && refreshEarn());
refreshEarn();

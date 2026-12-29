// NEXUS - Rút tiền: đổi Hoa Hồng Vàng 🌹✨ lấy tiền (2 Hoa Hồng Vàng = 1₫). Mọi yêu cầu đều do quản trị viên duyệt thủ công.
const wdUi = { box: document.getElementById("withdraw-content"), tag: document.getElementById("withdraw-tag") };

const WD_ERRORS = {
  bad_amount: "Số tiền phải từ 10.000₫ trở lên và là bội số của 1.000₫.",
  bad_details: "Hãy điền thông tin nhận tiền (8 đến 300 ký tự): ngân hàng/ví, số tài khoản và tên chủ tài khoản.",
  pending_exists_or_changed: "Bạn đang có một yêu cầu chờ duyệt, hoặc số dư/kho vừa thay đổi. Hãy thử lại sau.",
};
const WD_FAILED = {
  gold: "Bạn chưa đủ Hoa Hồng Vàng để rút.",
  treasury: "Kho NEXUS chưa đạt mức tối thiểu để rút.",
  after: "Khoản rút này sẽ làm kho khả dụng xuống dưới mức tối thiểu.",
  amount: "Số dư Hoa Hồng Vàng không đủ cho khoản rút này.",
};
const WD_STATUS = { pending: ["⏳", "Đang chờ duyệt"], paid: ["✅", "Đã thanh toán"], rejected: ["❌", "Đã từ chối (đã hoàn Vàng)"] };

function renderWithdraw(d) {
  const hero = h(
    "div",
    { class: "wallet-hero" },
    h("p", { class: "wallet-label", text: "HOA HỒNG VÀNG " + ROSE_G }),
    h("h2", { class: "wallet-balance", text: fmt(d.gold) + " " + ROSE_G }),
    h("p", { class: "muted", text: "≈ " + fmt(d.vndValue) + "₫ (tỉ lệ " + d.rate.gold + " Hoa Hồng Vàng = " + d.rate.vnd + "₫)" }),
    h("p", { class: "muted", text: "Kho khả dụng của NEXUS: " + fmtUsd(d.availableCents) })
  );

  const checks = h("ul", { class: "checklist" }, d.checks.map(c => h("li", { class: c.ok ? "ok" : "no" }, h("span", { text: c.ok ? "✅" : "⬜" }), c.label)));

  const amount = h("input", { class: "input", type: "number", min: String(d.minVnd), step: String(d.stepVnd), max: String(Math.max(d.minVnd, d.maxVnd)), value: String(d.minVnd), inputmode: "numeric" });
  const need = h("small", { class: "muted" });
  const details = h("textarea", { class: "input", rows: "3", maxlength: "300", placeholder: "Ngân hàng hoặc ví điện tử, số tài khoản, tên chủ tài khoản" });
  const note = h("p", { class: "notice" });
  const send = h("button", { class: "btn btn-big", text: d.hasPending ? "Bạn đang có yêu cầu chờ duyệt" : "Gửi yêu cầu rút tiền", disabled: d.hasPending });
  const upd = () => (need.textContent = "Cần " + fmt(Math.max(0, Math.floor(Number(amount.value) || 0)) * d.rate.gold) + " Hoa Hồng Vàng");
  amount.addEventListener("input", upd);
  upd();
  send.addEventListener("click", async () => {
    const vnd = Math.floor(Number(amount.value));
    if (!confirm("Gửi yêu cầu rút " + fmt(vnd) + "₫ (trừ " + fmt(vnd * d.rate.gold) + " Hoa Hồng Vàng)? Yêu cầu sẽ do quản trị viên duyệt.")) return;
    send.disabled = true;
    note.textContent = "Đang gửi...";
    try {
      const { status, data } = await nxCall("/api/withdraw", { vnd, details: details.value.trim() });
      if (status === 200 && data.ok) {
        nxToast("Đã gửi yêu cầu #" + data.id + ". Vui lòng chờ quản trị viên duyệt.");
        return refreshWithdraw();
      }
      note.textContent = status === 403 ? WD_FAILED[data.failed] || "Bạn chưa đủ điều kiện rút tiền." : WD_ERRORS[data.error] || "Có lỗi xảy ra, thử lại sau.";
    } catch {
      note.textContent = "Không kết nối được bot, thử lại sau.";
    }
    send.disabled = d.hasPending;
  });

  const form = h(
    "div",
    { class: "ref-box" },
    h("h4", { text: "Gửi yêu cầu rút tiền" }),
    h("label", { class: "field" }, h("span", { text: "Số tiền muốn rút (₫)" }), amount, need),
    h("label", { class: "field" }, h("span", { text: "Thông tin nhận tiền" }), details),
    h("p", { class: "muted small", text: "Thông tin này chỉ quản trị viên xem để chuyển tiền cho bạn. Hãy điền chính xác. Khi gửi, Hoa Hồng Vàng được giữ lại; nếu bị từ chối sẽ hoàn lại đầy đủ." }),
    send,
    note
  );

  const hist = d.history.length
    ? h(
        "ul",
        { class: "tx-list" },
        d.history.map(x => {
          const [icon, label] = WD_STATUS[x.status] || ["•", x.status];
          return h("li", { class: "tx-item" }, h("span", { class: "tx-icon", text: icon }), h("div", { class: "tx-main" }, h("span", { text: "Yêu cầu #" + x.id + " · " + fmt(x.vnd) + "₫" }), h("small", { text: label + " · " + timeAgo(x.at) })), h("span", { class: "tx-amount", text: "−" + fmt(x.gold) + " " + ROSE_G }));
        })
      )
    : h("p", { class: "muted", text: "Chưa có yêu cầu nào." });

  wdUi.tag.textContent = d.hasPending ? "ĐANG CHỜ DUYỆT" : d.checks.every(c => c.ok) ? "ĐỦ ĐIỀU KIỆN" : "CHƯA ĐỦ ĐIỀU KIỆN";
  wdUi.box.replaceChildren(
    hero,
    h("h4", { class: "wallet-subtitle", text: "Điều kiện rút tiền" }),
    checks,
    h("p", { class: "muted small", text: "Mức rút tối thiểu " + fmt(d.minVnd) + "₫, mỗi lần là bội số của " + fmt(d.stepVnd) + "₫. Hoa Hồng Bạc không quy đổi thành tiền." }),
    form,
    h("h4", { class: "wallet-subtitle", text: "Lịch sử rút tiền" }),
    hist
  );
}

let wdBusy = false;
async function refreshWithdraw() {
  if (!nxGate(wdUi.box, wdUi.tag, "rút tiền")) return;
  if (wdBusy) return;
  wdBusy = true;
  try {
    const { status, data } = await nxCall("/api/withdraw");
    if (status === 401 || status === 403) {
      clearToken();
      return nxGate(wdUi.box, wdUi.tag, "rút tiền");
    }
    if (status !== 200) throw new Error("HTTP " + status);
    renderWithdraw(data);
  } catch (err) {
    console.warn("Không tải được trang rút tiền:", err);
    nxMessage(wdUi.box, wdUi.tag, "🔌", "Không kết nối được bot", "Thử lại sau ít phút.", "MẤT KẾT NỐI");
  } finally {
    wdBusy = false;
  }
}

document.addEventListener("nexus:auth", refreshWithdraw);
document.addEventListener("nexus:api", refreshWithdraw);
window.addEventListener("hashchange", () => location.hash === "#rut-tien" && refreshWithdraw());
refreshWithdraw();

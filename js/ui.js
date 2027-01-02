// NEXUS - Công cụ dựng giao diện dùng chung (các trang mới dùng h() thay vì tự tạo từng phần tử)
// Dùng loadUser/getToken/clearToken/login (auth.js) và getApiUrl/fmt (dashboard.js)

// Tạo phần tử an toàn: chữ luôn đi qua textContent nên dữ liệu từ máy chủ không thể chèn mã HTML
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "disabled" || k === "hidden") el[k] = !!v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === undefined || kid === null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const ROSE_S = "🌹";
const ROSE_G = "🌹✨";
// Tiền USD tính bằng 1/1000 đô: 35600 = $35,60; 46 = $0,046; 1 = $0,001
const fmtUsd = mills => "$" + (Number(mills || 0) / 1000).toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

function nxFmtWait(ms) {
  if (!(ms > 0)) return "sắp tới";
  const totalMin = Math.ceil(ms / 60000);
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return (hh > 0 ? hh + " giờ " : "") + mm + " phút";
}

function nxMessage(box, tagEl, icon, title, text, tag, label, onClick) {
  tagEl.textContent = tag;
  box.replaceChildren(h("div", { class: "empty-state" }, h("span", { text: icon }), h("h3", { text: title }), h("p", { text }), label && h("button", { class: "btn", text: label, onclick: onClick })));
}

// Trả về true nếu đã đăng nhập và có địa chỉ API, ngược lại hiện thông báo phù hợp và trả về false
function nxGate(box, tagEl, subject) {
  const show = (...a) => (nxMessage(box, tagEl, ...a), false);
  if (!loadUser()) return show("🔐", "Đăng nhập để " + subject, "Đăng nhập bằng Discord để tiếp tục.", "ĐĂNG NHẬP", "Đăng nhập Discord", () => login());
  if (!getToken()) return show("🔄", "Cần đăng nhập lại", "Phiên đăng nhập đã hết hạn. Đăng nhập lại chỉ mất vài giây.", "ĐĂNG NHẬP", "Đăng nhập lại", () => login());
  if (!getApiUrl()) return show("🔌", "Chưa kết nối bot", "Vào trang Tổng quan và bấm nút 🔌 Kết nối API.", "MẤT KẾT NỐI");
  return true;
}

async function nxCall(path, body, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(getApiUrl() + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + getToken(), "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } finally {
    clearTimeout(timer);
  }
}

// Thông báo nhỏ hiện ở cuối màn hình
let nxToastTimer = null;
function nxToast(text) {
  let el = document.getElementById("nx-toast");
  if (!el) {
    el = h("div", { id: "nx-toast", class: "toast", role: "status" });
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(nxToastTimer);
  nxToastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

// Đồng hồ đếm ngược nhẹ: cập nhật mỗi giây cho các phần tử có data-until (mốc thời gian, mili giây)
setInterval(() => {
  for (const el of document.querySelectorAll("[data-until]")) {
    const left = Number(el.dataset.until) - Date.now();
    const s = Math.max(0, Math.floor(left / 1000));
    el.textContent = String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
}, 1000);

// NEXUS - Lấy link rút gọn từ phản hồi của API (Link4m, Layma...). Mỗi nhà cung cấp trả về một kiểu khác nhau,
// nên hàm này chịu được: chỉ là một URL, JSON ở bất kỳ độ sâu nào, chuỗi có dấu \/ thoát, HTML, hoặc URL không có https://.

const KNOWN_KEYS = ["shortenedUrl", "shortened_url", "shortUrl", "short_url", "shortLink", "short_link", "shorturl", "link", "url", "html", "data", "result"];
const BARE = /^(?:www\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}\/[\w\-./%?=&]+$/i; // ví dụ layma.net/abc123

export function extractShortUrl(rawText, dest) {
  const text = String(rawText || "").trim();
  const found = [];
  const accept = u => {
    if (typeof u !== "string") return;
    let v = u.trim().replace(/\\\//g, "/");
    if (BARE.test(v)) v = "https://" + v;
    if (!/^https?:\/\/[^\s]+$/i.test(v)) return;
    if (v === dest || v.includes("/nhan.html")) return; // bỏ link đích mà API có thể gửi lại
    if (!found.includes(v)) found.push(v);
  };
  const walk = v => {
    if (typeof v === "string") {
      accept(v);
      for (const m of v.matchAll(/https?:\\?\/\\?\/(?:[^\s"'<>\\]|\\\/)+/g)) accept(m[0]);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      for (const k of KNOWN_KEYS) if (k in v) walk(v[k]); // ưu tiên các khóa quen thuộc
      for (const [k, x] of Object.entries(v)) if (!KNOWN_KEYS.includes(k)) walk(x);
    }
  };
  accept(text);
  try {
    walk(JSON.parse(text));
  } catch {}
  for (const m of text.matchAll(/https?:\\?\/\\?\/(?:[^\s"'<>\\]|\\\/)+/g)) accept(m[0]); // HTML hoặc văn bản thường
  return found[0] || null;
}

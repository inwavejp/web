const topics = new Map([
  ["system", "社内システム開発"],
  ["ai", "AI導入・業務効率化"],
  ["web", "Webサイト制作"],
  ["partner", "DXパートナー"],
  ["cost", "費用を知りたい"],
  ["time", "納期を知りたい"],
  ["general", "まずは相談したい"]
]);

const maxBytes = 8192;

function reply(status, extra = {}, field) {
  return Response.json({ ok: status === 200, field }, {
    status,
    headers: { "Cache-Control": "no-store", ...extra }
  });
}

// Read a bounded body even for requests without a Content-Length header.
async function readForm(request) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

function validEmail(value) {
  if (typeof value !== "string" || value.length > 254 || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  return local.length <= 64 && !local.startsWith(".") && !local.endsWith(".") && !local.includes("..")
    && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)
    && domain.includes(".") && domain.split(".").every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part));
}

async function contact(request, env) {
  if (request.method !== "POST") return reply(405, { Allow: "POST" });
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply(403);
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return reply(415);
  if (Number(request.headers.get("Content-Length")) > maxBytes) return reply(413);

  const key = request.headers.get("CF-Connecting-IP") || "unknown";
  const { success } = await env.CONTACT_LIMIT.limit({ key });
  if (!success) return reply(429, { "Retry-After": "60" });

  let data;
  try {
    data = await readForm(request);
  } catch {
    return reply(400);
  }
  if (!data || data.website !== "") return reply(400);
  if (!validEmail(data.email)) return reply(422, {}, "email");
  const { topics: selected = [], email, name = "", phone = "", message = "" } = data;
  if (!Array.isArray(selected) || selected.length > topics.size ||
      new Set(selected).size !== selected.length || !selected.every(id => topics.has(id))) return reply(400);
  if (typeof name !== "string" || name.length > 80 || /[\x00-\x1f\x7f\u2028\u2029]/.test(name)) return reply(400);
  if (typeof message !== "string" || message.length > 1000 || message.includes("\0")) return reply(400);

  if (typeof phone !== "string" || phone.length > 32 || /[\x00-\x1f\x7f\u2028\u2029]/.test(phone)) {
    return reply(422, {}, "phone");
  }
  const number = phone.normalize("NFKC").trim().replace(/[‐‑‒–—―−ー]/g, "-");
  if (number && !/^\+?\d{7,15}$/.test(number.replace(/[ ()-]/g, ""))) return reply(422, {}, "phone");

  const interests = selected.length ? selected.map(id => topics.get(id)) : [topics.get("general")];
  try {
    await env.CONTACT_MAIL.send({
      from: { name: "Inwave", email: "contact@inwave.jp" },
      to: env.CONTACT_TO,
      replyTo: email,
      subject: "【inwave】お問い合わせ｜" + interests.join("・"),
      text: [
        "inwave.jp のお問い合わせフォームから届きました。",
        "",
        "ご相談内容",
        ...interests.map(label => "・" + label),
        "",
        ...(name.trim() ? ["お名前", name.trim(), ""] : []),
        "返信先メールアドレス",
        email,
        "",
        ...(number ? ["電話番号", number, ""] : []),
        "メッセージ",
        message.trim() || "（記入なし）"
      ].join("\n")
    });
    return reply(200);
  } catch (error) {
    // Avoid logging message contents, recipients or the visitor's address.
    console.error("Contact delivery failed", error.code || "unknown");
    return reply(503);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/api/contact") return contact(request, env);
    return env.ASSETS.fetch(request);
  }
};

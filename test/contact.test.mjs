import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.mjs";

const origin = "https://inwave.jp";
const input = { topics: ["general"], email: "visitor+sales@example.jp", message: "", website: "" };

function setup() {
  const sent = [];
  const env = {
    CONTACT_TO: "inbox@example.com",
    CONTACT_MAIL: { send: async mail => { sent.push(mail); } },
    CONTACT_LIMIT: { limit: async () => ({ success: true }) }
  };
  function submit(changes = {}, headers = {}, body = JSON.stringify({ ...input, ...changes })) {
    return worker.fetch(new Request(origin + "/api/contact", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", ...headers },
      body
    }), env);
  }
  return { env, sent, submit };
}

test("an email address alone reaches the fixed inbox as a general inquiry", async () => {
  const { sent, submit } = setup();
  const response = await submit({ topics: [], to: "elsewhere@example.com", cc: "other@example.org" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "inbox@example.com");
  assert.equal(sent[0].cc, undefined);
  assert.equal(sent[0].from.email, "contact@inwave.jp");
  assert.equal(sent[0].replyTo, input.email);
  assert.match(sent[0].subject, /まずは相談したい/);
  assert.match(sent[0].text, /記入なし/);
  assert.doesNotMatch(sent[0].text, /お名前|電話番号/);
});

test("the old form and omitted optional fields still produce general inquiries", async () => {
  const { sent, submit } = setup();
  await submit();
  await submit({ topics: undefined, message: undefined });
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0], sent[1]);
});

test("a service, fee and schedule can be requested together with an optional name", async () => {
  const { sent, submit } = setup();
  const response = await submit({ topics: ["web", "cost", "time"], name: "　山田 太郎　" });
  assert.equal(response.status, 200);
  assert.match(sent[0].subject, /Webサイト制作・費用を知りたい・納期を知りたい/);
  assert.match(sent[0].text, /お名前\n山田 太郎\n/);
  assert.doesNotMatch(sent[0].subject, /山田/);
  assert.equal(sent[0].replyTo, input.email);
  await submit({ topics: ["cost"], name: " " });
  assert.match(sent[1].subject, /費用を知りたい$/);
  assert.doesNotMatch(sent[1].text, /お名前/);
});

test("multiple services and optional text are delivered as plain text", async () => {
  const { sent, submit } = setup();
  await submit({ topics: ["system", "ai", "web", "partner"], message: "  業務の相談\n<詳細> " });
  assert.match(sent[0].subject, /社内システム開発・AI導入・業務効率化・Webサイト制作・DXパートナー/);
  assert.ok(sent[0].text.endsWith("業務の相談\n<詳細>"));
  assert.ok(sent[0].text.includes(input.email));
  assert.equal(sent[0].html, undefined);
});

test("optional phone numbers are normalized in the notification body only", async () => {
  const { sent, submit } = setup();
  for (const [phone, expected] of [
    ["　０９０ー００００－００００　", "090-0000-0000"],
    ["0300000000", "0300000000"],
    ["＋８１（０）９０ ００００ ００００", "+81(0)90 0000 0000"]
  ]) {
    const response = await submit({ name: "山田", phone });
    assert.equal(response.status, 200);
    const mail = sent.at(-1);
    assert.ok(mail.text.includes("電話番号\n" + expected + "\n"));
    assert.ok(!mail.subject.includes(expected));
    assert.equal(mail.replyTo, input.email);
  }
  await submit({ phone: "　 " });
  assert.doesNotMatch(sent.at(-1).text, /電話番号/);
});

test("invalid phone numbers identify the field without sending or echoing the number", async () => {
  const { sent, submit } = setup();
  for (const phone of [null, 123, [], "0300", "x09000000000", "0".repeat(16), "09000000000\r\nBcc: a@example.com"]) {
    const response = await submit({ phone });
    assert.equal(response.status, 422);
    assert.deepEqual(await response.json(), { ok: false, field: "phone" });
  }
  assert.equal(sent.length, 0);
});

test("invalid topics, header injection, spam and oversized messages send nothing", async () => {
  const { sent, submit } = setup();
  for (const topics of [null, "web", ["unknown"], ["web", "web"], [null]]) {
    assert.equal((await submit({ topics })).status, 400);
  }
  for (const name of [[], null, "a".repeat(81), "田中\nsomeone@example.com", "a\u2028b"]) {
    assert.equal((await submit({ name })).status, 400);
  }
  for (const email of ["", null, "name@domain", "x..y@example.com", "x@example.com\r\nBcc:a@example.com"]) {
    assert.equal((await submit({ email })).status, 422);
  }
  assert.equal((await submit({ website: "spam" })).status, 400);
  assert.equal((await submit({ message: "長".repeat(1001) })).status, 400);
  assert.equal((await submit({}, {}, "{")).status, 400);
  assert.equal((await submit({}, { "Content-Length": "9000" })).status, 413);
  assert.equal((await submit({}, {}, " ".repeat(8192) + JSON.stringify(input))).status, 400);
  assert.equal(sent.length, 0);
});

test("only same-origin JSON posts are accepted and requests are limited by IP", async () => {
  const { env, sent, submit } = setup();
  assert.equal((await worker.fetch(new Request(origin + "/api/contact"), env)).status, 405);
  assert.equal((await submit({}, { Origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await submit({}, { "Content-Type": "text/plain" })).status, 415);
  env.CONTACT_LIMIT.limit = async ({ key }) => {
    assert.equal(key, "192.0.2.1");
    return { success: false };
  };
  const response = await submit({}, { "CF-Connecting-IP": "192.0.2.1" });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "60");
  assert.equal(sent.length, 0);
});

test("delivery failure is not shown as success and does not leak contents", async t => {
  const { env, submit } = setup();
  const log = t.mock.method(console, "error", () => {});
  env.CONTACT_MAIL.send = async () => { throw new Error(input.email); };
  const response = await submit();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false });
  assert.ok(!JSON.stringify(log.mock.calls[0].arguments).includes(input.email));
});

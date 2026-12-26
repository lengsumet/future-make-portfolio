import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hashLinkToken, LIMITS } from "@/lib/chat/core";
import { GET as getMessages, POST as postMessage } from "./messages/route";
import { POST as verifyLink } from "./link/verify/route";
import { POST as requestLink } from "./link/route";

// The chat's privacy rests on two secrets: the visitor token (opens a chat)
// and the emailed link token (hands a visitor token to a new device). These
// tests pin that neither can be guessed, reused or raced. The database is
// stubbed: the only real one is the shared Neon database.

const TOKEN = "a".repeat(64);
const CONVO = { id: "c1", status: "open", name: null, email: "v@example.com", emailVerifiedAt: null, linkSentAt: null, unreadByVisitor: 0 };

let lookups: unknown[];
let redeemWhere: Record<string, unknown> | null;
let redeemCount: number;
let linkSends: number;
let mailsSent: number;
let emailLookup: unknown;

beforeEach(() => {
  lookups = [];
  redeemWhere = null;
  redeemCount = 1;
  linkSends = 0;
  mailsSent = 0;
  Object.assign(process.env, { GMAIL_USER: "", GMAIL_APP_PASSWORD: "", RESEND_API_KEY: "re_test", CHAT_NOTIFY_FROM: "Test <t@example.com>" });
  Object.assign(db.chatConversation, {
    findUnique: async ({ where }: { where: Record<string, string> }) => {
      lookups.push(where);
      if (where.visitorToken === TOKEN) return CONVO;
      if (where.linkTokenHash === hashLinkToken("b".repeat(64))) return { id: "c1", visitorToken: TOKEN };
      return null;
    },
    findFirst: async ({ where }: { where: { email: unknown } }) => {
      emailLookup = where.email;
      return { id: "c1", email: "v@example.com", linkSentAt: null };
    },
    update: async () => ({ name: null, email: "v@example.com", emailVerifiedAt: null }),
    updateMany: async ({ where }: { where: Record<string, unknown> }) => {
      redeemWhere = where;
      return { count: redeemCount };
    },
  });
  Object.assign(db.chatMessage, { findMany: async () => [], count: async () => 0 });
  Object.assign(db.chatLinkSend, {
    create: async () => {
      linkSends++;
      return { id: linkSends };
    },
    count: async () => linkSends,
    deleteMany: async () => ({ count: 0 }),
  });
  // The link email goes through fetch (Resend); count it instead of sending.
  globalThis.fetch = (async () => {
    mailsSent++;
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
});

const req = (url: string, init: { method?: string; token?: string; body?: unknown } = {}) =>
  new NextRequest(`http://localhost${url}`, {
    method: init.method ?? "GET",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.7",
      ...(init.token !== undefined ? { "x-chat-token": init.token } : {}),
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

test("no token, a malformed token, or an unknown token opens nothing (404), and a malformed one never reaches the database", async () => {
  assert.equal((await getMessages(req("/api/chat/messages"))).status, 404);
  assert.equal((await getMessages(req("/api/chat/messages", { token: "c1" }))).status, 404);
  assert.equal((await getMessages(req("/api/chat/messages", { token: "' OR 1=1 --" }))).status, 404);
  assert.equal(lookups.length, 0, "a malformed token was looked up");

  assert.equal((await getMessages(req("/api/chat/messages", { token: "f".repeat(64) }))).status, 404);
  assert.equal((await postMessage(req("/api/chat/messages", { method: "POST", token: "f".repeat(64), body: { body: "hi" } }))).status, 404);
});

test("the right token opens the chat", async () => {
  const res = await getMessages(req("/api/chat/messages", { token: TOKEN }));
  assert.equal(res.status, 200);
});

test("a link token that is unknown, malformed, expired or already used answers 410 and hands out nothing", async () => {
  const unknown = await verifyLink(req("/api/chat/link/verify", { method: "POST", body: { token: "c".repeat(64) } }));
  assert.equal(unknown.status, 410);

  const malformed = await verifyLink(req("/api/chat/link/verify", { method: "POST", body: { token: "short" } }));
  assert.equal(malformed.status, 400);

  redeemCount = 0; // the conditional update matched nothing: expired, or a racing click won
  const spent = await verifyLink(req("/api/chat/link/verify", { method: "POST", body: { token: "b".repeat(64) } }));
  assert.equal(spent.status, 410);
  assert.equal("token" in (await spent.json()), false);
});

test("redeeming is one conditional update on the hash and an unexpired link, so two racing clicks cannot both win", async () => {
  const res = await verifyLink(req("/api/chat/link/verify", { method: "POST", body: { token: "b".repeat(64) } }));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).token, TOKEN);

  assert.ok(redeemWhere);
  assert.equal(redeemWhere.linkTokenHash, hashLinkToken("b".repeat(64)));
  assert.ok((redeemWhere.linkExpiresAt as { gt: Date }).gt instanceof Date);
});

test("one address can make the site send at most linkSendsPerDay link emails a day", async () => {
  const statuses: number[] = [];
  for (let i = 0; i < LIMITS.linkSendsPerDay + 2; i++) {
    const res = await requestLink(req("/api/chat/link", { method: "POST", token: TOKEN, body: { email: `victim${i}@example.com` } }));
    statuses.push(res.status);
  }
  assert.equal(mailsSent, LIMITS.linkSendsPerDay);
  assert.deepEqual(statuses.slice(-2), [429, 429]);
});

test("an email is looked up as written, never as a pattern that matches other people's", async () => {
  await requestLink(req("/api/chat/link", { method: "POST", body: { email: "%_\\@example.com" } }));
  assert.deepEqual(emailLookup, { equals: "\\%\\_\\\\@example.com", mode: "insensitive" });
});

test("without a token the capped answer looks like success, so the cap can't be used to probe which emails have chatted", async () => {
  linkSends = LIMITS.linkSendsPerDay; // already at the cap
  const res = await requestLink(req("/api/chat/link", { method: "POST", body: { email: "someone@example.com" } }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { sent: true });
  assert.equal(mailsSent, 0);
});

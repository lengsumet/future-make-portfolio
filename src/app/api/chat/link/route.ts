import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { LIMITS, badRequest, contactView, conversationForToken, hashLinkToken, linkSchema, newVisitorToken, readJson } from "@/lib/chat/core";
import { sendChatLink, siteBase, visitorMailAvailable } from "@/lib/chat/mail";
import { ipHash } from "@/lib/request";

/**
 * GET  /api/chat/link — whether email links are switched on, so the widget
 *      only offers what works.
 * POST /api/chat/link { email, lang } — mail a one-time link that opens the
 *      chat on whatever device clicks it.
 *
 * With the visitor token: the link is for the caller's own chat (and the
 * email becomes the chat's email if it differs). Without it: the newest chat
 * that left this email gets the link. That case always answers the same way,
 * so it can't be used to probe which emails have chatted, and the link only
 * ever goes to the email on the chat — never to the caller.
 */
/**
 * Records this send, then counts the address's sends in the last day. The
 * per-chat cooldown alone let one visitor open chats and point each at a new
 * address, turning the owner's mailbox into a mailer for strangers.
 * Insert-first, like the admin login limit, so a parallel burst sees itself.
 */
async function overDailyLinkCap(hash: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await db.chatLinkSend.create({ data: { ipHash: hash } });
  const [recent] = await Promise.all([
    db.chatLinkSend.count({ where: { ipHash: hash, createdAt: { gte: since } } }),
    db.chatLinkSend.deleteMany({ where: { createdAt: { lt: since } } }),
  ]);
  return recent > LIMITS.linkSendsPerDay;
}

export function GET() {
  return NextResponse.json({ available: visitorMailAvailable() });
}

export async function POST(request: NextRequest) {
  if (!visitorMailAvailable()) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const parsed = linkSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest("/api/chat/link", parsed.error.issues);
  const { email, lang = "en" } = parsed.data;

  const own = await conversationForToken(request);
  const target = own
    ? { id: own.id, email: own.email, linkSentAt: own.linkSentAt }
    : await db.chatConversation.findFirst({
        // ILIKE on Postgres: unescaped, "%@%.%" finds anyone's chat and "_oss@x.com" also finds boss@x.com.
        where: { email: { equals: email.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } },
        orderBy: { lastMessageAt: "desc" },
        select: { id: true, email: true, linkSentAt: true },
      });

  const coolingDown = !!target?.linkSentAt && Date.now() - target.linkSentAt.getTime() < LIMITS.linkCooldownMinutes * 60 * 1000;
  if (!target || coolingDown) {
    return own ? NextResponse.json({ error: "too soon" }, { status: 429 }) : NextResponse.json({ sent: true });
  }

  // Same answer as above without a token, so the cap can't be used to probe either.
  if (await overDailyLinkCap(ipHash(request))) {
    return own ? NextResponse.json({ error: "too many" }, { status: 429 }) : NextResponse.json({ sent: true });
  }

  const token = newVisitorToken();
  const changedEmail = !!own && own.email?.toLowerCase() !== email.toLowerCase();
  const updated = await db.chatConversation.update({
    where: { id: target.id },
    data: {
      linkTokenHash: hashLinkToken(token),
      linkExpiresAt: new Date(Date.now() + LIMITS.linkTtlMinutes * 60 * 1000),
      linkSentAt: new Date(),
      ...(changedEmail ? { email, emailVerifiedAt: null } : {}),
    },
    select: { name: true, email: true, emailVerifiedAt: true },
  });

  const sent = await sendChatLink(updated.email ?? email, `${siteBase(request)}/#chat-link=${token}`, lang);
  if (!own) return NextResponse.json({ sent: true });
  if (!sent) {
    // Let the visitor retry straight away rather than wait out a cooldown for an email that never left.
    await db.chatConversation.update({ where: { id: target.id }, data: { linkSentAt: null, linkTokenHash: null, linkExpiresAt: null } });
    return NextResponse.json({ error: "send failed" }, { status: 502 });
  }
  return NextResponse.json({ sent: true, contact: contactView(updated) });
}

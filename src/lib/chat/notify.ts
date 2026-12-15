import { after } from "next/server";
import { ownerMailbox, sendMail } from "@/lib/chat/mail";

/**
 * Pings the owner: a visitor is waiting in the chat, or a new order came in.
 *
 * Two optional channels, configured by environment so no secret sits in code:
 *
 *   CHAT_NOTIFY_WEBHOOK_URL   any JSON-POST endpoint (Discord/Slack incoming
 *                             webhook, n8n, a LINE Messaging API relay); the
 *                             body carries `text` and `content`.
 *   email                     through whichever sender mail.ts has (Gmail or
 *                             Resend), to CHAT_NOTIFY_EMAIL, else to the
 *                             Gmail account itself. Reply-To is the visitor or
 *                             buyer, so answering the email reaches them.
 *
 * Runs after the response, capped per channel, and never throws: a failed
 * ping must not lose the visitor's message or the buyer's order.
 */
function ping(subject: string, text: string, replyTo?: string | null) {
  const webhook = process.env.CHAT_NOTIFY_WEBHOOK_URL;
  const mailbox = ownerMailbox();
  if (!webhook && !mailbox) return;

  const run = async () => {
    const jobs: Promise<unknown>[] = [];
    if (webhook) {
      jobs.push(
        fetch(webhook, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, content: text }),
          signal: AbortSignal.timeout(5000),
        }).then((r) => {
          if (!r.ok) console.warn(`[notify] owner webhook answered HTTP ${r.status}`);
        }),
      );
    }
    if (mailbox) {
      jobs.push(sendMail({ to: mailbox, subject, text, ...(replyTo ? { replyTo } : {}) }));
    }
    const results = await Promise.allSettled(jobs);
    for (const r of results) {
      if (r.status === "rejected") console.warn("[notify] owner notification failed:", r.reason instanceof Error ? r.reason.message : r.reason);
    }
  };

  try {
    after(run);
  } catch {
    void run();
  }
}

/** A deep link into the admin, when the site's public URL is known. */
function adminLink(path: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return base ? `\n${base.replace(/\/$/, "")}${path}` : "";
}

/**
 * A visitor wrote in the chat. Sent once per burst — when a conversation goes
 * from no unread messages to one — so five lines produce one ping, not five.
 */
export function notifyOwner(input: { name?: string | null; email?: string | null; body: string; conversationId: string; isNew: boolean }) {
  const who = input.name || input.email || "A visitor";
  const preview = input.body.length > 280 ? `${input.body.slice(0, 280)}…` : input.body;
  const heading = `${input.isNew ? "New chat" : "New message"} from ${who}`;
  const text = `💬 ${heading}${input.email ? ` <${input.email}>` : ""}\n${preview}${adminLink(`/admin/inbox?c=${input.conversationId}`)}`;
  ping(heading, text, input.email);
}

/** A buyer placed an order. Without this the owner only learned of it by opening /admin/orders. */
export function notifyOwnerOfOrder(order: { orderNumber: string; title: string; price: number; buyerName: string; buyerEmail: string; notes?: string | null }) {
  const price = `฿${order.price.toLocaleString("en-US")}`;
  const heading = `New order ${order.orderNumber} — ${order.title} (${price})`;
  const notes = order.notes ? `\nNotes: ${order.notes.length > 280 ? `${order.notes.slice(0, 280)}…` : order.notes}` : "";
  const text = `🛒 ${heading}\nFrom ${order.buyerName} <${order.buyerEmail}>${notes}${adminLink("/admin/orders")}`;
  ping(heading, text, order.buyerEmail);
}

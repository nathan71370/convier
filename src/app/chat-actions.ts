"use server";

import { z } from "zod";
import { isReaction, MAX_BODY } from "@/lib/chat";
import { getEventBySlug } from "@/lib/events";
import { newId } from "@/lib/ids";
import {
  deleteMessage as removeMessage,
  findMessage,
  insertMessage,
  toggleReaction as flipReaction,
} from "@/lib/messages";
import { requireUser } from "@/lib/session";

export type ChatState = { error?: string; ok?: boolean };

const bodySchema = z
  .string()
  .trim()
  .min(1, "Écris quelque chose")
  .max(MAX_BODY, `Un message tient en ${MAX_BODY} caractères`);

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function postMessage(
  _prev: ChatState,
  form: FormData,
): Promise<ChatState> {
  const slug = text(form, "slug");
  const user = await requireUser(`/e/${slug}`);

  const event = await getEventBySlug(slug);
  if (!event) return { error: "Cet événement n'existe plus." };

  const parsed = bodySchema.safeParse(text(form, "body"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Message invalide." };
  }

  await insertMessage(newId(), event.id, user.id, parsed.data);
  return { ok: true };
}

/**
 * Your own message, or any message when it is your event. A request that meets
 * neither does nothing and says nothing: the same answer as for a message that
 * was never there.
 */
export async function deleteMessage(form: FormData): Promise<void> {
  const slug = text(form, "slug");
  const user = await requireUser(`/e/${slug}`);

  const event = await getEventBySlug(slug);
  if (!event) return;

  const message = await findMessage(text(form, "messageId"), event.id);
  if (!message) return;

  const allowed = message.userId === user.id || event.hostUserId === user.id;
  if (!allowed) return;

  await removeMessage(message.id);
}

export async function toggleReaction(form: FormData): Promise<void> {
  const slug = text(form, "slug");
  const user = await requireUser(`/e/${slug}`);

  const emoji = text(form, "emoji");
  if (!isReaction(emoji)) return;

  const event = await getEventBySlug(slug);
  if (!event) return;

  const message = await findMessage(text(form, "messageId"), event.id);
  if (!message) return;

  await flipReaction(newId(), message.id, user.id, emoji);
}

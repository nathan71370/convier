import { and, count, desc, eq, inArray } from "drizzle-orm";
import { avatarUrl } from "limperiam-auth-client";
import { db, ready } from "@/db";
import { messageReactions, messages, users } from "@/db/schema";
import {
  conversationVersion,
  groupReactions,
  PAGE_SIZE,
  type RawReaction,
  type ReactionGroup,
} from "./chat";

export type MessageView = {
  id: string;
  userId: string;
  author: string;
  photo: string | null;
  body: string;
  createdAt: number;
  mine: boolean;
  reactions: ReactionGroup[];
};

export type Conversation = { messages: MessageView[]; version: string };

/**
 * The whole recent window, every time, rather than a delta. At this scale the
 * payload is a few kilobytes, and replacing the list wholesale removes an
 * entire family of synchronisation bugs.
 */
export async function loadConversation(
  eventId: string,
  userId: string,
): Promise<Conversation> {
  await ready();

  const rows = await db
    .select({
      id: messages.id,
      userId: messages.userId,
      author: users.pseudo,
      avatarPath: users.avatarPath,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.userId))
    .where(eq(messages.eventId, eventId))
    .orderBy(desc(messages.createdAt))
    .limit(PAGE_SIZE);

  // Newest first from the database so the limit keeps the recent end; oldest
  // first for reading.
  rows.reverse();

  const ids = rows.map((row) => row.id);
  const reactions: RawReaction[] = ids.length
    ? await db
        .select({
          messageId: messageReactions.messageId,
          userId: messageReactions.userId,
          emoji: messageReactions.emoji,
        })
        .from(messageReactions)
        .where(inArray(messageReactions.messageId, ids))
    : [];

  const [totals] = await db
    .select({ n: count() })
    .from(messages)
    .where(eq(messages.eventId, eventId));

  return {
    messages: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      author: row.author ?? "Sans nom",
      photo: avatarUrl(row.avatarPath),
      body: row.body,
      createdAt: row.createdAt,
      mine: row.userId === userId,
      reactions: groupReactions(reactions, row.id, userId),
    })),
    version: conversationVersion(
      rows.at(-1)?.id ?? null,
      Number(totals?.n ?? 0),
      reactions.length,
    ),
  };
}

export async function insertMessage(
  id: string,
  eventId: string,
  userId: string,
  body: string,
): Promise<void> {
  await ready();
  await db.insert(messages).values({ id, eventId, userId, body });
}

/** Returns the message only if it belongs to this event. */
export async function findMessage(id: string, eventId: string) {
  await ready();
  const [row] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.id, id), eq(messages.eventId, eventId)))
    .limit(1);
  return row ?? null;
}

export async function deleteMessage(id: string): Promise<void> {
  await db.delete(messageReactions).where(eq(messageReactions.messageId, id));
  await db.delete(messages).where(eq(messages.id, id));
}

/**
 * Toggles in one round trip each way. The unique constraint is what makes the
 * insert safe to repeat, so no read-then-write race can double a reaction.
 */
export async function toggleReaction(
  id: string,
  messageId: string,
  userId: string,
  emoji: string,
): Promise<void> {
  await ready();

  const removed = await db
    .delete(messageReactions)
    .where(
      and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
        eq(messageReactions.emoji, emoji),
      ),
    );

  if (removed.rowsAffected > 0) return;

  await db
    .insert(messageReactions)
    .values({ id, messageId, userId, emoji })
    .onConflictDoNothing();
}

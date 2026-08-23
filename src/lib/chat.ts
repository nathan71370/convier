/** The reaction palette. Anything outside it is refused: accepting arbitrary
 * strings would turn the column into free text shown to everyone. */
export const REACTIONS = ["👍", "❤️", "😂", "🎉", "🙏", "😮", "🔥", "👀"] as const;

export type Reaction = (typeof REACTIONS)[number];

export const isReaction = (value: string): value is Reaction =>
  (REACTIONS as readonly string[]).includes(value);

export const MAX_BODY = 2000;
export const PAGE_SIZE = 200;

export type RawReaction = { messageId: string; userId: string; emoji: string };

export type ReactionGroup = { emoji: string; count: number; mine: boolean };

/**
 * Turns flat reaction rows into what a message needs to render: one entry per
 * emoji, in palette order, flagged when the current user is among them.
 */
export function groupReactions(
  rows: RawReaction[],
  messageId: string,
  userId: string,
): ReactionGroup[] {
  const counts = new Map<string, { count: number; mine: boolean }>();

  for (const row of rows) {
    if (row.messageId !== messageId) continue;
    const current = counts.get(row.emoji) ?? { count: 0, mine: false };
    counts.set(row.emoji, {
      count: current.count + 1,
      mine: current.mine || row.userId === userId,
    });
  }

  return [...counts]
    .map(([emoji, value]) => ({ emoji, ...value }))
    .sort((a, b) => REACTIONS.indexOf(a.emoji as Reaction) - REACTIONS.indexOf(b.emoji as Reaction));
}

/**
 * A fingerprint of the conversation, cheap enough to compute on every poll.
 *
 * Three numbers are enough precisely because nothing is editable: only
 * creations and deletions can change what a reader would see.
 */
export function conversationVersion(
  lastMessageId: string | null,
  messageCount: number,
  reactionCount: number,
): string {
  return `${lastMessageId ?? "-"}.${messageCount}.${reactionCount}`;
}

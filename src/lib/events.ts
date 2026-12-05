import { and, asc, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { notFound } from "next/navigation";
import { avatarUrl } from "limperiam-auth-client";
import { db, ready } from "@/db";
import { type EventRow, type RsvpStatus, events, rsvps, users } from "@/db/schema";
import type { RsvpView } from "./rsvp";

export async function getEventBySlug(slug: string): Promise<EventRow | null> {
  await ready();
  const [row] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
  return row ?? null;
}

/**
 * An event somebody else owns answers exactly like one that does not exist.
 * Distinguishing the two would confirm the slug to a stranger.
 */
export async function requireOwnedEvent(slug: string, userId: string): Promise<EventRow> {
  const event = await getEventBySlug(slug);
  if (!event || event.hostUserId !== userId) notFound();
  return event;
}

export async function listRsvps(eventId: string): Promise<RsvpView[]> {
  await ready();
  const rows = await db
    .select({
      id: rsvps.id,
      userId: rsvps.userId,
      name: users.pseudo,
      avatarPath: users.avatarPath,
      status: rsvps.status,
      plusOnes: rsvps.plusOnes,
      message: rsvps.message,
      hostEditedAt: rsvps.hostEditedAt,
    })
    .from(rsvps)
    .innerJoin(users, eq(users.id, rsvps.userId))
    .where(eq(rsvps.eventId, eventId))
    .orderBy(asc(rsvps.createdAt));

  // Résolue ici, côté serveur : `avatarUrl` lit AUTH_PUBLIC_URL, et l'image
  // est servie par le SSO, pas par Convier.
  return rows.map(({ avatarPath, ...row }) => ({
    ...row,
    name: row.name ?? "Sans nom",
    photo: avatarUrl(avatarPath),
  }));
}

export async function hostName(event: EventRow): Promise<string | null> {
  if (!event.hostUserId) return null;
  await ready();
  const [row] = await db
    .select({ name: users.pseudo })
    .from(users)
    .where(eq(users.id, event.hostUserId))
    .limit(1);
  return row?.name ?? null;
}

export async function listHostedEvents(userId: string): Promise<EventRow[]> {
  await ready();
  return db
    .select()
    .from(events)
    .where(eq(events.hostUserId, userId))
    .orderBy(desc(events.startsAt));
}

/** Events the person answered, split by whether they have happened yet. */
export async function listAnsweredEvents(
  userId: string,
  now: number,
): Promise<{ upcoming: EventRow[]; past: EventRow[] }> {
  await ready();
  const select = (where: ReturnType<typeof and>) =>
    db
      .select({ event: events })
      .from(rsvps)
      .innerJoin(events, eq(events.id, rsvps.eventId))
      .where(where);

  const upcoming = await select(and(eq(rsvps.userId, userId), gte(events.startsAt, now)));
  const past = await select(and(eq(rsvps.userId, userId), lt(events.startsAt, now)));

  return {
    upcoming: upcoming.map((r) => r.event).sort((a, b) => a.startsAt - b.startsAt),
    past: past.map((r) => r.event).sort((a, b) => b.startsAt - a.startsAt),
  };
}

/** One line of the home page: an event the person hosts or has answered. */
export type MyEvent = {
  event: EventRow;
  isHost: boolean;
  /** The person's own answer, if they gave one. */
  mine: RsvpStatus | null;
  /** Bodies through the door, companions included. */
  heads: number;
  /** How many people answered at all. */
  answers: number;
};

/**
 * Everything that concerns one person, hosted or answered, split around now.
 * Upcoming reads soonest first; past reads most recent first.
 */
export async function listMyEvents(
  userId: string,
  now: number,
): Promise<{ upcoming: MyEvent[]; past: MyEvent[] }> {
  await ready();

  const [hosted, answered] = await Promise.all([
    db.select().from(events).where(eq(events.hostUserId, userId)),
    db
      .select({ event: events, status: rsvps.status })
      .from(rsvps)
      .innerJoin(events, eq(events.id, rsvps.eventId))
      .where(eq(rsvps.userId, userId)),
  ]);

  const byId = new Map<string, MyEvent>();
  for (const event of hosted) {
    byId.set(event.id, { event, isHost: true, mine: null, heads: 0, answers: 0 });
  }
  for (const { event, status } of answered) {
    const known = byId.get(event.id);
    if (known) known.mine = status;
    else byId.set(event.id, { event, isHost: false, mine: status, heads: 0, answers: 0 });
  }

  if (byId.size > 0) {
    const rows = await db
      .select({ eventId: rsvps.eventId, status: rsvps.status, plusOnes: rsvps.plusOnes })
      .from(rsvps)
      .where(inArray(rsvps.eventId, [...byId.keys()]));
    for (const row of rows) {
      const entry = byId.get(row.eventId);
      if (!entry) continue;
      entry.answers += 1;
      if (row.status === "yes") entry.heads += 1 + row.plusOnes;
    }
  }

  // An event still running counts as upcoming for twelve hours after it starts:
  // the evening itself is exactly when people reopen the page.
  const all = [...byId.values()];
  const cutoff = now - 12 * 3600_000;
  return {
    upcoming: all
      .filter((entry) => entry.event.startsAt >= cutoff)
      .sort((a, b) => a.event.startsAt - b.event.startsAt),
    past: all
      .filter((entry) => entry.event.startsAt < cutoff)
      .sort((a, b) => b.event.startsAt - a.event.startsAt),
  };
}

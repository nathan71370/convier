import { z } from "zod";

export const MAX_PLUS_ONES = 20;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable()
    .catch(null);

const timestamp = z.coerce
  .number()
  .int()
  .refine((value) => Number.isFinite(value) && value > 0, "Date invalide");


export const eventInputSchema = z
  .object({
    title: z.string().trim().min(1, "Donne un titre à ton événement").max(120),
    description: optionalText(2000),
    location: optionalText(200),
    startsAt: timestamp,
    endsAt: timestamp.nullable().catch(null),
    rsvpDeadline: timestamp.nullable().catch(null),
    allDay: z.coerce.boolean().default(false),
    timezone: z.string().trim().min(1).max(64).default("Europe/Paris"),
  })
  .refine((input) => input.endsAt === null || input.endsAt > input.startsAt, {
    message: "La fin doit suivre le début",
    path: ["endsAt"],
  })
  .refine((input) => input.rsvpDeadline === null || input.rsvpDeadline <= input.startsAt, {
    message: "La date limite doit précéder l'événement",
    path: ["rsvpDeadline"],
  });

/** Ni prénom ni photo : l'identité vient du SSO, une réponse ne porte que
 * la présence, les accompagnants et un mot. */
export const rsvpInputSchema = z.object({
  status: z.enum(["yes", "no", "maybe"], { message: "Choisis une réponse" }),
  plusOnes: z.coerce.number().int().min(0).max(MAX_PLUS_ONES).catch(0),
  message: optionalText(280),
});

/** What a host may change on someone else's answer: presence and head count.
 * Not the message — that is the guest's own words. */
export const guestRsvpSchema = z.object({
  status: z.enum(["yes", "no", "maybe"], { message: "Choisis une réponse" }),
  plusOnes: z.coerce.number().int().min(0).max(MAX_PLUS_ONES).catch(0),
});

export type EventInput = z.infer<typeof eventInputSchema>;
export type RsvpInput = z.infer<typeof rsvpInputSchema>;

/** Collapses a ZodError into `{ field: firstMessage }` for form rendering. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}

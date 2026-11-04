import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { eventInputSchema, fieldErrors, rsvpInputSchema } from "./validation.ts";

const START = Date.UTC(2026, 8, 12, 17, 30);

const validEvent = {
  title: "Crémaillère",
  description: null,
  location: null,
  hostName: null,
  startsAt: START,
  endsAt: null,
  rsvpDeadline: null,
  allDay: false,
  timezone: "Europe/Paris",
};

describe("eventInputSchema", () => {
  test("accepts a title and a start date alone", () => {
    assert.equal(eventInputSchema.safeParse(validEvent).success, true);
  });

  test("rejects an empty or whitespace-only title", () => {
    for (const title of ["", "   "]) {
      const result = eventInputSchema.safeParse({ ...validEvent, title });
      assert.equal(result.success, false);
      assert.equal(fieldErrors(result.error!).title, "Donne un titre à ton événement");
    }
  });

  test("rejects an end that precedes the start", () => {
    const result = eventInputSchema.safeParse({
      ...validEvent,
      endsAt: START - 3600_000,
    });
    assert.equal(result.success, false);
    assert.equal(fieldErrors(result.error!).endsAt, "La fin doit suivre le début");
  });

  test("rejects a reply deadline set after the event", () => {
    const result = eventInputSchema.safeParse({
      ...validEvent,
      rsvpDeadline: START + 3600_000,
    });
    assert.equal(result.success, false);
    assert.equal(
      fieldErrors(result.error!).rsvpDeadline,
      "La date limite doit précéder l'événement",
    );
  });

  test("treats blank optional dates as absent rather than as zero", () => {
    const result = eventInputSchema.safeParse({
      ...validEvent,
      endsAt: "",
      rsvpDeadline: "",
    });
    assert.equal(result.success, true);
    assert.equal(result.data?.endsAt, null);
    assert.equal(result.data?.rsvpDeadline, null);
  });

  test("trims text and stores empty optional fields as null", () => {
    const result = eventInputSchema.safeParse({
      ...validEvent,
      title: "  Crémaillère  ",
      location: "   ",
    });
    assert.equal(result.data?.title, "Crémaillère");
    assert.equal(result.data?.location, null);
  });
});

describe("rsvpInputSchema", () => {
  const valid = { status: "yes", plusOnes: 2, message: null };

  test("accepts a status alone", () => {
    assert.equal(rsvpInputSchema.safeParse(valid).success, true);
  });

  test("requires a known status", () => {
    assert.equal(rsvpInputSchema.safeParse({ ...valid, status: "peut-etre" }).success, false);
    assert.equal(rsvpInputSchema.safeParse({ ...valid, status: "" }).success, false);
  });

  test("clamps a nonsensical companion count back to zero", () => {
    assert.equal(rsvpInputSchema.safeParse({ ...valid, plusOnes: -3 }).data?.plusOnes, 0);
    assert.equal(rsvpInputSchema.safeParse({ ...valid, plusOnes: 999 }).data?.plusOnes, 0);
    assert.equal(rsvpInputSchema.safeParse({ ...valid, plusOnes: "3" }).data?.plusOnes, 3);
  });

  // L'identité vient du SSO : un formulaire qui renverrait encore un prénom
  // ou une photo ne doit rien pouvoir écrire par ce chemin.
  test("ignores any name or photo a stale form still sends", () => {
    const parsed = rsvpInputSchema.safeParse({
      ...valid,
      name: "Usurpateur",
      photo: "data:image/jpeg;base64,/9j/4AAQ",
    });
    assert.equal(parsed.success, true);
    assert.deepEqual(Object.keys(parsed.data ?? {}).sort(), ["message", "plusOnes", "status"]);
  });
});

describe("fieldErrors", () => {
  test("keeps only the first message per field", () => {
    const result = eventInputSchema.safeParse({ ...validEvent, title: "" });
    const errors = fieldErrors(result.error!);
    assert.equal(Object.keys(errors).length, 1);
  });
});

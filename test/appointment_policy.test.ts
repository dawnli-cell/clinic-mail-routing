import assert from "node:assert/strict";
import test from "node:test";
import { planAppointmentNotification } from "../src/appointment_notification.js";

test("routes an appointment notice with sensitive details to manual review", () => {
  const decision = planAppointmentNotification({
    event: "rescheduled",
    patientFirstName: "Mina",
    startsAt: new Date("2027-01-14T15:30:00.000Z"),
    containsSensitiveDetails: true,
  });

  assert.deepEqual(decision, {
    state: "manual_review",
    reason: "Operational email must not include clinical or sensitive details.",
  });
});

test("prepares a minimal operational notice when no sensitive details are present", () => {
  const decision = planAppointmentNotification({
    event: "confirmed",
    patientFirstName: "Mina",
    startsAt: new Date("2027-01-14T15:30:00.000Z"),
    containsSensitiveDetails: false,
  });

  assert.deepEqual(decision, {
    state: "prepared",
    subject: "Appointment confirmed",
    text: "Mina, your appointment is confirmed for Jan 14, 2027, 3:30 PM UTC. Contact the clinic if you need help.",
  });
});

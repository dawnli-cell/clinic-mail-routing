export type AppointmentEvent = "confirmed" | "rescheduled" | "cancelled";

export type NotificationDecision =
  | { state: "prepared"; subject: string; text: string }
  | { state: "manual_review"; reason: string };

export function planAppointmentNotification(input: {
  event: AppointmentEvent;
  patientFirstName: string;
  startsAt: Date;
  containsSensitiveDetails: boolean;
}): NotificationDecision {
  if (input.containsSensitiveDetails) {
    return {
      state: "manual_review",
      reason: "Operational email must not include clinical or sensitive details.",
    };
  }

  const when = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(input.startsAt);
  const action = {
    confirmed: "confirmed",
    rescheduled: "rescheduled",
    cancelled: "cancelled",
  }[input.event];

  return {
    state: "prepared",
    subject: `Appointment ${action}`,
    text: `${input.patientFirstName}, your appointment is ${action} for ${when} UTC. Contact the clinic if you need help.`,
  };
}

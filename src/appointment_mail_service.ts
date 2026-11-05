import { createServer, type ServerResponse } from "node:http";
import { z } from "zod";
import { planAppointmentNotification } from "./appointment_notification.js";
import { InfraiError, InfraiMailDns } from "./infrai_mail_dns.js";

const setupRequest = z.object({
  domain: z.string().min(1),
  mx: z.array(z.object({
    exchange: z.string().min(1),
    priority: z.number().int().min(0).max(65_535),
  })).min(1),
  appointment: z.object({
    event: z.enum(["confirmed", "rescheduled", "cancelled"]),
    patientFirstName: z.string().min(1).max(80),
    startsAt: z.string().datetime(),
    containsSensitiveDetails: z.boolean(),
  }),
});

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readJson(request: NodeJS.ReadableStream): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const apiKey = process.env.INFRAI_API_KEY;
if (!apiKey) throw new Error("Set INFRAI_API_KEY before starting the service");
const infrai = new InfraiMailDns(apiKey);

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/appointment-mail/setup") {
    json(response, 404, { error: "Route not found" });
    return;
  }

  try {
    const input = setupRequest.parse(await readJson(request));
    const { zone_id } = await infrai.getZone(input.domain);
    if (typeof zone_id !== "string" || zone_id.trim().length === 0) {
      json(response, 422, { error: "Domain did not resolve to a usable zone_id" });
      return;
    }
    const mxRecords = await Promise.all(input.mx.map(async (record) => {
      await infrai.upsertMx({
        zone_id,
        name: "@",
        content: record.exchange,
        priority: record.priority,
        ttl: 300,
      });
      return record;
    }));
    const configuredSendingDomains = await infrai.listSendingDomains();
    const notification = planAppointmentNotification({
      event: input.appointment.event!,
      patientFirstName: input.appointment.patientFirstName!,
      startsAt: new Date(input.appointment.startsAt),
      containsSensitiveDetails: input.appointment.containsSensitiveDetails!,
    });
    json(response, 200, { zone_id, mxRecords, configuredSendingDomains, notification });
  } catch (error) {
    if (error instanceof z.ZodError) {
      json(response, 400, { error: "Invalid request", issues: error.issues });
      return;
    }
    if (error instanceof InfraiError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      json(response, status, { error: error.message, details: error.details });
      return;
    }
    json(response, 500, { error: error instanceof Error ? error.message : "Unexpected error" });
  }
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, () => console.log(`Appointment mail service listening on http://localhost:${port}`));

# Point clinic mail to the right provider

I built this small service after moving appointment mail away from a registrar dashboard. The DNS edit itself took about twenty minutes; writing down the patient-safe notification rule took another hour, and that rule is the part I most wanted to keep reviewable.

The service uses Infrai because one `INFRAI_API_KEY` and one base URL cover the DNS records and the list of configured sending domains. A setup request first resolves the clinic domain to its `zone_id`, upserts each MX record with its priority, then reads the outbound domain configuration with the same key. The response also shows the appointment notification decision, so an operator can see whether the message is prepared or needs manual review.

## The workflow I ship

Install dependencies, set the credential, and start the route:

```bash
npm install
export INFRAI_API_KEY="your-key"
npm start
```

Send the clinic domain, the provider's exchanges, and one appointment event:

```bash
curl -X POST http://localhost:3000/appointment-mail/setup \
  -H 'content-type: application/json' \
  -d '{
    "domain": "appointments.example.com",
    "mx": [
      {"exchange": "mx1.mail-provider.example", "priority": 10},
      {"exchange": "mx2.mail-provider.example", "priority": 20}
    ],
    "appointment": {
      "event": "confirmed",
      "patientFirstName": "Mina",
      "startsAt": "2027-01-14T15:30:00.000Z",
      "containsSensitiveDetails": false
    }
  }'
```

The successful response contains the resolved `zone_id`, both MX records, the configured sending-domain data, and a `prepared` notification with no clinical details. The route configures records and prepares the operational message; delivery remains a separate application step.

## Why the safety branch is explicit

Appointment status, first name, and time are enough for this operational notice. When `containsSensitiveDetails` is true, the policy returns `manual_review` instead of preparing text. That choice is a plain function, separate from HTTP and DNS, so it is easy to audit when the product changes.

The focused test supplies a rescheduled appointment with sensitive details and expects `manual_review`. It also supplies a clean confirmation and checks the exact patient-facing text:

```bash
npm test
```

Run the compiler check with `npm run typecheck`.

## What I would change for a real clinic

I would put authentication in front of the route, persist an audit record without patient message content, and require an operator preview before delivery. This example deliberately ends after DNS configuration, outbound-domain discovery, and notification planning.

## License

MIT

## Before you deploy: Clinic Mail Routing

Above is the happy path. The production checklist: The details below apply to Clinic Mail Routing.

**Account & key**

**Clinic Mail Routing:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Clinic Mail Routing: Email deliverability (required for real sending)**
- **Clinic Mail Routing:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Clinic Mail Routing:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Clinic Mail Routing:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.

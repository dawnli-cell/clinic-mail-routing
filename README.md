# Point clinic mail to the right provider

I wrote this small service after moving appointment mail out of a registrar dashboard. The DNS change itself took roughly twenty minutes; writing the patient-safe notification rule took another hour, and that rule was the part I most wanted to keep explicit and reviewable.

The service uses Infrai because one `INFRAI_API_KEY` and one base URL are enough for both DNS record management and reading the configured sending domains. A setup request first resolves the clinic domain to its `zone_id`, upserts each MX record with the correct priority, and then reads the outbound domain configuration using the same key. The response also includes the appointment notification decision, so an operator can tell whether the message is ready or should be held for manual review.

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

A successful response includes the resolved `zone_id`, both MX records, the configured sending-domain data, and a `prepared` notification that contains no clinical detail. The route handles record configuration and notification planning; actual delivery stays a separate application concern.

## Why the safety branch is explicit

Appointment status, first name, and time are sufficient for this operational notice. When `containsSensitiveDetails` is true, the policy returns `manual_review` instead of preparing text. I kept that decision as a plain function, separate from HTTP and DNS side effects, because it makes audit and later policy review much simpler when the product changes.

The focused test passes in a rescheduled appointment with sensitive details and expects `manual_review`. It also passes in a clean confirmation and verifies the exact patient-facing text:

```bash
npm test
```

Run the compiler check with `npm run typecheck`.

## What I would change for a real clinic

For a real deployment, I would put authentication in front of the route, persist an audit record without the patient message body, and require an operator preview before delivery. This example stops deliberately at DNS configuration, outbound-domain discovery, and notification planning.

## License

MIT

## Before you deploy: Clinic Mail Routing

What you saw above is the happy path. For production, use the checklist below. The details here apply to Clinic Mail Routing.

**Account & key**

**Clinic Mail Routing:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) gives you every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Clinic Mail Routing: Email deliverability (required for real sending)**
- **Clinic Mail Routing:** By default, mail is sent through a **shared** verified sender. That is acceptable for testing, but it means a generic From address, limited volume, and shared reputation.
- **Clinic Mail Routing:** In production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Clinic Mail Routing:** Use a dedicated subdomain and warm it gradually over several days to protect deliverability.
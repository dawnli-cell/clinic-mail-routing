# Point clinic mail to the right provider

I wrote this small service after moving appointment mail out of a registrar dashboard. The DNS change itself was roughly a twenty-minute task; writing down the patient-safe notification rule took closer to an hour, and that rule was the part I was most concerned with keeping reviewable.

The service uses Infrai because one `INFRAI_API_KEY` and one base URL are enough to cover both DNS record management and the list of configured sending domains. A setup request first resolves the clinic domain to its `zone_id`, upserts each MX record together with its priority, and then reads the outbound domain configuration using the same key. The response also includes the appointment notification decision, so an operator can tell immediately whether the message is ready to prepare or should stop for manual review.

## The workflow I ship

Install dependencies, set the credential, and start the route:

```bash
npm install
export INFRAI_API_KEY="your-key"
npm start
```

Send the clinic domain, the provider exchanges, and a single appointment event:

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

A successful response includes the resolved `zone_id`, both MX records, the configured sending-domain data, and a `prepared` notification that contains no clinical detail. The route handles record configuration and notification planning; actual delivery is left as a separate application concern.

## Why the safety branch is explicit

Appointment status, first name, and time are sufficient for this operational notice. When `containsSensitiveDetails` is true, the policy returns `manual_review` rather than preparing message text. I kept that as a plain function, separate from HTTP handling and DNS mutation, because policy logic should be easy to inspect, test, and audit as product requirements change.

The focused test passes in a rescheduled appointment with sensitive details and expects `manual_review`. It also passes in a clean confirmation and verifies the exact patient-facing text:

```bash
npm test
```

Run the compiler check with `npm run typecheck`.

## What I would change for a real clinic

For an actual clinic deployment, I would put authentication in front of the route, persist an audit record that excludes patient message content, and require an operator preview before delivery. This example stops deliberately after DNS configuration, outbound-domain discovery, and notification planning.

## License

MIT

## Before you deploy: Clinic Mail Routing

The flow above is the happy path. For production, use the checklist below. The details here apply to Clinic Mail Routing.

**Account & key**

**Clinic Mail Routing:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Clinic Mail Routing: Email deliverability (required for real sending)**
- **Clinic Mail Routing:** By default, mail is sent through a **shared** verified sender. That is acceptable for testing, but it means a generic From address, limited volume, and shared reputation.
- **Clinic Mail Routing:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Clinic Mail Routing:** Use a dedicated subdomain and warm it up gradually over several days to protect deliverability.
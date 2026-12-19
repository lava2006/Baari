# SMS Setup Guide (AWS SNS & India DLT)

Baari sends automatic turn-near SMS alerts **only when `SMS_ENABLED=true`**.
In local development (`SMS_ENABLED=false`), the console SMS adapter logs metadata only (`toLast4`, `bodyLen`) — zero phone numbers or message bodies are written to logs.

Regardless of SMS status:
- The **token page in-app alert** (banner + vibration + chime + optional browser Notification) always works.
- The **operator Contact buttons** (`tel:`, `sms:`, WhatsApp `wa.me`) work **today** with zero registration or AWS account.

---

## 1. AWS SNS Sandbox (Hackathon Demo)

New AWS accounts start in the **SNS SMS Sandbox** in `ap-south-1` (Mumbai). You can send SMS to up to 10 verified phone numbers for free/low cost.

### Via AWS Console
1. Sign in to the AWS Console and select region **Asia Pacific (Mumbai) `ap-south-1`**.
2. Open **Amazon SNS** → **Mobile** → **Text messaging (SMS)**.
3. Click **Sandbox destination phone numbers** → **Add phone number**.
4. Enter the test phone in E.164 format (e.g. `+919876543210`) and choose **English**.
5. Enter the 6-digit OTP received on the phone to verify it.
6. Set default SMS type to **Transactional** (Baari also explicitly sets `AWS.SNS.SMS.SMSType = Transactional` per message).

### Via AWS CLI
```bash
# 1. Add and send verification OTP to a sandbox destination number
aws sns create-sms-sandbox-phone-number \
  --region ap-south-1 \
  --phone-number +919876543210 \
  --language-code en-US

# 2. Verify with the OTP received via SMS
aws sns verify-sms-sandbox-phone-number \
  --region ap-south-1 \
  --phone-number +919876543210 \
  --one-time-password 123456

# 3. Confirm verified status
aws sns list-sms-sandbox-phone-numbers --region ap-south-1

# 4. Send a quick test SMS directly
aws sns publish \
  --region ap-south-1 \
  --phone-number +919876543210 \
  --message "Baari test: Token 1 at Gate 2. Please come to the gate now." \
  --message-attributes '{"AWS.SNS.SMS.SMSType":{"DataType":"String","StringValue":"Transactional"}}'
```

### Enable SNS in Baari
Deploy with SAM parameter override `SmsEnabled=true`, or locally export:
```bash
SMS_ENABLED=true AWS_REGION=ap-south-1 npm run api:dev
```
Note: SMS failures are caught, logged as `{ event: "sms_send_failed", queueId, tokenNumber, reason }` without PII, recorded as `failed` in the operator **Alerts** panel, and **never block `Call next`**.

---

## 2. Production SMS in India (DLT Registration)

> **Important honest note:** Sending transactional SMS to **unverified public Indian (`+91`) phone numbers** requires **TRAI DLT (Distributed Ledger Technology) registration** before exiting the AWS SNS SMS Sandbox.

To go live at a real hospital gate:
1. Register the hospital/NGO entity on an Indian DLT portal (e.g. Jio TrueConnect, Airtel DLT, or Vodafone Idea Vilpower).
2. Register a 6-character **Sender ID (Header)** (e.g. `BAARIH`).
3. Register the exact **EN** and **HI (Latin script)** message templates from `docs/PRD.md`:
   - `Baari: Token {#var#} at {#var#}. About {#var#} people ahead. Please come to the gate now. {#var#}`
   - `Baari: Token {#var#}, {#var#}. Ab lagbhag {#var#} log aage hain. Kripya abhi gate par aaiye. {#var#}`
4. Enter the DLT Entity ID and Template IDs in the AWS SNS **SMS sandbox exit** request ticket.
5. Pass `AWS.MM.SMS.EntityId` and `AWS.MM.SMS.TemplateId` message attributes when sending to Indian carriers.

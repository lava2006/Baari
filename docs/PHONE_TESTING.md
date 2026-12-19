# Phone Testing Guide (Real Phones on Local Wi-Fi)

To scan the QR code and test Baari across real phones **without deploying to AWS**, both the API and web app must run on your LAN IPv4 address (never `localhost`).

## 1. Start LAN Dev Mode

```bash
npm run dev:lan
```

This single command:
- Builds and starts the local API on `0.0.0.0:3001` with `ALLOW_LAN_CORS=true` (private-network IPv4 origins only — **never enabled in production**).
- Auto-detects your computer's LAN IPv4 address (e.g. `192.168.1.42`).
- Starts Vite in **`VITE_API_MODE=real`** mode on `0.0.0.0:5173` pointing at `http://<LAN-IP>:3001`.
- Sets `VITE_PUBLIC_BASE_URL=http://<LAN-IP>:5173` so the gate poster QR encodes a phone-reachable link.

## 2. Windows Firewall Rules (Ports 5173 & 3001)

If your phone shows *"This site can't be reached"* while connected to the **same Wi-Fi / hotspot**, allow inbound TCP ports **5173** and **3001** in PowerShell (**Run as Administrator**):

```powershell
New-NetFirewallRule -DisplayName "Baari Web Dev (5173)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5173 -Profile Private
New-NetFirewallRule -DisplayName "Baari API Dev (3001)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3001 -Profile Private
```

To remove the rules after testing:
```powershell
Remove-NetFirewallRule -DisplayName "Baari Web Dev (5173)"
Remove-NetFirewallRule -DisplayName "Baari API Dev (3001)"
```

> **Tip:** Make sure your Windows Wi-Fi network profile is set to **Private** (Settings → Network & internet → Wi-Fi → network properties), not Public.

## 3. End-to-End Real-Phone Tick-List

- [ ] Computer and test phone are on the **same Wi-Fi network** (or phone hotspot).
- [ ] Run `npm run dev:lan` and confirm the printed `Open on phones: http://<LAN-IP>:5173` URL.
- [ ] On your computer, open `http://localhost:5173`, tap **Create a queue**, enter place name, start time, 4-digit PIN (plus optional warm places).
- [ ] On the `/q/:id` hub, open **Gate poster** (`/q/:id/poster`) — confirm **no** localhost warning banner appears and the URL beneath the QR shows `http://<LAN-IP>:5173/q/.../join?k=...`.
- [ ] Scan the QR code with a **real phone camera** (Android/iOS). Confirm it opens the Join page directly.
- [ ] Expand **Add optional name or phone**, enter a real 10-digit number, and tap **Take a number**.
- [ ] On the phone's token page, tap **Allow alerts** to unlock sound/vibration (and browser notifications if offered).
- [ ] Repeat with a second phone (or incognito tab) — confirm consecutive numbers (`#1`, `#2`).
- [ ] On the computer (or another phone), open `/q/:id/operator`, sign in with PIN, and tap **Start serving / Call next**.
- [ ] Confirm the waiting phone updates within 10 seconds and shows the **Get ready / Your turn** alert banner + chime/vibration.
- [ ] In the operator console, open the **Alerts** panel and confirm delivery status (`sent` / `failed` / `no phone`).
- [ ] Tap **Call** (`tel:`), **SMS** (`sms:` prefilled), and **WhatsApp** (`wa.me`) from the token row or called token card — confirm each opens your phone dialer/messages/WhatsApp with the PRD message prefilled.
- [ ] Test **Not here** (marks Missed), **Recall** (moves to front of line), **Pause** (hides estimate on token page), and **Close** (refuses new joins).

# Smart Poultry AI — Mobile PWA

The existing React app can be installed on Android and iPhone as a Progressive
Web App. The PWA reuses the current UI and Python API; it does not bundle or run
the Python inference service on the phone.

## Build

```powershell
npm install
npm run build
```

Deploy the generated `dist` directory to a web server with HTTPS. HTTPS is
required for service workers and installation on phones (except localhost on
the development computer). On Android, open the HTTPS address in Chrome and
choose **Install app** or **Add to Home screen**. On iPhone, open it in Safari,
tap **Share**, then **Add to Home Screen**.

## Connect to the API

The Flask API must be reachable from the phone. Set `VITE_API_BASE_URL` before
building, for example:

```powershell
$env:VITE_API_BASE_URL = "https://your-domain.example/api"
npm run build
```

The API endpoint must also use HTTPS when the app is served over HTTPS. A
same-origin HTTPS reverse proxy for the UI and API is recommended. Keep backend
credentials on the server; do not put them in the UI.

The service worker caches the app shell and static UI assets for repeat visits.
Live camera, sensor, and other API data still require a network connection.

## Install from a phone while running locally on Windows

This local setup serves the UI over HTTPS and proxies `/api` to the Flask API.
The phone and computer must be on the same trusted Wi-Fi network. The computer
must remain on and both servers must keep running.

1. In PowerShell, from `ChickenCareUI`, create a local HTTPS certificate:

   ```powershell
   .\scripts\setup-mobile-https.ps1
   ```

   The setup trusts the ChickenCare development CA for the current Windows
   user, so Chrome/Edge on the PC can open `https://localhost:5173` without a
   certificate warning. It does not trust this CA system-wide. Phones still
   need the separate trust setup below.

   If the script selects the wrong network adapter, pass the computer's Wi-Fi
   IPv4 address, for example `.\scripts\setup-mobile-https.ps1 -LanIp 192.168.1.23`.
2. Transfer `.certs\rootCA.cer` to the phone. Install it as a trusted CA
   certificate in the phone's security settings. On iPhone, also enable full
   trust for it under **Settings > General > About > Certificate Trust Settings**.
   The exact Android menu labels depend on the phone manufacturer.
3. Keep the Flask API running in another PowerShell window:

   ```powershell
   cd D:\Code\Chick\ChickenCareAI
   .\.venv\Scripts\python.exe app.py
   ```
4. Start the HTTPS UI:

   ```powershell
   cd D:\Code\Chick\ChickenCareUI
   npm run dev:mobile
   ```
5. On the phone, open the **Network** URL printed by Vite (normally
   `https://<computer-LAN-IP>:5173`; Vite uses the next free port if 5173 is
   occupied). Use Chrome's **Install app** / **Add to Home screen** menu on
   Android, or Safari's **Share > Add to Home Screen** on iPhone. Android
   Chrome may take a few seconds to enable installation on the first visit;
   reload once if needed. When available, the page also shows a
   **Cài ứng dụng** button.

On the first run, `npm run dev:mobile` asks for administrator access to add a
Windows Firewall rule that allows Vite on ports 5173-5193 from the local
subnet. The rule applies only to the **Private** network profile. If Windows
does not classify the Wi-Fi network as Private, change the network profile to
Private before using the phone.

The server private key is in the ignored `.certs` directory; do not share that
directory. The CA's private key remains in the current Windows user's
certificate store. If the LAN IP changes, rerun the certificate setup with the
new IP. The existing root certificate is reused; reinstall it only if the setup
creates a new root CA.

# Grocery Saver — Local IP Fetcher (Companion Extension)

A lightweight Manifest V3 browser extension that lets the **Grocery Saver** web app fetch UK supermarket search results directly from **your own browser and IP address** instead of a shared cloud server.

## Why?
1. **No shared datacenter IP blocks**: UK supermarkets routinely block cloud server IPs (HTTP 403/202), whereas normal requests from your home UK browser IP succeed.
2. **No centralized rate limiting**: Traffic is naturally distributed per user instead of coming from one server IP.
3. **Zero CORS issues**: Standard web pages are blocked by browser CORS policies from reading responses from Sainsbury's, Waitrose, Tesco, Aldi, and Ocado. Declaring explicit `host_permissions` for only those 6 domains lets the extension fetch them safely.
4. **Privacy-first**: All requests use `credentials: "omit"`, so your supermarket login cookies and account data are never sent or read.

## Install Locally (Chrome / Edge / Brave / Arc)

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this `extension/` folder.
4. Refresh the **Grocery Saver** tab — the app will automatically detect the extension and switch to **Your IP (All 6 Stores)**.

# Study Space app 2.14.0 — runs on the device, spares the hosting

## Card reader (from your new_updated.zip, v3.3)
- aadhaar.js v9, ocr-worker.js, ocr-pool.js: reading runs in a background Web Worker, front + back number check.
- The reader files (~40 MB) are inside the APK. The app does NOT copy them into Cache Storage again (build patch), the cloud reader stays OFF, so reading uses 0 server load.
- Only the finished pictures + the saved form go to your server.

## Less load on your hosting
- Reads (lists, seat map, shifts…) are reused for 20 s on the phone; identical requests at the same moment share ONE answer; any save clears them.
- Photos: first view downloads once, then they are kept ENCRYPTED on the phone (AES-256-GCM, key in the Android Keystore).
- Offline copy of the last viewed lists is now ENCRYPTED too (3 days max); everything is wiped on sign-out.
- Background refresh: only the visible page asks the server (every 60 s); notification check every 75 s (was 40 s, ×5 pages).

## Not changed on purpose
- Your website redesign (dash-ui, bill-ui, new billing / account menu) was NOT merged into the app: it needs the matching new api/ and would replace the app's own screens. Tell me if you want it merged.

# Study Space app 2.11.0 — what changed

## Bottom bar and Study Buddy
- New colourful bottom bar (each tab has its own colour, the active tab expands with its name).
- Hides smoothly when you scroll DOWN, returns when you scroll UP, and is fully hidden in every sheet, pop-up, camera, keyboard and Study Buddy.
- ONE Study Buddy button (shell level) that moves with the bar. The old per-page robot that covered seats/students is gone.
- Study Buddy is a full-height chat page (`app-shell/buddy.html`) – header, messages, composer, keyboard-safe. Clear-chat uses an in-app confirm.

## Pages
- Settings / Account holder: sticky section bar no longer floats over the content (gap for the old top bar removed, tidy glass pill).
- Inbox: update dates are real (edit `at:` in `NEWS` in `app-shell/core.js`); opening an update removes it, clears the notification and the bell count. "Mark all read" clears them.
- Student cards: tap anywhere opens the profile; Call button on Home, Students and Seats lists.

## Admit Student (from the new website)
- 3 steps: 1 Photos (student + Aadhaar front/back scan) → 2 Details → 3 Seat & fees → review → Admit.
- Aadhaar scan (offline PaddleOCR in `web/assets/ocr`, ~40 MB), State/District lists, pincode helper, Aadhaar box on student profile.
- Photos / cards upload to YOUR server (ImageDB) – no imgbb key in the app anymore.
- Full bill after every payment/settlement, Settings page never goes blank (from website v3.0–3.2).
- Needs the new website files (api/, config/imagedb.php) uploaded on the server.

## Never an error screen
- A page that does not load in 22 s shows a friendly "Try again" card.
- Shell ignores stray script errors; every sheet/scroll hook is wrapped in try/catch.

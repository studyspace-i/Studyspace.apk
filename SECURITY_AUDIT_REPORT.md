# Study Space — Full Security & Code Audit Report

**Audit date:** 2026-12-12  
**Scope:** `Study-center.zip`, `if0_41082655_study.sql (12).zip`  
**Analysis:** PHP API, frontend JavaScript, HTML, SQL schema/migrations, configuration, duplicate tree comparison, AgentShield scan

---

## Executive Summary

The application contains several strong security controls, but it is **not safe to deploy or share in its current form** because production credentials are embedded in the archive. Treat every exposed credential as compromised and rotate it before any further deployment.

The codebase also contains two copies of the site with different features. This can cause the wrong copy to be deployed and security fixes to be applied to only one copy.

---

## Severity Summary

| Severity | Count | Status |
|---|---:|---|
| Critical | 5 | Immediate action required |
| High | 3 | Fix before production |
| Medium | 8 | Fix in next hardening pass |
| Low | 6 | Improve during maintenance |

---

## Critical Findings

### C-01 — Database password is exposed

**File:** `config/config.php`  
**Impact:** Anyone who obtains the archive can connect to the production database, read or modify users, sessions, payments, and private data.

**Required fix:** Change the database password in the hosting panel. Update only the server environment variable. Never reuse the exposed password.

### C-02 — Brevo API key is exposed

**File:** `config/config.php`  
**Impact:** Attackers may send email through the account, abuse quota, or access account-related API capabilities.

**Required fix:** Revoke the exposed key and generate a replacement. Update `BREVO_API_KEY` through the server environment.

### C-03 — Firebase service-account private key is exposed

**File:** `config/firebase-service-account.json`  
**Impact:** The private key can allow authenticated access to Firebase Admin APIs, depending on IAM permissions.

**Required fix:** Delete the exposed service-account key in Google Cloud or Firebase, create a new key only if required, and store it outside the public web root. Prefer workload identity or platform-managed credentials where available.

### C-04 — JWT signing secret is exposed

**File:** `config/config.php`  
**Impact:** An attacker with the secret may forge valid application tokens and impersonate users.

**Required fix:** Generate a new random secret and deploy it. This invalidates existing JWTs and requires all users to sign in again.

### C-05 — Google Maps browser key is exposed without confirmed restriction

**File:** `config/config.php`  
**Impact:** Attackers may use the key from other origins and consume quota or create unexpected billing.

**Required fix:** Restrict the key by exact website referrer and API. Rotate it because the current value has been distributed.

---

## High Findings

### H-01 — Secrets are present in the distributable archive

Both the project archive and the SQL-related delivery contain configuration material that should not be distributed. A web-server rule is not enough because the zip itself is already a disclosure.

**Fix:** Remove real configuration from the package. Ship `.env.example` and a secret-free `config.php`. Keep real secrets in hosting environment variables.

### H-02 — Two divergent application copies exist

The root tree and `site/` tree are similar but not identical. The `site/` copy contains join-request and media-upload changes that are absent from the root copy. Authentication and route behavior also differ.

**Fix:** Choose one canonical tree, merge deliberately, run tests, and remove the other copy. Do not deploy until the canonical version is verified.

### H-03 — Private credentials are stored under the web application tree

The Firebase JSON and PHP config are inside directories adjacent to public files. The current `.htaccess` protection is helpful, but it depends on Apache configuration being honored and does not protect downloaded archives or alternate server configurations.

**Fix:** Store secrets outside the document root. Use environment variables or a host secret store. Keep deny rules as defense in depth.

---

## Medium Findings

### M-01 — Default Wi-Fi password is seeded

**Files:** `config/database/IMPORT_THIS_ONE_SQL_FILE.sql`, `api/src/Helpers.php`  
The default `changeMe123` value can remain active if an administrator does not change it.

**Fix:** Generate a unique random Wi-Fi password during organization creation, or require configuration before activation. Never use a known default in production.

### M-02 — Payment configuration defaults to production in the exposed config

`CASHFREE_ENV` is set to `production` while credentials are blank. This creates a dangerous partial-configuration state.

**Fix:** Default to `sandbox`; fail closed if production is selected without both required credentials and verified webhook configuration.

### M-03 — Donation cron endpoint is public

**Route:** `GET /donations/cron`  
The route is unauthenticated and uses a shared URL key. Shared URL secrets are commonly leaked through logs, browser history, and referrers.

**Fix:** Use a server-side scheduled job, require a strong rotating secret, apply IP allowlisting where possible, and add replay protection. Do not expose the endpoint unnecessarily.

### M-04 — Platform cron endpoint is public

**Route:** `GET /platform/cron`  
This endpoint should be reviewed for the same shared-key and replay risks.

**Fix:** Require a server-side secret, rate limit it, log invocations, and reject requests without the expected authentication header. Prefer a private scheduler.

### M-05 — App-client requests bypass CSRF verification

**File:** `api/src/Auth.php`  
`verifyCsrf()` returns early when `X-App-Client` is present. This is acceptable only if the mobile token is always required and origin-independent requests cannot authenticate with browser cookies.

**Fix:** Explicitly require a valid bearer or app token on every app-client state-changing request. Never accept only the `X-App-Client` marker as proof of a trusted app.

### M-06 — Upload security needs runtime verification

Gallery uploads and PixVault handling are security-sensitive. The audit found the directory rule that blocks PHP files, but production must also enforce MIME sniffing, extension allowlists, file-size limits, image re-encoding, and random storage names.

**Fix:** Verify actual upload code and test polyglot files, SVG, oversized images, and malformed images. Keep uploads outside executable paths where possible.

### M-07 — Database schema migrations are inconsistent and partly runtime-driven

Some controllers create or alter schema during requests. This can cause deployment races and an application outage when the database user lacks DDL privileges.

**Fix:** Run versioned migrations during deployment. Remove schema mutation from normal web requests after the migration is confirmed.

### M-08 — SQL dump includes production database identity

**File:** `if0_41082655_study.sql`  
The dump identifies the live host and database name. This is lower risk than a password but helps targeted attacks.

**Fix:** Remove production identifiers from distributed example dumps. Use placeholders in sanitized fixtures.

---

## Low Findings

### L-01 — Password policy lacks breached-password checking

The policy checks length and character classes but not known compromised passwords.

**Fix:** Add a breached-password check using k-anonymity or a local denylist.

### L-02 — Long-lived mobile tokens

The app token defaults to 180 days. Token-version invalidation helps, but stolen tokens remain useful until expiry or password change.

**Fix:** Use short-lived access tokens with refresh-token rotation and device revocation.

### L-03 — Email fallback may silently reduce deliverability

Mailer falls back to PHP `mail()` if Brevo fails.

**Fix:** Make provider failure observable, alert operators, and decide whether security-critical messages should fail closed rather than silently fallback.

### L-04 — Owner portal slug is static

The slug is not the primary security control, but it is a stable discovery target.

**Fix:** Keep strong authentication and consider allowing controlled rotation through deployment configuration.

### L-05 — SQL migrations use `INSERT IGNORE`

This can hide data or schema problems during setup.

**Fix:** Log affected rows and validate expected post-migration state.

### L-06 — No automated test suite was included

There is no visible unit, integration, or end-to-end test suite in the extracted project.

**Fix:** Add tests for auth, tenant isolation, role permissions, uploads, payment webhooks, and every form validation path.

---

## Form and Workflow Review

### Registration

- OTP flow and hashed OTP storage are good.
- Completion tokens need tests for replay, expiration, email mismatch, and concurrent completion requests.
- A new center is created during completion, so transaction rollback must be tested if seeding fails.
- Address validation should reject unexpected control characters and enforce maximum lengths consistently on every endpoint.

### Login

- Password verification uses bcrypt and dummy-hash timing protection in owner login.
- Normal login should use the same generic error for unknown email, wrong password, inactive account, and unverified account.
- Failed-login counters should be tested under concurrent requests to prevent lockout bypasses.

### Password reset

- OTPs are hashed and rate limited.
- Reset tokens must be single-use, bound to the intended account, and invalidated after password change.
- Test parallel reset submissions and old-token reuse.

### Owner portal

- Separate cookie, mandatory two-factor authentication, user-agent binding, short idle timeout, and absolute lifetime are strong controls.
- Ensure every owner route calls `requireOwnerAuth()` and that every state-changing route verifies CSRF and step-up authentication when required.
- Network allowlisting must not trust spoofable proxy headers unless the proxy is explicitly trusted.

### Admin and student forms

- Tenant scoping is present in the admin controller patterns reviewed.
- Every object-by-ID endpoint must verify organization ownership before reading, modifying, or deleting data.
- Test IDOR cases using IDs from another center.
- Validate numeric amounts as finite non-negative decimals and enforce business limits server-side.
- Validate date ranges and prevent overlapping memberships or duplicate attendance records.

### Donation and payment forms

- Never trust amount, order status, or payment identity from the browser.
- Verify webhook signatures and fetch payment status from the provider before marking a donation successful.
- Use idempotency keys for order creation and webhook processing.
- Protect invoice and donation-status routes from ID guessing and unauthorized disclosure.

### Frontend forms

- Never place passwords, generated credentials, or payment secrets in persistent local storage.
- Avoid inserting untrusted content through `innerHTML` unless it is fully escaped or fixed markup.
- Use `textContent` for user-authored names, notices, messages, and assistant content.
- Add accessible labels, keyboard handling, focus management, and server-side validation for every field.

---

## Positive Controls Confirmed

- Passwords use bcrypt with cost 12.
- OTP values are stored as hashes.
- Password resets bump token versions.
- CSRF double-submit validation exists for browser requests.
- Login throttling exists.
- Owner authentication has separate cookies and mandatory 2FA.
- Owner cookies use `HttpOnly`, `Secure` in production, and strict SameSite settings.
- SQL uses prepared statements in the inspected core paths.
- Response errors avoid exposing raw exception details.
- Security headers include `nosniff`, referrer policy, and no-store cache controls.
- Directory indexing and PHP execution are restricted in the upload directory.

---

## Recommended Fix Order

1. Rotate database, JWT, Brevo, Google Maps, and Firebase credentials.
2. Remove real secrets from every archive and repository history.
3. Move secrets outside the web root and deploy environment-based configuration.
4. Choose and consolidate the canonical codebase.
5. Default payments to sandbox and harden cron/webhook authentication.
6. Verify all upload and payment code with security tests.
7. Add tenant-isolation, auth, form, and end-to-end tests.
8. Run a second security scan and deploy only after the scan is clean.

---

## Files Prepared

- `config.php` — environment-variable configuration replacement
- `.env.example` — safe configuration template
- `.gitignore` — secret and generated-file exclusions
- `CREDENTIAL_ROTATION_CHECKLIST.md` — credential revocation and verification steps
- `CODEBASE_CONSOLIDATION.md` — root vs `site/` merge plan

**Important:** The exposed credentials were not rotated automatically because that requires access to external provider dashboards and would be an irreversible account change. They must be rotated manually before production deployment.
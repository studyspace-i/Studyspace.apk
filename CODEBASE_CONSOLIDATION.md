# Codebase Consolidation Guide

## Problem
Two nearly identical codebases exist:
- **Root** (`/api`, `/assets`, `/config`, etc.) — older version
- **`site/`** — newer version with additional features

## Differences Found (via diff)

### `site/api/controllers/AdminController.php` has 30+ lines NOT in root:
- Join request handling for student admission
- Photo upload via MediaController
- Attaching existing student accounts from join requests
- Modified email sending logic for existing accounts

### `site/api/controllers/AuthController.php` differences:
- Root has `checkAccount` endpoint (email/phone lookup)
- Root has `resolveUser` helper (login by email OR phone)
- Site has simpler login (email only, returns error code)
- Root: "Invalid email or password..." message
- Site: "Incorrect email or password..." with `BAD_CREDENTIALS` code

### `site/` has additional files:
- `assets/art.js` — new
- `api/controllers/JoinRequestController.php` — referenced by AdminController
- `api/controllers/MediaController.php` — for photo uploads
- `api/src/SocialLinks.php` — new

## Recommendation: Use `site/` as Canonical

The `site/` folder is the newer, more feature-complete version. Migrate to it.

## Migration Steps

### 1. Make `site/` the New Root
```bash
# Backup current root
mv api api.old
mv assets assets.old
mv config config.old
# ... etc for all root folders

# Move site contents up
mv site/api api
mv site/assets assets
mv site/config config
mv site/ctrl-9f3k2x ctrl-9f3k2x
mv site/docs docs
mv site/legal legal
mv site/sql sql
mv site/student student
mv site/admin admin
mv site/*.html .
mv site/*.php .
mv site/.htaccess .
mv site/manifest.webmanifest .
mv site/robots.txt .
mv site/sitemap.xml .
mv site/sitemap.php .
```

### 2. Update Paths in Code
- `config.php` path references (should work if relative)
- `.htaccess` rewrite rules (check base paths)
- Any hardcoded `/site/` references

### 3. Merge Unique Root Features into `site/`
Root has these that `site/` might not:
- `api/_check.php` — health check endpoint
- `assets/` some JS files might differ

Run diff on each to verify.

### 4. Deploy New Config
Replace `config/config.php` with environment-variable version from `/tmp/study_fixes/config.php`

### 5. Test Critical Flows
- [ ] Registration (center + student)
- [ ] Login (email + password)
- [ ] Owner portal bootstrap + login + 2FA
- [ ] Admin: admit student (with/without join request)
- [ ] Student: check-in/out, study log
- [ ] Push notifications
- [ ] Donations

## Files to Review for Merge Conflicts

| File | Root | Site | Action |
|------|------|------|--------|
| `api/index.php` | Has `_check.php` require | Doesn't | Add back if needed |
| `api/routes.php` | Different auth messages | Different | Use site version + add `checkAccount` if needed |
| `assets/auth.js` | Identical | Identical | Either |
| `assets/app-config.js` | Identical | Identical | Either |
| `config/config.php` | **Has real secrets** | **Has real secrets** | Replace BOTH with env version |
| `config/firebase-service-account.json` | **Has real key** | **Has real key** | Remove both, use env |

## SQL Files
- Root has `/sql/*.sql` (phase files)
- `site/config/database/*.sql` (same files + IMPORT_THIS_ONE_SQL_FILE.sql)
- Use `site/config/database/` as canonical (has the unified import file)

## .htaccess Files
Multiple .htaccess files exist. The root one handles:
- Friendly URLs (remove .html)
- Force HTTPS
- Hide PHP files
- Security headers

The `site/` folder has its own root .htaccess. Use the one from `site/` as it's newer.

## Final Structure After Consolidation
```
studyspace/
├── admin/                 # Admin panel HTML
├── api/                   # Backend (from site/)
│   ├── controllers/
│   ├── src/
│   ├── uploads/
│   ├── index.php
│   ├── routes.php
│   └── .htaccess
├── assets/                # Frontend JS/CSS (from site/)
├── config/                # Config (NEW env-based version)
│   ├── database/
│   ├── .htaccess
│   ├── config.php         # NEW - reads from env
│   ├── config.sample.php
│   ├── pixvault.php
│   └── firebase-service-account.json  # REMOVE - use env
├── ctrl-9f3k2x/           # Owner portal
├── docs/
├── legal/
├── site/                  # REMOVE (was duplicate)
├── sql/                   # Phase SQL files
├── student/               # Student panel HTML
├── .htaccess              # Root (from site/)
├── .env.example           # NEW
├── .gitignore             # UPDATED
├── index.html
├── *.html                 # All HTML pages
├── *.php                  # c.php, sitemap.php, etc.
└── README.md
```
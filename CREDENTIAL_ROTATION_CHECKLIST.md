# Credential Rotation Checklist — Study Space

## 🚨 IMMEDIATE (Do First — Before Any Deploy)

### 1. Database Password (InfinityFree)
- [ ] Log into InfinityFree control panel → MySQL Databases
- [ ] Click "Change Password" for user `if0_41082655`
- [ ] Save new password
- [ ] Update `DB_PASS` in production environment variables
- [ ] Test connection from app

### 2. JWT Secret
```bash
# Generate new secret:
openssl rand -hex 32
```
- [ ] Generate new 64-char hex secret
- [ ] Update `JWT_SECRET` in production env vars
- [ ] **Effect**: All existing user sessions invalidated (users must log in again)
- [ ] Notify users if needed

### 3. Brevo API Key
- [ ] Log into Brevo Dashboard → Settings → SMTP & API → API Keys
- [ ] Click "Generate a new API key"
- [ ] Name it "Study Space Production"
- [ ] Copy the new key (starts with `xkeysib-`)
- [ ] Update `BREVO_API_KEY` in production env vars
- [ ] Delete the old key from Brevo
- [ ] Test: Trigger a password reset email

### 4. Google Maps Browser Key
- [ ] Go to Google Cloud Console → APIs & Services → Credentials
- [ ] Find the key `AIzaSyDLgSOshznPMU18UTovkk3TubcnHhRKebg`
- [ ] Click "Regenerate key" OR create new key
- [ ] **Restrict the new key:**
  - Application restrictions → HTTP referrers → `https://yourdomain.com/*`
  - API restrictions → Maps JavaScript API, Places API (New), Geocoding API
- [ ] Update `GOOGLE_MAPS_BROWSER_KEY` in production env vars
- [ ] Delete old key after verification

### 5. Firebase Service Account
- [ ] Go to Firebase Console → Project Settings → Service Accounts
- [ ] Click "Generate new private key" for `firebase-adminsdk-fbsvc@study-space-5d8b7.iam.gserviceaccount.com`
- [ ] **Immediately delete the old key** (same page, three-dot menu → Delete)
- [ ] Save new JSON securely
- [ ] Update Firebase Admin SDK config in your backend (if using)
- [ ] Test: Send a push notification

---

## 🔧 BEFORE NEXT DEPLOY

### 6. Remove Secrets from Git History
```bash
# Option A: git-filter-repo (recommended, faster)
pip install git-filter-repo
git filter-repo --path config/config.php --path config/firebase-service-account.json --invert-paths

# Option B: BFG Repo-Cleaner
java -jar bfg.jar --delete-files config.php --delete-files firebase-service-account.json
git reflog expire --expire=now --all && git gc --prune=now --aggressive

# Option C: git filter-branch (slow, built-in)
git filter-branch --force --index-filter \
'git rm --cached --ignore-unmatch config/config.php config/firebase-service-account.json' \
--prune-empty --tag-name-filter cat -- --all
```
- [ ] Run one of the above
- [ ] Force push: `git push origin --force --all` (coordinate with team!)
- [ ] Verify: `git log --all --full-history -- config/config.php` shows no results

### 7. Add .env to .gitignore
```gitignore
# .gitignore additions
.env
.env.local
.env.production
config/config.php
config/firebase-service-account.json
config/pixvault.php
```
- [ ] Add to root .gitignore
- [ ] Commit

### 8. Switch to Environment Variables
- [ ] Deploy new `config.php` (from `/tmp/study_fixes/config.php`)
- [ ] Set all env vars on hosting platform (InfinityFree/your server)
- [ ] Verify app starts without hardcoded config

---

## ✅ VERIFICATION

### 9. Test All Critical Flows
- [ ] User registration → OTP email received
- [ ] User login → JWT cookie set
- [ ] Password reset → OTP email → new password works
- [ ] Owner portal login → 2FA email → dashboard loads
- [ ] Owner forgot password → 10-digit code → reset works
- [ ] Google Maps loads on find-centers page
- [ ] Push notifications work (if using Firebase)
- [ ] Donation flow works (Cashfree webhook)

### 10. Scan for Remaining Secrets
```bash
# Run these to confirm no secrets remain:
grep -r "VeI0IZqzI4" . --exclude-dir=.git
grep -r "495798112e318edc1f86669f7f56f7cf776e3d612ada396a0d4d45e60ed5b8e" . --exclude-dir=.git
grep -r "xkeysib-9ce1082ec2bd19395668c985c51e40dd445b38a384fcdb9e9f63a7ed9de8178e" . --exclude-dir=.git
grep -r "AIzaSyDLgSOshznPMU18UTovkk3TubcnHhRKebg" . --exclude-dir=.git
# Should return NO RESULTS
```

---

## 📋 ROTATION SCHEDULE (Going Forward)

| Credential | Rotation Frequency | Method |
|------------|-------------------|--------|
| DB Password | 90 days | InfinityFree panel |
| JWT Secret | 180 days | `openssl rand -hex 32` |
| Brevo API Key | 180 days | Brevo Dashboard |
| Google Maps Key | 365 days | Google Cloud Console |
| Firebase Service Account | 180 days | Firebase Console |
| Cashfree Keys | 180 days | Cashfree Dashboard |
| DONATION_CRON_KEY | 180 days | Generate new random string |

---

## 📞 EMERGENCY CONTACTS

- **InfinityFree Support**: https://infinityfree.net/support/
- **Brevo Support**: https://help.brevo.com/
- **Google Cloud Support**: https://cloud.google.com/support
- **Firebase Support**: https://firebase.google.com/support
- **Cashfree Support**: https://www.cashfree.com/contact/

---

**⚠️ IMPORTANT**: After rotating credentials, the old ones are permanently invalid. Coordinate with team members before rotating shared credentials (JWT secret, DB password). Users will be logged out when JWT secret changes.
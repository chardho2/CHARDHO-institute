# Chardho WordPress go-live checklist

- [ ] Full backup of the existing site (files + database)
- [ ] WordPress 6.4+, PHP 8.0+, MySQL 5.7+/MariaDB 10.4+
- [ ] WordPress installed at the domain root
- [ ] `chardho-core-1.0.0.zip` uploaded and activated
- [ ] `chardho-aspire-1.0.0.zip` uploaded and activated
- [ ] Settings → Permalinks → Post name → Save
- [ ] `/wp-json/chardho/v1/api/legal` returns JSON
- [ ] Admin login (`admin@chardho.com` / `admin123` / PIN `5152`) works
- [ ] Faculty login (`faculty@chardho.com` / `mentor123`) works
- [ ] Student login (`student@chardho.com` / `student123`) works
- [ ] All three dashboards survive a browser reload
- [ ] Admin tabs open: Overview, Enrollments, Documents, Timetable, Attendance,
      Guidance, Catalog, Certificates, Enquiries, Accounts, Database
- [ ] Document upload + admin review tested with a real sample file
- [ ] Certificate verify + QR tested (`CHARDHO-FS-2026-8841`)
- [ ] Demo campus PIN changed in Settings → Chardho Campus
- [ ] Every demo password changed/disabled; real accounts created in Accounts
- [ ] Demo mode turned off once an OTP gateway is connected
- [ ] HTTPS enabled; `wp-admin` protected (strong password/2FA/security plugin)
- [ ] Backups scheduled for database **and** `wp-content/uploads`
- [ ] Nginx hosts: deny direct access to `uploads/chardho-documents/`
- [ ] Privacy/terms/fee copy reviewed for the current intake

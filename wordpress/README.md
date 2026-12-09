# Chardho Aspire Institute — WordPress edition

This folder contains the complete native WordPress build of the Chardho Aspire
Institute website **and** the student, faculty and administrator portals.

It is not a mock-up or an embedded React-only page: accounts live in WordPress,
the portals are protected by WordPress roles, and every screen talks to a
custom REST API implemented in PHP (`/wp-json/chardho/v1/...`) backed by MySQL
tables created with `dbDelta`.

---

## 1. What you are installing

| Folder / file | What it is | Where it goes |
| --- | --- | --- |
| `chardho-core/` | Required plugin: database, accounts, REST API, attendance, documents, certificates, guidance, settings | `wp-content/plugins/chardho-core/` |
| `chardho-aspire/` | Theme: the React campus application (public pages + all three portals) served through native WordPress templates | `wp-content/themes/chardho-aspire/` |
| `releases/chardho-core-1.0.0.zip` | Uploadable plugin ZIP | WordPress → Plugins → Add New → Upload |
| `releases/chardho-aspire-1.0.0.zip` | Uploadable theme ZIP | WordPress → Appearance → Themes → Add New → Upload |
| `README.md` | This guide | Keep for reference |
| `INSTALL-CHECKLIST.md` | One-page go-live checklist | Keep for reference |

Both the plugin and the theme are required. The theme renders the interface;
the plugin supplies the data and security. Activate **the plugin first**.

### Hosting requirements

* WordPress **6.4 or newer** (tested on 7.1.5)
* PHP **8.0 or newer** (8.1/8.2 recommended), with `mysqli`, `mbstring`,
  `openssl` and (for PNG QR codes) `gd`
* MySQL **5.7+** or MariaDB **10.4+**
* WordPress installed at the **domain root** (for example
  `https://chardho.com/`). The application uses root-relative URLs such as
  `/logo.png`, `/portal/admin/dashboard` and `/verify`.
* HTTPS strongly recommended
* `wp-content/uploads` writable by PHP (document uploads)
* Pretty permalinks enabled (Settings → Permalinks → **Post name**)

The included SQLite support is only for the local development sandbox. On your
host the plugin uses the normal WordPress MySQL database.

The certificate QR encoder is [PHP QR Code](https://github.com/t0k4rt/phpqrcode)
(LGPL-3.0), vendored in `chardho-core/vendor/phpqrcode` together with its license.

---

## 2. Install on cPanel hosting

### Step 1 — Back up

Take a full backup (files + database) from cPanel or your host's backup tool
before changing a live site.

### Step 2 — Install WordPress (skip if it is already installed)

Use cPanel → WordPress Manager, Softaculous, or a manual install. Complete the
WordPress installer and keep the WordPress administrator username/password safe.
That WordPress administrator is the *host* account; it is separate from the
campus administrator portal account.

### WordPress administration and campus administration

The **WordPress admin** link in the campus admin workspace opens the standard
WordPress dashboard. Sign in there with your existing WordPress administrator
account to manage settings, themes, plugins and users. A campus administrator
login and PIN do not grant WordPress administrator permissions.

If the site owner needs an administrator account, an existing WordPress
administrator can create or update that owner's account under **Users → Add
New** or **Users → All Users**, and assign the **Administrator** role. Verify
the account belongs to the owner before assigning it; this role has extensive
control of the site. If no administrator is available, use your hosting
provider's documented account-recovery process. On WordPress Multisite,
plugin and theme installation may require a network Super Admin. No roles are
automatically elevated by this theme or by the campus portal.

### Step 3 — Upload and activate the plugin

1. WordPress admin → **Plugins → Add New → Upload Plugin**.
2. Choose `releases/chardho-core-1.0.0.zip` → **Install Now** → **Activate**.
3. Activation creates the `wp_chardho_*` tables, the Chardho roles, the settings
   page and the demo campus (13 programs, timetable, students, certificates).
4. You should see **Settings → Chardho Campus** in the admin menu.

If the host cannot upload ZIPs, upload the `chardho-core` folder with cPanel
File Manager to `wp-content/plugins/chardho-core/`, then activate it in
**Plugins**.

### Step 4 — Upload and activate the theme

1. WordPress admin → **Appearance → Themes → Add New → Upload Theme**.
2. Choose `releases/chardho-aspire-1.0.0.zip` → **Install Now** → **Activate**.
3. Open the site. Guests should see the public homepage; choose Sign in for the portals.

### Step 5 — Set permalinks

**Settings → Permalinks → Post name → Save Changes.** This makes
`/wp-json/chardho/v1/...` and the portal URLs work.

If your host uses Nginx, confirm that `/wp-json/` is routed to WordPress and add
the private-upload rule in section 8.

### Step 6 — Test all three accounts

Open `/portal/login`, choose the **Admin** tab, and sign in with the campus
administrator account below. Then repeat for **Faculty** and **Student**.
Reload each dashboard — the session must survive a reload.

### Step 7 — Change the demo credentials before publishing

All demo accounts use published passwords. Before the site is public:

1. Sign in to the portal as the campus administrator.
2. **Accounts** → deactivate or replace each demo account.
3. Create real accounts there, or review submitted access requests under **Accounts → Pending access requests**. Disable Demo mode and verify each applicant before approval.
4. **Settings → Chardho Campus** → change the **Administrator campus PIN**.
5. Change the WordPress host administrator password too, and turn off demo mode
   once you have a real OTP delivery method (section 7).

---

## 3. Demo accounts (all usernames and passwords)

The plugin seeds these accounts the first time it is activated. Every student
uses the same demo password.

| Role | Name | Sign-in email | Password | Roll number | Notes |
| --- | --- | --- | --- | --- | --- |
| Campus administrator | Campus Administrator | `admin@chardho.com` | `admin123` | — | Also needs campus PIN **5152** |
| Faculty | T. Divya | `faculty@chardho.com` | `mentor123` | — | Leads Full-Stack Engineering |
| Student | Karthik Reddy | `student@chardho.com` | `student123` | HDP-2026-104 | Primary demo student |
| Student | Anusha Reddy | `anusha.reddy@chardho.com` | `student123` | HDP-2026-118 | |
| Student | Harika Sree | `harika.sree@chardho.com` | `student123` | HDP-2026-140 | |
| Student | Mohammed Irfan | `mohammed.irfan@chardho.com` | `student123` | HDP-2026-121 | |
| Student | Sravani Devi | `sravani.devi@chardho.com` | `student123` | HDP-2026-127 | |
| Student | Vikram Naidu | `vikram.naidu@chardho.com` | `student123` | HDP-2026-133 | |

Additional demo values:

* Campus administrator PIN: **5152**
* Demo OTP (any account): **515201**
* The OTP API exists for demo/integration use, but the WordPress login screen
  uses Google or passwords; no SMS/email gateway is bundled.
* Sessions last **12 hours** and can be revoked from the Accounts tab.
* The WordPress host administrator account is whatever you set during the
  WordPress install. It is **not** the same as `admin@chardho.com`. Use it only
  for `wp-admin` and **Settings → Chardho Campus**.

> **Do not leave these passwords on a public site.** They are here so you can
> verify the installation immediately.

---

## 4. Portal addresses

| Screen | URL |
| --- | --- |
| Public website | `/` |
| Campus sign-in / request access | `/portal/login` |
| Student dashboard | `/portal/student/dashboard` |
| Faculty dashboard | `/portal/faculty/dashboard` |
| Administrator dashboard | `/portal/admin/dashboard` |
| Document centre | `/documents` |
| Certificate verification | `/verify` |
| Guidance quiz | `/guidance` |
| Courses | `/courses` |
| Timetable | `/timetable` |
| Contact | `/contact` |
| Terms / fees / privacy | `/terms`, `/fee-policy`, `/privacy` |

Guests can browse the public site, use guidance and contact forms, and verify certificates. Student, faculty and admin workspaces require a role-authorized campus session. Applicants may access only their own document session with an enrollment reference and phone. Visitors may request an account; administrator approval is required.

---

## 5. What each portal can do

**Student** — dashboard, enrolled programs, weekly timetable, attendance by
course, faculty notes, certificates, profile and the qualification/document
upload centre (photo ID + qualification certificate, optional marksheet and
passport photo, 5 MB each, PDF/JPEG/PNG).

**Faculty** — profile, teaching summary, timetable, publish/delete batch notes,
mark or correct attendance for their own classes, and view enrolled students.

**Administrator** — overview metrics, enrollment queue and status changes,
document review (verify/reject with a note), timetable CRUD with clash
protection, attendance register and campus attendance summary, guidance leads,
catalogue CRUD, announcements, certificate issue/revoke with QR codes, account
creation/activation and a read-only database inventory.

Certificate verification is public through `/verify` using a credential ID or serial.

---

## 6. Where the settings live

**WordPress admin → Settings → Chardho Campus**

* **Administrator campus PIN** — 4–8 digits, required for admin password login
* **Demo mode** — shows OTPs on screen and accepts the published demo OTP
* **Demo OTP** — the six-digit code accepted in demo mode
* **Google sign-in** — optional OAuth client ID; leave empty to hide the Google button. The screen shows the exact origin to register and how many accounts are eligible. See [GOOGLE-SIGN-IN.md](GOOGLE-SIGN-IN.md)

Changing the PIN takes effect on the next administrator login.

The settings screen is only available to the WordPress host administrator
(`manage_options`). The campus administrator account deliberately has the
`chardho_admin` role, not WordPress `administrator`, so the PIN cannot be
bypassed through `wp-admin`.

---

## 7. OTP, Google and email/SMS

* Password sign-in works out of the box for all roles. Students and faculty can choose **Sign in with password**; the form appears automatically if Google is unavailable. Administrators sign in with password and PIN.
* OTP endpoints exist for integrations and accept the published demo code in
  demo mode. The WordPress login screen does not offer OTP because no SMS/email
  gateway is bundled. Never rely on demo OTP for real accounts.
* Once a gateway is connected, set **Demo mode** off. The generated OTP is still
  stored hashed with a 10-minute expiry and 5-attempt limit; the gateway should
  send it to the registered phone/email.
* Google sign-in is optional. Add a Google OAuth **Web application** client ID
  in the settings and register the exact site origin in the Google console. ID
  tokens are verified server-side against Google's published keys. Administrator
  accounts are never allowed through Google; they always need the password + PIN.
  Students and faculty must sign in with a Google account whose email matches
  their campus account — nothing is auto-created. Full walkthrough:
  [GOOGLE-SIGN-IN.md](GOOGLE-SIGN-IN.md).

---

## 8. Security and privacy notes

* Passwords are stored by WordPress using `wp_hash_password` (bcrypt/phpass).
* Portal sessions use a random 256-bit bearer token stored **hashed** in
  `wp_chardho_sessions`; logout revokes it. Portal routes reject a bare
  `wp-admin` cookie, so the campus PIN cannot be skipped.
* WordPress self-registration is disabled (`users_can_register` is forced to `0`); campus access requests require administrator approval.
* XML-RPC is disabled and the WordPress author/user REST endpoints are removed.
* Login and public form writes are rate-limited per IP with transients.
* Admission documents are stored under
  `wp-content/uploads/chardho-documents/` behind a deny-all `.htaccess` and
  streamed only through authenticated REST routes. On Nginx add:

  ```nginx
  location ~* /wp-content/uploads/chardho-documents/ { deny all; }
  ```

* File types are detected from the bytes, not the browser MIME type. Maximum
  5 MB per document.
* Change the demo passwords and the campus PIN before launch. Use HTTPS. Keep
  WordPress, the plugin and the theme updated. Take scheduled database + uploads
  backups.
* The QR code shown for a certificate points to the public verification URL for
  that credential.

---

## 9. Architecture (for a developer)

* Accounts: `wp_users` + `wp_usermeta` (`chardho_role`, `chardho_phone`,
  `chardho_roll_no`, `chardho_department`, `chardho_active`)
* Roles: `chardho_student`, `chardho_faculty`, `chardho_admin` (plus the normal
  WordPress `administrator` for host administration)
* Custom tables (prefix `wp_` by default):
  `chardho_sessions`, `chardho_otp_codes`, `chardho_courses`,
  `chardho_faculty`, `chardho_announcements`, `chardho_enrollments`,
  `chardho_enquiries`, `chardho_certificates`, `chardho_faculty_notes`,
  `chardho_guidance_leads`, `chardho_student_documents`,
  `chardho_class_sessions`, `chardho_attendance`
* REST namespace: `/wp-json/chardho/v1/api/...` — same paths, field names,
  envelopes and status codes as the original `/api/...` contract
* Front end: the production React bundle is built into
  `chardho-aspire/dist/`; PHP templates provide the shell and inject
  `window.CHARDHO_WP` (`restUrl`, `nonce`, site URLs). No Elementor, no headless
  Node server, no external API.
* Theme images are served from `chardho-aspire/assets/img/` at the site root
  (`/logo.png`, `/fsd.webp`, etc.) by a small PHP handler.

### Rebuilding the front end after editing `web/src`

From the repository root:

```bash
npm install
npm run build:wp     # writes wordpress/chardho-aspire/dist/
npm run wp:zips      # rewrites wordpress/releases/*.zip
```

Do not edit `chardho-aspire/dist/` by hand; it is generated.

---

## 10. Troubleshooting

| Symptom | Fix |
| --- | --- |
| Sign-in page appears but every request fails | Activate **Chardho Core**; permalinks must be “Post name”; confirm `/wp-json/` returns JSON, not a 404 or login page |
| `rest_no_route` | Permalinks not saved after activation. Re-save Settings → Permalinks |
| “The uploaded file exceeds the upload_max_filesize directive” | You are probably uploading an outer bundle. Unzip it and upload only `releases/chardho-core-1.0.0.zip` (98 KB) and `releases/chardho-aspire-1.0.0.zip` (1.8 MB) separately. If the 1.8 MB theme still fails, raise `upload_max_filesize`/`post_max_size` to 64M in cPanel → MultiPHP INI Editor, or install by File Manager/FTP (section 2) |
| Theme looks unstyled | `chardho-aspire/dist/` was not uploaded or is incomplete; re-upload the theme ZIP |
| Images 404 | WordPress must be at the domain root; the theme serves `/logo.png` and `/wp-content/themes/chardho-aspire/assets/img/*` |
| Document upload fails | Check `upload_max_filesize`/`post_max_size` are at least 8M, `wp-content/uploads` is writable, and the `.htaccess` in `chardho-documents` is allowed |
| “That document session has expired” | Applicant tokens last 7 days; reopen with the enrollment reference + phone, or sign in as the student |
| Admin PIN rejected | The PIN is in Settings → Chardho Campus; default is `5152` |
| Forgot the campus admin password | WordPress admin → Users → `admin@chardho.com` → Set New Password. The PIN is still required |
| Table creation failed on activation | MySQL user needs `CREATE`, `ALTER`, `INDEX` privileges; check `wp-content/debug.log` |
| Google button hidden | Save a valid `…apps.googleusercontent.com` client ID in Settings → Chardho Campus |
| Google popup says `origin_mismatch` | Add the exact site origin shown in Chardho settings under **Authorized JavaScript origins**, then wait a few minutes |
| “No active Chardho account uses that Google email” | The Google email must match an active student/faculty account; admins must use password + PIN. See [GOOGLE-SIGN-IN.md](GOOGLE-SIGN-IN.md) |
| Google “Access blocked” | The OAuth app is in Testing; add the user as a test user or publish the app |
| QR PNG missing | Enable PHP GD; SVG QR codes work without it |

For a fatal error, set `WP_DEBUG` and `WP_DEBUG_LOG` in `wp-config.php`, reproduce,
then read `wp-content/debug.log`. The plugin logs unexpected failures there
without exposing details to visitors.

---

## 11. Known scope boundaries

* One campus / one WordPress site. WordPress multisite is not configured.
* The site assumes installation at the domain root.
* Payments are recorded as a payment method and amount; no payment gateway is
  bundled. Admissions are confirmed by an administrator.
* SMS/email OTP delivery needs a provider (see section 7).
* The demo content is illustrative; replace names, phone numbers and fees
  through the administrator portal before launch.

## Access requests and approval

Visitors can select **Request access** and **Sign up with Google** on the WordPress login page, or request with email instead. When Google is unavailable the email form appears automatically. Google signup requires a configured OAuth client ID; its email and name come from a server-verified Google token. Requests do not create users or permit sign-in; no password is collected. Campus administrators sign in with their PIN and review requests under **Accounts → Pending access requests**. Disable **Demo mode** in WordPress **Settings → Chardho Campus** first; its published demo OTP is unsafe for real accounts. Verify the applicant's identity, email and role independently before approving. The unverified phone is for contact only and is not enabled for sign-in. Approval creates a student or faculty account and attempts to send a WordPress password-reset email; approved Google applicants may sign in with Google even if email delivery fails; rejection deletes the request. If no student roll number was provided, the account is assigned `REQ-<request ID>`.

Configure and test WordPress email delivery (for example via an SMTP plugin) before relying on setup emails. If delivery fails, fix email and have the account holder use WordPress's lost-password page. The email address must match their Google account to use Google sign-in; Google must also be configured separately. Requests are rate-limited, but public forms can attract spam.

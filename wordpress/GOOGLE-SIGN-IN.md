# Google sign-in for the Chardho WordPress site

The WordPress site supports Google sign-in and Google access requests. The Google buttons require an OAuth **client ID** saved in WordPress. There is no code to write and no
client secret to store.

* **Who can use it:** active **students** and **faculty** whose WordPress email
  exactly matches their Google email.
* **Who cannot:** administrators. The `chardho_admin` account always needs its
  password **and** the campus PIN, so Google can never bypass the PIN.
* **What Google proves:** only the email address. The site then looks that email
  up in the campus accounts. New users can request access with a verified Google
  identity; an administrator must approve the request before an account exists.

---

## 1. Before you start

| Check | Why it matters |
| --- | --- |
| The site is served over **HTTPS** | Google rejects plain-HTTP origins (except `http://localhost` for testing). Use the host's free AutoSSL / Let's Encrypt certificate. |
| You know the exact site origin | `https://chardho.com` and `https://www.chardho.com` are **different** origins. Add both if both work. |
| The Google email exists on a campus account | A demo account such as `student@chardho.com` is not a real Google account. Add your own Gmail address to a student or faculty account to test. |
| The host allows outbound HTTPS | The plugin fetches Google's signing keys from `www.googleapis.com`. Most cPanel hosts allow this. |

---

## 2. Create the OAuth client (about 5 minutes)

1. Open **Google Cloud Console → APIs & Services → Credentials**:
   <https://console.cloud.google.com/apis/credentials>
2. Create a project (for example **Chardho Campus**) or select an existing one.
3. If Google asks you to configure the **OAuth consent screen**:
   * User type: **External** (or **Internal** if the campus uses Google
     Workspace and only campus accounts should sign in).
   * App name: `Chardho Campus`; add the campus support email.
   * Scopes: leave the defaults. The button only needs `openid`, `email` and
     `profile`.
   * While the app is in **Testing**, only added **test users** can sign in.
     Add every Google address that needs to try it, or publish the app.
4. Go to **Credentials → Create credentials → OAuth client ID**.
5. Application type: **Web application**.
6. Under **Authorized JavaScript origins**, add the exact origin shown in
   WordPress (Settings → Chardho Campus), for example:

   ```text
   https://chardho.com
   ```

   Do **not** add a trailing slash or a path. Add
   `https://www.chardho.com` as a second entry if that address is also used.
7. Leave **Authorized redirect URIs** empty — the Google button does not use a
   redirect.
8. Click **Create** and copy the **Client ID**. It looks like:

   ```text
   123456789012-abcdefghijklmnopqrstuv.apps.googleusercontent.com
   ```

   The client **secret** is not needed and should not be pasted anywhere.

---

## 3. Turn it on in WordPress

1. Sign in to `https://your-site.com/wp-admin`.
2. Go to **Settings → Chardho Campus**.
3. Paste the **Client ID** into **Google sign-in** and click **Save campus
   settings**.
4. The status line should read **On**, and the page shows the exact origin to
   register. A malformed ID is rejected with an error instead of silently
   breaking the popup.
5. Open the public config endpoint in a new tab:

   ```text
   https://your-site.com/wp-json/chardho/v1/api/auth/google/config
   ```

   Expected result:

   ```json
   {"ok":true,"data":{"enabled":true,"clientId":"123456789012-....apps.googleusercontent.com"}}
   ```

   If it still says `"enabled":false`, the option did not save.

---

## 4. Test it

1. Open **`/portal/login`** and choose **Student** or **Faculty**.
2. Click **Continue with Google** and pick a Google account whose email is on an
   active student/faculty Chardho account.
3. You land in that portal. The browser console should show no errors.

To request a new account with Google:

1. On the login screen choose **Create account / Request access**, then select
   Student or Faculty and click **Sign up with Google**.
2. The site verifies Google's ID token server-side. No user or session is created
   yet; the request is queued under **Admin portal → Accounts → Pending access
   requests**. The email comes from the verified token, not a typed address.
3. The administrator independently verifies the applicant and requested role,
   disables Demo mode, and approves the request. The applicant can then sign in
   with the same Google account. Google sign-in does not require mail delivery;
   WordPress also attempts to email a password-setup link as a fallback.

Existing users can sign in with Google when their active campus account uses the
same email. Administrators must use a password and campus PIN.

---

## 5. Troubleshooting

| What you see | Cause | Fix |
| --- | --- | --- |
| No Google button at all | Client ID empty or invalid | Save a valid ID in Settings → Chardho Campus; reload the login page |
| `origin_mismatch` / "The given origin is not allowed" | The browser origin is not on the OAuth client | Add the exact origin (scheme + host + optional port, no path) under **Authorized JavaScript origins**; wait a few minutes |
| `Error 400: invalid_request` or "Missing required parameter" | A redirect URI or wrong client type was used | The client must be **Web application**; leave redirect URIs empty |
| `Access blocked: authorisation error` | OAuth app is in **Testing** and the user is not a test user | Add the user under **OAuth consent screen → Test users**, or publish the app |
| `accounts.google.com` refused to connect | Browser extension, firewall or school network blocks Google | Try another network/browser; the password and OTP paths still work |
| "Google sign-in is unavailable here. Continue with password or OTP." | The Google script could not load | Check the network/CSP; retry. Password sign-in is unaffected |
| "No active Chardho account uses that Google email" (`account_not_provisioned`) | Email mismatch, inactive account, or no account | Add/activate the student or faculty account with that exact email |
| "Administrator accounts must sign in with a password and the campus PIN" (`google_admin_requires_pin`) | Expected security rule | Use the admin password + PIN |
| "Google sign-in needs the PHP OpenSSL extension" (`openssl_missing`) | Host disabled OpenSSL | Enable `openssl` in cPanel → Select PHP Version → Extensions |
| "Google sign-in is temporarily unavailable" (`google_unavailable`) | Host cannot reach Google's key endpoint, or keys rotated | Retry; confirm outbound HTTPS to `www.googleapis.com` |
| Works on `www` but not the bare domain (or vice versa) | Only one origin was registered | Add the second origin to the same client |

The server verifies every Google ID token's RSA signature against Google's
published keys, and checks the issuer, audience (your client ID), expiry and
`email_verified` claim. A token minted for another site is rejected.

---

## 6. Security notes

* The client ID is public by design; it is returned by the config endpoint so
  one build works on every domain.
* No Google access token is requested, stored or forwarded. Only the signed ID
  token travels to the site, once.
* No client secret exists in the plugin, theme or database.
* Accounts are never auto-created. The Google email must already belong to an
  active student or faculty account.
* Administrators are explicitly blocked from the Google path.
* Google sign-in failures are rate-limited per IP like the other login routes.
* Removing the client ID and saving hides the button immediately; existing
  sessions are unaffected until they expire or are revoked.

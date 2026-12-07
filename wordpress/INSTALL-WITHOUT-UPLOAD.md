# Install Chardho without the WordPress ZIP uploader

Use this when WordPress shows **“The uploaded file exceeds the upload_max_filesize
directive”**, **“The link you followed has expired”**, or the theme uploader
refuses a ZIP. This method copies the same files directly and is not subject to
PHP's upload limit.

You need cPanel **File Manager** (or FTP/SFTP). WordPress must be self-hosted —
plugin/theme uploads are not available on the free WordPress.com plan.

---

## Option 1 — cPanel File Manager (recommended)

1. Extract the WordPress package on your computer. You will upload the
   `chardho-core` and `chardho-aspire` folders — or the two ZIP files from the
   package's `releases/` folder.
2. Log in to **cPanel → File Manager**.
3. Open the WordPress root — usually `public_html` (it contains `wp-config.php`,
   `wp-content`, `wp-admin` and `wp-includes`).
4. Open `wp-content`.
5. **Delete any partial `chardho-core` folder from a failed attempt:**
   - `wp-content/plugins/chardho-core` → delete it if present.
   - `wp-content/themes/chardho-aspire` → delete it if present.
6. Upload the two release ZIPs into their matching folders and extract them:
   - `chardho-core-1.0.0.zip` → extract inside `wp-content/plugins/`
   - `chardho-aspire-1.0.0.zip` → extract inside `wp-content/themes/`

   Alternatively upload the extracted `chardho-core` and `chardho-aspire`
   folders into those same two directories.
7. Confirm these exact files exist:
   - `wp-content/plugins/chardho-core/chardho-core.php`
   - `wp-content/themes/chardho-aspire/style.css`
8. If permissions look wrong, set folders to **755** and files to **644**
   (File Manager → Permissions).
9. WordPress admin → **Plugins** → activate **Chardho Core**.
10. **Appearance → Themes** → activate **Chardho Aspire**.
11. **Settings → Permalinks → Post name → Save Changes**.

The plugin ZIP is only about 97 KB. The theme ZIP is about 1.8 MB; File Manager
uploads are normally independent of PHP's `upload_max_filesize`, so this works
even when the WordPress uploader refuses the theme.

---

## Option 2 — FTP / SFTP

1. Connect with FileZilla (or your host's FTP tool).
2. Open `public_html/wp-content/plugins/`.
3. Upload the whole local `chardho-core` folder (not the ZIP).
4. Open `public_html/wp-content/themes/`.
5. Upload the whole local `chardho-aspire` folder.
6. Activate both in WordPress.

FTP is never affected by `upload_max_filesize`.

---

## Option 3 — WP-CLI over SSH

```bash
cd ~/public_html
wp plugin install /path/to/chardho-core-1.0.0.zip --activate
wp theme install /path/to/chardho-aspire-1.0.0.zip --activate
wp rewrite structure '/%postname%/' --hard
```

Remove `--hard` if the host does not use Apache `.htaccess` rewrites.

---

## Common errors and the exact fix

| Error | Cause | Fix |
| --- | --- | --- |
| `The uploaded file exceeds the upload_max_filesize directive` | ZIP larger than PHP limit | Use a smaller theme build, or install with File Manager/FTP |
| `The link you followed has expired` | `post_max_size` smaller than the ZIP | Raise both limits to `64M`, or use File Manager |
| `Destination folder already exists` | A failed upload left a folder | Delete `wp-content/themes/chardho-aspire` or `wp-content/plugins/chardho-core`, then retry |
| `The package could not be installed. No valid themes are found.` | Outer package uploaded instead of the theme ZIP | Upload only the inner theme ZIP (the one that contains `style.css`) |
| `Sorry, you are not allowed to upload plugins/themes` | WordPress.com free plan, or multisite | Use self-hosted WordPress or a plan that allows plugins |
| Site is blank / HTTP 500 after activation | PHP below 8.0, or missing `mbstring`/`openssl` | Switch to PHP 8.1+ in cPanel → MultiPHP Manager |
| Theme activates but is unstyled | `dist/` missing | Re-extract the complete theme folder, including `dist/` |
| “Sign-in failed” / every API call fails | Permalinks not saved, or plugin inactive | Activate Chardho Core, save Permalinks as Post name |

---

## Verify the install in 30 seconds

1. Open `https://your-domain.com/wp-json/chardho/v1/api/legal` — it must return JSON.
2. Open the site and sign in:
   - Admin: `admin@chardho.com` / `admin123` / PIN `5152`
   - Faculty: `faculty@chardho.com` / `mentor123`
   - Student: `student@chardho.com` / `student123`
3. Reload the dashboard — the session must stay signed in.

If you still see an error, copy the **exact red message** from WordPress and the
path you uploaded to.

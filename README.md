# TerraTrail Expeditions — Responsive Travel & Guide Website

A responsive HTML, CSS, and JavaScript website (desktop & mobile) with:

1. **Visitor Frontend (`/`)**
   - **Packages (Homepage):** Displays tour packages; clicking any package expands it in place to reveal full descriptions, highlights, inclusions, additional photos, and direct inquiry actions.
   - **About Tab:** Displays the guide's portrait, bio, experience, languages, certifications, highlight cards, and contact options.
   - **Gallery Tab:** Displays admin-created photo albums and photos loaded from **Google Drive share links** (automatically converted to displayable web image URLs), complete with a responsive fullscreen lightbox.
   - Ships with ready-to-replace **dummy data** on first start.

2. **Admin Panel (`/admin`)**
   - Protected by login credentials (default: **`admin`** / **`password123`** — editable in Settings and `js/config.js`).
   - Add, edit, reorder, or remove **Packages**, **About Guide** details & highlight cards, **Albums**, and **Gallery Photos** (single or bulk Google Drive links).
   - Syncs directly to **Google Sheets** via Google Apps Script, organizing each tab into its own formatted, sorted worksheet.

---

## Running Locally

Because the admin panel is located at `/admin` (`admin/index.html`), serve the folder with any static HTTP server:

```bash
# Option 1: Python 3
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open:
- **Visitor Site:** `http://localhost:8080/`
- **Admin Panel:** `http://localhost:8080/admin`

---

## Connecting Google Sheets via Apps Script

1. Create a new **Google Sheet** in your Google Drive.
2. Open **Extensions → Apps Script**.
3. Delete any default code in `Code.gs` and paste the entire contents of `google-apps-script/Code.gs`.
4. *(Optional)* Set a custom `API_SECRET` at the top of `Code.gs` for extra write protection.
5. Click **Save**, then click **Deploy → New deployment**:
   - **Select type:** Web app
   - **Execute as:** Me
   - **Who has access:** Anyone
6. Authorize permissions and copy the **Web app URL** (looks like `https://script.google.com/macros/s/AKfycb.../exec`).
7. Paste the Web app URL in two places:
   - Open `/admin` → **Google Sheets & Settings** → paste the URL → click **Save & Test Connection** → click **Push All Local Data to Sheets**.
   - Paste the same URL into `js/config.js` (`APPS_SCRIPT_URL`) so **every visitor** automatically loads live data from your Google Sheet.

### Auto-Created Google Sheets Tabs
Each section automatically creates and maintains its own cleanly sorted, formatted worksheet tab:
- `Packages` — Sorted by `sortOrder`
- `PackageItinerary` — Day-wise itinerary rows sorted by package and `dayNumber` (day title, images, bullet points)
- `BannerImages` — Sorted by `sortOrder` (homepage scrolling banner links & Google Drive file IDs; uploaded/saved images are stored in a **Website Banner Images** folder in Google Drive)
- `About` — Guide profile fields (`Profile`) and highlight cards (`Highlight`)
- `Albums` — Sorted by `sortOrder`
- `Gallery` — Sorted by `albumTitle` and `sortOrder` (stores both original Google Drive link and converted display URL)
- `Settings` — Site name, tagline, contact details, and footer note

---

## Using Google Drive Image Links

1. Upload photos to Google Drive (or a Drive folder).
2. Right-click the image or folder → **Share** → set General Access to **Anyone with the link (Viewer)**.
3. Copy the share link (e.g. `https://drive.google.com/file/d/FILE_ID/view?usp=sharing`) and paste it into any image field in `/admin` (Packages, About Guide, Album Cover, or Gallery Photos).
4. The website automatically converts Google Drive share links into direct web-displayable image URLs with multi-step fallbacks.

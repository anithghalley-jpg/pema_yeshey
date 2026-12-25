/**
 * ============================================================================
 * TerraTrail Website — Google Sheets Database Backend (Google Apps Script)
 * ============================================================================
 * Creates and maintains one dedicated, formatted, sorted sheet (tab) per
 * section of the website:
 *   1. Packages         — Tour packages & expandable details (sorted by sortOrder)
 *   2. PackageItinerary — Day-wise itinerary images & bullets per package (sorted)
 *   3. BannerImages     — Scrolling homepage banner links & Drive IDs (sorted)
 *   4. About            — Guide profile & highlight cards (sorted by section & order)
 *   5. Albums           — Photo albums (sorted by sortOrder)
 *   6. Gallery          — Google Drive image links per album (sorted by album & order)
 *   7. Settings         — Site branding & contact details (sorted by key)
 *
 * SETUP:
 *   1. Create a new Google Sheet.
 *   2. Open Extensions -> Apps Script.
 *   3. Replace all code in Code.gs with this file and click Save.
 *   4. (Optional) Set API_SECRET below to protect write operations.
 *   5. Click Deploy -> New deployment -> Web app:
 *        - Execute as: Me
 *        - Who has access: Anyone
 *   6. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *      and paste it in:
 *        - /admin -> Google Sheets & Settings (and click "Push All Local Data")
 *        - js/config.js (APPS_SCRIPT_URL) so all visitors load live data.
 * ============================================================================
 */

// Optional shared secret. If non-empty, the /admin Settings page must enter the same value.
const API_SECRET = "";

// Google Drive folder name where uploaded / saved banner images are stored
const BANNER_DRIVE_FOLDER_NAME = "Website Banner Images";

const SHEET_NAMES = {
  PACKAGES: "Packages",
  PACKAGE_ITINERARY: "PackageItinerary",
  BANNER_IMAGES: "BannerImages",
  ABOUT: "About",
  ALBUMS: "Albums",
  GALLERY: "Gallery",
  SETTINGS: "Settings"
};

const HEADERS = {
  [SHEET_NAMES.PACKAGES]: [
    "sortOrder",
    "id",
    "title",
    "location",
    "duration",
    "price",
    "badge",
    "coverImage",
    "detailImages",
    "shortDescription",
    "fullDescription",
    "highlights",
    "inclusions",
    "active",
    "updatedAt"
  ],
  [SHEET_NAMES.PACKAGE_ITINERARY]: [
    "packageTitle",
    "dayNumber",
    "id",
    "packageId",
    "dayTitle",
    "images",
    "bulletPoints",
    "updatedAt"
  ],
  [SHEET_NAMES.BANNER_IMAGES]: [
    "sortOrder",
    "id",
    "title",
    "originalLink",
    "directImageUrl",
    "driveFileId",
    "updatedAt"
  ],
  [SHEET_NAMES.ABOUT]: [
    "sortOrder",
    "section",
    "id",
    "fieldOrTitle",
    "valueOrDescription",
    "updatedAt"
  ],
  [SHEET_NAMES.ALBUMS]: [
    "sortOrder",
    "id",
    "title",
    "location",
    "date",
    "description",
    "coverImage",
    "updatedAt"
  ],
  [SHEET_NAMES.GALLERY]: [
    "albumTitle",
    "sortOrder",
    "id",
    "albumId",
    "title",
    "caption",
    "originalLink",
    "directImageUrl",
    "updatedAt"
  ],
  [SHEET_NAMES.SETTINGS]: [
    "key",
    "value",
    "updatedAt"
  ]
};

// ============================================================================
// HTTP Entry Points
// ============================================================================

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "getAll";
    ensureAllSheetsExist();

    if (action === "ping") {
      return jsonResponse({
        ok: true,
        message: "Google Sheets Web App is connected and ready.",
        sheets: Object.values(SHEET_NAMES),
        timestamp: new Date().toISOString()
      });
    }

    if (action === "getAll") {
      const data = readAllData();
      return jsonResponse({
        ok: true,
        data: data,
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse({ ok: false, error: "Unknown GET action: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    ensureAllSheetsExist();

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const req = JSON.parse(rawBody);

    if (API_SECRET && String(req.secret || "") !== String(API_SECRET)) {
      return jsonResponse({ ok: false, error: "Unauthorized: invalid API secret." });
    }

    const action = req.action;
    const payload = req.payload || {};

    switch (action) {
      case "replacePackages":
        writePackagesSheet(payload.packages || []);
        writePackageItinerarySheet(payload.packages || []);
        return jsonResponse({ ok: true, action: action, count: (payload.packages || []).length });

      case "replaceBannerImages": {
        const result = writeBannerImagesSheet(
          payload.bannerImages || [],
          Boolean(payload.saveExternalToDrive)
        );
        return jsonResponse({
          ok: true,
          action: action,
          count: result.bannerImages.length,
          bannerImages: result.bannerImages,
          driveWarning: result.driveWarning
        });
      }

      case "saveAbout":
        writeAboutSheet(payload.about || {});
        return jsonResponse({ ok: true, action: action });

      case "replaceAlbumsAndGallery":
        writeAlbumsSheet(payload.albums || []);
        writeGallerySheet(payload.gallery || [], payload.albums || []);
        return jsonResponse({
          ok: true,
          action: action,
          albums: (payload.albums || []).length,
          photos: (payload.gallery || []).length
        });

      case "saveSettings":
        writeSettingsSheet(payload.settings || {});
        return jsonResponse({ ok: true, action: action });

      case "syncAll": {
        const d = payload.data || {};
        writePackagesSheet(d.packages || []);
        writePackageItinerarySheet(d.packages || []);
        writeBannerImagesSheet(d.bannerImages || [], false);
        writeAboutSheet(d.about || {});
        writeAlbumsSheet(d.albums || []);
        writeGallerySheet(d.gallery || [], d.albums || []);
        writeSettingsSheet(d.settings || {});
        return jsonResponse({ ok: true, action: action, message: "All sheets synced." });
      }

      default:
        return jsonResponse({ ok: false, error: "Unknown POST action: " + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

/**
 * Optional helper you can run once directly from the Apps Script editor
 * to pre-create and style all 7 sheets.
 */
function initializeSheets() {
  ensureAllSheetsExist();
}

// ============================================================================
// Sheet Setup & Styling Helpers
// ============================================================================

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureAllSheetsExist() {
  const ss = getSpreadsheet();
  Object.keys(HEADERS).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      const cols = HEADERS[sheetName];
      sheet.getRange(1, 1, 1, cols.length).setValues([cols]);
      styleTableSheet(sheet, cols.length, 1);
    }
  });
}

function styleTableSheet(sheet, numCols, totalRows) {
  sheet.setFrozenRows(1);

  const headerRange = sheet.getRange(1, 1, 1, numCols);
  headerRange
    .setBackground("#1B4332")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(10)
    .setHorizontalAlignment("left")
    .setVerticalAlignment("middle");
  sheet.setRowHeight(1, 32);

  if (totalRows > 1) {
    const bodyRange = sheet.getRange(2, 1, totalRows - 1, numCols);
    bodyRange
      .setFontSize(10)
      .setFontColor("#1E2421")
      .setVerticalAlignment("top")
      .setWrap(true);

    // Alternating subtle row tint for readability
    const bgMatrix = [];
    for (let r = 0; r < totalRows - 1; r++) {
      const color = r % 2 === 0 ? "#FFFFFF" : "#F6F8F7";
      const rowColors = [];
      for (let c = 0; c < numCols; c++) {
        rowColors.push(color);
      }
      bgMatrix.push(rowColors);
    }
    bodyRange.setBackgrounds(bgMatrix);
  }

  for (let c = 1; c <= numCols; c++) {
    sheet.autoResizeColumn(c);
    if (sheet.getColumnWidth(c) > 340) {
      sheet.setColumnWidth(c, 340);
    }
    if (sheet.getColumnWidth(c) < 90) {
      sheet.setColumnWidth(c, 90);
    }
  }
}

function overwriteSheetTable(sheetName, rows) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  const headers = HEADERS[sheetName];
  sheet.clearContents();
  sheet.clearFormats();

  const allRows = [headers].concat(rows);
  sheet.getRange(1, 1, allRows.length, headers.length).setValues(allRows);
  styleTableSheet(sheet, headers.length, allRows.length);
}

// ============================================================================
// Readers (Google Sheets -> Website JSON)
// ============================================================================

function readAllData() {
  return {
    settings: readSettingsSheet(),
    bannerImages: readBannerImagesSheet(),
    packages: readPackagesSheet(),
    about: readAboutSheet(),
    albums: readAlbumsSheet(),
    gallery: readGallerySheet()
  };
}

function readBannerImagesSheet() {
  const rows = sheetToObjects(SHEET_NAMES.BANNER_IMAGES);
  const banners = rows
    .map(function (r, idx) {
      return {
        id: String(r.id || "bnr-" + (idx + 1)),
        sortOrder: Number(r.sortOrder || idx + 1),
        title: String(r.title || ""),
        imageUrl: String(r.originalLink || r.directImageUrl || ""),
        driveFileId: String(r.driveFileId || ""),
        updatedAt: String(r.updatedAt || "")
      };
    })
    .filter(function (b) {
      return b.imageUrl !== "";
    });

  banners.sort(function (a, b) {
    return a.sortOrder - b.sortOrder;
  });
  return banners;
}

function sheetToObjects(sheetName) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(function (h) {
    return String(h).trim();
  });

  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const hasAnyValue = row.some(function (cell) {
      return String(cell).trim() !== "";
    });
    if (!hasAnyValue) continue;

    const obj = {};
    headers.forEach(function (h, idx) {
      obj[h] = row[idx];
    });
    rows.push(obj);
  }
  return rows;
}

function parseListCell(val) {
  if (!val) return [];
  const str = String(val).trim();
  if (!str) return [];
  if (str.charAt(0) === "[") {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch (_) {}
  }
  return str
    .split(/\r?\n|\s*\|\s*/)
    .map(function (s) {
      return s.trim();
    })
    .filter(Boolean);
}

function readPackagesSheet() {
  const rows = sheetToObjects(SHEET_NAMES.PACKAGES);
  const itineraryByPkg = readPackageItineraryMap();

  const packages = rows.map(function (r, idx) {
    const id = String(r.id || "pkg-" + (idx + 1));
    return {
      id: id,
      sortOrder: Number(r.sortOrder || idx + 1),
      title: String(r.title || ""),
      location: String(r.location || ""),
      duration: String(r.duration || ""),
      price: String(r.price || ""),
      badge: String(r.badge || ""),
      coverImage: String(r.coverImage || ""),
      detailImages: parseListCell(r.detailImages),
      shortDescription: String(r.shortDescription || ""),
      fullDescription: String(r.fullDescription || ""),
      highlights: parseListCell(r.highlights),
      inclusions: String(r.inclusions || ""),
      itinerary: itineraryByPkg[id] || [],
      active: String(r.active).toLowerCase() !== "false",
      updatedAt: String(r.updatedAt || "")
    };
  });

  packages.sort(function (a, b) {
    return a.sortOrder - b.sortOrder;
  });
  return packages;
}

function readPackageItineraryMap() {
  const rows = sheetToObjects(SHEET_NAMES.PACKAGE_ITINERARY);
  const map = {};
  rows.forEach(function (r, idx) {
    const pkgId = String(r.packageId || "").trim();
    if (!pkgId) return;
    if (!map[pkgId]) map[pkgId] = [];
    map[pkgId].push({
      id: String(r.id || "day-" + (idx + 1)),
      day: Number(r.dayNumber || map[pkgId].length + 1),
      title: String(r.dayTitle || ""),
      images: parseListCell(r.images),
      bullets: parseListCell(r.bulletPoints)
    });
  });

  Object.keys(map).forEach(function (pkgId) {
    map[pkgId].sort(function (a, b) {
      return a.day - b.day;
    });
  });
  return map;
}

function readAboutSheet() {
  const rows = sheetToObjects(SHEET_NAMES.ABOUT);
  if (!rows.length) return {};

  const about = { highlights: [] };
  rows.forEach(function (r) {
    const section = String(r.section || "").trim().toLowerCase();
    if (section === "highlight") {
      about.highlights.push({
        id: String(r.id || "abt-" + (about.highlights.length + 1)),
        sortOrder: Number(r.sortOrder || about.highlights.length + 1),
        title: String(r.fieldOrTitle || ""),
        description: String(r.valueOrDescription || "")
      });
    } else {
      const key = String(r.fieldOrTitle || "").trim();
      if (key) {
        about[key] = String(r.valueOrDescription || "");
      }
      if (r.updatedAt) about.updatedAt = String(r.updatedAt);
    }
  });

  about.highlights.sort(function (a, b) {
    return a.sortOrder - b.sortOrder;
  });
  return about;
}

function readAlbumsSheet() {
  const rows = sheetToObjects(SHEET_NAMES.ALBUMS);
  const albums = rows.map(function (r, idx) {
    return {
      id: String(r.id || "alb-" + (idx + 1)),
      sortOrder: Number(r.sortOrder || idx + 1),
      title: String(r.title || ""),
      location: String(r.location || ""),
      date: String(r.date || ""),
      description: String(r.description || ""),
      coverImage: String(r.coverImage || ""),
      updatedAt: String(r.updatedAt || "")
    };
  });

  albums.sort(function (a, b) {
    return a.sortOrder - b.sortOrder;
  });
  return albums;
}

function readGallerySheet() {
  const rows = sheetToObjects(SHEET_NAMES.GALLERY);
  const photos = rows.map(function (r, idx) {
    return {
      id: String(r.id || "img-" + (idx + 1)),
      albumId: String(r.albumId || ""),
      sortOrder: Number(r.sortOrder || idx + 1),
      title: String(r.title || ""),
      caption: String(r.caption || ""),
      imageUrl: String(r.originalLink || r.directImageUrl || ""),
      updatedAt: String(r.updatedAt || "")
    };
  });

  photos.sort(function (a, b) {
    if (a.albumId !== b.albumId) return a.albumId.localeCompare(b.albumId);
    return a.sortOrder - b.sortOrder;
  });
  return photos;
}

function readSettingsSheet() {
  const rows = sheetToObjects(SHEET_NAMES.SETTINGS);
  const settings = {};
  rows.forEach(function (r) {
    const k = String(r.key || "").trim();
    if (k) settings[k] = String(r.value || "");
  });
  return settings;
}

// ============================================================================
// Writers (Admin Panel JSON -> Sorted Google Sheets Tables)
// ============================================================================

function writePackagesSheet(packages) {
  const sorted = (packages || []).slice().sort(function (a, b) {
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  const rows = sorted.map(function (p, idx) {
    return [
      Number(p.sortOrder || idx + 1),
      String(p.id || ""),
      String(p.title || ""),
      String(p.location || ""),
      String(p.duration || ""),
      String(p.price || ""),
      String(p.badge || ""),
      String(p.coverImage || ""),
      Array.isArray(p.detailImages) ? p.detailImages.join("\n") : String(p.detailImages || ""),
      String(p.shortDescription || ""),
      String(p.fullDescription || ""),
      Array.isArray(p.highlights) ? p.highlights.join("\n") : String(p.highlights || ""),
      String(p.inclusions || ""),
      p.active !== false ? "TRUE" : "FALSE",
      String(p.updatedAt || new Date().toISOString())
    ];
  });

  overwriteSheetTable(SHEET_NAMES.PACKAGES, rows);
}

function writePackageItinerarySheet(packages) {
  const sortedPkgs = (packages || []).slice().sort(function (a, b) {
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  const rows = [];
  const now = new Date().toISOString();

  sortedPkgs.forEach(function (pkg) {
    const days = Array.isArray(pkg.itinerary)
      ? pkg.itinerary.slice().sort(function (a, b) {
          return Number(a.day || 0) - Number(b.day || 0);
        })
      : [];

    days.forEach(function (d, idx) {
      rows.push([
        String(pkg.title || pkg.id || ""),
        Number(d.day || idx + 1),
        String(d.id || "day-" + (idx + 1)),
        String(pkg.id || ""),
        String(d.title || ""),
        Array.isArray(d.images) ? d.images.join("\n") : String(d.images || ""),
        Array.isArray(d.bullets) ? d.bullets.join("\n") : String(d.bullets || ""),
        String(pkg.updatedAt || now)
      ]);
    });
  });

  overwriteSheetTable(SHEET_NAMES.PACKAGE_ITINERARY, rows);
}

function writeAboutSheet(about) {
  const now = String(about.updatedAt || new Date().toISOString());
  const profileKeys = [
    "guideName",
    "guideTitle",
    "tagline",
    "photo",
    "experienceYears",
    "toursCompleted",
    "languages",
    "location",
    "certifications",
    "bio"
  ];

  const rows = [];
  profileKeys.forEach(function (key, idx) {
    rows.push([
      idx + 1,
      "Profile",
      "profile-" + key,
      key,
      String(about[key] || ""),
      now
    ]);
  });

  const highlights = (about.highlights || []).slice().sort(function (a, b) {
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  highlights.forEach(function (h, idx) {
    rows.push([
      idx + 1,
      "Highlight",
      String(h.id || "abt-" + (idx + 1)),
      String(h.title || ""),
      String(h.description || ""),
      now
    ]);
  });

  overwriteSheetTable(SHEET_NAMES.ABOUT, rows);
}

function writeAlbumsSheet(albums) {
  const sorted = (albums || []).slice().sort(function (a, b) {
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  const rows = sorted.map(function (a, idx) {
    return [
      Number(a.sortOrder || idx + 1),
      String(a.id || ""),
      String(a.title || ""),
      String(a.location || ""),
      String(a.date || ""),
      String(a.description || ""),
      String(a.coverImage || ""),
      String(a.updatedAt || new Date().toISOString())
    ];
  });

  overwriteSheetTable(SHEET_NAMES.ALBUMS, rows);
}

function convertDriveUrl(url) {
  const str = String(url || "").trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/open\?.*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/thumbnail\?.*id=([a-zA-Z0-9_-]{10,})/
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = str.match(patterns[i]);
    if (m && m[1]) {
      return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1600";
    }
  }
  return str;
}

function writeGallerySheet(gallery, albums) {
  const albumMap = {};
  (albums || []).forEach(function (a) {
    albumMap[a.id] = a.title || a.id;
  });

  const sorted = (gallery || []).slice().sort(function (a, b) {
    const albA = String(albumMap[a.albumId] || a.albumId || "");
    const albB = String(albumMap[b.albumId] || b.albumId || "");
    if (albA !== albB) return albA.localeCompare(albB);
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  const rows = sorted.map(function (p, idx) {
    const original = String(p.imageUrl || "");
    return [
      String(albumMap[p.albumId] || "Unassigned"),
      Number(p.sortOrder || idx + 1),
      String(p.id || ""),
      String(p.albumId || ""),
      String(p.title || ""),
      String(p.caption || ""),
      original,
      convertDriveUrl(original),
      String(p.updatedAt || new Date().toISOString())
    ];
  });

  overwriteSheetTable(SHEET_NAMES.GALLERY, rows);
}

function writeSettingsSheet(settings) {
  const now = new Date().toISOString();
  const keys = Object.keys(settings || {}).sort();
  const rows = keys.map(function (k) {
    return [k, String(settings[k] || ""), now];
  });
  overwriteSheetTable(SHEET_NAMES.SETTINGS, rows);
}

// ============================================================================
// Banner Images & Google Drive Storage Helpers
// ============================================================================

function extractDriveFileId(url) {
  const str = String(url || "").trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/open\?.*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/thumbnail\?.*id=([a-zA-Z0-9_-]{10,})/,
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = str.match(patterns[i]);
    if (m && m[1]) return m[1];
  }
  return "";
}

function getOrCreateBannerFolder() {
  const folders = DriveApp.getFoldersByName(BANNER_DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(BANNER_DRIVE_FOLDER_NAME);
}

function saveExternalImageToDrive(imageUrl, title) {
  try {
    const response = UrlFetchApp.fetch(imageUrl, { muteHttpExceptions: true, followRedirects: true });
    const code = response.getResponseCode();
    if (code < 200 || code >= 300) {
      return { error: "HTTP " + code };
    }
    const blob = response.getBlob();
    const contentType = blob.getContentType() || "image/jpeg";
    if (contentType.indexOf("image/") !== 0) {
      return { error: "URL did not return an image" };
    }
    const ext = contentType.split("/")[1] ? contentType.split("/")[1].replace("jpeg", "jpg") : "jpg";
    const safeName = (title || "banner-" + Date.now()).replace(/[^a-zA-Z0-9_-]+/g, "_");
    blob.setName(safeName + "." + ext);

    const folder = getOrCreateBannerFolder();
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    const fileId = file.getId();
    return {
      driveFileId: fileId,
      driveUrl: "https://drive.google.com/file/d/" + fileId + "/view?usp=sharing",
      directImageUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1800"
    };
  } catch (err) {
    return { error: String(err.message || err) };
  }
}

function writeBannerImagesSheet(bannerImages, saveExternalToDrive) {
  const now = new Date().toISOString();
  const sorted = (bannerImages || []).slice().sort(function (a, b) {
    return Number(a.sortOrder || 9999) - Number(b.sortOrder || 9999);
  });

  const normalizedOut = [];
  const rows = [];
  let driveWarning = "";

  sorted.forEach(function (item, idx) {
    let originalUrl = String(item.imageUrl || "").trim();
    if (!originalUrl) return;

    let driveId = String(item.driveFileId || extractDriveFileId(originalUrl) || "").trim();

    if (saveExternalToDrive && !driveId && /^https?:\/\//i.test(originalUrl)) {
      const saved = saveExternalImageToDrive(originalUrl, item.title || "banner-" + (idx + 1));
      if (saved && saved.driveFileId) {
        driveId = saved.driveFileId;
        originalUrl = saved.driveUrl;
      } else if (saved && saved.error && !driveWarning) {
        driveWarning = saved.error;
      }
    }

    const directUrl = driveId
      ? "https://drive.google.com/thumbnail?id=" + driveId + "&sz=w1800"
      : convertDriveUrl(originalUrl);

    const record = {
      id: String(item.id || "bnr-" + (idx + 1)),
      sortOrder: idx + 1,
      title: String(item.title || ""),
      imageUrl: originalUrl,
      driveFileId: driveId,
      updatedAt: String(item.updatedAt || now)
    };
    normalizedOut.push(record);

    rows.push([
      record.sortOrder,
      record.id,
      record.title,
      record.imageUrl,
      directUrl,
      record.driveFileId,
      record.updatedAt
    ]);
  });

  overwriteSheetTable(SHEET_NAMES.BANNER_IMAGES, rows);
  return {
    bannerImages: normalizedOut,
    driveWarning: driveWarning
  };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

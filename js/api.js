/**
 * Data & Google Sheets Apps Script API Layer
 * -----------------------------------------------------------
 * - Automatically uses Google Sheets via Apps Script when a Web App URL is configured.
 * - Keeps a synchronized local cache (localStorage) for instant loading & offline/demo mode.
 * - Uses Content-Type: text/plain on POST so Google Apps Script works cleanly without CORS preflight errors.
 */
window.SiteAPI = (function () {
  const { STORAGE_KEYS } = window.SITE_CONFIG;

  function getScriptUrl() {
    const saved = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
    if (saved && saved.trim()) return saved.trim();
    return (window.SITE_CONFIG.APPS_SCRIPT_URL || "").trim();
  }

  function setScriptUrl(url) {
    const clean = (url || "").trim();
    if (clean) {
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, clean);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SCRIPT_URL);
    }
  }

  function getApiSecret() {
    const saved = localStorage.getItem(STORAGE_KEYS.API_SECRET);
    if (saved !== null) return saved.trim();
    return (window.SITE_CONFIG.API_SECRET || "").trim();
  }

  function setApiSecret(secret) {
    localStorage.setItem(STORAGE_KEYS.API_SECRET, (secret || "").trim());
  }

  function isRemoteConfigured() {
    const url = getScriptUrl();
    return Boolean(url && /^https:\/\/script\.google\.com\/macros\//i.test(url));
  }

  function getLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        return normalizeData(parsed);
      }
    } catch (err) {
      console.warn("Could not read local data, falling back to defaults:", err);
    }
    const defaults = window.SiteUtils.clone(window.DEFAULT_SITE_DATA);
    saveLocalData(defaults);
    return defaults;
  }

  function saveLocalData(data) {
    const normalized = normalizeData(data);
    localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(normalized));
    return normalized;
  }

  function resetToDefaultData() {
    const defaults = window.SiteUtils.clone(window.DEFAULT_SITE_DATA);
    saveLocalData(defaults);
    return defaults;
  }

  function normalizeItinerary(rawItinerary) {
    if (!Array.isArray(rawItinerary)) return [];
    return rawItinerary
      .map((item, idx) => ({
        id: item.id || window.SiteUtils.generateId("day"),
        day: Number(item.day || idx + 1),
        title: String(item.title || "").trim(),
        images: Array.isArray(item.images) ? item.images.map(String).filter(Boolean) : [],
        bullets: Array.isArray(item.bullets) ? item.bullets.map(String).filter(Boolean) : []
      }))
      .sort((a, b) => a.day - b.day);
  }

  function normalizeBannerImages(rawBanners, fallbackBanners) {
    const source = Array.isArray(rawBanners)
      ? rawBanners
      : Array.isArray(fallbackBanners)
        ? fallbackBanners
        : window.DEFAULT_SITE_DATA.bannerImages || [];

    return window.SiteUtils.sortByOrder(
      source
        .map((item, idx) => ({
          id: item.id || window.SiteUtils.generateId("bnr"),
          sortOrder: Number(item.sortOrder || idx + 1),
          title: String(item.title || "").trim(),
          imageUrl: String(item.imageUrl || item.originalLink || "").trim(),
          driveFileId: String(item.driveFileId || "").trim(),
          updatedAt: String(item.updatedAt || "")
        }))
        .filter((item) => Boolean(item.imageUrl))
    );
  }

  function normalizeData(raw, fallbackData = null) {
    const def = window.DEFAULT_SITE_DATA;
    const data = raw && typeof raw === "object" ? raw : {};
    const fallbackPackages = fallbackData ? fallbackData.packages : null;
    const fallbackBanners = fallbackData ? fallbackData.bannerImages : null;

    const defaultPkgMap = {};
    (def.packages || []).forEach((p) => {
      defaultPkgMap[p.id] = p;
    });

    const fallbackPkgMap = {};
    if (Array.isArray(fallbackPackages)) {
      fallbackPackages.forEach((p) => {
        fallbackPkgMap[p.id] = p;
      });
    }

    const rawPackages = Array.isArray(data.packages) ? data.packages : def.packages;
    const packages = window.SiteUtils.sortByOrder(
      rawPackages.map((pkg) => {
        // Preserve existing/default itinerary if remote Apps Script hasn't been updated yet (itinerary === undefined)
        let resolvedItinerary = pkg.itinerary;
        if (!Array.isArray(resolvedItinerary)) {
          if (fallbackPkgMap[pkg.id] && Array.isArray(fallbackPkgMap[pkg.id].itinerary)) {
            resolvedItinerary = fallbackPkgMap[pkg.id].itinerary;
          } else if (defaultPkgMap[pkg.id] && Array.isArray(defaultPkgMap[pkg.id].itinerary)) {
            resolvedItinerary = defaultPkgMap[pkg.id].itinerary;
          } else {
            resolvedItinerary = [];
          }
        }
        return {
          ...pkg,
          detailImages: Array.isArray(pkg.detailImages) ? pkg.detailImages.filter(Boolean) : [],
          highlights: Array.isArray(pkg.highlights) ? pkg.highlights.filter(Boolean) : [],
          itinerary: normalizeItinerary(resolvedItinerary)
        };
      })
    );

    return {
      settings: {
        ...def.settings,
        ...(data.settings || {})
      },
      bannerImages: normalizeBannerImages(data.bannerImages, fallbackBanners),
      packages,
      about: {
        ...def.about,
        ...(data.about || {}),
        highlights: window.SiteUtils.sortByOrder(
          Array.isArray(data.about?.highlights)
            ? data.about.highlights
            : def.about.highlights
        )
      },
      albums: window.SiteUtils.sortByOrder(
        Array.isArray(data.albums) ? data.albums : def.albums
      ),
      gallery: window.SiteUtils.sortByOrder(
        Array.isArray(data.gallery) ? data.gallery : def.gallery
      )
    };
  }

  /**
   * Fetch full site dataset.
   * If Google Apps Script URL is configured, fetches fresh data from Google Sheets
   * and updates local cache. Otherwise returns local/dummy data.
   */
  async function loadAllData({ preferRemote = true } = {}) {
    const localData = getLocalData();
    const scriptUrl = getScriptUrl();

    if (!preferRemote || !scriptUrl) {
      return {
        data: localData,
        source: "local",
        remoteConfigured: Boolean(scriptUrl)
      };
    }

    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      const response = await fetch(`${scriptUrl}${sep}action=getAll&t=${Date.now()}`, {
        method: "GET",
        redirect: "follow"
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = await response.json();
      if (!payload || payload.ok === false) {
        throw new Error(payload?.error || "Invalid response from Google Sheets");
      }

      const rawRemote = payload.data || payload;
      const remoteHasData = Boolean(
        (Array.isArray(rawRemote.packages) && rawRemote.packages.length) ||
        (Array.isArray(rawRemote.albums) && rawRemote.albums.length) ||
        (Array.isArray(rawRemote.gallery) && rawRemote.gallery.length) ||
        (Array.isArray(rawRemote.bannerImages) && rawRemote.bannerImages.length) ||
        (rawRemote.about && Object.keys(rawRemote.about).some((k) => k !== "highlights" && rawRemote.about[k])) ||
        (rawRemote.settings && Object.keys(rawRemote.settings).length)
      );

      // If the connected Google Sheet is brand-new and completely empty, keep local/dummy data
      if (!remoteHasData) {
        return {
          data: localData,
          source: "local_uninitialized_sheet",
          remoteConfigured: true
        };
      }

      // If BannerImages sheet has never been populated yet while other sheets exist, preserve local/default banners
      if (Array.isArray(rawRemote.bannerImages) && rawRemote.bannerImages.length === 0 && localData.bannerImages.length > 0) {
        rawRemote.bannerImages = undefined;
      }

      const remoteData = normalizeData(rawRemote, localData);
      saveLocalData(remoteData);
      return {
        data: remoteData,
        source: "google_sheets",
        remoteConfigured: true
      };
    } catch (err) {
      console.warn("Google Sheets fetch failed, using cached/local data:", err);
      return {
        data: localData,
        source: "local_fallback",
        remoteConfigured: true,
        error: err.message
      };
    }
  }

  /**
   * Send a write action to Google Apps Script (when configured)
   */
  async function postToSheets(action, payload) {
    const scriptUrl = getScriptUrl();
    if (!scriptUrl) {
      return { synced: false, mode: "local" };
    }

    const body = JSON.stringify({
      action,
      secret: getApiSecret(),
      payload
    });

    const response = await fetch(scriptUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body,
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error(`Google Sheets request failed (HTTP ${response.status})`);
    }

    const json = await response.json();
    if (json && json.ok === false) {
      throw new Error(json.error || "Apps Script returned an error");
    }

    return { synced: true, mode: "google_sheets", response: json };
  }

  /**
   * Save entire state or specific entity locally + to Google Sheets
   */
  async function savePackages(packages) {
    const data = getLocalData();
    data.packages = window.SiteUtils.sortByOrder(packages);
    saveLocalData(data);
    return postToSheets("replacePackages", { packages: data.packages });
  }

  async function saveBannerImages(bannerImages, { saveExternalToDrive = false } = {}) {
    const data = getLocalData();
    data.bannerImages = window.SiteUtils.sortByOrder(bannerImages);
    saveLocalData(data);
    const res = await postToSheets("replaceBannerImages", {
      bannerImages: data.bannerImages,
      saveExternalToDrive
    });
    if (res.synced && res.response && Array.isArray(res.response.bannerImages)) {
      data.bannerImages = normalizeBannerImages(res.response.bannerImages);
      saveLocalData(data);
    }
    return {
      ...res,
      bannerImages: data.bannerImages,
      driveWarning: res.response?.driveWarning || ""
    };
  }

  async function saveAbout(about) {
    const data = getLocalData();
    data.about = {
      ...about,
      highlights: window.SiteUtils.sortByOrder(about.highlights || []),
      updatedAt: new Date().toISOString()
    };
    saveLocalData(data);
    return postToSheets("saveAbout", { about: data.about });
  }

  async function saveAlbumsAndGallery(albums, gallery) {
    const data = getLocalData();
    data.albums = window.SiteUtils.sortByOrder(albums);
    data.gallery = window.SiteUtils.sortByOrder(gallery);
    saveLocalData(data);
    return postToSheets("replaceAlbumsAndGallery", {
      albums: data.albums,
      gallery: data.gallery
    });
  }

  async function saveSettings(settings) {
    const data = getLocalData();
    data.settings = { ...data.settings, ...settings };
    saveLocalData(data);
    return postToSheets("saveSettings", { settings: data.settings });
  }

  async function pushAllToSheets(fullData) {
    const normalized = saveLocalData(fullData || getLocalData());
    return postToSheets("syncAll", { data: normalized });
  }

  async function testConnection(customUrl, customSecret) {
    const targetUrl = (customUrl ?? getScriptUrl()).trim();
    if (!targetUrl) {
      throw new Error("Please enter your Google Apps Script Web App URL first.");
    }
    const sep = targetUrl.includes("?") ? "&" : "?";
    const response = await fetch(`${targetUrl}${sep}action=ping&t=${Date.now()}`, {
      method: "GET",
      redirect: "follow"
    });
    if (!response.ok) {
      throw new Error(`Connection failed with HTTP ${response.status}`);
    }
    const json = await response.json();
    if (!json || json.ok === false) {
      throw new Error(json?.error || "Unexpected response from Apps Script");
    }
    if (customSecret !== undefined) {
      setApiSecret(customSecret);
    }
    return json;
  }

  // ---------------- Admin Authentication ----------------
  function getAdminCredentials() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ADMIN_CREDS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.username && parsed.password) return parsed;
      }
    } catch (_) { }
    return { ...window.SITE_CONFIG.DEFAULT_ADMIN };
  }

  function updateAdminCredentials(username, password) {
    const creds = {
      username: username.trim(),
      password: password
    };
    localStorage.setItem(STORAGE_KEYS.ADMIN_CREDS, JSON.stringify(creds));
    return creds;
  }

  function verifyLogin(username, password) {
    const creds = getAdminCredentials();
    return username.trim() === creds.username && password === creds.password;
  }

  function setLoggedIn(username) {
    sessionStorage.setItem(
      STORAGE_KEYS.ADMIN_AUTH,
      JSON.stringify({
        loggedIn: true,
        username,
        loginAt: new Date().toISOString()
      })
    );
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.ADMIN_AUTH);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.loggedIn ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function logout() {
    sessionStorage.removeItem(STORAGE_KEYS.ADMIN_AUTH);
  }

  return {
    getScriptUrl,
    setScriptUrl,
    getApiSecret,
    setApiSecret,
    isRemoteConfigured,
    getLocalData,
    saveLocalData,
    resetToDefaultData,
    loadAllData,
    savePackages,
    saveBannerImages,
    saveAbout,
    saveAlbumsAndGallery,
    saveSettings,
    pushAllToSheets,
    testConnection,
    getAdminCredentials,
    updateAdminCredentials,
    verifyLogin,
    setLoggedIn,
    getSession,
    logout
  };
})();

/**
 * Admin Panel Application (/admin)
 * -----------------------------------------------------------
 * Handles authentication, CRUD for Packages, About Guide,
 * Gallery Albums & Google Drive Photos, and Google Sheets sync.
 */
(function () {
  const {
    resolveImageUrl,
    handleImageError,
    escapeHtml,
    sortByOrder,
    generateId,
    showToast,
    FALLBACK_SVG
  } = window.SiteUtils;

  window.__handleImgErr = handleImageError;

  const state = {
    data: window.SiteAPI.getLocalData(),
    activeSection: "overview",
    galleryFilterAlbumId: "all",
    aboutHighlightsDraft: [],
    packageItineraryDraft: []
  };

  // ---------------- Boot ----------------
  function init() {
    bindAuth();
    bindNavigation();
    bindOverviewActions();
    bindPackagesSection();
    bindAboutSection();
    bindGallerySection();
    bindSettingsSection();

    const session = window.SiteAPI.getSession();
    if (session) {
      enterDashboard();
    } else {
      showLogin();
    }
  }

  // ---------------- Authentication ----------------
  function bindAuth() {
    const form = document.getElementById("login-form");
    const errEl = document.getElementById("login-error");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const username = document.getElementById("login-username").value;
      const password = document.getElementById("login-password").value;

      if (window.SiteAPI.verifyLogin(username, password)) {
        errEl.hidden = true;
        window.SiteAPI.setLoggedIn(username.trim());
        showToast("Signed in to Admin Panel", "success");
        enterDashboard();
      } else {
        errEl.textContent = "Invalid username or password. Please try again.";
        errEl.hidden = false;
      }
    });

    document.getElementById("logout-btn").addEventListener("click", () => {
      window.SiteAPI.logout();
      showToast("Logged out", "info");
      showLogin();
    });
  }

  function showLogin() {
    document.getElementById("login-screen").hidden = false;
    document.getElementById("admin-app").hidden = true;
    document.getElementById("login-password").value = "";
  }

  async function enterDashboard() {
    document.getElementById("login-screen").hidden = true;
    document.getElementById("admin-app").hidden = false;

    state.data = window.SiteAPI.getLocalData();
    renderAll();

    // If Google Sheets is configured, pull latest data automatically
    if (window.SiteAPI.getScriptUrl()) {
      const res = await window.SiteAPI.loadAllData({ preferRemote: true });
      state.data = res.data;
      renderAll();
      if (res.source === "google_sheets") {
        showToast("Loaded latest data from Google Sheets", "success");
      }
    }
  }

  // ---------------- Navigation & Mobile Drawer ----------------
  function bindNavigation() {
    const sidebar = document.getElementById("admin-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const menuBtn = document.getElementById("mobile-menu-btn");

    const closeDrawer = () => {
      sidebar.classList.remove("is-open");
      backdrop.hidden = true;
    };

    menuBtn.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      backdrop.hidden = !open;
    });

    backdrop.addEventListener("click", closeDrawer);

    document.querySelectorAll(".sidebar-link").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchSection(btn.dataset.section);
        closeDrawer();
      });
    });

    document.querySelectorAll("[data-jump-section]").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.dataset.jumpSection));
    });
  }

  function switchSection(sectionName) {
    state.activeSection = sectionName;

    const titles = {
      overview: "Overview",
      packages: "Packages",
      about: "About Guide",
      gallery: "Gallery & Albums",
      settings: "Google Sheets & Settings"
    };

    document.getElementById("mobile-section-title").textContent = titles[sectionName] || "Admin";

    document.querySelectorAll(".sidebar-link").forEach((link) => {
      link.classList.toggle("is-active", link.dataset.section === sectionName);
    });

    document.querySelectorAll(".admin-section").forEach((sec) => {
      const active = sec.id === `section-${sectionName}`;
      sec.hidden = !active;
      sec.classList.toggle("is-active", active);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------------- Render Everything ----------------
  function renderAll() {
    renderOverview();
    renderPackagesList();
    populateAboutForm();
    renderGalleryManager();
    populateSettingsForms();
  }

  function renderOverview() {
    const { packages, albums, gallery, settings } = state.data;
    const activePkgs = packages.filter((p) => p.active !== false).length;
    const connected = Boolean(window.SiteAPI.getScriptUrl());

    document.getElementById("sidebar-site-name").textContent = settings.siteName || "TerraTrail";
    document.getElementById("nav-count-packages").textContent = String(packages.length);
    document.getElementById("nav-count-gallery").textContent = String(gallery.length);

    document.getElementById("kpi-packages").textContent = `${activePkgs} / ${packages.length}`;
    document.getElementById("kpi-albums").textContent = String(albums.length);
    document.getElementById("kpi-photos").textContent = String(gallery.length);
    document.getElementById("kpi-db-mode").textContent = connected ? "Google Sheets" : "Local Demo";

    const pill = document.getElementById("sync-status-pill");
    pill.textContent = connected ? "Google Sheets Connected" : "Local Demo Mode";
    pill.className = `sync-pill ${connected ? "sync-pill--connected" : "sync-pill--local"}`;
  }

  function bindOverviewActions() {
    document.getElementById("btn-pull-sheets").addEventListener("click", handlePullFromSheets);
    document.getElementById("btn-push-sheets").addEventListener("click", handlePushToSheets);
  }

  async function handlePullFromSheets() {
    if (!window.SiteAPI.getScriptUrl()) {
      showToast("Add your Google Apps Script URL in Settings first.", "warning");
      switchSection("settings");
      return;
    }
    showToast("Fetching from Google Sheets...", "info");
    const res = await window.SiteAPI.loadAllData({ preferRemote: true });
    if (res.source === "google_sheets") {
      state.data = res.data;
      renderAll();
      showToast("Pulled latest tables from Google Sheets!", "success");
    } else {
      showToast(`Could not sync from Sheets: ${res.error || "Check URL & permissions"}`, "error");
    }
  }

  async function handlePushToSheets() {
    if (!window.SiteAPI.getScriptUrl()) {
      showToast("Add your Google Apps Script URL in Settings first.", "warning");
      switchSection("settings");
      return;
    }
    try {
      showToast("Syncing all tabs to Google Sheets...", "info");
      await window.SiteAPI.pushAllToSheets(state.data);
      showToast("All sheets (Packages, About, Albums, Gallery, Settings) updated!", "success");
    } catch (err) {
      showToast(`Sync failed: ${err.message}`, "error");
    }
  }

  // ---------------- Image Preview Helper ----------------
  function attachLivePreview(inputId, previewId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    if (!input || !preview) return;

    const update = () => {
      const val = input.value.trim();
      preview.dataset.fallbackStage = "0";
      if (!val) {
        preview.src = FALLBACK_SVG;
      } else {
        preview.onerror = () => handleImageError(preview, val);
        preview.src = resolveImageUrl(val, 400);
      }
    };

    input.addEventListener("input", update);
    input.addEventListener("change", update);
    return update;
  }

  // =========================================================================
  // PACKAGES CRUD
  // =========================================================================
  let updatePkgCoverPreview;

  function bindPackagesSection() {
    updatePkgCoverPreview = attachLivePreview("pkg-cover", "pkg-cover-preview");

    document.getElementById("btn-new-package").addEventListener("click", () => openPackageEditor(null));
    document.getElementById("btn-cancel-package").addEventListener("click", closePackageEditor);
    document.getElementById("btn-cancel-package-2").addEventListener("click", closePackageEditor);

    document.getElementById("btn-add-itinerary-day").addEventListener("click", () => {
      syncPackageItineraryFromDom();
      state.packageItineraryDraft.push({
        id: generateId("day"),
        day: state.packageItineraryDraft.length + 1,
        title: "",
        images: [],
        bullets: []
      });
      renderPackageItineraryEditor();
    });

    document.getElementById("package-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      syncPackageItineraryFromDom();

      const id = document.getElementById("pkg-id").value || generateId("pkg");
      const detailImages = document
        .getElementById("pkg-detail-images")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const highlights = document
        .getElementById("pkg-highlights")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      const itinerary = state.packageItineraryDraft
        .filter((d) => d.title || d.images.length || d.bullets.length)
        .map((d, idx) => ({
          id: d.id || generateId("day"),
          day: idx + 1,
          title: d.title,
          images: d.images,
          bullets: d.bullets
        }));

      const pkg = {
        id,
        sortOrder: Number(document.getElementById("pkg-order").value || 1),
        title: document.getElementById("pkg-title").value.trim(),
        location: document.getElementById("pkg-location").value.trim(),
        duration: document.getElementById("pkg-duration").value.trim(),
        price: document.getElementById("pkg-price").value.trim(),
        badge: document.getElementById("pkg-badge").value.trim(),
        coverImage: document.getElementById("pkg-cover").value.trim(),
        detailImages,
        shortDescription: document.getElementById("pkg-short-desc").value.trim(),
        fullDescription: document.getElementById("pkg-full-desc").value.trim(),
        highlights,
        inclusions: document.getElementById("pkg-inclusions").value.trim(),
        itinerary,
        active: document.getElementById("pkg-active").checked,
        updatedAt: new Date().toISOString()
      };

      const existingIdx = state.data.packages.findIndex((p) => p.id === id);
      const nextPackages = [...state.data.packages];
      if (existingIdx >= 0) {
        nextPackages[existingIdx] = pkg;
      } else {
        nextPackages.push(pkg);
      }

      state.data.packages = sortByOrder(nextPackages);
      closePackageEditor();
      renderPackagesList();
      renderOverview();

      try {
        const res = await window.SiteAPI.savePackages(state.data.packages);
        showToast(
          res.synced ? "Package saved & synced to Google Sheets!" : "Package saved locally!",
          "success"
        );
      } catch (err) {
        showToast(`Saved locally, but Google Sheets sync failed: ${err.message}`, "error");
      }
    });
  }

  function renderPackagesList() {
    const container = document.getElementById("packages-admin-list");
    const packages = sortByOrder(state.data.packages);

    if (!packages.length) {
      container.innerHTML = `<div class="empty-state"><h3>No packages yet</h3><p>Click "Add New Package" to create your first tour package.</p></div>`;
      return;
    }

    container.innerHTML = packages
      .map((pkg, idx) => {
        const thumb = resolveImageUrl(pkg.coverImage, 320);
        return `
          <div class="admin-item-row">
            <img class="admin-item-thumb" src="${escapeHtml(thumb)}" data-orig-src="${escapeHtml(pkg.coverImage || "")}" alt="${escapeHtml(pkg.title)}" onerror="window.__handleImgErr(this, this.dataset.origSrc)" />
            <div class="admin-item-info">
              <strong>#${pkg.sortOrder || idx + 1} · ${escapeHtml(pkg.title)}</strong>
              <div class="admin-item-meta">
                <span class="status-tag ${pkg.active !== false ? "status-tag--active" : "status-tag--hidden"}">${pkg.active !== false ? "Active" : "Hidden"}</span>
                ${pkg.location ? `<span>${escapeHtml(pkg.location)}</span>` : ""}
                ${pkg.duration ? `<span>· ${escapeHtml(pkg.duration)}</span>` : ""}
                ${pkg.price ? `<span>· <strong>${escapeHtml(pkg.price)}</strong></span>` : ""}
                ${Array.isArray(pkg.itinerary) && pkg.itinerary.length ? `<span>· ${pkg.itinerary.length} day itinerary</span>` : ""}
              </div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-outline btn-sm" data-move-pkg="${escapeHtml(pkg.id)}" data-dir="-1" ${idx === 0 ? "disabled" : ""} title="Move up">&uarr;</button>
              <button type="button" class="btn btn-outline btn-sm" data-move-pkg="${escapeHtml(pkg.id)}" data-dir="1" ${idx === packages.length - 1 ? "disabled" : ""} title="Move down">&darr;</button>
              <button type="button" class="btn btn-outline btn-sm" data-edit-pkg="${escapeHtml(pkg.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-pkg="${escapeHtml(pkg.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll("[data-edit-pkg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pkg = state.data.packages.find((p) => p.id === btn.dataset.editPkg);
        if (pkg) openPackageEditor(pkg);
      });
    });

    container.querySelectorAll("[data-del-pkg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pkg = state.data.packages.find((p) => p.id === btn.dataset.delPkg);
        if (!pkg || !confirm(`Delete package "${pkg.title}"?`)) return;
        state.data.packages = state.data.packages.filter((p) => p.id !== pkg.id);
        renderPackagesList();
        renderOverview();
        try {
          const res = await window.SiteAPI.savePackages(state.data.packages);
          showToast(res.synced ? "Package removed & synced to Sheets" : "Package removed", "success");
        } catch (err) {
          showToast(`Removed locally; Sheets sync failed: ${err.message}`, "error");
        }
      });
    });

    container.querySelectorAll("[data-move-pkg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sorted = sortByOrder(state.data.packages);
        const index = sorted.findIndex((p) => p.id === btn.dataset.movePkg);
        const dir = Number(btn.dataset.dir);
        const swap = index + dir;
        if (index < 0 || swap < 0 || swap >= sorted.length) return;
        [sorted[index], sorted[swap]] = [sorted[swap], sorted[index]];
        sorted.forEach((p, i) => (p.sortOrder = i + 1));
        state.data.packages = sorted;
        renderPackagesList();
        try {
          await window.SiteAPI.savePackages(state.data.packages);
          showToast("Package order updated", "success");
        } catch (err) {
          showToast(`Order saved locally; Sheets sync failed: ${err.message}`, "error");
        }
      });
    });
  }

  function openPackageEditor(pkg) {
    const card = document.getElementById("package-editor-card");
    card.hidden = false;
    document.getElementById("package-editor-title").textContent = pkg ? `Edit Package: ${pkg.title}` : "Add New Package";

    document.getElementById("pkg-id").value = pkg ? pkg.id : "";
    document.getElementById("pkg-title").value = pkg ? pkg.title || "" : "";
    document.getElementById("pkg-location").value = pkg ? pkg.location || "" : "";
    document.getElementById("pkg-duration").value = pkg ? pkg.duration || "" : "";
    document.getElementById("pkg-price").value = pkg ? pkg.price || "" : "";
    document.getElementById("pkg-badge").value = pkg ? pkg.badge || "" : "";
    document.getElementById("pkg-order").value = pkg ? pkg.sortOrder || 1 : state.data.packages.length + 1;
    document.getElementById("pkg-cover").value = pkg ? pkg.coverImage || "" : "";
    document.getElementById("pkg-detail-images").value = pkg && Array.isArray(pkg.detailImages) ? pkg.detailImages.join("\n") : "";
    document.getElementById("pkg-short-desc").value = pkg ? pkg.shortDescription || "" : "";
    document.getElementById("pkg-full-desc").value = pkg ? pkg.fullDescription || "" : "";
    document.getElementById("pkg-highlights").value = pkg && Array.isArray(pkg.highlights) ? pkg.highlights.join("\n") : "";
    document.getElementById("pkg-inclusions").value = pkg ? pkg.inclusions || "" : "";
    document.getElementById("pkg-active").checked = pkg ? pkg.active !== false : true;

    state.packageItineraryDraft =
      pkg && Array.isArray(pkg.itinerary)
        ? [...pkg.itinerary]
            .sort((a, b) => Number(a.day || 0) - Number(b.day || 0))
            .map((d, idx) => ({
              id: d.id || generateId("day"),
              day: idx + 1,
              title: d.title || "",
              images: Array.isArray(d.images) ? [...d.images] : [],
              bullets: Array.isArray(d.bullets) ? [...d.bullets] : []
            }))
        : [];

    renderPackageItineraryEditor();
    updatePkgCoverPreview();
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function syncPackageItineraryFromDom() {
    const cards = document.querySelectorAll("#pkg-itinerary-editor .itinerary-day-editor");
    if (!cards.length) return;
    state.packageItineraryDraft = Array.from(cards).map((card, idx) => ({
      id: card.dataset.dayId || generateId("day"),
      day: idx + 1,
      title: card.querySelector("[data-day-title]").value.trim(),
      images: card
        .querySelector("[data-day-images]")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      bullets: card
        .querySelector("[data-day-bullets]")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
    }));
  }

  function renderPackageItineraryEditor() {
    const container = document.getElementById("pkg-itinerary-editor");
    if (!container) return;

    if (!state.packageItineraryDraft.length) {
      container.innerHTML = `<p class="muted" style="font-size:0.86rem;margin:4px 0;">No days added yet. Click "+ Add Day" to build a day-wise itinerary with photos and bullet points.</p>`;
      return;
    }

    container.innerHTML = state.packageItineraryDraft
      .map((day, idx) => {
        const imgs = Array.isArray(day.images) ? day.images : [];
        const bullets = Array.isArray(day.bullets) ? day.bullets : [];
        return `
          <div class="itinerary-day-editor" data-day-id="${escapeHtml(day.id)}">
            <div class="itinerary-day-editor-top">
              <strong>Day ${idx + 1}</strong>
              <div class="itinerary-day-editor-actions">
                <button type="button" class="btn btn-outline btn-sm" data-move-day="${idx}" data-dir="-1" ${idx === 0 ? "disabled" : ""} title="Move day up">&uarr;</button>
                <button type="button" class="btn btn-outline btn-sm" data-move-day="${idx}" data-dir="1" ${idx === state.packageItineraryDraft.length - 1 ? "disabled" : ""} title="Move day down">&darr;</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-day="${idx}">Remove</button>
              </div>
            </div>

            <div class="field">
              <label>Day ${idx + 1} Title</label>
              <input type="text" data-day-title value="${escapeHtml(day.title)}" placeholder="e.g. Arrival & Mountain Ridge Walk" />
            </div>

            <div class="field">
              <label>Day ${idx + 1} Images (One URL or Google Drive share link per line)</label>
              <textarea rows="2" data-day-images placeholder="Paste Google Drive link(s) or image URLs, one per line">${escapeHtml(imgs.join("\n"))}</textarea>
              <div class="day-thumbs-strip" data-day-thumbs>
                ${imgs
                  .map(
                    (url) =>
                      `<img src="${escapeHtml(resolveImageUrl(url, 300))}" data-orig-src="${escapeHtml(url)}" alt="Day ${idx + 1} preview" onerror="window.__handleImgErr(this, this.dataset.origSrc)" />`
                  )
                  .join("")}
              </div>
            </div>

            <div class="field">
              <label>Day ${idx + 1} Bullet Points (One bullet per line)</label>
              <textarea rows="3" data-day-bullets placeholder="Morning trail walk through cedar forest&#10;Lunch overlooking the valley&#10;Overnight lodge stay">${escapeHtml(bullets.join("\n"))}</textarea>
            </div>
          </div>
        `;
      })
      .join("");

    // Live thumbnail previews for day image textareas
    container.querySelectorAll(".itinerary-day-editor").forEach((card) => {
      const textarea = card.querySelector("[data-day-images]");
      const strip = card.querySelector("[data-day-thumbs]");
      textarea.addEventListener("input", () => {
        const urls = textarea.value
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        strip.innerHTML = urls
          .map(
            (url) =>
              `<img src="${escapeHtml(resolveImageUrl(url, 300))}" data-orig-src="${escapeHtml(url)}" alt="Preview" onerror="window.__handleImgErr(this, this.dataset.origSrc)" />`
          )
          .join("");
      });
    });

    container.querySelectorAll("[data-del-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncPackageItineraryFromDom();
        state.packageItineraryDraft.splice(Number(btn.dataset.delDay), 1);
        renderPackageItineraryEditor();
      });
    });

    container.querySelectorAll("[data-move-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncPackageItineraryFromDom();
        const idx = Number(btn.dataset.moveDay);
        const swap = idx + Number(btn.dataset.dir);
        if (swap < 0 || swap >= state.packageItineraryDraft.length) return;
        [state.packageItineraryDraft[idx], state.packageItineraryDraft[swap]] = [
          state.packageItineraryDraft[swap],
          state.packageItineraryDraft[idx]
        ];
        renderPackageItineraryEditor();
      });
    });
  }

  function closePackageEditor() {
    document.getElementById("package-editor-card").hidden = true;
  }

  // =========================================================================
  // ABOUT GUIDE EDITOR
  // =========================================================================
  let updateAboutPhotoPreview;

  function bindAboutSection() {
    updateAboutPhotoPreview = attachLivePreview("about-photo", "about-photo-preview");

    document.getElementById("btn-add-about-highlight").addEventListener("click", () => {
      syncHighlightsFromDom();
      state.aboutHighlightsDraft.push({
        id: generateId("abt"),
        sortOrder: state.aboutHighlightsDraft.length + 1,
        title: "",
        description: ""
      });
      renderAboutHighlightsEditor();
    });

    document.getElementById("about-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      syncHighlightsFromDom();

      const updatedAbout = {
        ...state.data.about,
        guideName: document.getElementById("about-name").value.trim(),
        guideTitle: document.getElementById("about-title").value.trim(),
        photo: document.getElementById("about-photo").value.trim(),
        tagline: document.getElementById("about-tagline").value.trim(),
        experienceYears: document.getElementById("about-experience").value.trim(),
        toursCompleted: document.getElementById("about-tours").value.trim(),
        languages: document.getElementById("about-languages").value.trim(),
        location: document.getElementById("about-location").value.trim(),
        certifications: document.getElementById("about-certifications").value.trim(),
        bio: document.getElementById("about-bio").value.trim(),
        highlights: state.aboutHighlightsDraft
          .filter((h) => h.title.trim() || h.description.trim())
          .map((h, i) => ({
            ...h,
            sortOrder: i + 1
          })),
        updatedAt: new Date().toISOString()
      };

      state.data.about = updatedAbout;
      try {
        const res = await window.SiteAPI.saveAbout(updatedAbout);
        showToast(
          res.synced ? "About Guide saved & synced to Google Sheets!" : "About Guide details saved locally!",
          "success"
        );
      } catch (err) {
        showToast(`Saved locally; Sheets sync failed: ${err.message}`, "error");
      }
    });
  }

  function populateAboutForm() {
    const about = state.data.about || {};
    document.getElementById("about-name").value = about.guideName || "";
    document.getElementById("about-title").value = about.guideTitle || "";
    document.getElementById("about-photo").value = about.photo || "";
    document.getElementById("about-tagline").value = about.tagline || "";
    document.getElementById("about-experience").value = about.experienceYears || "";
    document.getElementById("about-tours").value = about.toursCompleted || "";
    document.getElementById("about-languages").value = about.languages || "";
    document.getElementById("about-location").value = about.location || "";
    document.getElementById("about-certifications").value = about.certifications || "";
    document.getElementById("about-bio").value = about.bio || "";

    state.aboutHighlightsDraft = sortByOrder(about.highlights || []).map((h) => ({ ...h }));
    renderAboutHighlightsEditor();
    if (updateAboutPhotoPreview) updateAboutPhotoPreview();
  }

  function syncHighlightsFromDom() {
    const rows = document.querySelectorAll("#about-highlights-editor .highlight-editor-row");
    if (!rows.length) return;
    state.aboutHighlightsDraft = Array.from(rows).map((row, idx) => ({
      id: row.dataset.highlightId || generateId("abt"),
      sortOrder: idx + 1,
      title: row.querySelector("[data-hl-title]").value.trim(),
      description: row.querySelector("[data-hl-desc]").value.trim()
    }));
  }

  function renderAboutHighlightsEditor() {
    const container = document.getElementById("about-highlights-editor");
    if (!state.aboutHighlightsDraft.length) {
      container.innerHTML = `<p class="muted" style="font-size:0.86rem;margin:4px 0;">No highlight cards yet. Click "+ Add Highlight Card" to add one.</p>`;
      return;
    }

    container.innerHTML = state.aboutHighlightsDraft
      .map(
        (h, idx) => `
        <div class="highlight-editor-row" data-highlight-id="${escapeHtml(h.id)}">
          <input type="text" data-hl-title value="${escapeHtml(h.title)}" placeholder="Card title (e.g. Safety Certified)" />
          <input type="text" data-hl-desc value="${escapeHtml(h.description)}" placeholder="Short description..." />
          <button type="button" class="btn btn-danger btn-sm" data-del-hl="${idx}">Remove</button>
        </div>
      `
      )
      .join("");

    container.querySelectorAll("[data-del-hl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncHighlightsFromDom();
        state.aboutHighlightsDraft.splice(Number(btn.dataset.delHl), 1);
        renderAboutHighlightsEditor();
      });
    });
  }

  // =========================================================================
  // GALLERY & ALBUMS CRUD
  // =========================================================================
  let updateAlbCoverPreview;
  let updatePhotoUrlPreview;

  function bindGallerySection() {
    updateAlbCoverPreview = attachLivePreview("alb-cover", "alb-cover-preview");
    updatePhotoUrlPreview = attachLivePreview("photo-url", "photo-url-preview");

    document.getElementById("btn-new-album").addEventListener("click", () => openAlbumEditor(null));
    document.getElementById("btn-cancel-album").addEventListener("click", () => (document.getElementById("album-editor-card").hidden = true));
    document.getElementById("btn-cancel-album-2").addEventListener("click", () => (document.getElementById("album-editor-card").hidden = true));

    document.getElementById("btn-new-photo").addEventListener("click", () => {
      if (!state.data.albums.length) {
        showToast("Create an album first before adding photos.", "warning");
        openAlbumEditor(null);
        return;
      }
      openPhotoEditor(null);
    });
    document.getElementById("btn-cancel-photo").addEventListener("click", () => (document.getElementById("photo-editor-card").hidden = true));
    document.getElementById("btn-cancel-photo-2").addEventListener("click", () => (document.getElementById("photo-editor-card").hidden = true));

    document.getElementById("admin-gallery-filter").addEventListener("change", (e) => {
      state.galleryFilterAlbumId = e.target.value;
      renderPhotosGridAdmin();
    });

    // Save Album
    document.getElementById("album-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("alb-id").value || generateId("alb");
      const album = {
        id,
        sortOrder: Number(document.getElementById("alb-order").value || 1),
        title: document.getElementById("alb-title").value.trim(),
        location: document.getElementById("alb-location").value.trim(),
        date: document.getElementById("alb-date").value.trim(),
        coverImage: document.getElementById("alb-cover").value.trim(),
        description: document.getElementById("alb-desc").value.trim(),
        updatedAt: new Date().toISOString()
      };

      const idx = state.data.albums.findIndex((a) => a.id === id);
      const nextAlbums = [...state.data.albums];
      if (idx >= 0) nextAlbums[idx] = album;
      else nextAlbums.push(album);

      state.data.albums = sortByOrder(nextAlbums);
      document.getElementById("album-editor-card").hidden = true;
      renderGalleryManager();
      renderOverview();

      try {
        const res = await window.SiteAPI.saveAlbumsAndGallery(state.data.albums, state.data.gallery);
        showToast(res.synced ? "Album saved & synced to Google Sheets!" : "Album saved locally!", "success");
      } catch (err) {
        showToast(`Album saved locally; Sheets sync failed: ${err.message}`, "error");
      }
    });

    // Save Single Photo
    document.getElementById("photo-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("photo-id").value || generateId("img");
      const photo = {
        id,
        albumId: document.getElementById("photo-album").value,
        sortOrder: Number(document.getElementById("photo-order").value || 1),
        imageUrl: document.getElementById("photo-url").value.trim(),
        title: document.getElementById("photo-title").value.trim() || "Untitled Photo",
        caption: document.getElementById("photo-caption").value.trim(),
        updatedAt: new Date().toISOString()
      };

      const idx = state.data.gallery.findIndex((p) => p.id === id);
      const nextGallery = [...state.data.gallery];
      if (idx >= 0) nextGallery[idx] = photo;
      else nextGallery.push(photo);

      state.data.gallery = sortByOrder(nextGallery);
      document.getElementById("photo-editor-card").hidden = true;
      renderGalleryManager();
      renderOverview();

      try {
        const res = await window.SiteAPI.saveAlbumsAndGallery(state.data.albums, state.data.gallery);
        showToast(res.synced ? "Photo saved & synced to Google Sheets!" : "Photo saved locally!", "success");
      } catch (err) {
        showToast(`Photo saved locally; Sheets sync failed: ${err.message}`, "error");
      }
    });

    // Bulk Add Google Drive Links
    document.getElementById("btn-bulk-add-photos").addEventListener("click", async () => {
      const albumId = document.getElementById("bulk-album").value;
      const lines = document
        .getElementById("bulk-urls")
        .value.split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      if (!albumId) {
        showToast("Select a target album first.", "warning");
        return;
      }
      if (!lines.length) {
        showToast("Paste at least one Google Drive link.", "warning");
        return;
      }

      const albumName = state.data.albums.find((a) => a.id === albumId)?.title || "Photo";
      const existingCount = state.data.gallery.filter((p) => p.albumId === albumId).length;
      const now = new Date().toISOString();

      const additions = lines.map((url, idx) => ({
        id: generateId("img"),
        albumId,
        sortOrder: existingCount + idx + 1,
        title: `${albumName} #${existingCount + idx + 1}`,
        caption: "",
        imageUrl: url,
        updatedAt: now
      }));

      state.data.gallery = sortByOrder([...state.data.gallery, ...additions]);
      document.getElementById("bulk-urls").value = "";
      document.getElementById("photo-editor-card").hidden = true;
      renderGalleryManager();
      renderOverview();

      try {
        const res = await window.SiteAPI.saveAlbumsAndGallery(state.data.albums, state.data.gallery);
        showToast(
          res.synced
            ? `Added ${additions.length} photos & synced to Google Sheets!`
            : `Added ${additions.length} photos locally!`,
          "success"
        );
      } catch (err) {
        showToast(`Added locally; Sheets sync failed: ${err.message}`, "error");
      }
    });
  }

  function renderGalleryManager() {
    renderAlbumsListAdmin();
    populateAlbumSelects();
    renderPhotosGridAdmin();
  }

  function populateAlbumSelects() {
    const albums = sortByOrder(state.data.albums);
    const optionsHtml = albums
      .map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.title)}</option>`)
      .join("");

    document.getElementById("photo-album").innerHTML = optionsHtml;
    document.getElementById("bulk-album").innerHTML = optionsHtml;

    const filterSelect = document.getElementById("admin-gallery-filter");
    filterSelect.innerHTML = `<option value="all">All Albums (${state.data.gallery.length})</option>` +
      albums
        .map((a) => {
          const count = state.data.gallery.filter((p) => p.albumId === a.id).length;
          return `<option value="${escapeHtml(a.id)}">${escapeHtml(a.title)} (${count})</option>`;
        })
        .join("");

    if (state.galleryFilterAlbumId !== "all" && !albums.some((a) => a.id === state.galleryFilterAlbumId)) {
      state.galleryFilterAlbumId = "all";
    }
    filterSelect.value = state.galleryFilterAlbumId;
  }

  function renderAlbumsListAdmin() {
    const container = document.getElementById("albums-admin-list");
    const albums = sortByOrder(state.data.albums);

    if (!albums.length) {
      container.innerHTML = `<div class="empty-state"><h3>No albums created yet</h3><p>Click "+ Create Album" to organize your Google Drive photos.</p></div>`;
      return;
    }

    container.innerHTML = albums
      .map((album) => {
        const photos = state.data.gallery.filter((p) => p.albumId === album.id);
        const rawCover = album.coverImage || photos[0]?.imageUrl || "";
        const thumb = resolveImageUrl(rawCover, 320);
        return `
          <div class="admin-item-row">
            <img class="admin-item-thumb" src="${escapeHtml(thumb)}" data-orig-src="${escapeHtml(rawCover)}" alt="${escapeHtml(album.title)}" onerror="window.__handleImgErr(this, this.dataset.origSrc)" />
            <div class="admin-item-info">
              <strong>#${album.sortOrder || 1} · ${escapeHtml(album.title)}</strong>
              <div class="admin-item-meta">
                <span>${photos.length} ${photos.length === 1 ? "photo" : "photos"}</span>
                ${album.location ? `<span>· ${escapeHtml(album.location)}</span>` : ""}
                ${album.date ? `<span>· ${escapeHtml(album.date)}</span>` : ""}
              </div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-outline btn-sm" data-add-to-alb="${escapeHtml(album.id)}">+ Photo</button>
              <button type="button" class="btn btn-outline btn-sm" data-edit-alb="${escapeHtml(album.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-alb="${escapeHtml(album.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll("[data-edit-alb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const alb = state.data.albums.find((a) => a.id === btn.dataset.editAlb);
        if (alb) openAlbumEditor(alb);
      });
    });

    container.querySelectorAll("[data-add-to-alb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openPhotoEditor(null, btn.dataset.addToAlb);
      });
    });

    container.querySelectorAll("[data-del-alb]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const alb = state.data.albums.find((a) => a.id === btn.dataset.delAlb);
        if (!alb) return;
        const count = state.data.gallery.filter((p) => p.albumId === alb.id).length;
        if (!confirm(`Delete album "${alb.title}" and its ${count} photo(s)?`)) return;

        state.data.albums = state.data.albums.filter((a) => a.id !== alb.id);
        state.data.gallery = state.data.gallery.filter((p) => p.albumId !== alb.id);
        renderGalleryManager();
        renderOverview();

        try {
          const res = await window.SiteAPI.saveAlbumsAndGallery(state.data.albums, state.data.gallery);
          showToast(res.synced ? "Album deleted & synced to Sheets" : "Album deleted", "success");
        } catch (err) {
          showToast(`Deleted locally; Sheets sync failed: ${err.message}`, "error");
        }
      });
    });
  }

  function renderPhotosGridAdmin() {
    const grid = document.getElementById("photos-admin-grid");
    const photos = sortByOrder(state.data.gallery).filter(
      (p) => state.galleryFilterAlbumId === "all" || p.albumId === state.galleryFilterAlbumId
    );

    if (!photos.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>No photos in this view</h3><p>Click "+ Add Photo" to paste Google Drive image links.</p></div>`;
      return;
    }

    grid.innerHTML = photos
      .map((photo) => {
        const albumName = state.data.albums.find((a) => a.id === photo.albumId)?.title || "Unassigned";
        const src = resolveImageUrl(photo.imageUrl, 500);
        return `
          <div class="admin-photo-card">
            <img src="${escapeHtml(src)}" data-orig-src="${escapeHtml(photo.imageUrl || "")}" alt="${escapeHtml(photo.title)}" loading="lazy" onerror="window.__handleImgErr(this, this.dataset.origSrc)" />
            <div class="admin-photo-card-body">
              <strong>${escapeHtml(photo.title || "Untitled")}</strong>
              <small>${escapeHtml(albumName)} · Order #${photo.sortOrder || 1}</small>
              ${photo.caption ? `<small>${escapeHtml(photo.caption)}</small>` : ""}
            </div>
            <div class="admin-photo-card-actions">
              <button type="button" class="btn btn-outline btn-sm" style="flex:1;" data-edit-photo="${escapeHtml(photo.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-photo="${escapeHtml(photo.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-edit-photo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const photo = state.data.gallery.find((p) => p.id === btn.dataset.editPhoto);
        if (photo) openPhotoEditor(photo);
      });
    });

    grid.querySelectorAll("[data-del-photo]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const photo = state.data.gallery.find((p) => p.id === btn.dataset.delPhoto);
        if (!photo || !confirm(`Delete photo "${photo.title}"?`)) return;
        state.data.gallery = state.data.gallery.filter((p) => p.id !== photo.id);
        renderGalleryManager();
        renderOverview();

        try {
          const res = await window.SiteAPI.saveAlbumsAndGallery(state.data.albums, state.data.gallery);
          showToast(res.synced ? "Photo deleted & synced to Sheets" : "Photo deleted", "success");
        } catch (err) {
          showToast(`Deleted locally; Sheets sync failed: ${err.message}`, "error");
        }
      });
    });
  }

  function openAlbumEditor(album) {
    const card = document.getElementById("album-editor-card");
    card.hidden = false;
    document.getElementById("photo-editor-card").hidden = true;
    document.getElementById("album-editor-title").textContent = album ? `Edit Album: ${album.title}` : "Create New Album";

    document.getElementById("alb-id").value = album ? album.id : "";
    document.getElementById("alb-title").value = album ? album.title || "" : "";
    document.getElementById("alb-location").value = album ? album.location || "" : "";
    document.getElementById("alb-date").value = album ? album.date || "" : "";
    document.getElementById("alb-order").value = album ? album.sortOrder || 1 : state.data.albums.length + 1;
    document.getElementById("alb-cover").value = album ? album.coverImage || "" : "";
    document.getElementById("alb-desc").value = album ? album.description || "" : "";

    updateAlbCoverPreview();
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openPhotoEditor(photo, defaultAlbumId) {
    const card = document.getElementById("photo-editor-card");
    card.hidden = false;
    document.getElementById("album-editor-card").hidden = true;
    populateAlbumSelects();

    document.getElementById("photo-editor-title").textContent = photo ? `Edit Photo: ${photo.title}` : "Add Photo from Google Drive";
    document.getElementById("bulk-photo-box").hidden = Boolean(photo);

    const targetAlbumId = photo?.albumId || defaultAlbumId || state.data.albums[0]?.id || "";
    const countInAlb = state.data.gallery.filter((p) => p.albumId === targetAlbumId).length;

    document.getElementById("photo-id").value = photo ? photo.id : "";
    document.getElementById("photo-album").value = targetAlbumId;
    document.getElementById("bulk-album").value = targetAlbumId;
    document.getElementById("photo-order").value = photo ? photo.sortOrder || 1 : countInAlb + 1;
    document.getElementById("photo-url").value = photo ? photo.imageUrl || "" : "";
    document.getElementById("photo-title").value = photo ? photo.title || "" : "";
    document.getElementById("photo-caption").value = photo ? photo.caption || "" : "";

    updatePhotoUrlPreview();
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // =========================================================================
  // SETTINGS & GOOGLE SHEETS CONFIG
  // =========================================================================
  function bindSettingsSection() {
    document.getElementById("sheets-config-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = document.getElementById("cfg-script-url").value.trim();
      const secret = document.getElementById("cfg-api-secret").value.trim();

      window.SiteAPI.setScriptUrl(url);
      window.SiteAPI.setApiSecret(secret);
      renderOverview();

      if (!url) {
        showToast("Disconnected Google Sheets URL (running in local mode).", "info");
        return;
      }

      try {
        showToast("Testing Google Apps Script connection...", "info");
        await window.SiteAPI.testConnection(url, secret);
        showToast("Connected to Google Sheets successfully!", "success");
      } catch (err) {
        showToast(`Saved URL, but connection test failed: ${err.message}`, "error");
      }
    });

    document.getElementById("btn-settings-pull").addEventListener("click", handlePullFromSheets);
    document.getElementById("btn-settings-push").addEventListener("click", handlePushToSheets);

    document.getElementById("btn-reset-demo").addEventListener("click", () => {
      if (!confirm("Reset local website data back to the original dummy data?")) return;
      state.data = window.SiteAPI.resetToDefaultData();
      renderAll();
      showToast("Reset to initial dummy data!", "success");
    });

    document.getElementById("site-settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nextSettings = {
        siteName: document.getElementById("set-site-name").value.trim(),
        siteTagline: document.getElementById("set-site-tagline").value.trim(),
        contactEmail: document.getElementById("set-email").value.trim(),
        contactPhone: document.getElementById("set-phone").value.trim(),
        whatsappNumber: document.getElementById("set-whatsapp").value.trim(),
        footerNote: document.getElementById("set-footer").value.trim()
      };

      state.data.settings = nextSettings;
      renderOverview();

      try {
        const res = await window.SiteAPI.saveSettings(nextSettings);
        showToast(res.synced ? "Site settings saved & synced to Sheets!" : "Site settings saved locally!", "success");
      } catch (err) {
        showToast(`Saved locally; Sheets sync failed: ${err.message}`, "error");
      }
    });

    document.getElementById("creds-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const user = document.getElementById("cred-username").value.trim();
      const pass = document.getElementById("cred-password").value;
      if (!user || pass.length < 4) {
        showToast("Enter a username and a password of at least 4 characters.", "warning");
        return;
      }
      window.SiteAPI.updateAdminCredentials(user, pass);
      document.getElementById("cred-password").value = "";
      showToast("Admin login credentials updated!", "success");
    });
  }

  function populateSettingsForms() {
    document.getElementById("cfg-script-url").value = window.SiteAPI.getScriptUrl();
    document.getElementById("cfg-api-secret").value = window.SiteAPI.getApiSecret();

    const s = state.data.settings || {};
    document.getElementById("set-site-name").value = s.siteName || "";
    document.getElementById("set-site-tagline").value = s.siteTagline || "";
    document.getElementById("set-email").value = s.contactEmail || "";
    document.getElementById("set-phone").value = s.contactPhone || "";
    document.getElementById("set-whatsapp").value = s.whatsappNumber || "";
    document.getElementById("set-footer").value = s.footerNote || "";

    const creds = window.SiteAPI.getAdminCredentials();
    document.getElementById("cred-username").value = creds.username || "admin";
  }

  document.addEventListener("DOMContentLoaded", init);
})();

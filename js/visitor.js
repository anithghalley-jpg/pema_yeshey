/**
 * Visitor Frontend Application
 * -----------------------------------------------------------
 * Renders Packages (with expandable detail cards), About Guide,
 * and Gallery (Albums + Google Drive images + Lightbox) from
 * Google Sheets via Apps Script (or local/dummy data fallback).
 */
(function () {
  const { resolveImageUrl, handleImageError, escapeHtml, formatMultiline, sortByOrder } = window.SiteUtils;

  const state = {
    data: window.SiteAPI.getLocalData(),
    activeTab: "packages",
    expandedPackageId: null,
    openItineraryPackageId: null,
    searchQuery: "",
    selectedAlbumId: "all_albums_overview", // "all_albums_overview" | "all_photos" | <albumId>
    albumSlideIndex: 0,
    lightboxItems: [],
    lightboxIndex: 0,
    bannerIndex: 0,
    bannerTimer: null,
    lastBannerSignature: ""
  };

  // Expose image error handler globally for inline onerror handlers
  window.__handleImgErr = handleImageError;

  // ---------------- Initialization ----------------
  async function init() {
    // Support hash shortcut #/admin -> ./admin/
    if (window.location.hash === "#/admin" || window.location.hash === "#admin") {
      window.location.href = "./admin/index.html";
      return;
    }

    bindNavigation();
    bindSearch();
    bindLightbox();
    bindBannerControls();

    // Render immediately from cached/dummy data for zero-latency startup
    renderAll();

    // Restore tab from hash if present
    applyHashTab();
    window.addEventListener("hashchange", applyHashTab);

    // Fetch fresh data silently in the background from Google Sheets if configured
    if (window.SiteAPI.getScriptUrl()) {
      window.SiteAPI.loadAllData({ preferRemote: true })
        .then((result) => {
          if (result && result.source === "google_sheets") {
            state.data = result.data;
            renderAll();
          }
        })
        .catch(() => { });
    }
  }

  function applyHashTab() {
    const hash = window.location.hash.replace("#", "").trim().toLowerCase();
    if (hash === "about" || hash === "gallery" || hash === "packages") {
      switchTab(hash, false);
    }
  }

  // ---------------- Navigation ----------------
  function bindNavigation() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.tab, true);
      });
    });

    document.querySelectorAll("[data-jump-tab]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        switchTab(el.dataset.jumpTab, true);
      });
    });

    const brandLink = document.getElementById("brand-link");
    if (brandLink) {
      brandLink.addEventListener("click", (e) => {
        e.preventDefault();
        switchTab("packages", true);
      });
    }

    const backBtn = document.getElementById("back-to-albums-btn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        state.selectedAlbumId = "all_albums_overview";
        state.albumSlideIndex = 0;
        renderGallery();
      });
    }

    // Independent horizontal scroll controls for small album sequence strip
    const stripTrack = document.getElementById("album-strip-track");
    document.getElementById("album-strip-prev")?.addEventListener("click", () => {
      stripTrack?.scrollBy({ left: -240, behavior: "smooth" });
    });
    document.getElementById("album-strip-next")?.addEventListener("click", () => {
      stripTrack?.scrollBy({ left: 240, behavior: "smooth" });
    });

    // Keyboard left/right looping for expanded album carousel
    document.addEventListener("keydown", (e) => {
      const lightbox = document.getElementById("lightbox");
      if (state.activeTab !== "gallery") return;
      if (lightbox && !lightbox.hidden) return;
      if (state.selectedAlbumId === "all_albums_overview") return;
      if (e.key === "ArrowLeft") {
        stepAlbumSlide(-1);
      } else if (e.key === "ArrowRight") {
        stepAlbumSlide(1);
      }
    });
  }

  function switchTab(tabName, updateHash = true) {
    state.activeTab = tabName;

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      const active = panel.id === `tab-${tabName}`;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });

    if (updateHash) {
      history.replaceState(null, "", `#${tabName}`);
    }
    if (tabName === "gallery") {
      // Warm-preload all album covers and gallery images in background when entering Gallery tab
      preloadImageList((state.data.albums || []).map((a) => a.coverImage), 900);
      preloadImageList((state.data.gallery || []).map((p) => p.imageUrl), 1600);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindSearch() {
    const searchInput = document.getElementById("package-search");
    if (!searchInput) return;
    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      renderPackages();
    });
  }

  // ---------------- Render All ----------------
  function renderAll() {
    renderSiteBranding();
    renderHeroBanner();
    renderPackages();
    renderAbout();
    renderGallery();
  }

  // ---------------- Scrolling Hero Banner ----------------
  function bindBannerControls() {
    const hero = document.getElementById("hero-banner");
    const prevBtn = document.getElementById("hero-prev-btn");
    const nextBtn = document.getElementById("hero-next-btn");

    prevBtn?.addEventListener("click", () => stepBanner(-1));
    nextBtn?.addEventListener("click", () => stepBanner(1));

    if (hero) {
      hero.addEventListener("mouseenter", stopBannerAutoplay);
      hero.addEventListener("mouseleave", startBannerAutoplay);
    }
  }

  function renderHeroBanner() {
    const track = document.getElementById("hero-banner-track");
    const controls = document.getElementById("hero-banner-controls");
    const dotsEl = document.getElementById("hero-slide-dots");
    if (!track || !controls || !dotsEl) return;

    const slides = sortByOrder(state.data.bannerImages || []).filter((b) => b && b.imageUrl);
    const signature = JSON.stringify(slides.map((s) => [s.id, s.imageUrl, s.title]));
    if (signature === state.lastBannerSignature && track.children.length === slides.length) {
      return;
    }
    state.lastBannerSignature = signature;

    if (!slides.length) {
      track.innerHTML = "";
      controls.hidden = true;
      stopBannerAutoplay();
      return;
    }

    if (state.bannerIndex >= slides.length) {
      state.bannerIndex = 0;
    }

    track.innerHTML = slides
      .map((slide, idx) => {
        const resolved = resolveImageUrl(slide.imageUrl, 1800);
        return `
          <div class="hero-banner-slide" data-slide-idx="${idx}">
            <img
              src="${escapeHtml(resolved)}"
              data-orig-src="${escapeHtml(slide.imageUrl)}"
              alt="${escapeHtml(slide.title || `Banner ${idx + 1}`)}"
              onerror="window.__handleImgErr(this, this.dataset.origSrc)"
            />
          </div>
        `;
      })
      .join("");

    controls.hidden = slides.length <= 1 && !slides[0]?.title;
    dotsEl.innerHTML = slides
      .map(
        (_, idx) => `
        <button
          type="button"
          class="hero-slide-dot ${idx === state.bannerIndex ? "is-active" : ""}"
          data-banner-dot="${idx}"
          aria-label="Go to banner slide ${idx + 1}"
          aria-selected="${idx === state.bannerIndex}"
        ></button>
      `
      )
      .join("");

    dotsEl.querySelectorAll("[data-banner-dot]").forEach((dot) => {
      dot.addEventListener("click", () => {
        state.bannerIndex = Number(dot.dataset.bannerDot || 0);
        updateBannerSlidePosition();
        startBannerAutoplay();
      });
    });

    const navWrap = controls.querySelector(".hero-slide-nav");
    if (navWrap) navWrap.hidden = slides.length <= 1;

    updateBannerSlidePosition();
    startBannerAutoplay();
  }

  function updateBannerSlidePosition() {
    const track = document.getElementById("hero-banner-track");
    const captionEl = document.getElementById("hero-slide-caption");
    const dotsEl = document.getElementById("hero-slide-dots");
    const slides = sortByOrder(state.data.bannerImages || []).filter((b) => b && b.imageUrl);
    if (!track || !slides.length) return;

    track.style.transform = `translateX(-${state.bannerIndex * 100}%)`;
    if (captionEl) {
      captionEl.textContent = slides[state.bannerIndex]?.title || "";
    }
    if (dotsEl) {
      dotsEl.querySelectorAll(".hero-slide-dot").forEach((dot, idx) => {
        const active = idx === state.bannerIndex;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", String(active));
      });
    }
  }

  function stepBanner(delta) {
    const slides = sortByOrder(state.data.bannerImages || []).filter((b) => b && b.imageUrl);
    if (slides.length <= 1) return;
    state.bannerIndex = (state.bannerIndex + delta + slides.length) % slides.length;
    updateBannerSlidePosition();
    startBannerAutoplay();
  }

  function startBannerAutoplay() {
    stopBannerAutoplay();
    const slides = sortByOrder(state.data.bannerImages || []).filter((b) => b && b.imageUrl);
    if (slides.length <= 1) return;
    state.bannerTimer = setInterval(() => {
      state.bannerIndex = (state.bannerIndex + 1) % slides.length;
      updateBannerSlidePosition();
    }, 4800);
  }

  function stopBannerAutoplay() {
    if (state.bannerTimer) {
      clearInterval(state.bannerTimer);
      state.bannerTimer = null;
    }
  }

  function renderSiteBranding() {
    const { settings, packages, about, albums } = state.data;
    const siteName = settings.siteName || "TerraTrail Expeditions";
    document.title = `${siteName} — Guided Travel Packages`;

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText("header-site-name", siteName);
    setText("header-site-tagline", settings.siteTagline || "");
    setText("footer-site-name", siteName);
    setText("footer-note", settings.footerNote || "");

    const activePackagesCount = packages.filter((p) => p.active !== false).length;
    setText("stat-packages", String(activePackagesCount));
    setText("stat-experience", about.experienceYears || "10+ Years");
    setText("stat-albums", String(albums.length));

    const contactEl = document.getElementById("footer-contact");
    if (contactEl) {
      const lines = [];
      if (settings.contactEmail) {
        lines.push(`<a href="mailto:${escapeHtml(settings.contactEmail)}">${escapeHtml(settings.contactEmail)}</a>`);
      }
      if (settings.contactPhone) {
        lines.push(`<a href="tel:${escapeHtml(settings.contactPhone)}">${escapeHtml(settings.contactPhone)}</a>`);
      }
      if (about.location) {
        lines.push(`<span>${escapeHtml(about.location)}</span>`);
      }
      contactEl.innerHTML = lines.join("");
    }
  }

  // ---------------- Packages Rendering & Expansion ----------------
  function renderPackages() {
    const grid = document.getElementById("packages-grid");
    if (!grid) return;

    const { packages, settings } = state.data;
    const visible = sortByOrder(packages).filter((pkg) => {
      if (pkg.active === false) return false;
      if (!state.searchQuery) return true;
      const haystack = `${pkg.title} ${pkg.location} ${pkg.shortDescription} ${pkg.badge} ${pkg.duration}`.toLowerCase();
      return haystack.includes(state.searchQuery);
    });

    if (!visible.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No matching packages found</h3>
          <p>Try a different keyword or add new packages from the Admin panel.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = visible
      .map((pkg) => {
        const isExpanded = state.expandedPackageId === pkg.id;
        const isItineraryOpen = state.openItineraryPackageId === pkg.id;
        const coverSrc = resolveImageUrl(pkg.coverImage, 1200);
        const detailImages = Array.isArray(pkg.detailImages)
          ? pkg.detailImages.filter(Boolean)
          : [];
        const highlights = Array.isArray(pkg.highlights)
          ? pkg.highlights.filter(Boolean)
          : [];
        const itinerary = Array.isArray(pkg.itinerary)
          ? [...pkg.itinerary].sort((a, b) => Number(a.day || 0) - Number(b.day || 0))
          : [];

        const mailSubject = encodeURIComponent(`Booking Inquiry: ${pkg.title}`);
        const mailHref = settings.contactEmail
          ? `mailto:${encodeURIComponent(settings.contactEmail)}?subject=${mailSubject}`
          : "#about";
        const waDigits = (settings.whatsappNumber || "").replace(/[^\d]/g, "");
        const waHref = waDigits
          ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi! I'd love more details about the "${pkg.title}" package.`)}`
          : "";

        return `
          <article class="package-card ${isExpanded ? "is-expanded" : ""}" data-package-id="${escapeHtml(pkg.id)}">
            <div class="package-summary" role="button" tabindex="0" aria-expanded="${isExpanded}" data-toggle-pkg="${escapeHtml(pkg.id)}">
              <div class="package-media">
                <img
                  src="${escapeHtml(coverSrc)}"
                  data-orig-src="${escapeHtml(pkg.coverImage || "")}"
                  alt="${escapeHtml(pkg.title)}"
                  loading="lazy"
                  onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                />
                ${pkg.badge ? `<span class="package-badge">${escapeHtml(pkg.badge)}</span>` : ""}
                ${pkg.price ? `<span class="package-price-tag">${escapeHtml(pkg.price)}</span>` : ""}
              </div>

              <div class="package-body">
                <div class="package-meta">
                  ${pkg.location ? `<span>&#9906; ${escapeHtml(pkg.location)}</span>` : ""}
                  ${pkg.duration ? `<span>&#9719; ${escapeHtml(pkg.duration)}</span>` : ""}
                </div>
                <h3>${escapeHtml(pkg.title)}</h3>
                <p class="package-short-desc">${escapeHtml(pkg.shortDescription || "")}</p>
                <div class="package-card-footer">
                  <span class="expand-indicator">
                    ${isExpanded ? "Collapse Details" : "View Full Details"}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 9l6 6 6-6"/></svg>
                  </span>
                  <span class="muted" style="font-size:0.82rem;">${detailImages.length ? `+${detailImages.length} photos` : "Tap to expand"}</span>
                </div>
              </div>
            </div>

            ${isExpanded
            ? `
              <div class="package-details">
                <div class="package-details-grid">
                  <div>
                    <div class="detail-block">
                      <h4>Journey Overview</h4>
                      <div class="about-bio">${formatMultiline(pkg.fullDescription || pkg.shortDescription)}</div>
                    </div>

                    ${highlights.length
              ? `
                      <div class="detail-block">
                        <h4>Trip Highlights</h4>
                        <ul class="highlights-list">
                          ${highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
                        </ul>
                      </div>
                    `
              : ""
            }

                    ${pkg.inclusions
              ? `
                      <div class="detail-block">
                        <h4>What's Included</h4>
                        <div class="inclusions-box">${escapeHtml(pkg.inclusions)}</div>
                      </div>
                    `
              : ""
            }
                  </div>

                  <div>
                    ${detailImages.length
              ? `
                      <div class="detail-block">
                        <h4>Package Photos</h4>
                        <div class="detail-gallery">
                          ${detailImages
                .map((imgUrl, idx) => {
                  const resolved = resolveImageUrl(imgUrl, 900);
                  return `
                                <button type="button" class="detail-thumb" data-pkg-photo="${escapeHtml(pkg.id)}" data-photo-idx="${idx}" aria-label="View photo ${idx + 1}">
                                  <img
                                    src="${escapeHtml(resolved)}"
                                    data-orig-src="${escapeHtml(imgUrl)}"
                                    alt="${escapeHtml(pkg.title)} detail ${idx + 1}"
                                    loading="lazy"
                                    onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                                  />
                                </button>
                              `;
                })
                .join("")}
                        </div>
                      </div>
                    `
              : ""
            }

                    <div class="package-cta-box">
                      <strong>Interested in ${escapeHtml(pkg.title)}?</strong>
                      <p class="muted" style="margin:0;font-size:0.88rem;">Reach out directly to confirm dates, customize the itinerary, or reserve your spot.</p>
                      <div class="package-cta-actions">
                        <a href="${mailHref}" class="btn btn-primary btn-sm">Inquire by Email</a>
                        ${waHref ? `<a href="${waHref}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">WhatsApp Guide</a>` : ""}
                        <button type="button" class="btn btn-outline btn-sm" data-collapse-pkg="${escapeHtml(pkg.id)}">Close</button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Dedicated Day-Wise Itinerary Action Bar -->
                <div class="itinerary-action-bar">
                  <div>
                    <strong>Day-Wise Itinerary</strong>
                    <span class="muted">${itinerary.length ? `${itinerary.length} ${itinerary.length === 1 ? "day" : "days"} planned with photos & highlights` : "View day-by-day schedule"}</span>
                  </div>
                  <button
                    type="button"
                    class="btn ${isItineraryOpen ? "btn-outline" : "btn-accent"}"
                    data-toggle-itinerary="${escapeHtml(pkg.id)}"
                    aria-expanded="${isItineraryOpen}"
                  >
                    ${isItineraryOpen
              ? "Hide Day-Wise Itinerary"
              : itinerary.length
                ? `See Day-Wise Itinerary (${itinerary.length} ${itinerary.length === 1 ? "Day" : "Days"})`
                : "See Day-Wise Itinerary"
            }
                  </button>
                </div>

                ${isItineraryOpen
              ? `
                  <div class="itinerary-drawer" id="itinerary-${escapeHtml(pkg.id)}">
                    <div class="itinerary-drawer-header">
                      <div>
                        <span class="eyebrow" style="margin-bottom:4px;">Day-by-Day Schedule</span>
                        <h4>Day-Wise Itinerary</h4>
                      </div>
                      <button type="button" class="btn btn-outline btn-sm" data-toggle-itinerary="${escapeHtml(pkg.id)}">Hide Itinerary</button>
                    </div>

                    ${itinerary.length
                ? `
                      <div class="itinerary-timeline">
                        ${itinerary
                  .map((dayItem, dayIdx) => {
                    const dayImgs = Array.isArray(dayItem.images) ? dayItem.images.filter(Boolean) : [];
                    const dayBullets = Array.isArray(dayItem.bullets) ? dayItem.bullets.filter(Boolean) : [];
                    const isReversed = dayIdx % 2 === 1;
                    const mediaClass = dayImgs.length > 1 ? "itinerary-day-images--multi" : "itinerary-day-images--single";
                    return `
                              <div class="itinerary-day-card ${dayImgs.length ? "has-media" : "no-media"} ${isReversed ? "is-reversed" : ""}">
                                ${dayImgs.length
                        ? `
                                  <div class="itinerary-day-media">
                                    <div class="itinerary-day-images ${mediaClass}">
                                      ${dayImgs
                          .map((imgUrl, imgIdx) => {
                            const resolved = resolveImageUrl(imgUrl, 1000);
                            return `
                                            <button type="button" class="itinerary-img-btn ${imgIdx === 0 && dayImgs.length > 1 ? "is-lead" : ""}" data-day-photo="${escapeHtml(pkg.id)}" data-day-idx="${dayIdx}" data-img-idx="${imgIdx}" aria-label="View Day ${dayIdx + 1} photo ${imgIdx + 1}">
                                              <img
                                                src="${escapeHtml(resolved)}"
                                                data-orig-src="${escapeHtml(imgUrl)}"
                                                alt="${escapeHtml(dayItem.title || `Day ${dayIdx + 1}`)} photo ${imgIdx + 1}"
                                                loading="lazy"
                                                onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                                              />
                                            </button>
                                          `;
                          })
                          .join("")}
                                    </div>
                                  </div>
                                `
                        : ""
                      }

                                <div class="itinerary-day-content">
                                  <div class="itinerary-day-head">
                                    <span class="day-badge">Day ${escapeHtml(dayItem.day || dayIdx + 1)}</span>
                                    <h5>${escapeHtml(dayItem.title || `Day ${dayIdx + 1} Activities`)}</h5>
                                  </div>

                                  ${dayBullets.length
                        ? `
                                    <ul class="itinerary-bullets">
                                      ${dayBullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}
                                    </ul>
                                  `
                        : ""
                      }
                                </div>
                              </div>
                            `;
                  })
                  .join("")}
                      </div>
                    `
                : `
                      <div class="empty-state" style="padding:28px 20px;">
                        <h3 style="font-size:1.1rem;">Day-wise itinerary coming soon</h3>
                        <p style="margin:0;">No individual day entries have been added for this package yet. Add days in the Admin panel or contact the guide for a detailed schedule.</p>
                      </div>
                    `
              }
                  </div>
                `
              : ""
            }
              </div>
            `
            : ""
          }
          </article>
        `;
      })
      .join("");

    // Bind click & keyboard toggle on cards
    grid.querySelectorAll("[data-toggle-pkg]").forEach((trigger) => {
      const toggle = () => {
        const id = trigger.dataset.togglePkg;
        const closing = state.expandedPackageId === id;
        state.expandedPackageId = closing ? null : id;
        if (closing || state.openItineraryPackageId !== id) {
          state.openItineraryPackageId = null;
        }
        renderPackages();
        if (state.expandedPackageId) {
          const card = grid.querySelector(`[data-package-id="${CSS.escape(id)}"]`);
          if (card) {
            setTimeout(() => {
              const y = card.getBoundingClientRect().top + window.scrollY - 92;
              window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
            }, 40);
          }
        }
      };

      trigger.addEventListener("click", toggle);
      trigger.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
    });

    grid.querySelectorAll("[data-collapse-pkg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.expandedPackageId = null;
        state.openItineraryPackageId = null;
        renderPackages();
      });
    });

    // Bind Day-Wise Itinerary toggle button
    grid.querySelectorAll("[data-toggle-itinerary]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleItinerary;
        const opening = state.openItineraryPackageId !== id;
        state.openItineraryPackageId = opening ? id : null;
        renderPackages();
        if (opening) {
          const drawer = document.getElementById(`itinerary-${id}`);
          if (drawer) {
            setTimeout(() => {
              const y = drawer.getBoundingClientRect().top + window.scrollY - 96;
              window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
            }, 40);
          }
        }
      });
    });

    // Bind itinerary day images to lightbox
    grid.querySelectorAll("[data-day-photo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pkg = state.data.packages.find((p) => p.id === btn.dataset.dayPhoto);
        if (!pkg || !Array.isArray(pkg.itinerary)) return;
        const sortedDays = [...pkg.itinerary].sort((a, b) => Number(a.day || 0) - Number(b.day || 0));
        const dayItem = sortedDays[Number(btn.dataset.dayIdx || 0)];
        if (!dayItem || !Array.isArray(dayItem.images)) return;
        const imgs = dayItem.images.filter(Boolean);
        openLightbox(
          imgs.map((url, idx) => ({
            url,
            title: `Day ${dayItem.day || Number(btn.dataset.dayIdx) + 1}: ${dayItem.title || pkg.title}`,
            caption: `${pkg.title} · Photo ${idx + 1}`
          })),
          Number(btn.dataset.imgIdx || 0)
        );
      });
    });

    // Bind package detail images to lightbox
    grid.querySelectorAll("[data-pkg-photo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pkg = state.data.packages.find((p) => p.id === btn.dataset.pkgPhoto);
        if (!pkg) return;
        const allUrls = [pkg.coverImage, ...(pkg.detailImages || [])].filter(Boolean);
        const clickedIndex = Number(btn.dataset.photoIdx || 0) + 1;
        openLightbox(
          allUrls.map((url, i) => ({
            url,
            title: pkg.title,
            caption: i === 0 ? "Cover photo" : `Package photo ${i}`
          })),
          Math.min(clickedIndex, allUrls.length - 1)
        );
      });
    });
  }

  // ---------------- About Guide Rendering ----------------
  function renderAbout() {
    const container = document.getElementById("about-container");
    if (!container) return;

    const { about, settings } = state.data;
    const photoSrc = resolveImageUrl(about.photo, 1200);
    const highlights = sortByOrder(about.highlights || []);
    const waDigits = (settings.whatsappNumber || "").replace(/[^\d]/g, "");

    container.innerHTML = `
      <div class="about-hero-card">
        <div class="about-photo-wrap">
          <img
            src="${escapeHtml(photoSrc)}"
            data-orig-src="${escapeHtml(about.photo || "")}"
            alt="${escapeHtml(about.guideName || "Tour Guide")}"
            onerror="window.__handleImgErr(this, this.dataset.origSrc)"
          />
        </div>
        <div class="about-intro">
          <span class="eyebrow">Meet Your Guide</span>
          <h2 id="about-heading">${escapeHtml(about.guideName || "Your Local Guide")}</h2>
          <div class="about-role">${escapeHtml(about.guideTitle || "")}</div>
          ${about.tagline ? `<p class="about-tagline">${escapeHtml(about.tagline)}</p>` : ""}

          <div class="about-pills">
            ${about.experienceYears ? `<span class="info-pill">&#9733; ${escapeHtml(about.experienceYears)} Experience</span>` : ""}
            ${about.toursCompleted ? `<span class="info-pill">&#9968; ${escapeHtml(about.toursCompleted)}</span>` : ""}
            ${about.location ? `<span class="info-pill">&#9906; ${escapeHtml(about.location)}</span>` : ""}
            ${about.languages ? `<span class="info-pill">&#127760; ${escapeHtml(about.languages)}</span>` : ""}
          </div>

          <div class="about-bio">${formatMultiline(about.bio || "")}</div>

          ${about.certifications
        ? `<p style="margin-top:8px;font-size:0.88rem;"><strong>Certifications:</strong> <span class="muted">${escapeHtml(about.certifications)}</span></p>`
        : ""
      }
        </div>
      </div>

      ${highlights.length
        ? `
        <div class="about-highlights-grid">
          ${highlights
          .map(
            (item) => `
            <div class="highlight-card">
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.description)}</p>
            </div>
          `
          )
          .join("")}
        </div>
      `
        : ""
      }

      <div class="about-contact-strip">
        <div>
          <h3>Plan a Custom Journey with ${escapeHtml(about.guideName || "Us")}</h3>
          <p>Have questions about routes, seasons, or private group dates? Get in touch directly.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          ${settings.contactEmail ? `<a href="mailto:${escapeHtml(settings.contactEmail)}" class="btn btn-primary" style="background:#fff;color:var(--primary);">Email Guide</a>` : ""}
          ${settings.contactPhone ? `<a href="tel:${escapeHtml(settings.contactPhone)}" class="btn btn-ghost">Call ${escapeHtml(settings.contactPhone)}</a>` : ""}
          ${waDigits ? `<a href="https://wa.me/${waDigits}" target="_blank" rel="noopener" class="btn btn-accent">WhatsApp</a>` : ""}
        </div>
      </div>
    `;
  }

  // Preload cache so album images are ready immediately when browsing
  const preloadedImageUrls = new Set();

  function preloadImageList(urls, size = 1600) {
    (urls || []).forEach((origUrl) => {
      if (!origUrl) return;
      const resolved = resolveImageUrl(origUrl, size);
      if (!resolved || preloadedImageUrls.has(resolved)) return;
      preloadedImageUrls.add(resolved);
      const img = new Image();
      img.decoding = "async";
      img.onerror = () => {
        const fallback = window.SiteUtils.resolveFallbackImageUrl(origUrl);
        if (fallback && fallback !== resolved && !preloadedImageUrls.has(fallback)) {
          preloadedImageUrls.add(fallback);
          const fbImg = new Image();
          fbImg.src = fallback;
        }
      };
      img.src = resolved;
    });
  }

  // ---------------- Gallery & Albums Rendering ----------------
  function getActiveAlbumPhotos() {
    const photos = sortByOrder(state.data.gallery || []);
    if (state.selectedAlbumId === "all_photos") return photos;
    return photos.filter((p) => p.albumId === state.selectedAlbumId);
  }

  function stepAlbumSlide(delta) {
    const activePhotos = getActiveAlbumPhotos();
    if (!activePhotos.length) return;
    const len = activePhotos.length;
    state.albumSlideIndex = (state.albumSlideIndex + delta + len) % len;
    updateExpandedAlbumSlide();
  }

  function renderGallery() {
    const stripSection = document.getElementById("album-strip-section");
    const stripTrack = document.getElementById("album-strip-track");
    const albumsGrid = document.getElementById("albums-grid");
    const detailView = document.getElementById("album-detail-view");
    const detailHeader = document.getElementById("album-detail-header");
    const breadcrumb = document.getElementById("gallery-breadcrumb");

    if (!stripSection || !stripTrack || !albumsGrid || !detailView) return;

    const albums = sortByOrder(state.data.albums || []);
    const photos = sortByOrder(state.data.gallery || []);

    // Validate selected album still exists
    if (
      state.selectedAlbumId !== "all_albums_overview" &&
      state.selectedAlbumId !== "all_photos" &&
      !albums.some((a) => a.id === state.selectedAlbumId)
    ) {
      state.selectedAlbumId = "all_albums_overview";
      state.albumSlideIndex = 0;
    }

    // 1. Render Small Independently Scrollable Sequence of Albums (above images for easy switching)
    const stripLabelEl = stripSection.querySelector(".album-strip-label");
    if (stripLabelEl) {
      stripLabelEl.textContent =
        state.selectedAlbumId === "all_albums_overview" ? "Browse Albums" : "Switch Albums";
    }

    if (albums.length) {
      stripSection.hidden = false;
      const allPhotosThumb = resolveImageUrl(photos[0]?.imageUrl || albums[0]?.coverImage || "", 320);

      // When an album is expanded, show the other albums first for quick switching
      const orderedStripAlbums =
        state.selectedAlbumId !== "all_albums_overview" && state.selectedAlbumId !== "all_photos"
          ? [
            ...albums.filter((a) => a.id !== state.selectedAlbumId),
            ...albums.filter((a) => a.id === state.selectedAlbumId)
          ]
          : albums;

      stripTrack.innerHTML =
        orderedStripAlbums
          .map((alb) => {
            const albPhotos = photos.filter((p) => p.albumId === alb.id);
            const rawCover = alb.coverImage || albPhotos[0]?.imageUrl || "";
            const coverSrc = resolveImageUrl(rawCover, 320);
            const isActive = state.selectedAlbumId === alb.id;
            return `
              <button type="button" class="album-strip-item ${isActive ? "is-active" : ""}" data-strip-album="${escapeHtml(alb.id)}" role="listitem">
                <span class="album-strip-thumb">
                  <img
                    src="${escapeHtml(coverSrc)}"
                    data-orig-src="${escapeHtml(rawCover)}"
                    alt="${escapeHtml(alb.title)}"
                    loading="lazy"
                    onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                  />
                </span>
                <span class="album-strip-meta">
                  <strong>${escapeHtml(alb.title)}</strong>
                  <small>${albPhotos.length} ${albPhotos.length === 1 ? "photo" : "photos"}</small>
                </span>
              </button>
            `;
          })
          .join("") +
        `
          <button type="button" class="album-strip-item ${state.selectedAlbumId === "all_photos" ? "is-active" : ""}" data-strip-album="all_photos" role="listitem">
            <span class="album-strip-thumb">
              <img
                src="${escapeHtml(allPhotosThumb)}"
                data-orig-src="${escapeHtml(photos[0]?.imageUrl || "")}"
                alt="All Photos"
                loading="lazy"
                onerror="window.__handleImgErr(this, this.dataset.origSrc)"
              />
            </span>
            <span class="album-strip-meta">
              <strong>All Photos</strong>
              <small>${photos.length} total</small>
            </span>
          </button>
        `;

      stripTrack.querySelectorAll("[data-strip-album]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.dataset.stripAlbum;
          state.selectedAlbumId = targetId;
          state.albumSlideIndex = 0;
          renderGallery();
        });
      });
    } else {
      stripSection.hidden = true;
    }

    // Warm-preload album cover images & gallery photos in background so opening albums is snappy
    if (state.activeTab === "gallery") {
      preloadImageList(
        albums.map((a) => a.coverImage).filter(Boolean),
        900
      );
    }

    // 2. Albums Overview Grid (when no album is expanded yet)
    if (state.selectedAlbumId === "all_albums_overview") {
      albumsGrid.hidden = false;
      detailView.hidden = true;
      if (breadcrumb) breadcrumb.hidden = true;

      if (!albums.length) {
        albumsGrid.innerHTML = `
          <div class="empty-state">
            <h3>No photo albums yet</h3>
            <p>Create your first album and add Google Drive photo links from the Admin panel.</p>
          </div>
        `;
        return;
      }

      albumsGrid.innerHTML = albums
        .map((album) => {
          const albumPhotos = photos.filter((p) => p.albumId === album.id);
          const rawCover = album.coverImage || albumPhotos[0]?.imageUrl || "";
          const coverSrc = resolveImageUrl(rawCover, 900);
          return `
            <button type="button" class="album-card" data-open-album="${escapeHtml(album.id)}">
              <div class="album-cover">
                <img
                  src="${escapeHtml(coverSrc)}"
                  data-orig-src="${escapeHtml(rawCover)}"
                  alt="${escapeHtml(album.title)}"
                  loading="lazy"
                  onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                />
                <span class="album-count">${albumPhotos.length} ${albumPhotos.length === 1 ? "photo" : "photos"}</span>
              </div>
              <div class="album-info">
                <div class="album-meta">${[album.location, album.date].filter(Boolean).map(escapeHtml).join(" · ")}</div>
                <h3>${escapeHtml(album.title)}</h3>
                <p>${escapeHtml(album.description || "")}</p>
              </div>
            </button>
          `;
        })
        .join("");

      albumsGrid.querySelectorAll("[data-open-album]").forEach((card) => {
        card.addEventListener("click", () => {
          state.selectedAlbumId = card.dataset.openAlbum;
          state.albumSlideIndex = 0;
          renderGallery();
        });
      });
      return;
    }

    // 3. Expanded Album Looping Left/Right Carousel Viewer
    albumsGrid.hidden = true;
    detailView.hidden = false;
    if (breadcrumb) breadcrumb.hidden = false;

    const activeAlbum = albums.find((a) => a.id === state.selectedAlbumId);
    const activePhotos = getActiveAlbumPhotos();

    if (state.selectedAlbumId === "all_photos") {
      detailHeader.innerHTML = `
        <h3>All Gallery Photographs</h3>
        <p>${activePhotos.length} moments captured across ${albums.length} albums · Scroll left or right in a continuous loop.</p>
      `;
    } else if (activeAlbum) {
      detailHeader.innerHTML = `
        <div class="album-meta">${[activeAlbum.location, activeAlbum.date].filter(Boolean).map(escapeHtml).join(" · ")}</div>
        <h3>${escapeHtml(activeAlbum.title)}</h3>
        <p>${escapeHtml(activeAlbum.description || "")}</p>
      `;
    }

    renderExpandedAlbumStage();
  }

  function renderExpandedAlbumStage() {
    const stageEl = document.getElementById("album-carousel-stage");
    if (!stageEl) return;

    const activePhotos = getActiveAlbumPhotos();

    if (!activePhotos.length) {
      stageEl.innerHTML = `
        <div class="empty-state">
          <h3>This album has no photos yet</h3>
          <p>Add Google Drive image links to this album in the Admin panel.</p>
        </div>
      `;
      return;
    }

    // Immediately preload every full-res photo and thumbnail in this album
    preloadImageList(activePhotos.map((p) => p.imageUrl), 1600);
    preloadImageList(activePhotos.map((p) => p.imageUrl), 360);

    if (state.albumSlideIndex >= activePhotos.length || state.albumSlideIndex < 0) {
      state.albumSlideIndex = 0;
    }

    stageEl.innerHTML = `
      <div class="album-loop-viewer" id="album-loop-viewer">
        <div class="album-loop-viewport" id="album-loop-viewport">
          ${activePhotos.length > 1
        ? `<button type="button" class="loop-nav-btn loop-nav-prev" id="album-loop-prev" aria-label="Previous photo">&#8249;</button>`
        : ""
      }

          <div class="album-loop-track" id="album-loop-track">
            ${activePhotos
        .map((photo, idx) => {
          const fullSrc = resolveImageUrl(photo.imageUrl, 1600);
          return `
                  <div class="album-loop-slide ${idx === state.albumSlideIndex ? "is-active" : ""}" data-loop-slide="${idx}">
                    <button type="button" class="album-loop-image-trigger" data-open-lightbox-idx="${idx}" aria-label="Open full screen">
                      <img
                        src="${escapeHtml(fullSrc)}"
                        data-orig-src="${escapeHtml(photo.imageUrl || "")}"
                        alt="${escapeHtml(photo.title || `Gallery photo ${idx + 1}`)}"
                        loading="eager"
                        decoding="async"
                        onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                      />
                    </button>
                  </div>
                `;
        })
        .join("")}
          </div>

          ${activePhotos.length > 1
        ? `<button type="button" class="loop-nav-btn loop-nav-next" id="album-loop-next" aria-label="Next photo">&#8250;</button>`
        : ""
      }
          <span class="loop-counter-pill" id="album-loop-counter"></span>
        </div>

        <div class="album-loop-caption-bar">
          <div>
            <strong id="album-loop-title"></strong>
            <span id="album-loop-caption"></span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="album-fullscreen-btn">Full Screen</button>
        </div>

        ${activePhotos.length > 1
        ? `
          <div class="album-seq-thumbs" id="album-seq-thumbs" role="list">
            ${activePhotos
          .map((photo, idx) => {
            const thumbSrc = resolveImageUrl(photo.imageUrl, 360);
            return `
                  <button
                    type="button"
                    class="seq-thumb-btn ${idx === state.albumSlideIndex ? "is-active" : ""}"
                    data-seq-idx="${idx}"
                    aria-label="View photo ${idx + 1}: ${escapeHtml(photo.title || "")}"
                  >
                    <img
                      src="${escapeHtml(thumbSrc)}"
                      data-orig-src="${escapeHtml(photo.imageUrl || "")}"
                      alt="${escapeHtml(photo.title || `Photo ${idx + 1}`)}"
                      loading="eager"
                      decoding="async"
                      onerror="window.__handleImgErr(this, this.dataset.origSrc)"
                    />
                  </button>
                `;
          })
          .join("")}
          </div>
        `
        : ""
      }
      </div>
    `;

    // Prev / Next looping buttons (smooth slide without rebuilding DOM)
    document.getElementById("album-loop-prev")?.addEventListener("click", () => stepAlbumSlide(-1));
    document.getElementById("album-loop-next")?.addEventListener("click", () => stepAlbumSlide(1));

    // Fullscreen Lightbox triggers
    const openCurrentLightbox = (idxOverride) => {
      openLightbox(
        activePhotos.map((p) => ({
          url: p.imageUrl,
          title: p.title || "Untitled Moment",
          caption: p.caption || ""
        })),
        typeof idxOverride === "number" ? idxOverride : state.albumSlideIndex
      );
    };
    stageEl.querySelectorAll("[data-open-lightbox-idx]").forEach((btn) => {
      btn.addEventListener("click", () => openCurrentLightbox(Number(btn.dataset.openLightboxIdx || 0)));
    });
    document.getElementById("album-fullscreen-btn")?.addEventListener("click", () => openCurrentLightbox());

    // Sequence thumbnail clicks
    const thumbsContainer = document.getElementById("album-seq-thumbs");
    thumbsContainer?.querySelectorAll("[data-seq-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.albumSlideIndex = Number(btn.dataset.seqIdx || 0);
        updateExpandedAlbumSlide();
      });
    });

    // Mobile Touch Swipe Left / Right (in loop)
    const viewport = document.getElementById("album-loop-viewport");
    if (viewport && activePhotos.length > 1) {
      let touchStartX = 0;
      let touchEndX = 0;
      viewport.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.changedTouches[0].clientX;
        },
        { passive: true }
      );
      viewport.addEventListener(
        "touchend",
        (e) => {
          touchEndX = e.changedTouches[0].clientX;
          const deltaX = touchEndX - touchStartX;
          if (Math.abs(deltaX) > 42) {
            stepAlbumSlide(deltaX < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
    }

    updateExpandedAlbumSlide();
  }

  function updateExpandedAlbumSlide() {
    const activePhotos = getActiveAlbumPhotos();
    if (!activePhotos.length) return;
    const albums = sortByOrder(state.data.albums || []);

    if (state.albumSlideIndex >= activePhotos.length || state.albumSlideIndex < 0) {
      state.albumSlideIndex = 0;
    }

    const track = document.getElementById("album-loop-track");
    if (track) {
      track.style.transform = `translateX(-${state.albumSlideIndex * 100}%)`;
      track.querySelectorAll(".album-loop-slide").forEach((slide, idx) => {
        slide.classList.toggle("is-active", idx === state.albumSlideIndex);
      });
    }

    const currentPhoto = activePhotos[state.albumSlideIndex];
    const albTitle = albums.find((a) => a.id === currentPhoto.albumId)?.title || "";

    const counterEl = document.getElementById("album-loop-counter");
    if (counterEl) counterEl.textContent = `${state.albumSlideIndex + 1} / ${activePhotos.length}`;

    const titleEl = document.getElementById("album-loop-title");
    if (titleEl) titleEl.textContent = currentPhoto.title || "Untitled Moment";

    const capEl = document.getElementById("album-loop-caption");
    if (capEl) capEl.textContent = currentPhoto.caption || albTitle;

    const thumbsContainer = document.getElementById("album-seq-thumbs");
    if (thumbsContainer) {
      thumbsContainer.querySelectorAll(".seq-thumb-btn").forEach((btn, idx) => {
        btn.classList.toggle("is-active", idx === state.albumSlideIndex);
      });
      const activeThumb = thumbsContainer.querySelector(".seq-thumb-btn.is-active");
      activeThumb?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }

  // ---------------- Lightbox ----------------
  function bindLightbox() {
    const lightbox = document.getElementById("lightbox");
    if (!lightbox) return;

    document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
    document.getElementById("lightbox-prev")?.addEventListener("click", () => stepLightbox(-1));
    document.getElementById("lightbox-next")?.addEventListener("click", () => stepLightbox(1));

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (lightbox.hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
    });

    // Touch swipe left/right inside Lightbox for phones
    let lbStartX = 0;
    lightbox.addEventListener(
      "touchstart",
      (e) => {
        lbStartX = e.changedTouches[0].clientX;
      },
      { passive: true }
    );
    lightbox.addEventListener(
      "touchend",
      (e) => {
        if (state.lightboxItems.length <= 1) return;
        const deltaX = e.changedTouches[0].clientX - lbStartX;
        if (Math.abs(deltaX) > 42) {
          stepLightbox(deltaX < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  function openLightbox(items, index = 0) {
    if (!items.length) return;
    state.lightboxItems = items;
    state.lightboxIndex = index;
    const lightbox = document.getElementById("lightbox");
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    const showNav = items.length > 1;
    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");
    if (prevBtn) prevBtn.hidden = !showNav;
    if (nextBtn) nextBtn.hidden = !showNav;
    renderLightboxFrame();
  }

  function closeLightbox() {
    const lightbox = document.getElementById("lightbox");
    if (lightbox) lightbox.hidden = true;
    document.body.style.overflow = "";
  }

  function stepLightbox(delta) {
    const len = state.lightboxItems.length;
    if (!len) return;
    state.lightboxIndex = (state.lightboxIndex + delta + len) % len;
    renderLightboxFrame();
  }

  function renderLightboxFrame() {
    const item = state.lightboxItems[state.lightboxIndex];
    if (!item) return;
    const img = document.getElementById("lightbox-img");
    img.dataset.fallbackStage = "0";
    img.onerror = () => handleImageError(img, item.url);
    img.src = resolveImageUrl(item.url, 1800);
    img.alt = item.title || "Gallery image";

    document.getElementById("lightbox-title").textContent = item.title || "";
    document.getElementById("lightbox-desc").textContent = item.caption || "";
    document.getElementById("lightbox-counter").textContent = `${state.lightboxIndex + 1} / ${state.lightboxItems.length}`;
  }

  document.addEventListener("DOMContentLoaded", init);
})();

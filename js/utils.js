/**
 * Shared Utility Functions
 * -----------------------------------------------------------
 * - Google Drive share link -> direct embeddable image URL conversion
 * - Safe HTML escaping
 * - Sorting helpers
 * - Toast notifications
 */
window.SiteUtils = (function () {
  const FALLBACK_SVG =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
        <rect width="800" height="500" fill="#E8ECE9"/>
        <path d="M0 390 L220 220 L380 330 L560 180 L800 370 L800 500 L0 500 Z" fill="#C9D4CE"/>
        <circle cx="620" cy="120" r="38" fill="#D9B99B"/>
        <text x="400" y="455" text-anchor="middle" fill="#5A6660" font-family="sans-serif" font-size="18">Image preview unavailable</text>
      </svg>`
    );

  /**
   * Extracts a Google Drive file ID from any common Drive link format:
   * - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
   * - https://drive.google.com/open?id=FILE_ID
   * - https://drive.google.com/uc?export=view&id=FILE_ID
   * - https://drive.google.com/thumbnail?id=FILE_ID&sz=w1600
   * - https://lh3.googleusercontent.com/d/FILE_ID
   */
  function extractGoogleDriveId(url) {
    if (!url || typeof url !== "string") return null;
    const trimmed = url.trim();

    const patterns = [
      /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
      /drive\.google\.com\/open\?.*id=([a-zA-Z0-9_-]{10,})/,
      /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]{10,})/,
      /drive\.google\.com\/thumbnail\?.*id=([a-zA-Z0-9_-]{10,})/,
      /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/
    ];

    for (const pattern of patterns) {
      const match = trimmed.match(pattern);
      if (match && match[1]) return match[1];
    }
    return null;
  }

  /**
   * Converts any image URL (including Google Drive share links) into
   * a direct displayable image URL.
   */
  function resolveImageUrl(url, size = 1600) {
    if (!url || typeof url !== "string") return FALLBACK_SVG;
    const trimmed = url.trim();
    if (!trimmed) return FALLBACK_SVG;

    const driveId = extractGoogleDriveId(trimmed);
    if (driveId) {
      // Google's reliable thumbnail endpoint works cleanly for public Drive files
      return `https://drive.google.com/thumbnail?id=${driveId}&sz=w${size}`;
    }
    return trimmed;
  }

  /**
   * Secondary fallback URL for Google Drive images if thumbnail fails
   */
  function resolveFallbackImageUrl(url) {
    const driveId = extractGoogleDriveId(url || "");
    if (driveId) {
      return `https://lh3.googleusercontent.com/d/${driveId}=w1600`;
    }
    return FALLBACK_SVG;
  }

  /**
   * Attaches automatic multi-step fallback for <img> elements
   */
  function handleImageError(imgEl, originalUrl) {
    const stage = Number(imgEl.dataset.fallbackStage || "0");
    const driveId = extractGoogleDriveId(originalUrl || "");

    if (stage === 0 && driveId) {
      imgEl.dataset.fallbackStage = "1";
      imgEl.src = `https://lh3.googleusercontent.com/d/${driveId}=w1600`;
      return;
    }
    if (stage <= 1 && driveId) {
      imgEl.dataset.fallbackStage = "2";
      imgEl.src = `https://drive.google.com/uc?export=view&id=${driveId}`;
      return;
    }
    imgEl.onerror = null;
    imgEl.src = FALLBACK_SVG;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMultiline(str) {
    if (!str) return "";
    return escapeHtml(str)
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  function sortByOrder(list) {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      const orderA = Number(a.sortOrder ?? 9999);
      const orderB = Number(b.sortOrder ?? 9999);
      if (orderA !== orderB) return orderA - orderB;
      return String(a.title || a.id || "").localeCompare(String(b.title || b.id || ""));
    });
  }

  function generateId(prefix = "item") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function showToast(message, type = "info") {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");

    const iconEl = document.createElement("span");
    iconEl.className = "toast-icon";
    iconEl.setAttribute("aria-hidden", "true");

    const textEl = document.createElement("span");
    textEl.className = "toast-text";

    toast.appendChild(iconEl);
    toast.appendChild(textEl);
    container.appendChild(toast);

    let dismissTimer = null;

    const applyState = (nextMsg, nextType) => {
      toast.className = `toast toast--${nextType} is-visible`;
      textEl.textContent = nextMsg;
      if (nextType === "pending") {
        iconEl.innerHTML = `<span class="toast-spinner"></span>`;
      } else if (nextType === "success") {
        iconEl.textContent = "✓";
      } else if (nextType === "error") {
        iconEl.textContent = "✕";
      } else if (nextType === "warning") {
        iconEl.textContent = "!";
      } else {
        iconEl.textContent = "•";
      }
    };

    const scheduleDismiss = (ms) => {
      if (dismissTimer) clearTimeout(dismissTimer);
      dismissTimer = setTimeout(() => {
        toast.classList.remove("is-visible");
        setTimeout(() => toast.remove(), 300);
      }, ms);
    };

    applyState(message, type);
    toast.classList.remove("is-visible");
    requestAnimationFrame(() => toast.classList.add("is-visible"));

    if (type !== "pending") {
      scheduleDismiss(type === "error" ? 4600 : 3500);
    } else {
      // Safety fallback in case a pending action never calls done()
      scheduleDismiss(25000);
    }

    return {
      el: toast,
      done(outcomeMessage, outcomeType = "success") {
        applyState(outcomeMessage, outcomeType);
        scheduleDismiss(outcomeType === "error" ? 4800 : 3600);
      },
      dismiss() {
        scheduleDismiss(0);
      }
    };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  return {
    FALLBACK_SVG,
    extractGoogleDriveId,
    resolveImageUrl,
    resolveFallbackImageUrl,
    handleImageError,
    escapeHtml,
    formatMultiline,
    sortByOrder,
    generateId,
    showToast,
    clone
  };
})();

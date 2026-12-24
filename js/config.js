/**
 * Site Configuration
 * -----------------------------------------------------------
 * Once you deploy your Google Apps Script Web App (see README.md
 * and google-apps-script/Code.gs), paste the Web App URL below
 * so that ALL visitors automatically load live data from your
 * Google Sheet.
 *
 * You can also configure or override this URL from the /admin
 * panel's "Google Sheets & Settings" tab.
 */
window.SITE_CONFIG = {
  // Paste your deployed Google Apps Script Web App URL here:
  // Example: "https://script.google.com/macros/s/AKfycb.../exec"
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycby5ilCFMYZXrk3zu3fogoUnfKA3z4qa_xVzqJydubs1y0AcPy2lt4Kny9aaZqG6zcnZhA/exec",

  // Optional shared secret token (must match API_SECRET in Code.gs if set)
  API_SECRET: "",

  // Default admin login credentials (can be updated in /admin -> Settings)
  DEFAULT_ADMIN: {
    username: "admin",
    password: "password123"
  },

  // Local storage keys
  STORAGE_KEYS: {
    DATA: "wanderpath_site_data_v1",
    SCRIPT_URL: "wanderpath_apps_script_url_v1",
    API_SECRET: "wanderpath_api_secret_v1",
    ADMIN_AUTH: "wanderpath_admin_session_v1",
    ADMIN_CREDS: "wanderpath_admin_creds_v1"
  }
};

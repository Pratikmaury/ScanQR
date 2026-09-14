// Diagnostic Error Debugger
window.addEventListener('error', function(e) {
  const errDiv = document.createElement('div');
  errDiv.id = 'js-debug-error';
  errDiv.style.cssText = 'position:fixed;top:15px;left:15px;right:15px;background:#ef4444;color:#fff;padding:15px;z-index:99999;border-radius:10px;font-family:monospace;white-space:pre-wrap;box-shadow:0 10px 30px rgba(0,0,0,0.3);font-size:14px;font-weight:600;';
  errDiv.innerText = 'JavaScript Error Spotted:\nMessage: ' + e.message + '\nFile: ' + e.filename + '\nLine: ' + e.lineno;
  document.body.appendChild(errDiv);
});

let qrCode;
let selectedLogo = "";
let currentUploadedFile = null;
let currentUser = null;
let firebaseInitialized = false;

// ==========================================================================
// TRANSLATION ENGINE (5 LANGUAGES)
// ==========================================================================
function setLanguage(lang) {
  const translations = window.TRANSLATIONS[lang] || window.TRANSLATIONS['en'];
  document.documentElement.lang = lang;
  
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    if (translations[key]) {
      if (el.tagName.toLowerCase() === 'title') {
        document.title = translations[key] + " | Professional QR Code Platform";
      } else {
        replaceTextNodes(el, translations[key]);
      }
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (translations[key]) {
      el.placeholder = translations[key];
    }
  });

  localStorage.setItem("selected_lang", lang);
}

function replaceTextNodes(el, newText) {
  if (el.children.length === 0) {
    el.textContent = newText;
    return;
  }
  let textReplaced = false;
  for (let node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim().length > 0) {
      node.nodeValue = newText;
      textReplaced = true;
      break;
    }
  }
  if (!textReplaced) {
    el.textContent = newText;
  }
}

function setupLanguageSwitcher() {
  const langSelect = document.getElementById("langSelect");
  if (langSelect) {
    langSelect.addEventListener("change", (e) => {
      setLanguage(e.target.value);
    });
    const savedLang = localStorage.getItem("selected_lang") || "en";
    langSelect.value = savedLang;
    setLanguage(savedLang);
  }
}

// ==========================================================================
// USER AUTHENTICATION STATE & FIREBASE LINK
// ==========================================================================
function handleAuthStateChange(user) {
  const headerLoginBtn = document.getElementById("headerLoginBtn");
  const userProfileMenu = document.getElementById("userProfileMenu");
  const avatarLetter = document.getElementById("avatarLetter");
  const dropdownEmail = document.getElementById("dropdownEmail");
  const dropdownPlan = document.getElementById("dropdownPlan");
  
  currentUser = user;
  
  if (user) {
    console.log("SaaS Auth Session active:", user.email);
    if (headerLoginBtn) headerLoginBtn.style.display = "none";
    if (userProfileMenu) userProfileMenu.style.display = "block";

    // Show/hide admin panel links
    const adminLinks = document.querySelectorAll(".admin-only");
    if (user.email === "officialpratikmaurya@gmail.com") {
      adminLinks.forEach(link => link.style.display = "block");
    } else {
      adminLinks.forEach(link => link.style.display = "none");
      if (window.location.hash.startsWith("#/admin")) {
        window.location.hash = "#/";
      }
    }
    
    if (avatarLetter) {
      const emailVal = user.email || "U";
      avatarLetter.innerText = emailVal.charAt(0).toUpperCase();
    }
    
    if (dropdownEmail) {
      dropdownEmail.innerText = user.email;
    }

    // Fetch and display user details (name, phone, organization)
    (async () => {
      let name = "";
      let phone = "";
      let org = "";
      let details = null;
      
      if (firebaseInitialized && window.fetchUserDetailsFromFirebase) {
        details = await window.fetchUserDetailsFromFirebase(user.uid);
        if (details) {
          name = details.name;
          phone = details.phone;
          org = details.organization || "";
        }
      }
      
      // Local storage user fallback
      let userRecord = null;
      if (!name) {
        const localUsers = JSON.parse(localStorage.getItem("local_users") || "{}");
        userRecord = localUsers[user.email];
        if (userRecord) {
          name = userRecord.name;
          phone = userRecord.phone;
          org = userRecord.organization || "";
        }
      }

      if (org) {
        localStorage.setItem("user_org", org);
      } else {
        localStorage.removeItem("user_org");
      }

      // Map dynamic Firestore package checkboxes to active user tier
      let calculatedTier = "free";
      let displayPlanName = "Plan: Free Tier";

      if (details) {
        if (details.eliteYearly) {
          calculatedTier = "elite";
          displayPlanName = "Plan: Business Elite (Yearly)";
        } else if (details.eliteMonthly) {
          calculatedTier = "elite";
          displayPlanName = "Plan: Business Elite (Monthly)";
        } else if (details.proYearly) {
          calculatedTier = "pro";
          displayPlanName = "Plan: Starter Pro (Yearly)";
        } else if (details.proMonthly) {
          calculatedTier = "pro";
          displayPlanName = "Plan: Starter Pro (Monthly)";
        }
      } else if (userRecord) {
        if (userRecord.eliteYearly) {
          calculatedTier = "elite";
          displayPlanName = "Plan: Business Elite (Yearly)";
        } else if (userRecord.eliteMonthly) {
          calculatedTier = "elite";
          displayPlanName = "Plan: Business Elite (Monthly)";
        } else if (userRecord.proYearly) {
          calculatedTier = "pro";
          displayPlanName = "Plan: Starter Pro (Yearly)";
        } else if (userRecord.proMonthly) {
          calculatedTier = "pro";
          displayPlanName = "Plan: Starter Pro (Monthly)";
        }
      } else {
        const storedTier = localStorage.getItem("user_tier") || "free";
        calculatedTier = storedTier;
        if (storedTier === "pro") displayPlanName = "Plan: Pro Member";
        else if (storedTier === "elite") displayPlanName = "Plan: Business Elite";
      }

      localStorage.setItem("user_tier", calculatedTier);
      
      if (dropdownPlan) {
        dropdownPlan.innerText = displayPlanName;
        dropdownPlan.removeAttribute("data-i18n");
      }

      const dropdownNameEl = document.getElementById("dropdownUserName");
      const dropdownPhoneEl = document.getElementById("dropdownUserPhone");
      const dropdownOrgEl = document.getElementById("dropdownUserOrg");

      if (dropdownNameEl) {
        dropdownNameEl.innerText = name || "User Profile";
      }
      if (dropdownPhoneEl) {
        dropdownPhoneEl.innerText = phone || "";
        dropdownPhoneEl.style.display = phone ? "block" : "none";
      }
      if (dropdownOrgEl) {
        dropdownOrgEl.innerText = org ? `🏢 Org: ${org}` : "";
        dropdownOrgEl.style.display = org ? "block" : "none";
      }
      if (avatarLetter && name) {
        avatarLetter.innerText = name.charAt(0).toUpperCase();
      }
    })();

    // Fetch and display user payments in the profile dropdown
    const profilePaymentsWrapper = document.getElementById("profilePaymentsWrapper");
    const profilePaymentsList = document.getElementById("profilePaymentsList");

    if (profilePaymentsWrapper && profilePaymentsList) {
      profilePaymentsList.innerHTML = '<div style="font-size:11px;color:var(--secondary);padding: 4px 0;">Loading payments...</div>';
      profilePaymentsWrapper.style.display = "block";

      (async () => {
        let payments = [];
        if (window.fetchUserPaymentsFromFirebase) {
          const fbPayments = await window.fetchUserPaymentsFromFirebase(user.uid);
          if (fbPayments && fbPayments.length > 0) {
            payments = fbPayments;
          }
        }
        
        // Fallback to local storage payments
        if (payments.length === 0) {
          const localPaymentsKey = `local_payments_${user.uid}`;
          payments = JSON.parse(localStorage.getItem(localPaymentsKey) || "[]");
        }

        if (payments && payments.length > 0) {
          // Sort by date desc
          payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          
          profilePaymentsList.innerHTML = "";
          payments.forEach(pay => {
            const item = document.createElement("div");
            item.className = "profile-payment-item";
            
            const dateVal = new Date(pay.createdAt);
            const dateStr = dateVal.toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: '2-digit'});
            
            item.innerHTML = `
              <div>
                <span class="payment-plan-lbl">${pay.planName}</span>
                <span class="payment-date-lbl">${dateStr}</span>
              </div>
              <span class="payment-amount-val">₹${pay.amount}</span>
            `;
            profilePaymentsList.appendChild(item);
          });
        } else {
          profilePaymentsList.innerHTML = '<div style="font-size:11px;color:var(--secondary);font-style:italic;padding: 4px 0;">No payments made.</div>';
        }
      })();
    }
  } else {
    console.log("Guest Session active.");
    if (headerLoginBtn) headerLoginBtn.style.display = "block";
    if (userProfileMenu) userProfileMenu.style.display = "none";
    
    // Hide admin panel link for guests
    const adminLinks = document.querySelectorAll(".admin-only");
    adminLinks.forEach(link => link.style.display = "none");
    if (window.location.hash.startsWith("#/admin")) {
      window.location.hash = "#/";
    }

    const profilePaymentsWrapper = document.getElementById("profilePaymentsWrapper");
    if (profilePaymentsWrapper) {
      profilePaymentsWrapper.style.display = "none";
    }
  }

  // Reload dashboard to scope list
  if (window.location.hash.startsWith("#/dashboard")) {
    loadDashboard();
  }
}

function initFirebaseLink() {
  const checkInterval = setInterval(() => {
    if (window.onAuthStateChangedCallback) {
      clearInterval(checkInterval);
      firebaseInitialized = true;
      console.log("Firebase Auth bridge connected.");
      
      window.onAuthStateChangedCallback((user) => {
        handleAuthStateChange(user);
      });
    }
  }, 50);
  
  setTimeout(() => {
    if (!firebaseInitialized) {
      clearInterval(checkInterval);
      console.warn("Firebase failed to load in 2s. Operating in local fallback mode.");
      const localSession = localStorage.getItem("local_current_user");
      if (localSession) {
        handleAuthStateChange(JSON.parse(localSession));
      } else {
        handleAuthStateChange(null);
      }
    }
  }, 2000);
}

let authMode = "login";

function setupAuthModal() {
  const authModal = document.getElementById("authModal");
  const headerLoginBtn = document.getElementById("headerLoginBtn");
  const authModalCloseBtn = document.getElementById("authModalCloseBtn");
  const authForm = document.getElementById("authForm");
  const authEmailInput = document.getElementById("authEmail");
  const authPasswordInput = document.getElementById("authPassword");
  const submitAuthBtn = document.getElementById("submitAuthBtn");
  const authToggleBtn = document.getElementById("authToggleBtn");
  const authErrorBanner = document.getElementById("authErrorBanner");
  const authModalTitle = document.getElementById("authModalTitle");
  
  const authSignupFields = document.getElementById("authSignupFields");
  const authNameInput = document.getElementById("authName");
  const authPhoneInput = document.getElementById("authPhone");
  const authOrgInput = document.getElementById("authOrg");
  
  const profileAvatarBtn = document.getElementById("profileAvatarBtn");
  const profileDropdown = document.getElementById("profileDropdown");
  const dropdownLogoutBtn = document.getElementById("dropdownLogoutBtn");

  if (!authModal) return;

  if (headerLoginBtn) {
    headerLoginBtn.addEventListener("click", () => {
      authMode = "login";
      updateAuthModalUI();
      authModal.classList.add("active");
    });
  }

  if (authModalCloseBtn) {
    authModalCloseBtn.addEventListener("click", () => {
      authModal.classList.remove("active");
    });
  }

  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) {
      authModal.classList.remove("active");
    }
  });

  if (authToggleBtn) {
    authToggleBtn.addEventListener("click", () => {
      authMode = (authMode === "login") ? "signup" : "login";
      updateAuthModalUI();
    });
  }

  function updateAuthModalUI() {
    if (authErrorBanner) authErrorBanner.style.display = "none";
    if (authForm) authForm.reset();
    
    const lang = localStorage.getItem("selected_lang") || "en";
    const translations = window.TRANSLATIONS[lang] || window.TRANSLATIONS['en'];

    if (authMode === "login") {
      authModalTitle.innerText = translations["auth-title-login"] || "Sign In to Ultimate QR";
      authModalTitle.setAttribute("data-i18n", "auth-title-login");
      submitAuthBtn.innerText = translations["auth-btn-login"] || "Sign In";
      submitAuthBtn.setAttribute("data-i18n", "auth-btn-login");
      authToggleBtn.innerText = translations["auth-toggle-signup"] || "Don't have an account? Sign Up";
      authToggleBtn.setAttribute("data-i18n", "auth-toggle-signup");
      
      if (authSignupFields) authSignupFields.style.display = "none";
      if (authNameInput) authNameInput.required = false;
      if (authPhoneInput) authPhoneInput.required = false;
    } else {
      authModalTitle.innerText = translations["auth-title-signup"] || "Create Free Account";
      authModalTitle.setAttribute("data-i18n", "auth-title-signup");
      submitAuthBtn.innerText = translations["auth-btn-signup"] || "Create Account";
      submitAuthBtn.setAttribute("data-i18n", "auth-btn-signup");
      authToggleBtn.innerText = translations["auth-toggle-login"] || "Already have an account? Sign In";
      authToggleBtn.setAttribute("data-i18n", "auth-toggle-login");
      
      if (authSignupFields) authSignupFields.style.display = "block";
      if (authNameInput) authNameInput.required = true;
      if (authPhoneInput) authPhoneInput.required = true;
    }
  }

  if (authForm) {
    authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = authEmailInput.value.trim();
      const password = authPasswordInput.value;
      const name = authNameInput ? authNameInput.value.trim() : "";
      const phone = authPhoneInput ? authPhoneInput.value.trim() : "";
      const org = authOrgInput ? authOrgInput.value.trim() : "";
      
      if (authErrorBanner) authErrorBanner.style.display = "none";
      submitAuthBtn.disabled = true;
      submitAuthBtn.innerText = authMode === "login" ? "Signing In..." : "Creating Account...";

      try {
        let result;
        if (firebaseInitialized && window.loginUserInFirebase && window.registerUserInFirebase) {
          if (authMode === "login") {
            result = await window.loginUserInFirebase(email, password);
          } else {
            result = await window.registerUserInFirebase(email, password, name, phone, org);
          }

          // If Firebase returns auth/configuration-not-found or other config errors, fall back to local auth
          if (!result.success && result.error && (result.error.includes("configuration-not-found") || result.error.includes("auth/operation-not-allowed"))) {
            console.warn("Firebase Auth is disabled/unconfigured in console. Sliding into local auth fallback.");
            result = handleLocalAuth(email, password, name, phone, org);
            if (result.success) {
              alert("Notice: Firebase Authentication is not yet enabled/configured in your Firebase Console. We have logged you in securely using Local Fallback mode so you can continue using all SaaS options!");
            }
          }
        } else {
          result = handleLocalAuth(email, password, name, phone, org);
        }

        if (result.success) {
          authModal.classList.remove("active");
          authForm.reset();
        } else {
          if (authErrorBanner) {
            authErrorBanner.innerText = result.error || "Authentication failed.";
            authErrorBanner.style.display = "block";
          }
        }
      } catch (err) {
        console.error("Auth action error:", err);
        if (authErrorBanner) {
          authErrorBanner.innerText = err.message || "An error occurred.";
          authErrorBanner.style.display = "block";
        }
      } finally {
        submitAuthBtn.disabled = false;
        const lang = localStorage.getItem("selected_lang") || "en";
        const translations = window.TRANSLATIONS[lang] || window.TRANSLATIONS['en'];
        submitAuthBtn.innerText = authMode === "login" 
          ? (translations["auth-btn-login"] || "Sign In") 
          : (translations["auth-btn-signup"] || "Create Account");
      }
    });
  }

  function handleLocalAuth(email, password, name = "", phone = "", org = "") {
    const localUsers = JSON.parse(localStorage.getItem("local_users") || "{}");
    
    if (authMode === "signup") {
      if (localUsers[email]) {
        return { success: false, error: "Email already registered locally." };
      }
      localUsers[email] = { email, password, name, phone, organization: org };
      localStorage.setItem("local_users", JSON.stringify(localUsers));
      
      const user = { email, uid: "local_" + Math.random().toString(36).substring(2, 11) };
      localStorage.setItem("local_current_user", JSON.stringify(user));
      handleAuthStateChange(user);
      return { success: true, user };
    } else {
      const userRecord = localUsers[email];
      if (!userRecord || userRecord.password !== password) {
        return { success: false, error: "Invalid email or password." };
      }
      
      const user = { email, uid: "local_" + email.replace(/[^a-zA-Z0-9]/g, "") };
      localStorage.setItem("local_current_user", JSON.stringify(user));
      handleAuthStateChange(user);
      return { success: true, user };
    }
  }

  if (profileAvatarBtn && profileDropdown) {
    profileAvatarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle("active");
    });
    
    document.addEventListener("click", () => {
      profileDropdown.classList.remove("active");
    });
  }

  if (dropdownLogoutBtn) {
    dropdownLogoutBtn.addEventListener("click", async () => {
      if (firebaseInitialized && window.logoutUserInFirebase) {
        await window.logoutUserInFirebase();
      } else {
        localStorage.removeItem("local_current_user");
        handleAuthStateChange(null);
      }
      showToast("Successfully logged out.", "success");
    });
  }
}

const DOT_PRESETS = {
  "solid-white": { shape: "rounded", colorType: "solid", color1: "#ffffff" },
  "solid-slate": { shape: "rounded", colorType: "solid", color1: "#334155" },
  "rounded-indigo": { shape: "rounded", colorType: "solid", color1: "#6366f1" },
  "neon-cyber": { shape: "classy", colorType: "linear", color1: "#06b6d4", color2: "#d946ef", rotation: 45 },
  "sunset-glow": { shape: "dots", colorType: "linear", color1: "#f97316", color2: "#eab308", rotation: 45 },
  "lava-radial": { shape: "square", colorType: "radial", color1: "#dc2626", color2: "#f97316", rotation: 0 },
  "emerald-clean": { shape: "extra-rounded", colorType: "solid", color1: "#10b981" },
  "classy-gold": { shape: "classy", colorType: "linear", color1: "#eab308", color2: "#78350f", rotation: 45 },
  "ocean-breeze": { shape: "rounded", colorType: "linear", color1: "#38bdf8", color2: "#1d4ed8", rotation: 135 },
  "forest-moss": { shape: "classy", colorType: "linear", color1: "#14532d", color2: "#84cc16", rotation: 45 },
  "purple-haze": { shape: "dots", colorType: "linear", color1: "#4f46e5", color2: "#ec4899", rotation: 45 },
  "sakura-mist": { shape: "rounded", colorType: "linear", color1: "#fbcfe8", color2: "#db2777", rotation: 45 },
  "silver-metal": { shape: "square", colorType: "linear", color1: "#cbd5e1", color2: "#475569", rotation: 45 },
  "velvet-luxury": { shape: "classy", colorType: "linear", color1: "#1e1b4b", color2: "#881337", rotation: 45 },
  "toxic-glow": { shape: "square", colorType: "linear", color1: "#22c55e", color2: "#15803d", rotation: 45 },
  "royal-bronze": { shape: "dots", colorType: "linear", color1: "#78350f", color2: "#fef3c7", rotation: 45 }
};

const CORNER_PRESETS = {
  "solid-square-white": {
    square: { shape: "square", colorType: "solid", color1: "#ffffff" },
    dot: { shape: "square", colorType: "solid", color1: "#ffffff" }
  },
  "solid-rounded-slate": {
    square: { shape: "rounded", colorType: "solid", color1: "#334155" },
    dot: { shape: "rounded", colorType: "solid", color1: "#334155" }
  },
  "sunset-circle": {
    square: { shape: "dot", colorType: "linear", color1: "#f97316", color2: "#eab308", rotation: 45 },
    dot: { shape: "dot", colorType: "linear", color1: "#f97316", color2: "#eab308", rotation: 45 }
  },
  "neon-ring": {
    square: { shape: "rounded", colorType: "linear", color1: "#06b6d4", color2: "#d946ef", rotation: 45 },
    dot: { shape: "dot", colorType: "linear", color1: "#06b6d4", color2: "#d946ef", rotation: 45 }
  },
  "gold-luxury": {
    square: { shape: "extra-rounded", colorType: "linear", color1: "#eab308", color2: "#78350f", rotation: 45 },
    dot: { shape: "rounded", colorType: "linear", color1: "#eab308", color2: "#78350f", rotation: 45 }
  },
  "emerald-shield": {
    square: { shape: "extra-rounded", colorType: "solid", color1: "#10b981" },
    dot: { shape: "rounded", colorType: "solid", color1: "#10b981" }
  },
  "ocean-ring": {
    square: { shape: "rounded", colorType: "linear", color1: "#38bdf8", color2: "#1d4ed8", rotation: 135 },
    dot: { shape: "dot", colorType: "linear", color1: "#38bdf8", color2: "#1d4ed8", rotation: 135 }
  },
  "forest-shield": {
    square: { shape: "extra-rounded", colorType: "linear", color1: "#14532d", color2: "#84cc16", rotation: 45 },
    dot: { shape: "rounded", colorType: "linear", color1: "#14532d", color2: "#84cc16", rotation: 45 }
  },
  "purple-ring": {
    square: { shape: "dot", colorType: "linear", color1: "#4f46e5", color2: "#ec4899", rotation: 45 },
    dot: { shape: "dot", colorType: "linear", color1: "#4f46e5", color2: "#ec4899", rotation: 45 }
  },
  "bronze-ring": {
    square: { shape: "rounded", colorType: "linear", color1: "#78350f", color2: "#fef3c7", rotation: 45 },
    dot: { shape: "dot", colorType: "linear", color1: "#78350f", color2: "#fef3c7", rotation: 45 }
  },
  "silver-luxury": {
    square: { shape: "rounded", colorType: "linear", color1: "#cbd5e1", color2: "#475569", rotation: 45 },
    dot: { shape: "rounded", colorType: "linear", color1: "#cbd5e1", color2: "#475569", rotation: 45 }
  },
  "velvet-royal": {
    square: { shape: "extra-rounded", colorType: "linear", color1: "#1e1b4b", color2: "#881337", rotation: 45 },
    dot: { shape: "rounded", colorType: "linear", color1: "#1e1b4b", color2: "#881337", rotation: 45 }
  },
  "lava-ring": {
    square: { shape: "square", colorType: "radial", color1: "#dc2626", color2: "#f97316", rotation: 0 },
    dot: { shape: "square", colorType: "radial", color1: "#dc2626", color2: "#f97316", rotation: 0 }
  },
  "toxic-poison": {
    square: { shape: "square", colorType: "linear", color1: "#22c55e", color2: "#15803d", rotation: 45 },
    dot: { shape: "square", colorType: "linear", color1: "#22c55e", color2: "#15803d", rotation: 45 }
  },
  "rainbow-ring": {
    square: { shape: "rounded", colorType: "linear", color1: "#ec4899", color2: "#facc15", rotation: 45 },
    dot: { shape: "dot", colorType: "linear", color1: "#ec4899", color2: "#facc15", rotation: 45 }
  }
};

let totalGenerated = localStorage.getItem("generated") || 0;
let totalDownloads = localStorage.getItem("downloads") || 0;

const qrContainer = document.getElementById("qrContainer");
const tabs = document.querySelectorAll(".tab");
const contents = document.querySelectorAll(".tab-content");

// TAB SWITCH IN GENERATOR
tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    contents.forEach(c => c.classList.remove("active"));
    tab.classList.add("active");
    
    const targetContent = document.getElementById(tab.dataset.tab);
    if (targetContent) {
      targetContent.classList.add("active");
    }
    livePreview();
  });
});

// LIVE PREVIEW DATA SYNC WITH INPUTS
const liveInputs = [
  "qrText", "wifiSSID", "wifiPassword", "contactName", "contactPhone", "contactEmail",
  "socialUsername", "qrColor", "qrCornerColor", "bgColor", "bgColor2", "qrBgColorType",
  "qrBgGradientAngle", "qrDotPreset", "qrDotShape", "qrDotColorType", "qrDotColor2",
  "qrDotGradientAngle", "qrCornerPreset", "qrCornerSquareShape", "qrCornerSquareColorType",
  "qrCornerSquareColor2", "qrCornerSquareGradientAngle", "qrCornerDotShape", "qrCornerDotColorType",
  "qrCornerDotColor1", "qrCornerDotColor2", "qrCornerDotGradientAngle", "qrSize", "qrMargin",
  "socialPlatform", "enablePosterMode", "posterTopText", "posterBottomText", "posterFont",
  "posterIcon", "posterTextColor", "posterFontSize", "posterBgType", "posterBgColor1",
  "posterBgColor2", "posterGradientAngle", "posterBorderColor", "posterBorderRadius",
  "posterGradientPreset", "posterBorderEffect", "qrBorderStyle", "qrBorderColor2",
  "qrBorderWidth", "qrBorderRadius", "qrBorderPadding", "qrBorderBgMatch", "qrBorderBgCustom"
];

liveInputs.forEach(id => {
  const element = document.getElementById(id);
  if (!element) return;
  element.addEventListener("input", livePreview);
  element.addEventListener("change", livePreview);
});

// BIND LOGO CLICKS
const logoOptions = document.querySelectorAll(".logo-option");
logoOptions.forEach(logo => {
  logo.addEventListener("click", () => {
    const isActive = logo.classList.contains("active");
    logoOptions.forEach(l => l.classList.remove("active"));
    if (isActive) {
      selectedLogo = "";
    } else {
      logo.classList.add("active");
      const filename = logo.dataset.logo.split('/').pop();
      selectedLogo = (typeof LOGO_DATA_URLS !== 'undefined' && LOGO_DATA_URLS[filename]) 
        ? LOGO_DATA_URLS[filename] 
        : logo.dataset.logo;
    }
    livePreview();
  });
});

function applyDotPresetValues() {
  const preset = document.getElementById("qrDotPreset").value;
  if (preset === "custom") return;
  const config = DOT_PRESETS[preset] || DOT_PRESETS["solid-white"];
  
  document.getElementById("qrDotShape").value = config.shape;
  document.getElementById("qrDotColorType").value = config.colorType;
  
  if (config.color1) {
    document.getElementById("qrColor").value = config.color1;
  }
  if (config.colorType !== "solid") {
    document.getElementById("qrDotColor2").value = config.color2 || "#8b5cf6";
    document.getElementById("qrDotGradientAngle").value = (config.rotation || 0) + "deg";
  }
}

function applyCornerPresetValues() {
  const preset = document.getElementById("qrCornerPreset").value;
  if (preset === "custom") return;
  if (preset === "match") {
    document.getElementById("qrCornerSquareShape").value = document.getElementById("qrDotShape").value === "dots" ? "dot" : (document.getElementById("qrDotShape").value === "square" ? "square" : "rounded");
    document.getElementById("qrCornerSquareColorType").value = document.getElementById("qrDotColorType").value;
    document.getElementById("qrCornerColor").value = document.getElementById("qrColor").value;
    document.getElementById("qrCornerSquareColor2").value = document.getElementById("qrDotColor2").value;
    document.getElementById("qrCornerSquareGradientAngle").value = document.getElementById("qrDotGradientAngle").value;
    
    document.getElementById("qrCornerDotShape").value = document.getElementById("qrDotShape").value === "dots" ? "dot" : (document.getElementById("qrDotShape").value === "square" ? "square" : "rounded");
    document.getElementById("qrCornerDotColorType").value = document.getElementById("qrDotColorType").value;
    document.getElementById("qrCornerDotColor1").value = document.getElementById("qrColor").value;
    document.getElementById("qrCornerDotColor2").value = document.getElementById("qrDotColor2").value;
    document.getElementById("qrCornerDotGradientAngle").value = document.getElementById("qrDotGradientAngle").value;
    return;
  }
  
  const config = CORNER_PRESETS[preset] || CORNER_PRESETS["solid-square-white"];
  
  document.getElementById("qrCornerSquareShape").value = config.square.shape;
  document.getElementById("qrCornerSquareColorType").value = config.square.colorType;
  if (config.square.color1) {
    document.getElementById("qrCornerColor").value = config.square.color1;
  }
  if (config.square.colorType !== "solid") {
    document.getElementById("qrCornerSquareColor2").value = config.square.color2 || "#8b5cf6";
    document.getElementById("qrCornerSquareGradientAngle").value = (config.square.rotation || 0) + "deg";
  }

  document.getElementById("qrCornerDotShape").value = config.dot.shape;
  document.getElementById("qrCornerDotColorType").value = config.dot.colorType;
  if (config.dot.color1) {
    document.getElementById("qrCornerDotColor1").value = config.dot.color1;
  }
  if (config.dot.colorType !== "solid") {
    document.getElementById("qrCornerDotColor2").value = config.dot.color2 || "#8b5cf6";
    document.getElementById("qrCornerDotGradientAngle").value = (config.dot.rotation || 0) + "deg";
  }
}

function updateCustomPanels() {
  // Dot color type
  const dotColorType = document.getElementById("qrDotColorType").value;
  document.getElementById("qrDotColor2Group").style.display = (dotColorType === "solid") ? "none" : "block";
  document.getElementById("qrDotAngleGroup").style.display = (dotColorType === "solid") ? "none" : "block";

  // Corner Outer color type
  const squareColorType = document.getElementById("qrCornerSquareColorType").value;
  document.getElementById("qrCornerSquareColor2Group").style.display = (squareColorType === "solid") ? "none" : "block";
  document.getElementById("qrCornerSquareAngleGroup").style.display = (squareColorType === "solid") ? "none" : "block";

  // Corner Inner color type
  const dotColorTypeCorner = document.getElementById("qrCornerDotColorType").value;
  document.getElementById("qrCornerDotColor2Group").style.display = (dotColorTypeCorner === "solid") ? "none" : "block";
  document.getElementById("qrCornerDotAngleGroup").style.display = (dotColorTypeCorner === "solid") ? "none" : "block";

  // Background color type
  const bgColorType = document.getElementById("qrBgColorType").value;
  document.getElementById("qrBgGradientGroup").style.display = (bgColorType === "solid") ? "none" : "grid";
}

// Automatically switch presets to custom when inputs are edited
const dotInputs = ["qrDotShape", "qrDotColorType", "qrColor", "qrDotColor2", "qrDotGradientAngle"];
dotInputs.forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("input", () => {
      document.getElementById("qrDotPreset").value = "custom";
    });
    el.addEventListener("change", () => {
      document.getElementById("qrDotPreset").value = "custom";
    });
  }
});

const cornerInputs = [
  "qrCornerSquareShape", "qrCornerSquareColorType", "qrCornerColor", "qrCornerSquareColor2", "qrCornerSquareGradientAngle",
  "qrCornerDotShape", "qrCornerDotColorType", "qrCornerDotColor1", "qrCornerDotColor2", "qrCornerDotGradientAngle"
];
cornerInputs.forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("input", () => {
      document.getElementById("qrCornerPreset").value = "custom";
    });
    el.addEventListener("change", () => {
      document.getElementById("qrCornerPreset").value = "custom";
    });
  }
});

// Bind preset change values
const dotPresetSelect = document.getElementById("qrDotPreset");
if (dotPresetSelect) {
  dotPresetSelect.addEventListener("change", applyDotPresetValues);
}
const cornerPresetSelect = document.getElementById("qrCornerPreset");
if (cornerPresetSelect) {
  cornerPresetSelect.addEventListener("change", applyCornerPresetValues);
}

function livePreview() {
  updateCustomPanels();
  const data = getQRData();
  if (!data) return;
  createQR(data);
  updatePosterStyle();
}

function updatePosterStyle() {
  const isPoster = document.getElementById("enablePosterMode").checked;
  const posterOptionsDiv = document.getElementById("posterOptions");
  const qrPoster = document.getElementById("qrPoster");
  const posterQrWrapper = document.getElementById("posterQrWrapper");
  
  if (isPoster) {
    posterOptionsDiv.style.display = "block";
    qrPoster.classList.add("poster-mode");
  } else {
    posterOptionsDiv.style.display = "none";
    qrPoster.classList.remove("poster-mode");
    qrPoster.style.background = "transparent";
    qrPoster.className = "qr-poster-container";
    qrPoster.style.border = "none";
    qrPoster.style.borderRadius = "0px";
    qrPoster.style.boxShadow = "none";
    document.getElementById("posterTopTextEl").style.display = "none";
    document.getElementById("posterBottomTextEl").style.display = "none";
  }
  
  const bgType = document.getElementById("posterBgType").value;
  const gradControls = document.getElementById("posterGradientControls");
  const presetGradControls = document.getElementById("posterGradientPresetsGroup");
  
  if (bgType === "gradient") {
    gradControls.style.display = "grid";
    presetGradControls.style.display = "none";
  } else if (bgType === "preset-gradient") {
    gradControls.style.display = "none";
    presetGradControls.style.display = "grid";
  } else {
    gradControls.style.display = "none";
    presetGradControls.style.display = "none";
  }
  
  if (isPoster) {
    const topText = document.getElementById("posterTopText").value.trim();
    const bottomText = document.getElementById("posterBottomText").value.trim();
    const font = document.getElementById("posterFont").value;
    const textColor = document.getElementById("posterTextColor").value;
    const fontSize = document.getElementById("posterFontSize").value;
    const icon = document.getElementById("posterIcon").value;
    const bg1 = document.getElementById("posterBgColor1").value;
    const bg2 = document.getElementById("posterBgColor2").value;
    const angle = document.getElementById("posterGradientAngle").value;
    const bColor = document.getElementById("posterBorderColor").value;
    const borderEffect = document.getElementById("posterBorderEffect").value;
    const bRadius = document.getElementById("posterBorderRadius").value;
    
    if (bgType === "gradient") {
      qrPoster.style.background = `linear-gradient(${angle}, ${bg1}, ${bg2})`;
    } else if (bgType === "preset-gradient") {
      const gradientPresets = {
        sunset: "linear-gradient(90deg, #f97316, #eab308)",
        midnight: "linear-gradient(135deg, #312e81, #020617)",
        emerald: "linear-gradient(90deg, #0d9488, #10b981)",
        candy: "linear-gradient(45deg, #f472b6, #38bdf8)",
        cyber: "linear-gradient(135deg, #000000, #d946ef)",
        lava: "linear-gradient(90deg, #dc2626, #f97316)",
        ocean: "linear-gradient(90deg, #38bdf8, #1d4ed8)",
        forest: "linear-gradient(135deg, #14532d, #84cc16)",
        peach: "linear-gradient(45deg, #ffedd5, #f43f5e)",
        purplehaze: "linear-gradient(135deg, #4f46e5, #ec4899)",
        sakura: "linear-gradient(90deg, #fbcfe8, #ffffff)",
        silver: "linear-gradient(90deg, #cbd5e1, #ffffff)",
        bronze: "linear-gradient(45deg, #78350f, #fef3c7)",
        slime: "linear-gradient(135deg, #000000, #22c55e)",
        velvet: "linear-gradient(135deg, #1e1b4b, #881337)"
      };
      const presetVal = document.getElementById("posterGradientPreset").value;
      qrPoster.style.background = gradientPresets[presetVal] || "#0f172a";
    } else {
      qrPoster.style.background = bg1;
    }
    
    qrPoster.className = "qr-poster-container poster-mode";
    qrPoster.style.setProperty("--poster-border-color", bColor);
    qrPoster.classList.add(`effect-${borderEffect}`);
    qrPoster.style.borderRadius = bRadius;
    qrPoster.style.fontFamily = font;
    
    const topEl = document.getElementById("posterTopTextEl");
    if (topText) {
      topEl.style.display = "flex";
      topEl.querySelector(".poster-text-inner").innerText = topText;
      topEl.style.color = textColor;
      topEl.style.fontSize = fontSize;
      topEl.querySelector(".poster-text-icon").innerHTML = getIconSVG(icon, textColor);
    } else {
      topEl.style.display = "none";
    }
    
    const bottomEl = document.getElementById("posterBottomTextEl");
    if (bottomText) {
      bottomEl.style.display = "flex";
      bottomEl.querySelector(".poster-text-inner").innerText = bottomText;
      bottomEl.style.color = textColor;
      bottomEl.style.fontSize = fontSize;
      bottomEl.querySelector(".poster-text-icon").innerHTML = getIconSVG(icon, textColor);
    } else {
      bottomEl.style.display = "none";
    }
  }
  
  const borderStyle = document.getElementById("qrBorderStyle").value;
  const borderColor = document.getElementById("qrBorderColor2").value;
  const borderWidth = document.getElementById("qrBorderWidth").value;
  const borderRadius = document.getElementById("qrBorderRadius").value;
  const borderPadding = document.getElementById("qrBorderPadding").value;
  const borderBgMatch = document.getElementById("qrBorderBgMatch").value;
  
  document.getElementById("qrBorderWidthVal").innerText = `${borderWidth}px`;
  document.getElementById("qrBorderRadiusVal").innerText = `${borderRadius}px`;
  document.getElementById("qrBorderPaddingVal").innerText = `${borderPadding}px`;
  
  const customBgInput = document.getElementById("qrBorderBgCustom");
  if (borderBgMatch === "custom") {
    customBgInput.style.display = "block";
  } else {
    customBgInput.style.display = "none";
  }
  
  if (borderStyle !== "none" && parseInt(borderWidth) > 0) {
    posterQrWrapper.style.border = `${borderWidth}px ${borderStyle} ${borderColor}`;
    posterQrWrapper.style.borderRadius = `${borderRadius}px`;
    posterQrWrapper.style.padding = `${borderPadding}px`;
    
    if (borderBgMatch === "match") {
      posterQrWrapper.style.backgroundColor = document.getElementById("bgColor").value;
    } else if (borderBgMatch === "poster" && isPoster) {
      posterQrWrapper.style.backgroundColor = "transparent";
    } else if (borderBgMatch === "custom") {
      posterQrWrapper.style.backgroundColor = customBgInput.value;
    } else {
      posterQrWrapper.style.backgroundColor = "var(--card)";
    }
  } else {
    posterQrWrapper.style.border = "none";
    posterQrWrapper.style.padding = "0";
    posterQrWrapper.style.backgroundColor = "transparent";
  }
}

function getIconSVG(icon, color) {
  if (icon === "none") return "";
  const svgs = {
    instagram: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>`,
    wifi: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"></path><path d="M1.42 9a16 16 0 0 1 21.16 0"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>`,
    phone: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></svg>`,
    globe: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
    heart: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`,
    star: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
    facebook: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>`,
    youtube: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon></svg>`,
    github: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>`,
    linkedin: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>`,
    twitter: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"></path></svg>`,
    whatsapp: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
    location: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`,
    email: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`,
    cart: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>`,
    gift: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path></svg>`
  };
  return svgs[icon] || "";
}

function applyPreset(preset) {
  const fields = {
    minimal: {
      enablePosterMode: true,
      posterTopText: "SCAN ME",
      posterBottomText: "",
      posterFont: "Inter",
      posterIcon: "none",
      posterTextColor: "#ffffff",
      posterFontSize: "20px",
      posterBgType: "solid",
      posterBgColor1: "#0f172a",
      posterBorderEffect: "solid-thin",
      posterBorderColor: "#334155",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#334155",
      qrBorderWidth: "2",
      qrBorderRadius: "16",
      qrBorderPadding: "16",
      qrBorderBgMatch: "match"
    },
    instagram: {
      enablePosterMode: true,
      posterTopText: "INSTAGRAM",
      posterBottomText: "SCAN TO FOLLOW",
      posterFont: "Montserrat",
      posterIcon: "instagram",
      posterTextColor: "#ffffff",
      posterFontSize: "20px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "candy",
      posterBorderEffect: "glass",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "4",
      qrBorderRadius: "20",
      qrBorderPadding: "20",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#ffffff"
    },
    wifi: {
      enablePosterMode: true,
      posterTopText: "FREE WIFI",
      posterBottomText: "SCAN TO CONNECT",
      posterFont: "Outfit",
      posterIcon: "wifi",
      posterTextColor: "#ffffff",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "emerald",
      posterBorderEffect: "none",
      posterBorderColor: "#8b5cf6",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "3",
      qrBorderRadius: "16",
      qrBorderPadding: "15",
      qrBorderBgMatch: "match"
    },
    retro: {
      enablePosterMode: true,
      posterTopText: "ATTENTION",
      posterBottomText: "SCAN QR CODE",
      posterFont: "'Permanent Marker'",
      posterIcon: "none",
      posterTextColor: "#111827",
      posterFontSize: "28px",
      posterBgType: "solid",
      posterBgColor1: "#fdf6e2",
      posterBorderEffect: "solid-thick",
      posterBorderColor: "#111827",
      posterBorderRadius: "0px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#111827",
      qrBorderWidth: "8",
      qrBorderRadius: "0",
      qrBorderPadding: "15",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#fdf6e2"
    },
    premium: {
      enablePosterMode: true,
      posterTopText: "WELCOME",
      posterBottomText: "VIP ACCESS",
      posterFont: "Cinzel",
      posterIcon: "heart",
      posterTextColor: "#facc15",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "velvet",
      posterBorderEffect: "double",
      posterBorderColor: "#facc15",
      posterBorderRadius: "16px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#facc15",
      qrBorderWidth: "3",
      qrBorderRadius: "12",
      qrBorderPadding: "16",
      qrBorderBgMatch: "match"
    },
    cyberpunk: {
      enablePosterMode: true,
      posterTopText: "SYSTEM ONLINE",
      posterBottomText: "SCAN INTERFACE",
      posterFont: "Righteous",
      posterIcon: "star",
      posterTextColor: "#00ffff",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "cyber",
      posterBorderEffect: "neon",
      posterBorderColor: "#00ffff",
      posterBorderRadius: "16px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#00ffff",
      qrBorderWidth: "3",
      qrBorderRadius: "8",
      qrBorderPadding: "12",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#000000"
    },
    whatsapp: {
      enablePosterMode: true,
      posterTopText: "WHATSAPP",
      posterBottomText: "CHAT WITH US",
      posterFont: "Montserrat",
      posterIcon: "whatsapp",
      posterTextColor: "#ffffff",
      posterFontSize: "20px",
      posterBgType: "solid",
      posterBgColor1: "#25d366",
      posterBorderEffect: "none",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "3",
      qrBorderRadius: "20",
      qrBorderPadding: "18",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#25d366"
    },
    linkedin: {
      enablePosterMode: true,
      posterTopText: "LINKEDIN",
      posterBottomText: "CONNECT / NETWORK",
      posterFont: "Inter",
      posterIcon: "linkedin",
      posterTextColor: "#ffffff",
      posterFontSize: "20px",
      posterBgType: "solid",
      posterBgColor1: "#0a66c2",
      posterBorderEffect: "none",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "16px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "2",
      qrBorderRadius: "10",
      qrBorderPadding: "15",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#0a66c2"
    },
    youtube: {
      enablePosterMode: true,
      posterTopText: "YOUTUBE CHANNEL",
      posterBottomText: "SUBSCRIBE NOW",
      posterFont: "'Bebas Neue'",
      posterIcon: "youtube",
      posterTextColor: "#ffffff",
      posterFontSize: "28px",
      posterBgType: "solid",
      posterBgColor1: "#ff0000",
      posterBorderEffect: "none",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "4",
      qrBorderRadius: "20",
      qrBorderPadding: "15",
      qrBorderBgMatch: "match"
    },
    github: {
      enablePosterMode: true,
      posterTopText: "GITHUB",
      posterBottomText: "FORK REPOSITORY",
      posterFont: "'Fira Code'",
      posterIcon: "github",
      posterTextColor: "#e2e8f0",
      posterFontSize: "20px",
      posterBgType: "solid",
      posterBgColor1: "#1e293b",
      posterBorderEffect: "solid-thin",
      posterBorderColor: "#475569",
      posterBorderRadius: "16px",
      qrBorderStyle: "dashed",
      qrBorderColor2: "#475569",
      qrBorderWidth: "2",
      qrBorderRadius: "8",
      qrBorderPadding: "15",
      qrBorderBgMatch: "match"
    },
    forest: {
      enablePosterMode: true,
      posterTopText: "ECO NATURE",
      posterBottomText: "GO GREEN",
      posterFont: "'Dancing Script'",
      posterIcon: "heart",
      posterTextColor: "#ffffff",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "forest",
      posterBorderEffect: "corners",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "32px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "2",
      qrBorderRadius: "30",
      qrBorderPadding: "15",
      qrBorderBgMatch: "match"
    },
    sweetcafe: {
      enablePosterMode: true,
      posterTopText: "SWEET CAFE",
      posterBottomText: "JOIN ME FOR A CUP",
      posterFont: "Pacifico",
      posterIcon: "star",
      posterTextColor: "#ffffff",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "peach",
      posterBorderEffect: "dotted",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "3",
      qrBorderRadius: "20",
      qrBorderPadding: "15",
      qrBorderBgMatch: "match"
    },
    midnight: {
      enablePosterMode: true,
      posterTopText: "MIDNIGHT STAR",
      posterBottomText: "SCAN AFTER DARK",
      posterFont: "Georgia",
      posterIcon: "star",
      posterTextColor: "#f1f5f9",
      posterFontSize: "20px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "midnight",
      posterBorderEffect: "ridge",
      posterBorderColor: "#f1f5f9",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#f1f5f9",
      qrBorderWidth: "3",
      qrBorderRadius: "15",
      qrBorderPadding: "16",
      qrBorderBgMatch: "match"
    },
    modernlight: {
      enablePosterMode: true,
      posterTopText: "WELCOME",
      posterBottomText: "SCAN FOR INFO",
      posterFont: "Inter",
      posterIcon: "globe",
      posterTextColor: "#0f172a",
      posterFontSize: "20px",
      posterBgType: "solid",
      posterBgColor1: "#f8fafc",
      posterBorderEffect: "glass",
      posterBorderColor: "#cbd5e1",
      posterBorderRadius: "24px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#e2e8f0",
      qrBorderWidth: "2",
      qrBorderRadius: "20",
      qrBorderPadding: "15",
      qrBorderBgMatch: "custom",
      qrBorderBgCustom: "#f8fafc"
    },
    crimson: {
      enablePosterMode: true,
      posterTopText: "CRIMSON BOLD",
      posterBottomText: "SCAN THIS NOW",
      posterFont: "'Abril Fatface'",
      posterIcon: "gift",
      posterTextColor: "#ffffff",
      posterFontSize: "28px",
      posterBgType: "solid",
      posterBgColor1: "#991b1b",
      posterBorderEffect: "solid-thick",
      posterBorderColor: "#ffffff",
      posterBorderRadius: "16px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#ffffff",
      qrBorderWidth: "4",
      qrBorderRadius: "12",
      qrBorderPadding: "18",
      qrBorderBgMatch: "match"
    },
    royalgold: {
      enablePosterMode: true,
      posterTopText: "ROYAL GOLD",
      posterBottomText: "LUXURY BADGE",
      posterFont: "Cinzel",
      posterIcon: "star",
      posterTextColor: "#facc15",
      posterFontSize: "24px",
      posterBgType: "preset-gradient",
      posterGradientPreset: "velvet",
      posterBorderEffect: "gold",
      posterBorderColor: "#facc15",
      posterBorderRadius: "16px",
      qrBorderStyle: "solid",
      qrBorderColor2: "#facc15",
      qrBorderWidth: "3",
      qrBorderRadius: "12",
      qrBorderPadding: "16",
      qrBorderBgMatch: "match"
    }
  };
  
  const customPresets = JSON.parse(localStorage.getItem("user_custom_presets") || "{}");
  Object.assign(fields, customPresets);
  
  const presetConfig = fields[preset];
  if (!presetConfig) return;
  
  document.getElementById("enablePosterMode").checked = presetConfig.enablePosterMode || false;
  
  Object.keys(presetConfig).forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      if (el.type === "checkbox") {
        el.checked = presetConfig[id];
      } else {
        el.value = presetConfig[id];
      }
    }
  });
  
  livePreview();
}

document.querySelectorAll(".preset-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".preset-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    applyPreset(btn.dataset.preset);
  });
});

function getQRData() {
  const activeTab = document.querySelector(".tab.active").dataset.tab;
  
  if (activeTab === "text") {
    return document.getElementById("qrText").value.trim();
  }
  if (activeTab === "wifi") {
    const ssid = document.getElementById("wifiSSID").value;
    const pass = document.getElementById("wifiPassword").value;
    return `WIFI:T:WPA;S:${ssid};P:${pass};;`;
  }
  if (activeTab === "contact") {
    const name = document.getElementById("contactName").value;
    const phone = document.getElementById("contactPhone").value;
    const email = document.getElementById("contactEmail").value;
    return `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL:${phone}\nEMAIL:${email}\nEND:VCARD`;
  }
  if (activeTab === "social") {
    const base = document.getElementById("socialPlatform").value;
    const username = document.getElementById("socialUsername").value;
    return base + username;
  }
  if (activeTab === "file") {
    if (currentUploadedFile) {
      // Return file preview link
      return window.location.origin + window.location.pathname.replace('index.html', '') + 'file_viewer.html?id=' + currentUploadedFile.id;
    } else {
      return "https://pkqrgenerator.web.app/select-file-placeholder";
    }
  }
  return "";
}

function createQR(data) {
  qrContainer.innerHTML = "";

  // Read dot configs directly from inputs
  const dotShape = document.getElementById("qrDotShape").value;
  const dotColorType = document.getElementById("qrDotColorType").value;
  const dotColor1 = document.getElementById("qrColor").value;
  let dotColorOpts = {};

  if (dotColorType === "solid") {
    dotColorOpts = { color: dotColor1 };
  } else {
    const dotColor2 = document.getElementById("qrDotColor2").value;
    const dotAngleStr = document.getElementById("qrDotGradientAngle").value;
    const dotAngleDeg = parseFloat(dotAngleStr) || 0;
    const dotAngleRad = (dotAngleDeg * Math.PI) / 180;
    dotColorOpts = {
      gradient: {
        type: dotColorType,
        rotation: dotAngleRad,
        colorStops: [
          { offset: 0, color: dotColor1 },
          { offset: 1, color: dotColor2 }
        ]
      }
    };
  }

  // Read outer square configs directly from inputs
  const squareShape = document.getElementById("qrCornerSquareShape").value;
  const squareColorType = document.getElementById("qrCornerSquareColorType").value;
  const squareColor1 = document.getElementById("qrCornerColor").value;
  let squareColorOpts = {};

  if (squareColorType === "solid") {
    squareColorOpts = { color: squareColor1 };
  } else {
    const squareColor2 = document.getElementById("qrCornerSquareColor2").value;
    const squareAngleStr = document.getElementById("qrCornerSquareGradientAngle").value;
    const squareAngleDeg = parseFloat(squareAngleStr) || 0;
    const squareAngleRad = (squareAngleDeg * Math.PI) / 180;
    squareColorOpts = {
      gradient: {
        type: squareColorType,
        rotation: squareAngleRad,
        colorStops: [
          { offset: 0, color: squareColor1 },
          { offset: 1, color: squareColor2 }
        ]
      }
    };
  }

  // Read inner dot configs directly from inputs
  const cornerDotShape = document.getElementById("qrCornerDotShape").value;
  const cornerDotColorType = document.getElementById("qrCornerDotColorType").value;
  const cornerDotColor1 = document.getElementById("qrCornerDotColor1").value;
  let cornerDotColorOpts = {};

  if (cornerDotColorType === "solid") {
    cornerDotColorOpts = { color: cornerDotColor1 };
  } else {
    const cornerDotColor2 = document.getElementById("qrCornerDotColor2").value;
    const cornerDotAngleStr = document.getElementById("qrCornerDotGradientAngle").value;
    const cornerDotAngleDeg = parseFloat(cornerDotAngleStr) || 0;
    const cornerDotAngleRad = (cornerDotAngleDeg * Math.PI) / 180;
    cornerDotColorOpts = {
      gradient: {
        type: cornerDotColorType,
        rotation: cornerDotAngleRad,
        colorStops: [
          { offset: 0, color: cornerDotColor1 },
          { offset: 1, color: cornerDotColor2 }
        ]
      }
    };
  }

  // Read background configs directly from inputs (supporting gradients!)
  const bgColorType = document.getElementById("qrBgColorType").value;
  const bgColor1 = document.getElementById("bgColor").value;
  let bgOpts = {};

  if (bgColorType === "solid") {
    bgOpts = { color: bgColor1 };
  } else {
    const bgColor2 = document.getElementById("bgColor2").value;
    const bgAngleStr = document.getElementById("qrBgGradientAngle").value;
    const bgAngleDeg = parseFloat(bgAngleStr) || 0;
    const bgAngleRad = (bgAngleDeg * Math.PI) / 180;
    bgOpts = {
      color: bgColor1,
      gradient: {
        type: bgColorType,
        rotation: bgAngleRad,
        colorStops: [
          { offset: 0, color: bgColor1 },
          { offset: 1, color: bgColor2 }
        ]
      }
    };
  }

  let imageOpts = {
    margin: 8,
    imageSize: 0.2
  };
  if (selectedLogo && selectedLogo.startsWith("http")) {
    imageOpts.crossOrigin = "anonymous";
  }

  let qrCodeOptions = {
    width: parseInt(document.getElementById("qrSize").value),
    height: parseInt(document.getElementById("qrSize").value),
    data: data,
    margin: parseInt(document.getElementById("qrMargin").value),
    dotsOptions: Object.assign({
      type: dotShape
    }, dotColorOpts),
    backgroundOptions: bgOpts,
    cornersSquareOptions: Object.assign({
      type: squareShape
    }, squareColorOpts),
    cornersDotOptions: Object.assign({
      type: cornerDotShape
    }, cornerDotColorOpts),
    imageOptions: imageOpts
  };

  if (selectedLogo) {
    qrCodeOptions.image = selectedLogo;
  }

  qrCode = new QRCodeStyling(qrCodeOptions);
  qrCode.append(qrContainer);
}

// ==========================================================================
// SPA ROUTER IMPLEMENTATION
// ==========================================================================

const views = document.querySelectorAll(".page-view");
const navLinks = document.querySelectorAll(".nav-link");

function handleRoute() {
  const hash = window.location.hash || "#/";
  let viewName = "generator"; 

  if (hash.startsWith("#/features")) {
    viewName = "features";
    loadFeaturesPage();
  } else if (hash.startsWith("#/scanner")) {
    viewName = "scanner";
  } else if (hash.startsWith("#/dashboard")) {
    viewName = "dashboard";
    loadDashboard(); 
  } else if (hash.startsWith("#/compare")) {
    viewName = "compare";
    initComparePage();
  } else if (hash.startsWith("#/pricing")) {
    viewName = "pricing";
  } else if (hash.startsWith("#/support")) {
    viewName = "support";
  } else if (hash.startsWith("#/admin")) {
    if (currentUser && currentUser.email === "officialpratikmaurya@gmail.com") {
      viewName = "admin";
      loadAdminPanel();
    } else {
      window.location.hash = "#/";
      return;
    }
  }

  views.forEach(v => v.classList.remove("active"));
  const activeView = document.getElementById("view-" + viewName);
  if (activeView) activeView.classList.add("active");

  navLinks.forEach(link => {
    link.classList.remove("active");
    if (link.dataset.view === viewName) {
      link.classList.add("active");
    }
  });

  // Stop scanner feed if navigating away
  if (viewName !== "scanner") {
    stopPageScanner();
  }
}

window.addEventListener("hashchange", handleRoute);
window.addEventListener("DOMContentLoaded", () => {
  applyDotPresetValues();
  applyCornerPresetValues();
  handleRoute();
  setupFileUploader();
  setupThemeToggler();
  setupCheckoutModal();
  setupSupportAccordion();
  setupChatbot();
  setupLanguageSwitcher();
  setupAuthModal();
  initFirebaseLink();
  setupGeneratorActions();
  loadCustomPresetButtons();
  livePreview();
});

// ==========================================================================
// FILE UPLOAD TAB CONTROLLER
// ==========================================================================

function setupFileUploader() {
  const fileInput = document.getElementById("fileInput");
  const fileBrowseBtn = document.getElementById("fileBrowseBtn");
  const fileUploadZone = document.getElementById("fileUploadZone");
  const fileDetailsCard = document.getElementById("fileDetailsCard");
  const fileDetailName = document.getElementById("fileDetailName");
  const fileDetailSize = document.getElementById("fileDetailSize");
  const fileTypeBadge = document.getElementById("fileTypeBadge");
  const fileDeleteBtn = document.getElementById("fileDeleteBtn");

  if (!fileBrowseBtn) return;

  fileBrowseBtn.addEventListener("click", () => fileInput.click());
  fileUploadZone.addEventListener("click", (e) => {
    if (e.target !== fileBrowseBtn) fileInput.click();
  });

  fileInput.addEventListener("change", handleFileSelect);

  fileUploadZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    fileUploadZone.classList.add("dragover");
  });
  fileUploadZone.addEventListener("dragleave", () => {
    fileUploadZone.classList.remove("dragover");
  });
  fileUploadZone.addEventListener("drop", (e) => {
    e.preventDefault();
    fileUploadZone.classList.remove("dragover");
    if (e.dataTransfer.files.length) {
      fileInput.files = e.dataTransfer.files;
      handleFileSelect();
    }
  });

  function handleFileSelect() {
    const file = fileInput.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast("File size exceeds the 5MB platform limit.", "error");
      return;
    }

    const progressContainer = document.getElementById("fileProgressContainer");
    const progressBar = document.getElementById("fileProgressBar");
    progressContainer.style.display = "block";
    progressBar.style.width = "0%";
    
    let pct = 0;
    const interval = setInterval(() => {
      pct += 10;
      progressBar.style.width = pct + "%";
      if (pct >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          progressContainer.style.display = "none";
          
          const reader = new FileReader();
          reader.onload = async function(e) {
            const fileId = "file_" + Math.random().toString(36).substring(2, 11);
            currentUploadedFile = {
              id: fileId,
              name: file.name,
              type: file.type,
              size: file.size,
              data: e.target.result,
              createdAt: Date.now()
            };

            // Save to Firebase asynchronously
            const activeUserId = currentUser ? currentUser.uid : "guest";
            if (window.saveHostedFileInFirebase) {
              await window.saveHostedFileInFirebase(fileId, file.name, file.type, file.size, e.target.result, activeUserId);
            }
            
            // Save locally as fallback
            const localFiles = JSON.parse(localStorage.getItem("local_hosted_files") || "{}");
            localFiles[fileId] = currentUploadedFile;
            localStorage.setItem("local_hosted_files", JSON.stringify(localFiles));
            
            fileUploadZone.style.display = "none";
            fileDetailsCard.style.display = "block";
            fileDetailName.innerText = file.name;
            fileDetailSize.innerText = (file.size / 1024 / 1024).toFixed(2) + " MB";
            
            let badgeText = "FILE";
            if (file.type.startsWith("image/")) badgeText = "IMG";
            else if (file.type.startsWith("audio/")) badgeText = "AUDIO";
            else if (file.type === "application/pdf") badgeText = "PDF";
            fileTypeBadge.innerText = badgeText;
            
            livePreview();
          };
          reader.readAsDataURL(file);
        }, 150);
      }
    }, 40);
  }

  fileDeleteBtn.addEventListener("click", () => {
    currentUploadedFile = null;
    fileInput.value = "";
    fileUploadZone.style.display = "block";
    fileDetailsCard.style.display = "none";
    livePreview();
  });
}

// ==========================================================================
// GENERATOR SUBMIT (SAVE & EXPORT)
// ==========================================================================

document.getElementById("generateBtn").addEventListener("click", async () => {
  const data = getQRData();
  if (!data) {
    showToast("Please enter required data first.", "error");
    return;
  }

  const isDynamic = document.getElementById("enableDynamicQR").checked;
  let finalQRContent = data;
  let qrId = null;
  const activeUserId = currentUser ? currentUser.uid : "guest";

  if (isDynamic) {
    qrId = "qr_" + Math.random().toString(36).substring(2, 11);
    
    // Redirect endpoint
    finalQRContent = window.location.origin + window.location.pathname.replace('index.html', '') + 'redirect.html?id=' + qrId;
    
    const activeTab = document.querySelector(".tab.active").dataset.tab;
    let qrName = activeTab.charAt(0).toUpperCase() + activeTab.slice(1) + " Dynamic QR";
    if (activeTab === "text") qrName = document.getElementById("qrText").value.substring(0, 20) || "Dynamic Link";
    if (activeTab === "file" && currentUploadedFile) qrName = currentUploadedFile.name;

    const qrConfig = {
      qrColor: document.getElementById("qrColor").value,
      qrCornerColor: document.getElementById("qrCornerColor").value,
      bgColor: document.getElementById("bgColor").value,
      qrDotPreset: document.getElementById("qrDotPreset").value,
      selectedLogo: selectedLogo
    };

    // Save to Firebase
    let success = false;
    if (window.saveDynamicQRInFirebase) {
      success = await window.saveDynamicQRInFirebase(qrId, qrName, activeTab, data, qrConfig, activeUserId);
    }
    
    // Fallback save in LocalStorage
    const localQRs = JSON.parse(localStorage.getItem("local_dynamic_qrs") || "{}");
    localQRs[qrId] = {
      id: qrId,
      name: qrName,
      qrType: activeTab,
      targetUrl: data,
      config: qrConfig,
      scans: 0,
      userId: activeUserId,
      createdAt: Date.now()
    };
    localStorage.setItem("local_dynamic_qrs", JSON.stringify(localQRs));
  } else {
    // Save static QR history to firebase
    if (window.saveQRToFirebase) {
      window.saveQRToFirebase(data, activeUserId);
    }
  }

  createQR(finalQRContent);
  saveHistory(data);
  
  totalGenerated++;
  localStorage.setItem("generated", totalGenerated);
  updateStats();
  
  // Smooth scroll to preview section on mobile/tablet view
  if (window.innerWidth <= 768) {
    if (document.activeElement) {
      document.activeElement.blur();
    }
    const previewEl = document.querySelector(".preview");
    if (previewEl) {
      setTimeout(() => {
        previewEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }
  
  showToast(isDynamic ? "Dynamic QR Code Created! View stats in My QRs Dashboard." : "Static QR Code Created.", "success");
});

// Quick Generate button shortcut click trigger
const quickGenBtn = document.getElementById("quickGenerateBtn");
if (quickGenBtn) {
  quickGenBtn.addEventListener("click", () => {
    document.getElementById("generateBtn").click();
  });
}

// Sync main generated counters
function updateStats() {
  document.getElementById("totalGenerated").innerText = `Generated: ${totalGenerated}`;
  document.getElementById("downloads").innerText = `Downloads: ${totalDownloads}`;
}

// ==========================================================================
// FEATURE PAGES DIRECTORY CONTROLLER
// ==========================================================================

function loadFeaturesPage() {
  const grid = document.getElementById("articlesGrid");
  if (!grid) return;
  renderArticles(window.ARTICLES || []);
}

function renderArticles(list) {
  const grid = document.getElementById("articlesGrid");
  grid.innerHTML = "";

  if (list.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--secondary); padding: 40px;">No articles found matching search query.</div>`;
    return;
  }

  list.forEach(art => {
    const card = document.createElement("div");
    card.className = "article-card";
    card.dataset.id = art.id;
    
    card.innerHTML = `
      <span class="art-category">${art.category}</span>
      <div class="art-meta-header">
        <span class="art-views">👁️ ${art.views.toLocaleString()}</span>
        <div class="art-rating-box">⭐ <span>${art.rating.toFixed(1)}</span></div>
      </div>
      <h3>${art.title}</h3>
      <p>${art.summary}</p>
      <div class="art-footer-row">
        <span class="art-author">By ${art.author}</span>
        <span class="art-time">${art.readTime}</span>
      </div>
    `;

    card.addEventListener("click", () => openArticleReader(art));
    grid.appendChild(card);
  });
}

// Article modal elements
const artModal = document.getElementById("articleReaderModal");
const artCloseBtn = document.getElementById("articleModalCloseBtn");
const artCloseActionBtn = document.getElementById("modalCloseActionBtn");
const artApplyPresetBtn = document.getElementById("modalApplyPresetBtn");

function openArticleReader(art) {
  document.getElementById("modalArticleTitle").innerText = art.title;
  document.getElementById("modalArticleAuthor").innerText = `By ${art.author}`;
  document.getElementById("modalArticleDate").innerText = art.date;
  document.getElementById("modalArticleTime").innerText = art.readTime;
  document.getElementById("modalArticleViews").innerText = `👁️ ${art.views.toLocaleString()} views`;
  document.getElementById("modalArticleContent").innerHTML = art.content;
  
  // Save current preset configuration on apply button
  artApplyPresetBtn.onclick = () => {
    loadArticlePreset(art.preset);
    closeArticleModal();
  };

  artModal.classList.add("active");
}

function closeArticleModal() {
  artModal.classList.remove("active");
}

if (artCloseBtn) artCloseBtn.addEventListener("click", closeArticleModal);
if (artCloseActionBtn) artCloseActionBtn.addEventListener("click", closeArticleModal);

// Apply Preset button action
function loadArticlePreset(preset) {
  if (!preset) return;

  // 1. Swap active tab to text/URL
  tabs.forEach(t => t.classList.remove("active"));
  contents.forEach(c => c.classList.remove("active"));
  const textTab = document.querySelector('.tab[data-tab="text"]');
  textTab.classList.add("active");
  document.getElementById("text").classList.add("active");

  // 2. Set values
  document.getElementById("qrText").value = preset.qrText || "https://google.com";
  document.getElementById("qrColor").value = preset.qrColor;
  document.getElementById("qrCornerColor").value = preset.qrCornerColor;
  document.getElementById("bgColor").value = preset.bgColor;
  document.getElementById("qrDotPreset").value = preset.qrDotPreset;
  document.getElementById("qrCornerPreset").value = preset.qrCornerPreset;

  document.getElementById("enablePosterMode").checked = preset.enablePosterMode || false;
  if (preset.enablePosterMode) {
    document.getElementById("posterTopText").value = preset.posterTopText || "";
    let bottomTextVal = preset.posterBottomText || "";
    const savedOrg = localStorage.getItem("user_org");
    if (bottomTextVal === "Citizen Hospital" && savedOrg) {
      bottomTextVal = savedOrg;
    }
    document.getElementById("posterBottomText").value = bottomTextVal;
    document.getElementById("posterFont").value = preset.posterFont;
    document.getElementById("posterIcon").value = preset.posterIcon;
    document.getElementById("posterTextColor").value = preset.posterTextColor;
    document.getElementById("posterBgType").value = preset.posterBgType;
    document.getElementById("posterBgColor1").value = preset.posterBgColor1;
    document.getElementById("posterBorderEffect").value = preset.posterBorderEffect;
    document.getElementById("posterBorderColor").value = preset.posterBorderColor;
  }

  // 3. Set logo
  logoOptions.forEach(l => l.classList.remove("active"));
  if (preset.logo) {
    selectedLogo = preset.logo;
    const matchingLogo = document.querySelector(`.logo-option[data-logo="${preset.logo}"]`);
    if (matchingLogo) {
      matchingLogo.classList.add("active");
    }
  } else {
    selectedLogo = "";
  }

  // 4. Update preview and route home
  livePreview();
  window.location.hash = "#/";
  alert(`Preset loaded: "${preset.posterTopText || 'Custom Industry Style'}" styling is now active!`);
}

// SEARCH & CATEGORY FILTER BINDINGS
function loadFeaturesPage() {
  loadFeaturesPageElements();
}

function loadFeaturesPageElements() {
  const searchInput = document.getElementById("articleSearchInput");
  const categoryContainer = document.getElementById("articleCategories");
  if (!categoryContainer) return;

  renderArticles(window.ARTICLES || []);

  searchInput.addEventListener("input", filterArticlesList);

  categoryContainer.querySelectorAll(".filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      categoryContainer.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      filterArticlesList();
    });
  });

  function filterArticlesList() {
    const query = searchInput.value.toLowerCase().trim();
    const activeCategory = categoryContainer.querySelector(".filter-pill.active").dataset.category;

    const filtered = window.ARTICLES.filter(art => {
      const matchQuery = art.title.toLowerCase().includes(query) || art.summary.toLowerCase().includes(query);
      const matchCat = activeCategory === "all" || art.category === activeCategory || (activeCategory === "success" && art.category.includes("success"));
      return matchQuery && matchCat;
    });

    renderArticles(filtered);
  }
}

// ==========================================================================
// DETAILED SCANNER PAGE HANDLER
// ==========================================================================

let pageScanner = null;

async function startPageScanner() {
  const startBtn = document.getElementById("startCamBtn");
  const stopBtn = document.getElementById("stopCamBtn");
  const scannerEl = document.getElementById("pageReader");

  if (!scannerEl) return;

  try {
    pageScanner = new Html5Qrcode("pageReader");
    startBtn.style.display = "none";
    stopBtn.style.display = "block";

    const devices = await Html5Qrcode.getCameras();
    let backCameraId = null;

    if (devices && devices.length) {
      backCameraId = devices[0].id;
      devices.forEach(device => {
        const label = device.label.toLowerCase();
        if (label.includes("back") || label.includes("rear") || label.includes("environment")) {
          backCameraId = device.id;
        }
      });
    }

    if (backCameraId) {
      await pageScanner.start(
        backCameraId,
        { fps: 15, qrbox: 260, aspectRatio: 1.33 },
        (decodedText) => {
          displayPageScanResult(decodedText);
          stopPageScanner();
        }
      );
    } else {
      alert("No video camera hardware detected on device.");
      stopPageScanner();
    }
  } catch (err) {
    console.error("Camera startup failed:", err);
    stopPageScanner();
  }
}

function stopPageScanner() {
  const startBtn = document.getElementById("startCamBtn");
  const stopBtn = document.getElementById("stopCamBtn");
  
  if (startBtn) startBtn.style.display = "block";
  if (stopBtn) stopBtn.style.display = "none";

  if (pageScanner && pageScanner.isScanning) {
    pageScanner.stop().then(() => {
      pageScanner.clear();
      pageScanner = null;
    }).catch(err => console.warn(err));
  }
}

function displayPageScanResult(text) {
  const textEl = document.getElementById("pageScanResultText");
  const actionsEl = document.getElementById("scanResultActions");
  const copyBtn = document.getElementById("copyScanBtn");
  const visitBtn = document.getElementById("visitScanBtn");
  const timeLabel = document.getElementById("scanTimeLabel");

  timeLabel.innerText = new Date().toLocaleTimeString();
  textEl.innerText = text;
  actionsEl.style.display = "flex";

  copyBtn.onclick = () => {
    navigator.clipboard.writeText(text);
    alert("Scan text copied to clipboard!");
  };

  if (text.startsWith("http://") || text.startsWith("https://")) {
    visitBtn.style.display = "inline-flex";
    visitBtn.href = text;
  } else {
    visitBtn.style.display = "none";
  }
}

// Bind camera scanner triggers
const startCamBtn = document.getElementById("startCamBtn");
const stopCamBtn = document.getElementById("stopCamBtn");
if (startCamBtn) startCamBtn.addEventListener("click", startPageScanner);
if (stopCamBtn) stopCamBtn.addEventListener("click", stopPageScanner);

// DRAG AND DROP QR IMAGE SCANNER
const scanDropzone = document.getElementById("scanDropzone");
const scanFileInput = document.getElementById("scanFileInput");
if (scanDropzone) {
  scanDropzone.addEventListener("click", () => scanFileInput.click());
  scanDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    scanDropzone.classList.add("dragover");
  });
  scanDropzone.addEventListener("dragleave", () => {
    scanDropzone.classList.remove("dragover");
  });
  scanDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    scanDropzone.classList.remove("dragover");
    if (e.dataTransfer.files.length) {
      scanFileInput.files = e.dataTransfer.files;
      handleScanFileSelect();
    }
  });

  scanFileInput.addEventListener("change", handleScanFileSelect);
}

function handleScanFileSelect() {
  const file = scanFileInput.files[0];
  if (!file) return;

  const tempScanner = new Html5Qrcode("pageReader");
  document.getElementById("pageScanResultText").innerText = "Analyzing file QR metadata...";

  tempScanner.scanFile(file, true)
    .then(decodedText => {
      displayPageScanResult(decodedText);
    })
    .catch(err => {
      document.getElementById("pageScanResultText").innerText = "Error: Could not decode QR code. Ensure the uploaded image is crisp and not blurred.";
      document.getElementById("scanResultActions").style.display = "none";
    });
}

// ==========================================================================
// MY QRS DASHBOARD CONTROLLER & ANALYTICS CHARTS
// ==========================================================================

async function loadDashboard() {
  const grid = document.getElementById("qrsDashboardGrid");
  if (!grid) return;

  grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px;"><div class="spinner"></div><p style="margin-top:15px; color:var(--secondary);">Fetching workspace data...</p></div>`;

  let qrList = [];
  const activeUserId = currentUser ? currentUser.uid : "guest";

  // Try fetching from Firebase
  if (window.fetchUserQRsFromFirebase) {
    const list = await window.fetchUserQRsFromFirebase(activeUserId);
    if (list) qrList = list;
  }

  // Fallback / merge localstorage
  const localQRs = JSON.parse(localStorage.getItem("local_dynamic_qrs") || "{}");
  Object.values(localQRs).forEach(item => {
    if (item.userId === activeUserId) {
      if (!qrList.some(q => q.id === item.id)) {
        qrList.push(item);
      }
    }
  });

  // Sort by date
  qrList.sort((a,b) => new Date(b.createdAt?.seconds * 1000 || b.createdAt) - new Date(a.createdAt?.seconds * 1000 || a.createdAt));

  // Update counters
  document.getElementById("dashTotalCodes").innerText = qrList.length;
  const dynamicCount = qrList.reduce((acc, q) => acc + (q.scans || 0), 0);
  document.getElementById("dashDynamicScans").innerText = dynamicCount;

  // Filter listings
  renderDashboardListings(qrList, "all");

  // Handle category switchers
  const filterTabs = document.getElementById("dashTypeTabs");
  filterTabs.querySelectorAll(".dash-tab").forEach(tab => {
    tab.onclick = () => {
      filterTabs.querySelectorAll(".dash-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      renderDashboardListings(qrList, tab.dataset.filter);
    };
  });
}

function renderDashboardListings(list, filter) {
  const grid = document.getElementById("qrsDashboardGrid");
  grid.innerHTML = "";

  const filtered = list.filter(q => {
    if (filter === "all") return true;
    if (filter === "static") return q.id === undefined || !q.id.startsWith("qr_");
    if (filter === "dynamic") return q.id !== undefined && q.id.startsWith("qr_");
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--secondary); padding: 40px;">No codes found in this category. Make some dynamic ones!</div>`;
    return;
  }

  filtered.forEach(q => {
    const card = document.createElement("div");
    card.className = "qr-dash-card";
    const dateStr = new Date(q.createdAt?.seconds * 1000 || q.createdAt || Date.now()).toLocaleDateString();
    const isDynamic = q.id !== undefined && q.id.startsWith("qr_");

    card.innerHTML = `
      <div class="qr-dash-preview" id="preview-${q.id || 'static'}">
        <!-- Rendered preview -->
      </div>
      <h4>${q.name || "Static QR Link"}</h4>
      <div class="qr-meta-row">
        <span class="qr-badge-type ${isDynamic ? 'dynamic' : ''}">${isDynamic ? 'Dynamic' : 'Static'}</span>
        <span class="qr-date">${dateStr}</span>
      </div>
      <div class="qr-dash-target">${q.targetUrl || q.qr || "No target link"}</div>
      <div class="qr-dash-actions">
        ${isDynamic ? `
          <button class="qr-dash-btn primary-btn" onclick="openEditRedirectModal('${q.id}', '${q.targetUrl}')">Edit URL</button>
          <button class="qr-dash-btn" onclick="openAnalyticsModal('${q.id}', '${q.name}')">Analytics (${q.scans || 0})</button>
        ` : `
          <button class="qr-dash-btn" style="flex:1;" onclick="loadStaticIntoGenerator('${q.qr}')">Load Code</button>
        `}
      </div>
    `;

    grid.appendChild(card);

    // Render tiny canvas inside preview container
    setTimeout(() => {
      const container = document.getElementById(`preview-${q.id || 'static'}`);
      if (container) {
        let contentVal = q.qr || q.targetUrl;
        if (isDynamic) {
          contentVal = window.location.origin + window.location.pathname.replace('index.html', '') + 'redirect.html?id=' + q.id;
        }
        
        let miniOptions = {
          width: 130,
          height: 130,
          data: contentVal,
          margin: 4,
          dotsOptions: { type: q.config?.qrDotPreset ? (DOT_PRESETS[q.config.qrDotPreset]?.shape || "rounded") : "rounded", color: q.config?.qrColor || "#0f172a" },
          backgroundOptions: { color: "#ffffff" }
        };

        if (q.config?.selectedLogo) {
          miniOptions.image = q.config.selectedLogo;
          miniOptions.imageOptions = { margin: 2, imageSize: 0.2 };
        }

        const miniQR = new QRCodeStyling(miniOptions);
        miniQR.append(container);
      }
    }, 100);
  });
}

function loadStaticIntoGenerator(text) {
  tabs.forEach(t => t.classList.remove("active"));
  contents.forEach(c => c.classList.remove("active"));
  document.querySelector('.tab[data-tab="text"]').classList.add("active");
  document.getElementById("text").classList.add("active");
  document.getElementById("qrText").value = text;
  document.getElementById("enableDynamicQR").checked = false;
  livePreview();
  window.location.hash = "#/";
}

// REDIRECT MODAL LOGIC
const editModal = document.getElementById("editRedirectModal");
const editCloseBtn = document.getElementById("editModalCloseBtn");
const editCancelBtn = document.getElementById("editModalCancelBtn");
const editSaveBtn = document.getElementById("editModalSaveBtn");

window.openEditRedirectModal = function(id, currentUrl) {
  document.getElementById("editQrId").value = id;
  document.getElementById("editQrUrl").value = currentUrl;
  editModal.classList.add("active");
};

function closeEditModal() {
  editModal.classList.remove("active");
}

if (editCloseBtn) editCloseBtn.addEventListener("click", closeEditModal);
if (editCancelBtn) editCancelBtn.addEventListener("click", closeEditModal);

if (editSaveBtn) {
  editSaveBtn.onclick = async () => {
    const id = document.getElementById("editQrId").value;
    const newUrl = document.getElementById("editQrUrl").value.trim();

    if (!newUrl.startsWith("http://") && !newUrl.startsWith("https://")) {
      alert("Invalid URL. Must start with http:// or https://");
      return;
    }

    // 1. Update Firebase
    let firebaseSuccess = false;
    if (window.updateDynamicQRInFirebase) {
      firebaseSuccess = await window.updateDynamicQRInFirebase(id, newUrl);
    }

    // 2. Update LocalStorage fallback
    const localQRs = JSON.parse(localStorage.getItem("local_dynamic_qrs") || "{}");
    if (localQRs[id]) {
      localQRs[id].targetUrl = newUrl;
      localStorage.setItem("local_dynamic_qrs", JSON.stringify(localQRs));
    }

    closeEditModal();
    loadDashboard();
    alert("Redirect destination updated successfully!");
  };
}

// ==========================================================================
// CUSTOM SVG CHARTS RENDER ENGINE
// ==========================================================================

const analyticsModal = document.getElementById("analyticsModal");
const analyticsCloseBtn = document.getElementById("analyticsCloseBtn");
const analyticsCloseActionBtn = document.getElementById("analyticsCloseActionBtn");

window.openAnalyticsModal = async function(id, name) {
  document.getElementById("analyticsTitle").innerText = `Scan Analytics: ${name}`;
  analyticsModal.classList.add("active");

  const trackingLink = window.location.origin + window.location.pathname.replace('index.html', '') + 'redirect.html?id=' + id;
  const shortUrlEl = document.getElementById("aShortUrl");
  shortUrlEl.innerText = trackingLink;
  shortUrlEl.onclick = () => {
    navigator.clipboard.writeText(trackingLink);
    alert("Tracking link copied to clipboard!");
  };

  // Loading spinner
  document.getElementById("chartTimeline").innerHTML = `<div class="spinner"></div>`;
  document.getElementById("chartDevice").innerHTML = `<div class="spinner"></div>`;
  document.getElementById("chartOS").innerHTML = `<div class="spinner"></div>`;
  document.getElementById("chartCountry").innerHTML = `<div class="spinner"></div>`;

  let logs = [];

  // Try fetch from firebase
  if (window.fetchAnalyticsDataFromFirebase) {
    const list = await window.fetchAnalyticsDataFromFirebase(id);
    if (list) logs = list;
  }

  // Merge/fallback LocalStorage logs
  const localLogs = JSON.parse(localStorage.getItem("local_qr_analytics") || "[]");
  localLogs.forEach(log => {
    if (log.qrId === id) {
      // Avoid duplicates
      const logTime = new Date(log.timestamp).getTime();
      const duplicate = logs.some(l => new Date(l.timestamp).getTime() === logTime && l.device === log.device);
      if (!duplicate) {
        logs.push({
          ...log,
          timestamp: new Date(log.timestamp)
        });
      }
    }
  });

  document.getElementById("aTotalScans").innerText = logs.length;

  renderCharts(logs);
};

function closeAnalyticsModal() {
  analyticsModal.classList.remove("active");
}

if (analyticsCloseBtn) analyticsCloseBtn.addEventListener("click", closeAnalyticsModal);
if (analyticsCloseActionBtn) analyticsCloseActionBtn.addEventListener("click", closeAnalyticsModal);

function renderCharts(logs) {
  renderTimelineChart(logs);
  renderDeviceChart(logs);
  renderOSChart(logs);
  renderCountryChart(logs);
}

// 1. Timeline Line Chart SVG Renderer
function renderTimelineChart(logs) {
  const container = document.getElementById("chartTimeline");
  
  // Aggregate last 7 days
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Days.push({
      dateStr: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      rawDate: d,
      count: 0
    });
  }

  logs.forEach(log => {
    const logDate = new Date(log.timestamp);
    last7Days.forEach(day => {
      if (logDate.getDate() === day.rawDate.getDate() && logDate.getMonth() === day.rawDate.getMonth()) {
        day.count++;
      }
    });
  });

  const maxCount = Math.max(...last7Days.map(d => d.count), 5); // default grid height of 5
  
  // Generate points coordinates inside SVG grid (width 360, height 150)
  const width = 360;
  const height = 150;
  const paddingLeft = 30;
  const paddingRight = 10;
  const paddingTop = 20;
  const paddingBottom = 20;

  const chartW = width - paddingLeft - paddingRight;
  const chartH = height - paddingTop - paddingBottom;

  const pts = last7Days.map((day, idx) => {
    const x = paddingLeft + (idx * (chartW / 6));
    const y = paddingTop + chartH - ((day.count / maxCount) * chartH);
    return { x, y, ...day };
  });

  const polylinePoints = pts.map(p => `${p.x},${p.y}`).join(" ");

  // Create SVG string
  let svg = `
    <svg viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="lineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.3"></stop>
          <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.0"></stop>
        </linearGradient>
      </defs>
      
      <!-- Horizontal grid lines -->
      <line x1="${paddingLeft}" y1="${paddingTop}" x2="${width - paddingRight}" y2="${paddingTop}" stroke="var(--border)" stroke-dasharray="3" />
      <line x1="${paddingLeft}" y1="${paddingTop + (chartH/2)}" x2="${width - paddingRight}" y2="${paddingTop + (chartH/2)}" stroke="var(--border)" stroke-dasharray="3" />
      <line x1="${paddingLeft}" y1="${paddingTop + chartH}" x2="${width - paddingRight}" y2="${paddingTop + chartH}" stroke="var(--border)" />
      
      <!-- Grid Y-Labels -->
      <text x="${paddingLeft - 5}" y="${paddingTop + 4}" font-size="9" fill="var(--secondary)" text-anchor="end">${maxCount}</text>
      <text x="${paddingLeft - 5}" y="${paddingTop + (chartH/2) + 4}" font-size="9" fill="var(--secondary)" text-anchor="end">${Math.round(maxCount/2)}</text>
      <text x="${paddingLeft - 5}" y="${paddingTop + chartH + 4}" font-size="9" fill="var(--secondary)" text-anchor="end">0</text>

      <!-- Fill area under curve -->
      <polygon points="${paddingLeft},${paddingTop + chartH} ${polylinePoints} ${paddingLeft + chartW},${paddingTop + chartH}" fill="url(#lineGrad)" />

      <!-- Polyline path -->
      <polyline points="${polylinePoints}" fill="none" stroke="#8b5cf6" stroke-width="3" stroke-linecap="round" />
  `;

  // Draw points circles
  pts.forEach(p => {
    svg += `
      <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#8b5cf6" stroke="var(--card)" stroke-width="2">
        <title>Date: ${p.dateStr}\nScans: ${p.count}</title>
      </circle>
      <!-- Date Label -->
      <text x="${p.x}" y="${height - 2}" font-size="8.5" fill="var(--secondary)" text-anchor="middle">${p.dateStr}</text>
    `;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

// 2. Device Donut Chart SVG Renderer
function renderDeviceChart(logs) {
  const container = document.getElementById("chartDevice");
  
  const counts = { Mobile: 0, Tablet: 0, Desktop: 0 };
  logs.forEach(log => {
    if (counts[log.device] !== undefined) {
      counts[log.device]++;
    } else {
      counts.Desktop++; // fallback
    }
  });

  const total = logs.length || 1;
  const mobPct = Math.round((counts.Mobile / total) * 100);
  const tabPct = Math.round((counts.Tablet / total) * 100);
  const deskPct = Math.round((counts.Desktop / total) * 100);

  // SVG parameters (viewbox 300x180)
  // Donut uses dash-array offset on circle circumference: C = 2 * PI * r = 2 * 3.14 * 40 = 251.2
  const r = 40;
  const C = 251.2;

  let offset = 0;
  const segments = [
    { name: "Mobile", pct: mobPct, color: "#8b5cf6", count: counts.Mobile },
    { name: "Tablet", pct: tabPct, color: "#06b6d4", count: counts.Tablet },
    { name: "Desktop", pct: deskPct, color: "#e2e8f0", count: counts.Desktop }
  ];

  let svg = `
    <svg viewBox="0 0 300 180" style="display:flex;">
      <!-- Donut Circle Group -->
      <g transform="translate(90, 90)">
        <circle r="${r}" fill="none" stroke="var(--border)" stroke-width="14" />
  `;

  segments.forEach(seg => {
    if (seg.pct > 0) {
      const strokeDash = `${(seg.pct / 100) * C} ${C}`;
      svg += `
        <circle r="${r}" fill="none" stroke="${seg.color}" stroke-width="14" 
                stroke-dasharray="${strokeDash}" stroke-dashoffset="${-offset}"
                transform="rotate(-90)" stroke-linecap="round">
          <title>${seg.name}: ${seg.count} scans (${seg.pct}%)</title>
        </circle>
      `;
      offset += (seg.pct / 100) * C;
    }
  });

  // Inner text
  svg += `
        <text x="0" y="5" font-size="12" font-weight="700" fill="var(--text)" text-anchor="middle">${logs.length}</text>
        <text x="0" y="18" font-size="8.5" fill="var(--secondary)" text-anchor="middle">SCANS</text>
      </g>
      
      <!-- Legends -->
  `;

  segments.forEach((seg, idx) => {
    const y = 40 + (idx * 28);
    svg += `
      <g transform="translate(180, ${y})">
        <rect width="12" height="12" rx="3" fill="${seg.color}" />
        <text x="20" y="10" font-size="11" font-weight="600" fill="var(--text)">${seg.name}</text>
        <text x="110" y="10" font-size="11" font-weight="700" fill="var(--secondary)" text-anchor="end">${seg.pct}%</text>
      </g>
    `;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

// 3. Operating System Horizontal Bar Chart SVG Renderer
function renderOSChart(logs) {
  const container = document.getElementById("chartOS");
  
  const counts = { Windows: 0, macOS: 0, iOS: 0, Android: 0, Linux: 0, Other: 0 };
  logs.forEach(log => {
    if (counts[log.os] !== undefined) {
      counts[log.os]++;
    } else {
      counts.Other++;
    }
  });

  const osData = Object.entries(counts).sort((a,b) => b[1] - a[1]);
  const total = logs.length || 1;
  const maxVal = Math.max(...Object.values(counts), 1);

  // SVG parameters (viewbox 320x180)
  let svg = `<svg viewBox="0 0 320 180">`;

  osData.forEach((os, idx) => {
    const y = 15 + (idx * 27);
    const pct = Math.round((os[1] / total) * 100);
    const barW = Math.max((os[1] / maxVal) * 180, 5); // min 5px width if > 0

    svg += `
      <g>
        <!-- Label -->
        <text x="5" y="${y + 12}" font-size="10.5" font-weight="600" fill="var(--text)">${os[0]}</text>
        
        <!-- Track -->
        <rect x="75" y="${y}" width="180" height="12" rx="4" fill="var(--border)" />
        
        <!-- Value fill -->
        <rect x="75" y="${y}" width="${barW}" height="12" rx="4" fill="linear-gradient(90deg, #8b5cf6, #06b6d4)">
          <title>${os[1]} scans</title>
        </rect>
        
        <!-- Percent badge -->
        <text x="265" y="${y + 11}" font-size="10.5" font-weight="700" fill="var(--secondary)">${pct}%</text>
      </g>
    `;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

// 4. Geolocation Country Horizontal Bar Chart SVG Renderer
function renderCountryChart(logs) {
  const container = document.getElementById("chartCountry");
  
  const counts = {};
  logs.forEach(log => {
    const c = log.country || "Global";
    counts[c] = (counts[c] || 0) + 1;
  });

  // Sort and take top 5
  const countryData = Object.entries(counts)
    .sort((a,b) => b[1] - a[1])
    .slice(0, 5);

  const total = logs.length || 1;
  const maxVal = Math.max(...Object.values(counts), 1);

  let svg = `<svg viewBox="0 0 320 180">`;

  if (countryData.length === 0) {
    svg += `<text x="160" y="90" font-size="13" fill="var(--secondary)" text-anchor="middle">No geolocations scanned yet</text>`;
  } else {
    countryData.forEach((c, idx) => {
      const y = 20 + (idx * 30);
      const pct = Math.round((c[1] / total) * 100);
      const barW = Math.max((c[1] / maxVal) * 180, 5);

      svg += `
        <g>
          <!-- Label -->
          <text x="5" y="${y + 12}" font-size="11" font-weight="600" fill="var(--text)">${c[0]}</text>
          
          <!-- Track -->
          <rect x="85" y="${y}" width="170" height="13" rx="4" fill="var(--border)" />
          
          <!-- Value fill -->
          <rect x="85" y="${y}" width="${barW}" height="13" rx="4" fill="#06b6d4">
            <title>${c[1]} scans</title>
          </rect>
          
          <!-- Value text -->
          <text x="265" y="${y + 11}" font-size="11" font-weight="700" fill="var(--secondary)">${pct}%</text>
        </g>
      `;
    });
  }

  svg += `</svg>`;
  container.innerHTML = svg;
}

// ==========================================================================
// DYNAMIC REDIRECT COMPARE TAB INTERACTIVE SLIDER
// ==========================================================================

function initComparePage() {
  const container = document.getElementById("splitSliderContainer");
  const handle = document.getElementById("sliderHandle");
  const dynamicSide = document.getElementById("dynamicSidePanel");

  if (!container || !handle) return;

  // Render static & dynamic preview QRs
  const staticDiv = document.getElementById("compareStaticQr");
  const dynamicDiv = document.getElementById("compareDynamicQr");

  if (staticDiv && staticDiv.innerHTML === "") {
    new QRCodeStyling({
      width: 110,
      height: 110,
      data: "https://google.com/static-locked",
      dotsOptions: { type: "rounded", color: "#ef4444" },
      backgroundOptions: { color: "#ffffff" }
    }).append(staticDiv);
  }

  if (dynamicDiv && dynamicDiv.innerHTML === "") {
    new QRCodeStyling({
      width: 110,
      height: 110,
      data: "https://pkqr.co/page/redirect?id=xyz",
      dotsOptions: { type: "rounded", color: "#10b981" },
      backgroundOptions: { color: "#ffffff" }
    }).append(dynamicDiv);
  }

  // Handle slide movement
  let activeSlide = false;
  
  handle.addEventListener("mousedown", () => activeSlide = true);
  container.addEventListener("mouseup", () => activeSlide = false);
  container.addEventListener("mouseleave", () => activeSlide = false);
  
  container.addEventListener("mousemove", (e) => {
    if (!activeSlide) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = (x / rect.width) * 100;
    
    if (pct >= 5 && pct <= 95) {
      handle.style.left = pct + "%";
      // Dynamic side is positioned absolute right: 0;
      dynamicSide.style.width = (100 - pct) + "%";
    }
  });

  // Touch triggers
  handle.addEventListener("touchstart", () => activeSlide = true);
  container.addEventListener("touchend", () => activeSlide = false);
  container.addEventListener("touchmove", (e) => {
    if (!activeSlide) return;
    const rect = container.getBoundingClientRect();
    const x = e.touches[0].clientX - rect.left;
    const pct = (x / rect.width) * 100;
    if (pct >= 5 && pct <= 95) {
      handle.style.left = pct + "%";
      dynamicSide.style.width = (100 - pct) + "%";
    }
  });

  // Bind comparative controllers
  const controlButtons = document.querySelectorAll(".control-btn");
  controlButtons.forEach(btn => {
    btn.onclick = () => {
      controlButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      
      const newTarget = btn.dataset.target;
      const newTitle = btn.dataset.title;

      document.getElementById("compareBrowserBar").innerText = newTarget;
      document.getElementById("compareDeviceTitle").innerText = newTitle;
    };
  });
}

// ==========================================================================
// MOCK PRICING & PAYMENT CHECKOUT MODAL
// ==========================================================================

function setupCheckoutModal() {
  const modal = document.getElementById("checkoutModal");
  const closeBtn = document.getElementById("checkoutCloseBtn");
  const checkoutTriggers = document.querySelectorAll(".checkout-trigger-btn");
  const confirmPaymentBtn = document.getElementById("confirmPaymentBtn");
  const qrContainer = document.getElementById("checkoutQrContainer");

  if (!modal) return;

  checkoutTriggers.forEach(btn => {
    btn.addEventListener("click", () => {
      // Check login first
      if (!currentUser) {
        showToast("Please sign in or register to upgrade your account.", "warning");
        const headerLoginBtn = document.getElementById("headerLoginBtn");
        if (headerLoginBtn) {
          headerLoginBtn.click();
        }
        return;
      }

      const planName = btn.dataset.plan;
      const isAnnual = document.getElementById("billingCycleToggle").checked;
      const rawAmount = planName === "Starter Pro" ? (isAnnual ? 3999 : 499) : (isAnnual ? 15999 : 1999);
      const amountString = planName === "Starter Pro" ? (isAnnual ? "3,999" : "499") : (isAnnual ? "15,999" : "1,999");

      // Dynamic UPI ID based on Monthly / Annual cycle
      const upiId = isAnnual ? "officialpratikmaurya@okaxis" : "officialpratikmaurya@okhdfcbank";

      document.getElementById("checkoutPlanTitle").innerText = `Upgrade: ${planName}`;
      document.getElementById("checkoutPlanSummary").innerText = planName;
      document.getElementById("checkoutPlanPrice").innerText = `₹${amountString} / ${isAnnual ? 'yr' : 'mo'}`;
      document.getElementById("upiAmountText").innerText = `₹${amountString}.00`;
      document.getElementById("checkoutUpiId").innerText = upiId;

      // Clear previous QR code
      if (qrContainer) qrContainer.innerHTML = "";

      // Generate UPI QR Code dynamically
      const upiUri = `upi://pay?pa=${upiId}&pn=Pratik%20Maurya&am=${rawAmount}.00&cu=INR`;
      const checkoutQr = new QRCodeStyling({
        width: 240,
        height: 240,
        data: upiUri,
        dotsOptions: {
          color: "#000000",
          type: "rounded"
        },
        backgroundOptions: {
          color: "#ffffff"
        },
        image: "data:image/svg+xml;base64," + btoa(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
            <circle cx="20" cy="20" r="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
            <path d="M17 15 C17 12.5 19 10.5 21.5 10.5 C24 10.5 26 12.5 26 15 L26 21 C26 23.5 24 25.5 21.5 25.5" fill="none" stroke="#4285F4" stroke-width="3" stroke-linecap="round"/>
            <path d="M23 21 C23 23.5 21 25.5 18.5 25.5 C16 25.5 14 23.5 14 21 L14 15 C14 12.5 16 10.5 18.5 10.5" fill="none" stroke="#34A853" stroke-width="3" stroke-linecap="round"/>
            <path d="M18.5 10.5 C18.5 8 21 6 23.5 6 C26 6 28 8 28 10.5" fill="none" stroke="#EA4335" stroke-width="3" stroke-linecap="round"/>
            <path d="M21.5 25.5 C21.5 28 19 30 16.5 30 C14 30 12 28 12 25.5" fill="none" stroke="#FBBC05" stroke-width="3" stroke-linecap="round"/>
          </svg>
        `),
        imageOptions: {
          crossOrigin: "anonymous",
          margin: 4,
          imageSize: 0.22
        }
      });
      checkoutQr.append(qrContainer);

      modal.classList.add("active");
    });
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target === closeBtn) {
      modal.classList.remove("active");
    }
  });

  if (confirmPaymentBtn) {
    confirmPaymentBtn.addEventListener("click", async () => {
      const spinner = document.getElementById("paymentStatusSpinner");
      const spinnerTxt = document.getElementById("paymentStatusText");
      const planName = document.getElementById("checkoutPlanSummary").innerText;
      const isAnnual = document.getElementById("billingCycleToggle").checked;
      const rawAmount = planName === "Starter Pro" ? (isAnnual ? 3999 : 499) : (isAnnual ? 15999 : 1999);

      if (spinner) {
        spinner.style.display = "flex";
        spinnerTxt.innerText = "Submitting payment details...";
      }
      confirmPaymentBtn.innerText = "Submitting...";
      confirmPaymentBtn.disabled = true;

      // Simulate submission delay
      setTimeout(async () => {
        const userId = currentUser ? currentUser.uid : "guest";
        
        // Save in Firebase
        if (window.savePaymentToFirebase && currentUser) {
          await window.savePaymentToFirebase(userId, rawAmount, planName);
        }

        // Save in LocalStorage fallback
        const localPaymentsKey = `local_payments_${userId}`;
        const localPayments = JSON.parse(localStorage.getItem(localPaymentsKey) || "[]");
        localPayments.push({
          amount: rawAmount,
          planName: planName,
          createdAt: Date.now()
        });
        localStorage.setItem(localPaymentsKey, JSON.stringify(localPayments));

        // Alert user of manual approval warning (within 12h)
        showToast("Payment verification is pending for " + planName, "info");
        
        // Reset loader UI
        if (spinner) spinner.style.display = "none";
        confirmPaymentBtn.innerText = "Confirm Payment";
        confirmPaymentBtn.disabled = false;
        
        modal.classList.remove("active");

        // Refresh UI with payments
        if (currentUser) {
          handleAuthStateChange(currentUser);
        }
      }, 2000);
    });
  }
}

// billing toggle prices change
const billingToggle = document.getElementById("billingCycleToggle");
if (billingToggle) {
  billingToggle.addEventListener("change", () => {
    const isAnnual = billingToggle.checked;
    
    // Pro
    const proPrice = document.getElementById("proPriceVal");
    const proPeriod = document.getElementById("proPeriodVal");
    proPrice.innerText = isAnnual ? "333" : "499";
    proPeriod.innerText = isAnnual ? "/mo (billed ₹3,999)" : "/mo";

    // Business
    const bizPrice = document.getElementById("bizPriceVal");
    const bizPeriod = document.getElementById("bizPeriodVal");
    bizPrice.innerText = isAnnual ? "1333" : "1999";
    bizPeriod.innerText = isAnnual ? "/mo (billed ₹15,999)" : "/mo";
  });
}

// ==========================================================================
// FAQ ACCORDION LOGIC
// ==========================================================================

function setupSupportAccordion() {
  const faqQuestions = document.querySelectorAll(".faq-question");
  faqQuestions.forEach(q => {
    q.addEventListener("click", () => {
      const item = q.parentElement;
      const isActive = item.classList.contains("active");
      
      // Close all other items
      document.querySelectorAll(".faq-item").forEach(i => i.classList.remove("active"));
      
      if (!isActive) {
        item.classList.add("active");
      }
    });
  });
}

// ==========================================================================
// THEME SUN/MOON TOGGLER
// ==========================================================================

function setupThemeToggler() {
  const toggleBtn = document.getElementById("themeToggleBtn");
  if (!toggleBtn) return;

  const currentTheme = localStorage.getItem("theme") || "dark";
  if (currentTheme === "light") {
    document.body.classList.add("light");
  }

  toggleBtn.addEventListener("click", () => {
    document.body.classList.toggle("light");
    const theme = document.body.classList.contains("light") ? "light" : "dark";
    localStorage.setItem("theme", theme);
  });
}

// ==========================================================================
// FLOATING FAQ ASSISTANT CHATBOT
// ==========================================================================

const chatbotReplies = {
  "hello": "Hello! I am your QR assistant. How can I help you today?",
  "hi": "Hi there! What can I help you build with QR codes?",
  "dynamic": "Dynamic QR codes allow you to edit the destination URL at any time without changing the printed QR code! They also track scans count, device, OS, and location statistics.",
  "static": "Static QR codes encode the destination text directly in the pixels. Once generated, their content CANNOT be edited, and they do not support scan statistics. They are good for one-time links.",
  "price": "Our prices are: Basic Free ($0), Starter Pro ($9/mo or $72/yr), and Business Elite ($29/mo or $240/yr). You can checkout in the Pricing tab!",
  "free": "Yes! You can generate unlimited static QR codes for free. Dynamic codes are limited to 3 on the free plan.",
  "file": "To create a File QR, go to the Generator, click the 'File / PDF' tab, and drag in an image, MP3 audio, or PDF file. Scan redirects visitors to a premium viewer page.",
  "logo": "Yes! You can add branding to your QR codes in the customization panel under 'Brand Center' by clicking one of the platform icons, or saving custom settings.",
  "format": "We support downloading QR codes as high-resolution PNG images, clean vector SVGs (perfect for printing), or printing them directly from the web browser.",
  "scanner": "You can scan codes in the 'QR Scanner' tab, which supports both device camera feeds and file uploads.",
  "help": "I can answer questions about: Dynamic QRs, Static QRs, Pricing, File Hosting, Logos, download formats, and scanner options. Ask away!"
};

function setupChatbot() {
  const container = document.getElementById("chatbotContainer");
  const toggleBtn = document.getElementById("chatbotToggleBtn");
  const closeBtn = document.getElementById("chatbotCloseBtn");
  const panel = document.getElementById("chatbotPanel");
  const form = document.getElementById("chatbotInputForm");
  const input = document.getElementById("chatbotInput");
  const messages = document.getElementById("chatbotMessages");

  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    panel.style.display = panel.style.display === "none" ? "flex" : "none";
  });

  closeBtn.addEventListener("click", () => {
    panel.style.display = "none";
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = input.value.trim().toLowerCase();
    if (!query) return;

    // Render User message
    const userMsg = document.createElement("div");
    userMsg.className = "msg user";
    userMsg.innerText = input.value;
    messages.appendChild(userMsg);
    input.value = "";
    
    // Scroll
    messages.scrollTop = messages.scrollHeight;

    // Simulate Bot response
    setTimeout(() => {
      const botMsg = document.createElement("div");
      botMsg.className = "msg bot";
      
      let reply = "I'm not sure I understand. I can help with Dynamic QR codes, Static codes, Pricing, File hosting, or adding Logos. Try asking about one of those!";
      
      // Match keywords
      for (const [key, val] of Object.entries(chatbotReplies)) {
        if (query.includes(key)) {
          reply = val;
          break;
        }
      }

      botMsg.innerText = reply;
      messages.appendChild(botMsg);
      messages.scrollTop = messages.scrollHeight;
    }, 450);
  });
}

// ==========================================================================
// GENERATOR ACTIONS AND CUSTOM PRESETS HANDLER
// ==========================================================================
function setupGeneratorActions() {
  const downloadBtn = document.getElementById("downloadBtn");
  const svgBtn = document.getElementById("svgBtn");
  const themeBtn = document.getElementById("themeBtn");
  const printBtn = document.getElementById("printBtn");
  const savePresetBtn = document.getElementById("savePresetBtn");

  if (downloadBtn) {
    downloadBtn.addEventListener("click", async () => {
      if (!qrCode) {
        showToast("Please generate a QR code first.", "error");
        return;
      }
      
      const isPoster = document.getElementById("enablePosterMode").checked;
      
      try {
        if (isPoster) {
          const qrPoster = document.getElementById("qrPoster");
          downloadBtn.disabled = true;
          downloadBtn.innerText = "Exporting...";
          
          html2canvas(qrPoster, {
            useCORS: true,
            scale: 2,
            backgroundColor: null
          }).then(canvas => {
            const link = document.createElement("a");
            link.download = "ultimate-qr-poster.png";
            link.href = canvas.toDataURL("image/png");
            link.click();
            
            // Increment download stats
            totalDownloads++;
            localStorage.setItem("downloads", totalDownloads);
            updateStats();
            
            downloadBtn.disabled = false;
            downloadBtn.innerText = "Download";
          }).catch(err => {
            console.error("Flyer capture failed:", err);
            showToast("Failed to render flyer image. Trying raw QR download instead.", "info");
            qrCode.download({ name: "ultimate-qr", extension: "png" });
            downloadBtn.disabled = false;
            downloadBtn.innerText = "Download";
          });
        } else {
          // Download raw QR code using qr-code-styling library
          await qrCode.download({ name: "ultimate-qr", extension: "png" });
          
          totalDownloads++;
          localStorage.setItem("downloads", totalDownloads);
          updateStats();
        }
      } catch (err) {
        console.error("Download failed:", err);
      }
    });
  }

  if (svgBtn) {
    svgBtn.addEventListener("click", async () => {
      if (!qrCode) {
        alert("Please generate a QR code first.");
        return;
      }
      try {
        await qrCode.download({ name: "ultimate-qr", extension: "svg" });
        totalDownloads++;
        localStorage.setItem("downloads", totalDownloads);
        updateStats();
      } catch (err) {
        console.error("SVG Download failed:", err);
      }
    });
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const themeToggleBtn = document.getElementById("themeToggleBtn");
      if (themeToggleBtn) {
        themeToggleBtn.click();
      } else {
        document.body.classList.toggle("light");
        const theme = document.body.classList.contains("light") ? "light" : "dark";
        localStorage.setItem("theme", theme);
      }
    });
  }

  if (printBtn) {
    printBtn.addEventListener("click", () => {
      if (!qrCode) {
        showToast("Please generate a QR code first.", "error");
        return;
      }
      
      const isPoster = document.getElementById("enablePosterMode").checked;
      
      if (isPoster) {
        const qrPoster = document.getElementById("qrPoster");
        printBtn.disabled = true;
        printBtn.innerText = "Preparing...";
        
        html2canvas(qrPoster, {
          useCORS: true,
          scale: 2,
          backgroundColor: null
        }).then(canvas => {
          const dataUrl = canvas.toDataURL("image/png");
          const printWindow = window.open("", "_blank");
          printWindow.document.write(`
            <html>
            <head>
              <title>Print Ultimate QR Poster</title>
              <style>
                body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; background: #fff; }
                img { max-width: 100%; max-height: 100%; object-fit: contain; }
              </style>
            </head>
            <body>
              <img src="${dataUrl}" onload="window.print(); window.close();" />
            </body>
            </html>
          `);
          printWindow.document.close();
          printBtn.disabled = false;
          printBtn.innerText = "Print";
          
          totalDownloads++;
          localStorage.setItem("downloads", totalDownloads);
          updateStats();
        }).catch(err => {
          console.error("Print capture failed:", err);
          printBtn.disabled = false;
          printBtn.innerText = "Print";
        });
      } else {
        const svgEl = qrContainer.querySelector("svg");
        const canvasEl = qrContainer.querySelector("canvas");
        let printHtml = "";
        if (svgEl) {
          printHtml = svgEl.outerHTML;
        } else if (canvasEl) {
          printHtml = `<img src="${canvasEl.toDataURL()}" style="width: 300px; height: 300px;" />`;
        }
        
        if (printHtml) {
          const printWindow = window.open("", "_blank");
          printWindow.document.write(`
            <html>
            <head>
              <title>Print Ultimate QR Code</title>
              <style>
                body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; background: #fff; }
                svg, img { max-width: 100%; max-height: 100%; width: 300px; height: 300px; }
              </style>
            </head>
            <body>
              ${printHtml}
              <script>
                window.onload = function() { window.print(); window.close(); };
              </script>
            </body>
            </html>
          `);
          printWindow.document.close();
          
          totalDownloads++;
          localStorage.setItem("downloads", totalDownloads);
          updateStats();
        } else {
          showToast("No QR Code generated yet to print.", "error");
        }
      }
    });
  }

  if (savePresetBtn) {
    savePresetBtn.addEventListener("click", () => {
      const presetName = prompt("Enter a name for your custom preset:", "My Custom Preset");
      if (!presetName) return;
      
      const key = "custom_" + presetName.toLowerCase().replace(/[^a-z0-9]/g, "_");
      const customPresets = JSON.parse(localStorage.getItem("user_custom_presets") || "{}");
      
      const presetConfig = {
        displayName: presetName,
        enablePosterMode: document.getElementById("enablePosterMode").checked,
        posterTopText: document.getElementById("posterTopText").value,
        posterBottomText: document.getElementById("posterBottomText").value,
        posterFont: document.getElementById("posterFont").value,
        posterIcon: document.getElementById("posterIcon").value,
        posterTextColor: document.getElementById("posterTextColor").value,
        posterFontSize: document.getElementById("posterFontSize").value,
        posterBgType: document.getElementById("posterBgType").value,
        posterBgColor1: document.getElementById("posterBgColor1").value,
        posterBgColor2: document.getElementById("posterBgColor2").value,
        posterGradientAngle: document.getElementById("posterGradientAngle").value,
        posterBorderEffect: document.getElementById("posterBorderEffect").value,
        posterBorderColor: document.getElementById("posterBorderColor").value,
        posterBorderRadius: document.getElementById("posterBorderRadius").value,
        qrBorderStyle: document.getElementById("qrBorderStyle").value,
        qrBorderColor2: document.getElementById("qrBorderColor2").value,
        qrBorderWidth: document.getElementById("qrBorderWidth").value,
        qrBorderRadius: document.getElementById("qrBorderRadius").value,
        qrBorderPadding: document.getElementById("qrBorderPadding").value,
        qrBorderBgMatch: document.getElementById("qrBorderBgMatch").value,
        qrBorderBgCustom: document.getElementById("qrBorderBgCustom").value,
        
        qrDotPreset: document.getElementById("qrDotPreset").value,
        qrDotShape: document.getElementById("qrDotShape").value,
        qrDotColorType: document.getElementById("qrDotColorType").value,
        qrColor: document.getElementById("qrColor").value,
        qrDotColor2: document.getElementById("qrDotColor2").value,
        qrDotGradientAngle: document.getElementById("qrDotGradientAngle").value,
        
        qrCornerPreset: document.getElementById("qrCornerPreset").value,
        qrCornerSquareShape: document.getElementById("qrCornerSquareShape").value,
        qrCornerSquareColorType: document.getElementById("qrCornerSquareColorType").value,
        qrCornerColor: document.getElementById("qrCornerColor").value,
        qrCornerSquareColor2: document.getElementById("qrCornerSquareColor2").value,
        qrCornerSquareGradientAngle: document.getElementById("qrCornerSquareGradientAngle").value,
        
        qrCornerDotShape: document.getElementById("qrCornerDotShape").value,
        qrCornerDotColorType: document.getElementById("qrCornerDotColorType").value,
        qrCornerDotColor1: document.getElementById("qrCornerDotColor1").value,
        qrCornerDotColor2: document.getElementById("qrCornerDotColor2").value,
        qrCornerDotGradientAngle: document.getElementById("qrCornerDotGradientAngle").value,
        
        bgColor: document.getElementById("bgColor").value,
        bgColor2: document.getElementById("bgColor2").value,
        qrBgColorType: document.getElementById("qrBgColorType").value,
        qrBgGradientAngle: document.getElementById("qrBgGradientAngle").value,
        
        qrSize: document.getElementById("qrSize").value,
        qrMargin: document.getElementById("qrMargin").value
      };
      
      customPresets[key] = presetConfig;
      localStorage.setItem("user_custom_presets", JSON.stringify(customPresets));
      
      loadCustomPresetButtons();
      
      // Highlight the new preset
      setTimeout(() => {
        const newBtn = document.querySelector(`.preset-btn[data-preset="${key}"]`);
        if (newBtn) {
          document.querySelectorAll(".preset-btn").forEach(b => b.classList.remove("active"));
          newBtn.classList.add("active");
        }
      }, 50);
      showToast(`Preset "${presetName}" saved successfully!`, "success");
    });
  }

  // Bind preview section quick action buttons (delegating to main action button handlers)
  const prevDownloadBtn = document.getElementById("prevDownloadBtn");
  const prevSvgBtn = document.getElementById("prevSvgBtn");
  const prevPrintBtn = document.getElementById("prevPrintBtn");

  if (prevDownloadBtn) {
    prevDownloadBtn.addEventListener("click", () => {
      const mainBtn = document.getElementById("downloadBtn");
      if (mainBtn) mainBtn.click();
    });
  }

  if (prevSvgBtn) {
    prevSvgBtn.addEventListener("click", () => {
      const mainBtn = document.getElementById("svgBtn");
      if (mainBtn) mainBtn.click();
    });
  }

  if (prevPrintBtn) {
    prevPrintBtn.addEventListener("click", () => {
      const mainBtn = document.getElementById("printBtn");
      if (mainBtn) mainBtn.click();
    });
  }
}

function loadCustomPresetButtons() {
  const container = document.querySelector(".presets-container");
  if (!container) return;
  
  // Remove existing custom preset buttons to avoid duplication
  container.querySelectorAll(".custom-user-preset").forEach(btn => btn.remove());
  
  const customPresets = JSON.parse(localStorage.getItem("user_custom_presets") || "{}");
  Object.keys(customPresets).forEach(key => {
    const btn = document.createElement("button");
    btn.className = "preset-btn custom-user-preset";
    btn.dataset.preset = key;
    btn.innerText = "★ " + (customPresets[key].displayName || key);
    
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      applyPreset(key);
    });
    
    container.appendChild(btn);
  });
}

// ==========================================================================
// TOAST NOTIFICATIONS SYSTEM
// ==========================================================================
function showToast(message, type = "success") {
  let container = document.getElementById("toastContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  
  let icon = "✅";
  if (type === "error") icon = "❌";
  else if (type === "info") icon = "ℹ️";
  
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-message">${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add("hide");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3000);
}

// ==========================================================================
// ADMIN DASHBOARD & privileges CONTROLLER
// ==========================================================================

async function loadAdminPanel() {
  const usersList = document.getElementById("adminUsersList");
  if (!usersList) return;

  usersList.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 25px; color: var(--secondary);">Loading users and payment submissions...</td></tr>`;

  try {
    let users = [];
    let payments = [];

    if (window.fetchAllUsersFromFirebase) {
      users = await window.fetchAllUsersFromFirebase();
    }
    if (window.fetchAllPaymentsFromFirebase) {
      payments = await window.fetchAllPaymentsFromFirebase();
    }

    // Fallback locally if empty
    if (users.length === 0) {
      const localUsersObj = JSON.parse(localStorage.getItem("local_users") || "{}");
      users = Object.keys(localUsersObj).map(email => ({
        email: email,
        name: localUsersObj[email].name || "Local User",
        phone: localUsersObj[email].phone || "No Phone",
        uid: "local_" + email.replace(/[^a-zA-Z0-9]/g, ""),
        proMonthly: localUsersObj[email].proMonthly || false,
        proYearly: localUsersObj[email].proYearly || false,
        eliteMonthly: localUsersObj[email].eliteMonthly || false,
        eliteYearly: localUsersObj[email].eliteYearly || false
      }));
    }

    // Update stats counters
    document.getElementById("adminTotalUsers").innerText = users.length;
    document.getElementById("adminTotalPayments").innerText = payments.length;
    
    let activeUpgrades = 0;
    users.forEach(u => {
      if (u.proMonthly || u.proYearly || u.eliteMonthly || u.eliteYearly) {
        activeUpgrades++;
      }
    });
    document.getElementById("adminActiveUpgrades").innerText = activeUpgrades;

    if (users.length === 0) {
      usersList.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 25px; color: var(--secondary);">No users registered in database.</td></tr>`;
      return;
    }

    usersList.innerHTML = "";

    users.forEach(user => {
      const userPayments = payments.filter(p => p.userId === user.uid);
      
      const row = document.createElement("tr");
      row.style.borderBottom = "1px solid var(--border)";

      // Col 1: User Details
      let detailsHtml = `
        <div class="admin-user-info">
          <h5>${user.name || "Anonymous"}</h5>
          <p>📧 ${user.email}</p>
          <p>📞 ${user.phone || "No Phone"}</p>
          <p style="font-size: 11px; margin-top: 4px; font-weight: 700; color: var(--primary);">UID: ${user.uid}</p>
        </div>
      `;

      // Col 2: Payments Log
      let paymentsHtml = `<div class="admin-payments-list">`;
      if (userPayments.length > 0) {
        userPayments.forEach(pay => {
          const dateStr = new Date(pay.createdAt).toLocaleDateString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});
          paymentsHtml += `
            <div class="admin-payment-log-item">
              <div>
                <strong>${pay.planName}</strong>
                <div style="font-size: 9px; color: var(--secondary);">${dateStr}</div>
              </div>
              <span>₹${pay.amount}</span>
            </div>
          `;
        });
      } else {
        paymentsHtml += `<div style="font-size:12px; color: var(--secondary); font-style: italic;">No payment logs.</div>`;
      }
      paymentsHtml += `</div>`;

      // Col 3: Starter Pro Checkboxes
      const proMonthlyChecked = user.proMonthly ? "checked" : "";
      const proYearlyChecked = user.proYearly ? "checked" : "";
      let proHtml = `
        <div class="admin-checkbox-group">
          <label class="admin-checkbox-label">
            <input type="checkbox" class="admin-tier-toggle" data-uid="${user.uid}" data-tier="proMonthly" ${proMonthlyChecked}>
            Monthly
          </label>
          <label class="admin-checkbox-label">
            <input type="checkbox" class="admin-tier-toggle" data-uid="${user.uid}" data-tier="proYearly" ${proYearlyChecked}>
            Yearly (Annual)
          </label>
        </div>
      `;

      // Col 4: Business Elite Checkboxes
      const eliteMonthlyChecked = user.eliteMonthly ? "checked" : "";
      const eliteYearlyChecked = user.eliteYearly ? "checked" : "";
      let eliteHtml = `
        <div class="admin-checkbox-group">
          <label class="admin-checkbox-label">
            <input type="checkbox" class="admin-tier-toggle" data-uid="${user.uid}" data-tier="eliteMonthly" ${eliteMonthlyChecked}>
            Monthly
          </label>
          <label class="admin-checkbox-label">
            <input type="checkbox" class="admin-tier-toggle" data-uid="${user.uid}" data-tier="eliteYearly" ${eliteYearlyChecked}>
            Yearly (Annual)
          </label>
        </div>
      `;

      row.innerHTML = `
        <td style="padding: 15px;">${detailsHtml}</td>
        <td style="padding: 15px;">${paymentsHtml}</td>
        <td style="padding: 15px; text-align: center;">${proHtml}</td>
        <td style="padding: 15px; text-align: center;">${eliteHtml}</td>
      `;
      usersList.appendChild(row);
    });

    // Toggle privileg checkboxes listeners
    document.querySelectorAll(".admin-tier-toggle").forEach(checkbox => {
      checkbox.addEventListener("change", async (e) => {
        const uid = e.target.dataset.uid;
        const tierKey = e.target.dataset.tier;
        const isChecked = e.target.checked;

        const userObj = users.find(u => u.uid === uid);
        if (!userObj) return;

        userObj[tierKey] = isChecked;

        let success = false;
        if (window.adminUpdateUserPackages) {
          success = await window.adminUpdateUserPackages(
            uid,
            userObj.proMonthly || false,
            userObj.proYearly || false,
            userObj.eliteMonthly || false,
            userObj.eliteYearly || false
          );
        }

        // Local storage sync for local mode
        const localUsersObj = JSON.parse(localStorage.getItem("local_users") || "{}");
        const matchEmail = userObj.email;
        if (localUsersObj[matchEmail]) {
          localUsersObj[matchEmail].proMonthly = userObj.proMonthly;
          localUsersObj[matchEmail].proYearly = userObj.proYearly;
          localUsersObj[matchEmail].eliteMonthly = userObj.eliteMonthly;
          localUsersObj[matchEmail].eliteYearly = userObj.eliteYearly;
          localStorage.setItem("local_users", JSON.stringify(localUsersObj));
          success = true;
        }

        if (success) {
          showToast(`User privileges updated successfully!`, "success");
          
          let activeUpgrades = 0;
          users.forEach(u => {
            if (u.proMonthly || u.proYearly || u.eliteMonthly || u.eliteYearly) {
              activeUpgrades++;
            }
          });
          document.getElementById("adminActiveUpgrades").innerText = activeUpgrades;

          // If current admin toggled their own privileges, reload UI
          if (currentUser && currentUser.uid === uid) {
            let activeTierKey = "free";
            if (userObj.eliteYearly || userObj.eliteMonthly) activeTierKey = "elite";
            else if (userObj.proYearly || userObj.proMonthly) activeTierKey = "pro";
            localStorage.setItem("user_tier", activeTierKey);
            handleAuthStateChange(currentUser);
          }
        } else {
          showToast("Failed to update user privileges in database.", "error");
          e.target.checked = !isChecked;
        }
      });
    });

  } catch (err) {
    console.error("Error loading admin panel:", err);
    usersList.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 25px; color: var(--secondary);">Error querying records from database.</td></tr>`;
  }
}
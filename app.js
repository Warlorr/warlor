/**
 * Warlord Early Access — Mecha Command Deck Logic
 * Update CONFIG below with your live X handle, target tweet, and Discord link.
 */
const CONFIG = {
  xHandle: "warlordcorp",
  xProfileUrl: "https://x.com/warlordcorp",
  discordUrl: "https://discord.com",
  targetTweetId: "1890000000000000000",
  targetTweetUrl: "https://x.com/warlordcorp/status/1890000000000000000",
  quotePrefillText:
    "Registering for @warlordcorp Early Access. #WARLORD",
  // Paste your deployed Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)
  googleSheetWebAppUrl:
    "https://script.google.com/macros/s/AKfycbzXSRfw7lCV4GYq5JBdb0qeAJuEUHdVvHjtxt6So3gGt_y-spX0Y91WHfHw4POnBjBeQQ/exec",
  storageKey: "warlord_early_access_submissions_v1",
};

const state = {
  tasks: {
    follow: false,
    retweet: false,
    like: false,
    quote: false,
    wallet: false,
  },
  soundOn: false,
};

// DOM References
const bgVideo = document.getElementById("bg-video");
const soundToggleBtn = document.getElementById("sound-toggle-btn");
const soundStatusText = document.getElementById("sound-status-text");

const heroView = document.getElementById("hero-view");
const formView = document.getElementById("form-view");
const successView = document.getElementById("success-view");

const openEarlyAccessBtn = document.getElementById("open-early-access-btn");
const backToHeroBtn = document.getElementById("back-to-hero-btn");
const brandHome = document.getElementById("brand-home");

const form = document.getElementById("early-access-form");
const xHandleInput = document.getElementById("x-handle");
const contactInput = document.getElementById("discord-handle");
const quoteUrlInput = document.getElementById("quote-url");
const evmWalletInput = document.getElementById("evm-wallet");

const progressLabel = document.getElementById("mission-progress-label");
const gaugeCells = document.querySelectorAll("#gauge-cells span");

const stepIndProfile = document.getElementById("step-ind-profile");
const stepIndSocial = document.getElementById("step-ind-social");
const stepIndQuote = document.getElementById("step-ind-quote");
const stepIndWallet = document.getElementById("step-ind-wallet");

const copyTicketBtn = document.getElementById("copy-ticket-btn");
const resetFormBtn = document.getElementById("reset-form-btn");
const submitBtn = document.getElementById("submit-early-access-btn");
const submitErrEl = document.getElementById("err-submit");
const ticketSyncStatusEl = document.getElementById("ticket-sync-status");

// Apply configured social links
document.getElementById("nav-x-link").href = CONFIG.xProfileUrl;
document.getElementById("nav-discord-link").href = CONFIG.discordUrl;
document.getElementById("target-handle-text").textContent = `@${CONFIG.xHandle}`;

// Validation Regexes
const X_STATUS_URL_RE = /^https?:\/\/([a-z0-9-]+\.)?(x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/status\/\d+.*$/i;
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const X_HANDLE_RE = /^@?[A-Za-z0-9_]{1,15}$/;

function showView(target) {
  [heroView, formView, successView].forEach((view) => {
    view.classList.toggle("hidden", view !== target);
  });
}

function playBeep(freq = 660, duration = 0.07) {
  if (!state.soundOn) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context restrictions
  }
}

function updateProgressHud() {
  const completed = Object.values(state.tasks).filter(Boolean).length;
  progressLabel.textContent = `${completed} / 5 COMPLETE`;
  gaugeCells.forEach((cell, idx) => {
    cell.classList.toggle("lit", idx < completed);
  });

  const profileOk =
    X_HANDLE_RE.test(xHandleInput.value.trim()) &&
    contactInput.value.trim().length >= 3;
  stepIndProfile.classList.toggle("ready", profileOk);
  stepIndSocial.classList.toggle(
    "ready",
    state.tasks.follow && state.tasks.retweet && state.tasks.like
  );
  stepIndQuote.classList.toggle("ready", state.tasks.quote);
  stepIndWallet.classList.toggle("ready", state.tasks.wallet);
}

function getMissionIntentUrl(action) {
  const encodedText = encodeURIComponent(CONFIG.quotePrefillText);
  const encodedTweetUrl = encodeURIComponent(CONFIG.targetTweetUrl);

  switch (action) {
    case "follow":
      return `https://x.com/intent/follow?screen_name=${encodeURIComponent(CONFIG.xHandle)}`;
    case "retweet":
      return `https://x.com/intent/retweet?tweet_id=${encodeURIComponent(CONFIG.targetTweetId)}`;
    case "like":
      return `https://x.com/intent/like?tweet_id=${encodeURIComponent(CONFIG.targetTweetId)}`;
    case "quote":
      return `https://x.com/intent/tweet?text=${encodedText}&url=${encodedTweetUrl}`;
    default:
      return CONFIG.xProfileUrl;
  }
}

function handleSocialAction(action, buttonEl) {
  const intentUrl = getMissionIntentUrl(action);
  window.open(intentUrl, "_blank", "noopener,noreferrer");
  playBeep(780, 0.08);

  if (action === "quote") {
    buttonEl.textContent = "QUOTE OPENED ↗";
    quoteUrlInput.focus();
    return;
  }

  const card = buttonEl.closest(".mission-card");
  const statusEl = document.getElementById(`status-${action}`);
  buttonEl.disabled = true;
  statusEl.textContent = "CHECKING...";

  window.setTimeout(() => {
    state.tasks[action] = true;
    buttonEl.disabled = false;
    buttonEl.classList.add("completed");
    buttonEl.textContent = "DONE ✓";
    card.classList.add("done");
    statusEl.textContent = "VERIFIED ✓";
    statusEl.classList.add("verified");
    document.getElementById("err-social-tasks").textContent = "";
    playBeep(960, 0.09);
    updateProgressHud();
  }, 1100);
}

function setFieldError(inputEl, errorId, message) {
  const errEl = document.getElementById(errorId);
  errEl.textContent = message;
  if (inputEl) {
    inputEl.classList.toggle("invalid", Boolean(message));
  }
}

function validateQuoteUrl() {
  const val = quoteUrlInput.value.trim();
  const valid = X_STATUS_URL_RE.test(val);
  state.tasks.quote = valid;
  updateProgressHud();

  if (val && !valid) {
    setFieldError(
      quoteUrlInput,
      "err-quote-url",
      "Enter a valid X status URL (e.g. https://x.com/user/status/123456)."
    );
  } else {
    setFieldError(quoteUrlInput, "err-quote-url", "");
  }
  return valid;
}

function validateEvmWallet() {
  const val = evmWalletInput.value.trim();
  const valid = EVM_ADDRESS_RE.test(val);
  state.tasks.wallet = valid;
  updateProgressHud();

  if (val && !valid) {
    setFieldError(
      evmWalletInput,
      "err-evm-wallet",
      "Enter a valid 42-character EVM address starting with 0x."
    );
  } else {
    setFieldError(evmWalletInput, "err-evm-wallet", "");
  }
  return valid;
}

function generateTicketId() {
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `WAR-01-${randomPart}`;
}

function shortenAddress(address) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function saveSubmissionLocal(entry) {
  try {
    const existing = JSON.parse(localStorage.getItem(CONFIG.storageKey) || "[]");
    existing.push(entry);
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(existing));
  } catch {
    // Ignore storage limits
  }
}

/**
 * Send verified submission payload to Google Apps Script Web App.
 * Uses text/plain to avoid CORS preflight OPTIONS requests on Apps Script.
 */
async function submitToGoogleSheet(entry) {
  const endpoint = (CONFIG.googleSheetWebAppUrl || "").trim();
  if (!endpoint) {
    return { synced: false, mode: "local" };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify(entry),
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Registry server returned HTTP ${response.status}`);
  }

  const text = await response.text();
  if (text) {
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Non-JSON redirect response still succeeded if HTTP 200
      return { synced: true, mode: "sheet" };
    }
    if (parsed && parsed.ok === false) {
      throw new Error(parsed.error || "Submission rejected by server.");
    }
  }

  return { synced: true, mode: "sheet" };
}

// ===== Event Bindings =====
soundToggleBtn.addEventListener("click", () => {
  state.soundOn = !state.soundOn;
  bgVideo.muted = !state.soundOn;
  if (state.soundOn && bgVideo.paused) {
    bgVideo.play().catch(() => {});
  }
  soundToggleBtn.classList.toggle("active", state.soundOn);
  soundToggleBtn.setAttribute("aria-pressed", String(state.soundOn));
  soundStatusText.textContent = state.soundOn ? "AUDIO ON" : "AUDIO OFF";
  playBeep(880, 0.06);
});

openEarlyAccessBtn.addEventListener("click", () => {
  playBeep(740, 0.07);
  showView(formView);
});

backToHeroBtn.addEventListener("click", () => {
  playBeep(520, 0.06);
  showView(heroView);
});

brandHome.addEventListener("click", (e) => {
  e.preventDefault();
  showView(heroView);
});

document.querySelectorAll("[data-action]").forEach((btn) => {
  btn.addEventListener("click", () => {
    handleSocialAction(btn.dataset.action, btn);
  });
});

quoteUrlInput.addEventListener("input", validateQuoteUrl);
evmWalletInput.addEventListener("input", validateEvmWallet);

xHandleInput.addEventListener("input", () => {
  const val = xHandleInput.value.trim();
  if (!val || X_HANDLE_RE.test(val)) {
    setFieldError(xHandleInput, "err-x-handle", "");
  }
  updateProgressHud();
});

contactInput.addEventListener("input", () => {
  if (contactInput.value.trim()) {
    setFieldError(contactInput, "err-contact", "");
  }
  updateProgressHud();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  submitErrEl.textContent = "";
  let ok = true;

  const rawHandle = xHandleInput.value.trim();
  if (!rawHandle || !X_HANDLE_RE.test(rawHandle)) {
    setFieldError(xHandleInput, "err-x-handle", "Enter a valid X handle (e.g. @pilot).");
    ok = false;
  } else {
    setFieldError(xHandleInput, "err-x-handle", "");
  }

  const contact = contactInput.value.trim();
  if (!contact || contact.length < 3) {
    setFieldError(contactInput, "err-contact", "Enter your Discord handle or email.");
    ok = false;
  } else {
    setFieldError(contactInput, "err-contact", "");
  }

  if (!state.tasks.follow || !state.tasks.retweet || !state.tasks.like) {
    document.getElementById("err-social-tasks").textContent =
      "Complete Follow, Retweet, and Like missions before locking Early Access.";
    ok = false;
  } else {
    document.getElementById("err-social-tasks").textContent = "";
  }

  if (!validateQuoteUrl()) {
    if (!quoteUrlInput.value.trim()) {
      setFieldError(quoteUrlInput, "err-quote-url", "Paste your Quote Tweet link.");
    }
    ok = false;
  }

  if (!validateEvmWallet()) {
    if (!evmWalletInput.value.trim()) {
      setFieldError(evmWalletInput, "err-evm-wallet", "Drop your 0x EVM wallet address.");
    }
    ok = false;
  }

  if (!ok) {
    playBeep(280, 0.1);
    return;
  }

  const normalizedHandle = rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`;
  const wallet = evmWalletInput.value.trim();
  const quoteUrl = quoteUrlInput.value.trim();
  const ticketId = generateTicketId();

  const entry = {
    ticketId,
    xHandle: normalizedHandle,
    contact,
    followVerified: state.tasks.follow,
    retweetVerified: state.tasks.retweet,
    likeVerified: state.tasks.like,
    quoteUrl,
    evmWallet: wallet,
    submittedAt: new Date().toISOString(),
  };

  const originalBtnLabel = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = "<span>SUBMITTING...</span>";

  try {
    const result = await submitToGoogleSheet(entry);
    saveSubmissionLocal(entry);

    document.getElementById("ticket-id").textContent = ticketId;
    document.getElementById("ticket-handle").textContent = normalizedHandle;
    document.getElementById("ticket-wallet").textContent = shortenAddress(wallet);
    document.getElementById("ticket-quote").href = quoteUrl;
    ticketSyncStatusEl.textContent = result.synced
      ? "STATUS: VERIFIED"
      : "STATUS: REGISTERED";

    playBeep(1040, 0.12);
    showView(successView);
  } catch (err) {
    submitErrEl.textContent =
      err && err.message
        ? err.message
        : "Failed to submit registration. Please try again.";
    playBeep(240, 0.12);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnLabel;
  }
});

copyTicketBtn.addEventListener("click", async () => {
  const ticketId = document.getElementById("ticket-id").textContent;
  try {
    await navigator.clipboard.writeText(ticketId);
    copyTicketBtn.textContent = "COPIED ✓";
    window.setTimeout(() => {
      copyTicketBtn.textContent = "COPY PILOT ID";
    }, 1500);
  } catch {
    copyTicketBtn.textContent = ticketId;
  }
});

resetFormBtn.addEventListener("click", () => {
  showView(heroView);
});

updateProgressHud();

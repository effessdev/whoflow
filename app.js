(function () {
  const LS_USER = "ufollow:username";
  const LS_LAST = "ufollow:lastCheck";
  const LS_RESULTS = "ufollow:results";
  const LS_CHARGES = "ufollow:charges";
  const LS_ANCHOR = "ufollow:chargeAnchor";

  const CHARGE_MS = 20 * 60 * 1000;
  const MAX_CHARGES = 3;

  const $ = (id) => document.getElementById(id);
  const setup = $("setup"),
    main = $("main"),
    resultsWrap = $("resultsWrap"),
    battery = $("battery"),
    batteryEta = $("batteryEta");

  function getUsername() {
    return localStorage.getItem(LS_USER);
  }
  function getLastCheck() {
    const v = localStorage.getItem(LS_LAST);
    return v ? parseInt(v, 10) : null;
  }

  function getCharges() {
    const v = localStorage.getItem(LS_CHARGES);
    return v === null ? MAX_CHARGES : parseInt(v, 10);
  }
  function setCharges(n) {
    localStorage.setItem(LS_CHARGES, String(n));
  }
  function getAnchor() {
    const v = localStorage.getItem(LS_ANCHOR);
    if (v === null) {
      const now = Date.now();
      localStorage.setItem(LS_ANCHOR, String(now));
      return now;
    }
    return parseInt(v, 10);
  }
  function setAnchor(ts) {
    localStorage.setItem(LS_ANCHOR, String(ts));
  }

  // Settles accrued charge progress against elapsed time, caps at MAX_CHARGES,
  // and keeps the anchor pinned to "now" whenever the battery is full so that
  // spending a charge starts a fresh 20-minute countdown toward the next one.
  function settleCharges() {
    let charges = getCharges();
    let anchor = getAnchor();
    if (charges < MAX_CHARGES) {
      const now = Date.now();
      const elapsed = now - anchor;
      const gained = Math.floor(elapsed / CHARGE_MS);
      if (gained > 0) {
        charges = Math.min(MAX_CHARGES, charges + gained);
        anchor = anchor + gained * CHARGE_MS;
        setCharges(charges);
        setAnchor(anchor);
      }
    }
    if (charges >= MAX_CHARGES) {
      anchor = Date.now();
      setAnchor(anchor);
    }
    const msToNext =
      charges >= MAX_CHARGES ? null : CHARGE_MS - (Date.now() - anchor);
    return { charges, msToNext };
  }

  function consumeCharge() {
    const { charges } = settleCharges();
    if (charges <= 0) return false;
    setCharges(charges - 1);
    return true;
  }

  function overcharge() {
    const { charges } = settleCharges();
    setCharges(Math.min(MAX_CHARGES, charges + 1));
  }

  function renderBattery() {
    if (!battery) return MAX_CHARGES;
    const { charges, msToNext } = settleCharges();
    const cells = battery.querySelectorAll(".cell");
    cells.forEach((cell, i) => {
      cell.classList.toggle("filled", i < charges);
    });
    const full = charges >= MAX_CHARGES;
    battery.title = full
      ? "Beam battery full — " + MAX_CHARGES + "/" + MAX_CHARGES
      : charges + "/" + MAX_CHARGES + " beam charges";
    if (batteryEta) {
      batteryEta.textContent = full
        ? "Full charge"
        : "+1 in " + fmtCountdown(msToNext);
    }
    return charges;
  }

  function getResults() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_RESULTS) || "null");
      if (!raw) return { notFollowingBack: [], notFollowedByMe: [] };
      if (Array.isArray(raw))
        return { notFollowingBack: raw, notFollowedByMe: [] };
      return {
        notFollowingBack: raw.notFollowingBack || [],
        notFollowedByMe: raw.notFollowedByMe || [],
      };
    } catch (e) {
      return { notFollowingBack: [], notFollowedByMe: [] };
    }
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  function fmtCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60)
      .toString()
      .padStart(2, "0");
    const s = (total % 60).toString().padStart(2, "0");
    return m + ":" + s;
  }

  let countdownTimer = null;

  function cardHTML(u, isOrg) {
    return `
      <div class="u-card${isOrg ? " is-org" : ""}">
        <img src="${u.avatar_url}&s=76" alt="">
        <span class="login-wrap"><a class="login" href="${u.html_url}" target="_blank" rel="noopener noreferrer">@${u.login}</a></span>
        <button class="dismiss" data-login="${u.login}" title="Remove from list">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    `;
  }

  function fillSection(listId, items, isOrg) {
    $(listId).innerHTML = items.map((u) => cardHTML(u, isOrg)).join("");
    return items.length;
  }

  function getDismissed() {
    try {
      return new Set(
        JSON.parse(localStorage.getItem("ufollow:dismissed") || "[]"),
      );
    } catch (e) {
      return new Set();
    }
  }
  function saveDismissed(set) {
    localStorage.setItem("ufollow:dismissed", JSON.stringify([...set]));
  }
  function dismissUser(login) {
    const set = getDismissed();
    set.add(login.toLowerCase());
    saveDismissed(set);
    renderResults();
  }

  function renderResults() {
    const data = getResults();
    const dismissed = getDismissed();
    const scanned = !!getLastCheck();
    resultsWrap.classList.toggle("hidden", !scanned);
    if (!scanned) return;

    const users = data.notFollowingBack.filter(
      (u) => u.type !== "Organization" && !dismissed.has(u.login.toLowerCase()),
    );
    const orgs = data.notFollowingBack.filter(
      (u) => u.type === "Organization" && !dismissed.has(u.login.toLowerCase()),
    );
    const reverse = data.notFollowedByMe.filter(
      (u) => !dismissed.has(u.login.toLowerCase()),
    );

    const nUsers = fillSection("cardList", users, false);
    $("resultsCount").textContent =
      nUsers + (nUsers === 1 ? " account" : " accounts");
    $("emptyState").classList.toggle("hidden", users.length > 0);

    const nRev = fillSection("reverseList", reverse, false);
    $("reverseCount").textContent =
      nRev + (nRev === 1 ? " account" : " accounts");
    $("reverseEmpty").classList.toggle("hidden", reverse.length > 0);

    $("orgDivider").classList.toggle("hidden", !orgs.length);
    fillSection("orgList", orgs, true);
  }

  resultsWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("button.dismiss");
    if (btn) dismissUser(btn.dataset.login);
  });

  function updateStatusLine() {
    const last = getLastCheck();
    const line = $("statusLine");
    const scanBtn = $("scanBtn");
    const forceRow = $("forceScanBtn");
    if (countdownTimer) clearInterval(countdownTimer);

    const tick = () => {
      line.textContent = last
        ? "Last scan: " + fmtTime(last)
        : "Never scanned yet.";
      const charges = renderBattery();
      if (charges > 0) {
        scanBtn.disabled = false;
        scanBtn.textContent = "Scan the sky";
        forceRow.classList.add("hidden");
      } else {
        scanBtn.disabled = true;
        scanBtn.textContent = "Recharging the beam…";
        forceRow.classList.remove("hidden");
      }
    };
    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  async function fetchAllPages(username, kind) {
    let page = 1,
      out = [];
    while (page <= 10) {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/${kind}?per_page=100&page=${page}`,
        {
          headers: { Accept: "application/vnd.github+json" },
        },
      );
      if (res.status === 404) throw { code: "not_found" };
      if (res.status === 403) throw { code: "rate_limited" };
      if (!res.ok) throw { code: "other", status: res.status };
      const data = await res.json();
      out = out.concat(data);
      if (data.length < 100) break;
      page++;
    }
    return out;
  }

  async function runScan(username) {
    const scanBtn = $("scanBtn"),
      spinner = $("scanSpinner"),
      errEl = $("scanError");
    if (!consumeCharge()) {
      renderBattery();
      return;
    }
    localStorage.removeItem("ufollow:dismissed");
    renderResults();
    scanBtn.disabled = true;
    spinner.classList.remove("hidden");
    errEl.classList.add("hidden");
    try {
      const [following, followers] = await Promise.all([
        fetchAllPages(username, "following"),
        fetchAllPages(username, "followers"),
      ]);
      const followingLogins = new Set(
        following.map((u) => u.login.toLowerCase()),
      );
      const followerLogins = new Set(
        followers.map((u) => u.login.toLowerCase()),
      );
      const notFollowingBack = following
        .filter((u) => !followerLogins.has(u.login.toLowerCase()))
        .map((u) => ({
          login: u.login,
          avatar_url: u.avatar_url,
          html_url: u.html_url,
          type: u.type,
        }));
      const notFollowedByMe = followers
        .filter((u) => !followingLogins.has(u.login.toLowerCase()))
        .map((u) => ({
          login: u.login,
          avatar_url: u.avatar_url,
          html_url: u.html_url,
          type: u.type,
        }));

      localStorage.setItem(
        LS_RESULTS,
        JSON.stringify({ notFollowingBack, notFollowedByMe }),
      );
      localStorage.setItem(LS_LAST, Date.now().toString());
      renderResults();
      updateStatusLine();
    } catch (err) {
      if (err && err.code === "not_found") {
        errEl.textContent =
          "No such abductee. Release the username below and double-check the spelling.";
      } else if (err && err.code === "rate_limited") {
        errEl.textContent =
          "The sky's gone quiet — GitHub rate-limited this scan. It'll clear before your next window opens.";
      } else {
        errEl.textContent =
          "Signal lost. Check your connection and try again next window.";
      }
      errEl.classList.remove("hidden");
    } finally {
      spinner.classList.add("hidden");
      updateStatusLine();
    }
  }

  function showMainFor(username) {
    setup.classList.add("hidden");
    main.classList.remove("hidden");
    $("whoName").textContent = "@" + username;
    updateStatusLine();
    renderResults();
  }

  function initUI() {
    const username = getUsername();
    if (username) {
      showMainFor(username);
    } else {
      setup.classList.remove("hidden");
      main.classList.add("hidden");
      resultsWrap.classList.add("hidden");
    }
  }

  // --- Setup: lock in username ---
  $("lockBtn").addEventListener("click", () => {
    const val = $("usernameInput").value.trim().replace(/^@/, "");
    const errEl = $("setupError");
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(val)) {
      errEl.textContent = "That doesn't look like a GitHub username.";
      errEl.classList.remove("hidden");
      return;
    }
    errEl.classList.add("hidden");
    localStorage.setItem(LS_USER, val);
    localStorage.removeItem(LS_LAST);
    localStorage.removeItem(LS_RESULTS);
    localStorage.removeItem(LS_CHARGES);
    localStorage.removeItem(LS_ANCHOR);
    showMainFor(val);
    runScan(val);
  });
  $("usernameInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("lockBtn").click();
  });

  // --- Scan button ---
  $("scanBtn").addEventListener("click", () => {
    const username = getUsername();
    if (username) runScan(username);
  });

  // --- Release flow (slightly hard to undo) ---
  const modal = $("releaseModal");
  $("releaseBtn").addEventListener("click", () => {
    modal.classList.remove("hidden");
    $("releaseConfirmInput").value = "";
    $("releaseConfirm").disabled = true;
    $("releaseConfirmInput").focus();
  });
  $("releaseConfirmInput").addEventListener("input", (e) => {
    $("releaseConfirm").disabled = e.target.value !== "RELEASE";
  });
  $("releaseCancel").addEventListener("click", () =>
    modal.classList.add("hidden"),
  );
  $("releaseConfirm").addEventListener("click", () => {
    localStorage.removeItem(LS_USER);
    localStorage.removeItem(LS_LAST);
    localStorage.removeItem(LS_RESULTS);
    localStorage.removeItem(LS_CHARGES);
    localStorage.removeItem(LS_ANCHOR);
    modal.classList.add("hidden");
    $("usernameInput").value = "";
    initUI();
  });

  // --- Force an early scan (slightly hard, on purpose) ---
  const forceModal = $("forceModal");
  let forceSecretCode = "";

  function createLaunchCipher() {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const groups = [];
    for (let i = 0; i < 4; i++) {
      let group = "";
      for (let j = 0; j < 4; j++) {
        group += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      groups.push(group);
    }
    return groups.join("-");
  }

  $("forceScanBtn").addEventListener("click", () => {
    forceSecretCode = createLaunchCipher();
    $("forceSecretCode").textContent = forceSecretCode;
    forceModal.classList.remove("hidden");
    $("forceConfirmInput").value = "";
    $("forceConfirm").disabled = true;
    $("forceConfirmInput").focus();
  });
  $("forceConfirmInput").addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase();
    $("forceConfirm").disabled = e.target.value !== forceSecretCode;
  });
  $("forceCancel").addEventListener("click", () =>
    forceModal.classList.add("hidden"),
  );
  $("forceConfirm").addEventListener("click", () => {
    forceModal.classList.add("hidden");
    overcharge();
    updateStatusLine();
  });

  initUI();
})();

(() => {
  "use strict";

  const STORE_KEY = "kamal-work-tab-v1";
  const LEDGER_KEY = "kamal-bills-sent-v1";
  const ADMIN_KEY = "kamal-owner-ok-v1";
  // sha256 of "kamal2026", the owner passphrase. To change it, run
  //   printf 'new words here' | shasum -a 256
  // and paste the result below. A static page cannot hide this fully,
  // so treat it as a speed bump, not a lock on a door.
  const ADMIN_HASH = "3ec7ae5cf5e19c67d7b3e43a869a01465135f01f86685f6eaa168fccf9fbc321";
  const EXPIRY_DEFAULT = 60;
  const money = (n) => "$" + n.toLocaleString("en-US");

  const rows = Array.from(document.querySelectorAll(".row[data-item]"));
  const items = new Map(
    rows.map((row) => [
      row.dataset.item,
      { name: row.dataset.name, price: Number(row.dataset.price) || 0 },
    ])
  );

  const linesEl = document.getElementById("tab-lines");
  const emptyEl = document.getElementById("tab-empty");
  const countEl = document.getElementById("tab-count");
  const totalEl = document.getElementById("total-amount");
  const billedEl = document.getElementById("billed-to");
  const settleBtn = document.getElementById("settle-open");
  const clearBtn = document.getElementById("clear-tab");
  const bar = document.getElementById("tab-bar");
  const barTotal = document.getElementById("tab-bar-total");
  const shareBtn = document.getElementById("share-tab");
  const shareUrl = document.getElementById("share-url");
  const billBanner = document.getElementById("bill-banner");
  const billName = document.getElementById("bill-name");
  const billTotalEl = document.getElementById("bill-total");
  const billDueEl = document.getElementById("bill-due");
  const discountLine = document.getElementById("discount-line");
  const discountAmount = document.getElementById("discount-amount");
  const discountLabel = document.getElementById("discount-label");
  const adminPanel = document.getElementById("admin-panel");
  const discountInput = document.getElementById("discount-input");
  const reasonInput = document.getElementById("discount-reason");

  const billPaidEl = document.getElementById("bill-paid");
  const billNoteEl = document.getElementById("bill-note");
  const billPaidBtn = document.getElementById("bill-paid-btn");
  const printBtn = document.getElementById("print-tab");
  const printMeta = document.getElementById("print-meta");
  const expiryInput = document.getElementById("expiry-input");
  const adminLock = document.getElementById("admin-lock");
  const adminPass = document.getElementById("admin-pass");
  const adminUnlockBtn = document.getElementById("admin-unlock");
  const adminLockNote = document.getElementById("admin-lock-note");
  const ledgerEl = document.getElementById("ledger");
  const ledgerList = document.getElementById("ledger-list");
  const ledgerEmpty = document.getElementById("ledger-empty");
  const toast = document.getElementById("toast");
  const toastText = document.getElementById("toast-text");
  const toastUndo = document.getElementById("toast-undo");

  const PAGE_DESC_META = document.querySelector('meta[name="description"]');
  const PAGE_TITLE = document.title;
  const PAGE_DESC = PAGE_DESC_META ? PAGE_DESC_META.content : "";

  const dialog = document.getElementById("settle-dialog");
  const confirmStep = document.getElementById("sheet-confirm");
  const sendStep = document.getElementById("sheet-send");
  const sheetAmount = document.getElementById("sheet-amount");
  const sheetNote = document.getElementById("sheet-note");
  const payBtn = document.getElementById("sheet-pay");
  const cancelBtn = document.getElementById("sheet-cancel");
  const closeBtn = document.getElementById("sheet-close");
  const sendAmount = document.getElementById("send-amount");
  const sendLink = document.getElementById("pay-address");
  const copyBtn = document.getElementById("copy-address");
  const backBtn = document.getElementById("sheet-back");
  const paySummary = document.getElementById("pay-summary");
  const payInputs = Array.from(document.querySelectorAll(".pay-way-input"));
  const payLinks = document.getElementById("pay-links");

  // steak dinner has two ways to pay it, so every entry is a list
  const PAY_LINKS = {
    Bourbon: [
      {
        label: "Bourbon at Ohio Liquor",
        url: "https://www.ohlq.com/liquor/whiskey?productsubtype=bourbon&producttype=american&sizes=750-ml",
      },
    ],
    "Steak dinner": [
      {
        label: "Longhorn gift card on Amazon",
        url: "https://www.amazon.com/Longhorn-Steakhouse-eGift-Card-Standard/dp/B0FMYLMDKB?crid=1LTY4UEE0MDE9&dib=eyJ2IjoiMSJ9.cYBzfwRxDb7GJN8ZDTzdIdsjfTK6eku0OW-rZfDOOsqvU_Va5WeRw0Z_IWJHkSZaKyoIBtu_XyzS9GKwb5kmVFDtWkgp2XjYEdKvVauC1DgB4e_0TGf74sUnUc7hi6Hxxnldg1wW7ZsAXIYtMzypbJazWo_R6H0csuKKjVyMVkkUrvodazs_t510W82KRX1ZpCod-1qSgeiX7OztpMK4Rhg4zxYs7_8G_XxV9nfAdhnWl2OaUUfDbsiVv34tf5lnXJ_7uMQfaLLa3PU52x1ZaAvoY9-tjGy9lLiNVMfmcV8.QVm8CSgO8sDPliqZMe2UqgYUJCElcjMU5k_gvwO4Ka0&dib_tag=se&keywords=longhorn&qid=1796945704&sprefix=longhorn%2Caps%2C201&sr=8-8",
      },
      {
        label: "A5 Wagyu ribeye, 12 oz, on Amazon",
        url: "https://www.amazon.com/dp/B0CD1GZQ83",
      },
    ],
    "Hard cash": [
      {
        label: "Cash gift card on Amazon",
        url: "https://www.amazon.com/Amazon-eGift-Card-Merry-Christmas/dp/B0FLDP1GQQ?crid=3NDYLKRM9FHFL&dib=eyJ2IjoiMSJ9.lMzKvFbFMLRUaX232COoVHKjeMlwQRJDFkdnWRnUwPD5t72xf-72hLXBXF6XgEJDHK4LHuSjPk8I1n7bJMD5Wab8TIl0XT7rFQYwQzplZS2ORdn07UaHJZ7e1FIlB6KH1IN7XIlBP4ogmvrF2uWMaD5cUTNOdLbpL-I0UaOYACZ5MCSW51rzSt2bhQHFFf61LrJYzni2j7BbargSFBAqCCCee8s4M2cjiqz_Rl4sxk9PCDm6L3j1l3M_jh16k0_f1VduRet87-nfwalcb7Y11UbFid2O7rltULjugAYL4lY.2-5VnO_5ec0tosCloyvXn0uLD5JsYdeJPvOUqiwCAks&dib_tag=se&keywords=amazon+gift+cards+digital&qid=1796945726&sprefix=amazon+%2Ccaps%2C213&sr=8-1",
      },
    ],
  };

  const EMAIL = "makekamalrich@gmail.com";

  const FLAT_FEE = 50;

  let state = {
    lines: {},
    name: "",
    extras: [],
    discount: 0,
    discountReason: "",
    expires: EXPIRY_DEFAULT,
  };
  const MAX_DISCOUNT = 100000;
  let settledTotal = null;
  let billActive = false;
  let billDue = 0;
  let billPaid = false;
  let billExpires = 0;
  let undoId = "";
  let undoTimer = 0;
  const DUE_DAYS = 14;
  const DAY_MS = 86400000;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (Array.isArray(saved.extras)) {
          saved.extras.forEach((extra) => {
            if (!extra || typeof extra.id !== "string" || typeof extra.name !== "string") return;
            registerExtra(extra.id, extra.name);
            state.extras.push({ id: extra.id, name: items.get(extra.id).name });
          });
        }
        if (saved.lines && typeof saved.lines === "object") {
          Object.keys(saved.lines).forEach((id) => {
            const qty = Number(saved.lines[id]);
            if (items.has(id) && Number.isInteger(qty) && qty > 0) {
              state.lines[id] = qty;
            }
          });
        }
        if (typeof saved.name === "string") state.name = saved.name.slice(0, 40);
        state.discount = clampDiscount(saved.discount);
        if (typeof saved.discountReason === "string") {
          state.discountReason = saved.discountReason.slice(0, 60);
        }
        if (saved.expires !== undefined) state.expires = clampDays(saved.expires);
      }
    } catch (err) {
      /* storage is optional */
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      /* storage is optional */
    }
  }

  // the discount is a dollar amount, typed in on the owner route
  function clampDiscount(value) {
    const num = typeof value === "string" ? Number(value.replace(/[$,\s]/g, "")) : Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.min(MAX_DISCOUNT, Math.round(num));
  }

  // markup is the list price, total is what is owed after the discount
  function totals() {
    let markup = 0;
    let count = 0;
    Object.keys(state.lines).forEach((id) => {
      const item = items.get(id);
      if (!item) return;
      markup += item.price * state.lines[id];
      count += state.lines[id];
    });
    // the discount belongs to the owner route and to a bill that was sent,
    // never to a tab someone is building on the home page
    const asked = discountActive() ? clampDiscount(state.discount) : 0;
    const discount = Math.min(asked, markup);
    return { markup, discount, total: markup - discount, count };
  }

  function isAdminRoute() {
    return /^#admin/i.test(location.hash);
  }

  function ownerUnlocked() {
    try {
      return sessionStorage.getItem(ADMIN_KEY) === "1";
    } catch (err) {
      return false;
    }
  }

  function setOwnerUnlocked() {
    try {
      sessionStorage.setItem(ADMIN_KEY, "1");
    } catch (err) {
      /* storage is optional */
    }
  }

  async function hashText(text) {
    if (!(window.crypto && crypto.subtle)) return "";
    const bytes = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(buf))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  // the discount belongs to an unlocked owner route and to a sent bill
  function discountActive() {
    return billActive || (isAdminRoute() && ownerUnlocked());
  }

  // an expiry of 0 means the link keeps working
  function clampDays(value) {
    const num = Number(String(value === null || value === undefined ? "" : value).replace(/[^\d]/g, ""));
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.min(365, Math.round(num));
  }

  function isExpired() {
    if (!billActive || !billExpires) return false;
    return Date.now() > billDue + billExpires * DAY_MS;
  }

  // a bill is due two weeks after the moment it was shared
  function dueText() {
    if (!billDue) return "";
    const due = billDue + DUE_DAYS * DAY_MS;
    const days = Math.ceil((due - Date.now()) / DAY_MS);
    const date = new Date(due).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    if (days > 14) return "Pay by " + date + " \u00b7 two weeks left";
    if (days > 1) return "Pay by " + date + " \u00b7 " + days + " days left";
    if (days === 1) return "Pay by " + date + " \u00b7 1 day left";
    if (days === 0) return "Due today \u00b7 " + date;
    const late = Math.abs(days);
    return "Late by " + late + (late === 1 ? " day" : " days") + " \u00b7 was due " + date;
  }

  function showDue() {
    let text = billPaid ? "" : dueText();
    let late = false;
    if (!billPaid && isExpired()) {
      const end = billDue + billExpires * DAY_MS;
      const date = new Date(end).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      text = "This tab expired on " + date;
      late = true;
    } else if (!billPaid) {
      late = Boolean(billDue) && Date.now() > billDue + DUE_DAYS * DAY_MS;
    }
    billDueEl.textContent = text;
    billDueEl.hidden = !text;
    billDueEl.classList.toggle("late", late);
    billPaidEl.hidden = !(billActive && billPaid);
    billNoteEl.hidden = !billActive;
    billPaidBtn.hidden = !billActive;
    billPaidBtn.textContent = billPaid ? "Undo paid" : "Mark as paid";
  }

  // the browser shows the bill's own title and text. A link preview
  // from Slack does not run this code, so the picture stays the same.
  function updateBillPreview() {
    const who = state.name.trim();
    const total = money(totals().total);
    document.title = "Your tab, " + (who || "unpaid") + " \u2014 Kamal\u2019s work tab";
    if (PAGE_DESC_META) {
      PAGE_DESC_META.content = who
        ? "A tab for " + who + " \u2014 " + total + ". Bourbon, steak dinner or cash."
        : "A tab from Kamal. Bourbon, steak dinner or cash.";
    }
  }

  function removeLine(id) {
    const qty = state.lines[id] || 0;
    if (qty <= 1) {
      delete state.lines[id];
      state.extras = state.extras.filter((extra) => extra.id !== id);
    } else {
      state.lines[id] = qty - 1;
    }
  }

  function showUndo(id) {
    const item = items.get(id);
    if (!item) return;
    undoId = id;
    toastText.textContent = "Removed " + item.name;
    toast.hidden = false;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, 6000);
  }

  function hideUndo() {
    toast.hidden = true;
    undoId = "";
    clearTimeout(undoTimer);
  }

  function undoRemove() {
    if (!undoId) return;
    const id = undoId;
    const item = items.get(id);
    if (!item) return;
    if (id.indexOf("x-") === 0 && !state.extras.some((extra) => extra.id === id)) {
      state.extras.push({ id, name: item.name });
    }
    state.lines[id] = (state.lines[id] || 0) + 1;
    save();
    hideUndo();
    render();
  }

  function registerExtra(id, name) {
    const clean = (name || "").trim().slice(0, 80) || "Something not on the list";
    items.set(id, { name: clean, price: FLAT_FEE });
    return clean;
  }

  function addExtra(name) {
    const id = "x-" + Math.random().toString(36).slice(2, 8);
    const clean = registerExtra(id, name);
    state.extras.push({ id, name: clean });
    addLine(id);
    return id;
  }

  function addLine(id) {
    state.lines[id] = (state.lines[id] || 0) + 1;
  }

  function billedName() {
    return state.name.trim() || "no one in particular";
  }

  function chosenWays() {
    return payInputs.filter((input) => input.checked).map((input) => input.value);
  }

  function setSendLink(total) {
    const ways = chosenWays();
    const info = totals();
    const body = [
      "Work tab total: " + money(total),
      "Billed to: " + (state.name.trim() || "unnamed"),
      "Settling with: " + (ways.length ? ways.join(", ") : "not decided yet"),
    ];
    if (info.discount > 0) {
      const why = state.discountReason.trim();
      body.splice(
        1,
        0,
        "List price " + money(info.markup) + ", discount (\u2212" + money(info.discount) + ")" +
          (why ? " \u2014 " + why : "")
      );
    }
    const mailBody = body.join("\n");
    sendLink.href =
      "mailto:" + EMAIL +
      "?subject=" + encodeURIComponent("Kamal's work tab") +
      "&body=" + encodeURIComponent(mailBody);
  }

  function billLink(code) {
    return location.origin + location.pathname + "#bill=" + code;
  }

  function readLedger() {
    try {
      const raw = localStorage.getItem(LEDGER_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((entry) => entry && typeof entry.code === "string") : [];
    } catch (err) {
      return [];
    }
  }

  function writeLedger(list) {
    try {
      localStorage.setItem(LEDGER_KEY, JSON.stringify(list.slice(0, 40)));
    } catch (err) {
      /* storage is optional */
    }
  }

  function addBillToLedger(code) {
    const list = readLedger().filter((entry) => entry.code !== code);
    list.unshift({ code, name: state.name.trim(), total: totals().total, t: Date.now(), paid: false });
    writeLedger(list);
    renderLedger();
  }

  function renderLedger() {
    const list = readLedger();
    ledgerList.textContent = "";
    ledgerEmpty.hidden = list.length > 0;
    list.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "ledger-item" + (entry.paid ? " is-paid" : "");

      const who = document.createElement("span");
      who.className = "ledger-who";
      const name = document.createElement("span");
      name.className = "ledger-name";
      name.textContent = entry.name || "no one in particular";
      const meta = document.createElement("span");
      meta.className = "ledger-meta";
      const when = new Date(Number(entry.t) || Date.now()).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      meta.textContent = money(Number(entry.total) || 0) + " \u00b7 " + when;
      who.append(name, meta);

      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "ledger-copy";
      copy.textContent = "Copy";
      copy.setAttribute("aria-label", "Copy the link for " + (entry.name || "this bill"));
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(billLink(entry.code));
          copy.textContent = "Copied";
        } catch (err) {
          copy.textContent = "No copy";
        }
        setTimeout(() => {
          copy.textContent = "Copy";
        }, 1800);
      });

      const paidBtn = document.createElement("button");
      paidBtn.type = "button";
      paidBtn.className = "ledger-paid";
      paidBtn.textContent = entry.paid ? "Unpay" : "Paid";
      paidBtn.setAttribute("aria-label", "Mark this bill paid or unpaid in your own list");
      paidBtn.addEventListener("click", () => {
        writeLedger(
          readLedger().map((row) =>
            row.code === entry.code ? Object.assign({}, row, { paid: !row.paid }) : row
          )
        );
        renderLedger();
      });

      const drop = document.createElement("button");
      drop.type = "button";
      drop.className = "ledger-drop";
      drop.textContent = "\u00d7";
      drop.setAttribute("aria-label", "Remove this bill from your list");
      drop.addEventListener("click", () => {
        writeLedger(readLedger().filter((row) => row.code !== entry.code));
        renderLedger();
      });

      li.append(who, copy, paidBtn, drop);
      ledgerList.append(li);
    });
  }

  async function tryUnlock() {
    const hash = await hashText(adminPass.value.trim());
    if (hash && hash === ADMIN_HASH) {
      setOwnerUnlocked();
      adminPass.value = "";
      adminLockNote.textContent = "Unlocked for this browser tab.";
      adminLockNote.classList.remove("bad");
      render();
      return;
    }
    adminLockNote.textContent = hash
      ? "Wrong passphrase."
      : "This browser cannot check the passphrase here. Use the https address.";
    adminLockNote.classList.add("bad");
    adminPass.select();
  }

  function renderPayLinks() {
    payLinks.textContent = "";
    const ways = chosenWays();
    ways.forEach((way) => {
      const infos = PAY_LINKS[way] || [];
      infos.forEach((info) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "pay-link";
        link.href = info.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        const label = document.createElement("span");
        label.textContent = info.label;
        const arrow = document.createElement("span");
        arrow.className = "pay-link-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "\u2197";
        link.append(label, arrow);
        li.append(link);
        payLinks.append(li);
      });
    });
    payLinks.hidden = payLinks.children.length === 0;
  }

  function updatePaySummary() {
    const ways = chosenWays().map((way) => way.toLowerCase());
    if (ways.length === 0) {
      paySummary.textContent = "Nothing picked yet. Any of the three works.";
    } else if (ways.length === 1) {
      paySummary.textContent = "Settling with " + ways[0] + ". Order it below, then tap Done.";
    } else {
      paySummary.textContent =
        "Settling with " + ways.slice(0, -1).join(", ") + " and " + ways[ways.length - 1] +
        ". Order it below, then tap Done.";
    }
    renderPayLinks();
    setSendLink(settledTotal === null ? totals().total : settledTotal);
  }

  function render() {
    const { total, count, discount } = totals();
    const admin = isAdminRoute();

    rows.forEach((row) => {
      const qty = state.lines[row.dataset.item] || 0;
      const price = Number(row.dataset.price) || 0;
      const badge = row.querySelector("[data-qty]");
      if (badge) badge.textContent = qty > 0 ? "×" + qty : "";
      row.toggleAttribute("data-qty-active", qty > 0);
      row.setAttribute(
        "aria-label",
        "Add " + row.dataset.name + ", " + money(price) +
          (qty > 0 ? ", " + qty + " already on the tab" : "")
      );
    });

    linesEl.textContent = "";
    Object.keys(state.lines).forEach((id) => {
      const item = items.get(id);
      if (!item) return;
      const qty = state.lines[id];

      const li = document.createElement("li");
      li.className = "line";

      const name = document.createElement("span");
      name.className = "line-name";
      name.textContent = item.name;

      const qtyEl = document.createElement("span");
      qtyEl.className = "line-qty";
      qtyEl.textContent = "×" + qty;

      const lineTotal = document.createElement("span");
      lineTotal.className = "line-total";
      lineTotal.textContent = money(item.price * qty);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "line-remove";
      remove.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
      remove.setAttribute(
        "aria-label",
        "Remove one " + item.name + ", minus " + money(item.price)
      );
      remove.addEventListener("click", () => {
        removeLine(id);
        save();
        render();
        showUndo(id);
      });

      li.append(name, qtyEl, lineTotal, remove);
      linesEl.append(li);
    });

    emptyEl.hidden = count > 0;
    countEl.textContent = count === 1 ? "1 line" : count + " lines";
    totalEl.textContent = money(total);
    settleBtn.disabled = total === 0;
    clearBtn.hidden = count === 0;
    barTotal.textContent = money(total);
    bar.hidden = total === 0;
    discountLine.hidden = !(count > 0 && discount > 0);
    const reason = state.discountReason.trim();
    discountLabel.textContent = reason ? "Discount \u2014 " + reason : "Discount";
    discountAmount.textContent = "\u2212" + money(discount);
    const owner = admin && ownerUnlocked();
    adminPanel.hidden = !owner;
    adminLock.hidden = !admin || owner;
    ledgerEl.hidden = !owner;
    shareBtn.hidden = count === 0 || !owner;
    printBtn.hidden = count === 0;
    settleBtn.disabled = total === 0 || (billActive && (billPaid || isExpired()));
    billedEl.readOnly = billActive;
    if (billActive) {
      billTotalEl.textContent = money(total);
      showDue();
      updateBillPreview();
    }

    if (dialog.open) updateSheet();
  }

  function updateSheet() {
    const { total } = totals();
    const name = billedName();
    sheetAmount.textContent = money(total);
    payBtn.textContent = "Settle " + money(total);
    payBtn.disabled = total === 0;
    sheetNote.textContent = "Billed once, to " + name + ".";
  }

  function openSheet() {
    const { total } = totals();
    if (total === 0 || billPaid || isExpired()) return;
    settledTotal = null;
    confirmStep.hidden = false;
    sendStep.hidden = true;
    updateSheet();
    dialog.setAttribute("aria-labelledby", "settle-title");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  rows.forEach((row) => {
    row.addEventListener("click", () => {
      addLine(row.dataset.item);
      save();
      render();
    });
  });

  billedEl.value = state.name;
  billedEl.addEventListener("input", () => {
    state.name = billedEl.value.slice(0, 40);
    save();
    if (dialog.open) updateSheet();
  });

  clearBtn.addEventListener("click", () => {
    state.lines = {};
    save();
    render();
  });

  const searchEl = document.getElementById("find-item");
  const fallbackEl = document.getElementById("fallback");
  const fallbackTerm = document.getElementById("fallback-term");
  const fallbackAdd = document.getElementById("fallback-add");
  const groups = Array.from(document.querySelectorAll(".group"));

  function rowMatches(row, words) {
    const note = row.querySelector(".row-note");
    const group = row.closest(".group");
    const heading = group ? group.querySelector("h2") : null;
    const hay = (
      row.dataset.name + " " + (note ? note.textContent : "") + " " + (heading ? heading.textContent : "")
    ).toLowerCase();
    return words.every((word) => hay.includes(word));
  }

  function applyFilter() {
    const words = searchEl.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let hits = 0;

    rows.forEach((row) => {
      if (row.dataset.item === "x-flat") return;
      const show = words.length === 0 || rowMatches(row, words);
      row.hidden = !show;
      if (show) hits += 1;
    });

    groups.forEach((group) => {
      const visible = Array.from(group.querySelectorAll(".row[data-item]")).some(
        (row) => !row.hidden
      );
      group.hidden = words.length > 0 && !visible;
    });

    const empty = words.length > 0 && hits === 0;
    fallbackEl.hidden = !empty;
    if (empty) fallbackTerm.textContent = searchEl.value.trim();
  }

  function encodeBill(sharedAt, paid, days) {
    const extras = state.extras.filter((extra) => state.lines[extra.id]);
    const payload = { n: state.name.trim(), l: state.lines, x: extras, t: sharedAt || Date.now() };
    const off = clampDiscount(state.discount);
    if (off > 0) {
      payload.d = off;
      const why = state.discountReason.trim();
      if (why) payload.r = why;
    }
    const span = clampDays(days === undefined ? state.expires : days);
    if (span > 0) payload.e = span;
    if (paid) payload.p = 1;
    const json = JSON.stringify(payload);
    let binary = "";
    new TextEncoder().encode(json).forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeBill(value) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function openBillFromUrl() {
    const match = location.hash.match(/bill=([A-Za-z0-9_-]+)/);
    if (!match) return false;

    let bill;
    try {
      bill = decodeBill(match[1]);
    } catch (err) {
      return false;
    }
    if (!bill || typeof bill !== "object" || !bill.l || typeof bill.l !== "object") return false;

    if (Array.isArray(bill.x)) {
      bill.x.forEach((extra) => {
        if (!extra || typeof extra.id !== "string") return;
        const label = typeof extra.name === "string" ? extra.name : extra.n;
        if (typeof label !== "string") return;
        state.extras.push({ id: extra.id, name: registerExtra(extra.id, label) });
      });
    }

    const lines = {};
    Object.keys(bill.l).forEach((id) => {
      const qty = Number(bill.l[id]);
      if (items.has(id) && Number.isInteger(qty) && qty > 0 && qty <= 99) lines[id] = qty;
    });
    if (Object.keys(lines).length === 0) return false;

    state.lines = lines;
    state.name = typeof bill.n === "string" ? bill.n.slice(0, 40) : "";
    billDue = Number(bill.t) || 0;
    billExpires = bill.e === undefined ? EXPIRY_DEFAULT : clampDays(bill.e);
    billPaid = bill.p === 1 || bill.p === "1" || bill.p === true;
    state.discount = clampDiscount(bill.d);
    state.discountReason = typeof bill.r === "string" ? bill.r.slice(0, 60) : "";
    billedEl.value = state.name;
    discountInput.value = state.discount > 0 ? String(state.discount) : "";
    reasonInput.value = state.discountReason;
    save();

    billActive = true;
    document.body.dataset.bill = "1";
    billBanner.hidden = false;
    billName.textContent = state.name.trim() || "you";
    showDue();
    updateBillPreview();
    return true;
  }

  function leaveBillView() {
    if (!billActive) return;
    billActive = false;
    billDue = 0;
    billPaid = false;
    billExpires = 0;
    delete document.body.dataset.bill;
    billBanner.hidden = true;
    billDueEl.hidden = true;
    billDueEl.classList.remove("late");
    billPaidEl.hidden = true;
    billNoteEl.hidden = true;
    billPaidBtn.hidden = true;
    billedEl.readOnly = false;
    document.title = PAGE_TITLE;
    if (PAGE_DESC_META) PAGE_DESC_META.content = PAGE_DESC;
    history.replaceState(null, "", location.pathname + location.search);
  }

  discountInput.addEventListener("input", () => {
    state.discount = clampDiscount(discountInput.value);
    save();
    render();
  });

  discountInput.addEventListener("blur", () => {
    discountInput.value = state.discount > 0 ? String(state.discount) : "";
  });

  reasonInput.addEventListener("input", () => {
    state.discountReason = reasonInput.value.slice(0, 60);
    save();
    render();
  });

  expiryInput.addEventListener("input", () => {
    state.expires = clampDays(expiryInput.value);
    save();
    render();
  });

  expiryInput.addEventListener("blur", () => {
    expiryInput.value = state.expires ? String(state.expires) : "0";
  });

  adminUnlockBtn.addEventListener("click", tryUnlock);

  adminPass.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      tryUnlock();
    }
  });

  // paid or unpaid sits in the link itself, so the due line stops nagging
  billPaidBtn.addEventListener("click", () => {
    if (!billActive) return;
    const before = encodeBill(billDue, billPaid, billExpires);
    billPaid = !billPaid;
    const after = encodeBill(billDue, billPaid, billExpires);
    history.replaceState(null, "", location.pathname + location.search + "#bill=" + after);
    const list = readLedger();
    if (list.some((entry) => entry.code === before)) {
      writeLedger(
        list.map((entry) =>
          entry.code === before ? Object.assign({}, entry, { code: after, paid: billPaid }) : entry
        )
      );
      renderLedger();
    }
    showDue();
    render();
  });

  printBtn.addEventListener("click", () => {
    const when = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    printMeta.textContent = "Kamal\u2019s work tab \u00b7 " + billedName() + " \u00b7 " + when;
    window.print();
  });

  toastUndo.addEventListener("click", undoRemove);

  window.addEventListener("hashchange", render);

  shareBtn.addEventListener("click", async () => {
    const code = encodeBill(Date.now(), false);
    const link = billLink(code);
    addBillToLedger(code);
    shareUrl.hidden = true;
    try {
      await navigator.clipboard.writeText(link);
      shareBtn.textContent = "Link copied";
    } catch (err) {
      shareUrl.value = link;
      shareUrl.hidden = false;
      shareUrl.select();
      shareBtn.textContent = "Copy the link below";
    }
    setTimeout(() => {
      shareBtn.textContent = "Share this tab";
    }, 2400);
  });

  searchEl.addEventListener("input", applyFilter);

  searchEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      searchEl.value = "";
      applyFilter();
    }
  });

  fallbackAdd.addEventListener("click", () => {
    addExtra(searchEl.value.trim());
    save();
    render();
    searchEl.value = "";
    applyFilter();
    searchEl.focus();
  });

  settleBtn.addEventListener("click", openSheet);

  cancelBtn.addEventListener("click", () => dialog.close("cancel"));

  payBtn.addEventListener("click", () => {
    settledTotal = totals().total;
    sendAmount.textContent = money(settledTotal);
    copyBtn.textContent = "Copy";
    updatePaySummary();
    confirmStep.hidden = true;
    sendStep.hidden = false;
    sendStep.scrollTop = 0;
    dialog.setAttribute("aria-labelledby", "send-title");
    closeBtn.focus();
  });

  backBtn.addEventListener("click", () => {
    settledTotal = null;
    sendStep.hidden = true;
    confirmStep.hidden = false;
    dialog.setAttribute("aria-labelledby", "settle-title");
    payBtn.focus();
  });

  payInputs.forEach((input) => input.addEventListener("change", updatePaySummary));

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      copyBtn.textContent = "Copied";
    } catch (err) {
      copyBtn.textContent = "Select it";
    }
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 2000);
  });

  closeBtn.addEventListener("click", () => dialog.close("settled"));

  dialog.addEventListener("close", () => {
    // only a finished tab clears. "Not yet" leaves the tab as it was.
    if (dialog.returnValue === "settled") {
      state.lines = {};
      save();
      settledTotal = null;
      leaveBillView();
      render();
    }
    payInputs.forEach((input) => {
      input.checked = false;
    });
    updatePaySummary();
  });

  load();
  discountInput.value = state.discount > 0 ? String(state.discount) : "";
  reasonInput.value = state.discountReason;
  expiryInput.value = state.expires ? String(state.expires) : "0";
  openBillFromUrl();
  renderLedger();
  render();
})();

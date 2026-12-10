(() => {
  "use strict";

  const STORE_KEY = "kamal-work-tab-v1";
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

  const EMAIL = "makekamalrich@gmail.com";

  let state = { lines: {}, name: "" };
  let settledTotal = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (saved.lines && typeof saved.lines === "object") {
          Object.keys(saved.lines).forEach((id) => {
            const qty = Number(saved.lines[id]);
            if (items.has(id) && Number.isInteger(qty) && qty > 0) {
              state.lines[id] = qty;
            }
          });
        }
        if (typeof saved.name === "string") state.name = saved.name.slice(0, 40);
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

  function totals() {
    let total = 0;
    let count = 0;
    Object.keys(state.lines).forEach((id) => {
      const item = items.get(id);
      if (!item) return;
      total += item.price * state.lines[id];
      count += state.lines[id];
    });
    return { total, count };
  }

  function removeLine(id) {
    const qty = state.lines[id] || 0;
    if (qty <= 1) delete state.lines[id];
    else state.lines[id] = qty - 1;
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
    const body = [
      "Work tab total: " + money(total),
      "Billed to: " + (state.name.trim() || "unnamed"),
      "Settling with: " + (ways.length ? ways.join(", ") : "not decided yet"),
    ].join("\n");
    sendLink.href =
      "mailto:" + EMAIL +
      "?subject=" + encodeURIComponent("Kamal's work tab") +
      "&body=" + encodeURIComponent(body);
  }

  function updatePaySummary() {
    const ways = chosenWays().map((way) => way.toLowerCase());
    if (ways.length === 0) {
      paySummary.textContent = "Nothing picked yet. Any of the three works.";
    } else if (ways.length === 1) {
      paySummary.textContent = "Settling with " + ways[0] + ".";
    } else {
      paySummary.textContent =
        "Settling with " + ways.slice(0, -1).join(", ") + " and " + ways[ways.length - 1] + ".";
    }
    setSendLink(settledTotal === null ? totals().total : settledTotal);
  }

  function render() {
    const { total, count } = totals();

    rows.forEach((row) => {
      const qty = state.lines[row.dataset.item] || 0;
      const price = Number(row.dataset.price) || 0;
      const badge = row.querySelector("[data-qty]");
      badge.textContent = qty > 0 ? "×" + qty : "";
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
        remove.focus({ preventScroll: true });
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
    if (total === 0) return;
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
    if (dialog.returnValue === "settled" || settledTotal !== null) {
      state.lines = {};
      save();
      settledTotal = null;
      render();
    }
    payInputs.forEach((input) => {
      input.checked = false;
    });
    updatePaySummary();
  });

  load();
  render();
})();

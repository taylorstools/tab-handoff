const container = document.getElementById("content");

function tabCount(n) {
  return n === 1 ? "1 tab" : `${n} tabs`;
}

async function render() {
  let devices;
  try {
    devices = await chrome.sessions.getDevices();
  } catch (e) {
    container.textContent = "Could not read synced devices: " + e.message;
    return;
  }

  if (!devices || devices.length === 0) {
    container.innerHTML =
      '<p class="empty">No other devices are syncing tabs right now. ' +
      "Turn on Chrome sync and enable open-tab syncing on both machines, " +
      "then give it a minute to propagate.</p>";
    return;
  }

  container.innerHTML = "";
  for (const device of devices) {
    const windows = device.sessions
      .map((s) => s.window)
      .filter(Boolean);

    const header = document.createElement("div");
    header.className = "device";

    const name = document.createElement("span");
    name.textContent = device.deviceName;
    header.appendChild(name);

    // Device-level button only when there's more than one window.
    if (windows.length > 1) {
      const allBtn = document.createElement("button");
      allBtn.className = "allbtn";
      allBtn.textContent = "Restore All";
      allBtn.addEventListener("click", () => restoreAll(windows, allBtn));
      header.appendChild(allBtn);
    }
    container.appendChild(header);

    windows.forEach((win) => {
      const tabs = win.tabs || [];

      const box = document.createElement("div");
      box.className = windows.length > 1 ? "window grouped" : "window";

      const head = document.createElement("div");
      head.className = "winhead";

      const title = document.createElement("span");
      title.className = "wincount";
      title.textContent = tabCount(tabs.length);

      const restoreBtn = document.createElement("button");
      restoreBtn.className = "restorebtn";
      restoreBtn.textContent = "Restore Window";
      restoreBtn.addEventListener("click", () => restoreWindow(win, restoreBtn));

      head.appendChild(title);
      head.appendChild(restoreBtn);
      box.appendChild(head);

      const list = document.createElement("ul");
      list.className = "tablist";
      tabs.forEach((t) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "tablink";
        link.textContent = t.title || t.url;
        link.href = t.url || "#";
        link.title = t.url || "";
        link.addEventListener("click", (e) => {
          e.preventDefault();
          if (!t.url) return;
          const background = e.ctrlKey || e.metaKey;
          chrome.tabs.create({ url: t.url, active: !background });
          if (!background) window.close();
        });
        li.appendChild(link);
        list.appendChild(li);
      });
      box.appendChild(list);

      container.appendChild(box);
    });
  }
}

// Reopen one window. Tries a native foreign-session restore first (keeps
// each tab's history); falls back to opening the URLs fresh. Returns
// whether anything opened, and never closes the popup itself.
async function openWindow(win) {
  try {
    if (win.sessionId) {
      await chrome.sessions.restore(win.sessionId);
      return true;
    }
  } catch (e) {
    // Foreign-session restore can be inconsistent — fall through.
  }
  const urls = (win.tabs || []).map((t) => t.url).filter(Boolean);
  if (urls.length) {
    await chrome.windows.create({ url: urls, focused: true });
    return true;
  }
  return false;
}

async function restoreWindow(win, btn) {
  btn.disabled = true;
  const ok = await openWindow(win);
  if (ok) window.close();
  else btn.disabled = false;
}

async function restoreAll(windows, btn) {
  btn.disabled = true;
  for (const win of windows) {
    await openWindow(win);
  }
  window.close();
}

render();

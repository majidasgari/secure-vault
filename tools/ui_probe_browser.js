/* Probe: the browser section (bookmarks + history) in the SPA.
 * Run:
 *   ./.venv/bin/python tools/ui_probe.py /tmp/browser.png tools/ui_probe_browser.js
 * The fixture (tools/ui_probe.py build_vault) seeds four bookmarks (including one unsafe
 * ``javascript:`` URL that must stay text, not a link) and 58 history visits (three recent
 * plus 55 older archive visits) so history paginates into two pages of 50 and 8.
 */
async function (lines, log, until, sleep) {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const text = (el) => (el ? el.textContent.trim() : "");
  const cardTitles = () => $$("#bookmarks-list .bm-card .bm-title").map(text);
  const findCard = (needle) => $$("#bookmarks-list .bm-card").find((card) => {
    return text(card.querySelector(".bm-title")).indexOf(needle) >= 0;
  });
  const findConfirm = () => $$(".modal-backdrop button").find((button) => {
    return button.classList.contains("primary") && button.classList.contains("danger");
  });

  // 1. the sidebar entry opens the browser view, with its tabs and count
  const nav = $('[data-nav="browser"]');
  log(!!nav && text(nav).indexOf("مرورگر") >= 0, "browser nav entry in the sidebar", text(nav));
  if (!nav) { return; }
  nav.click();
  await until(() => location.hash.indexOf("#/browser") === 0 &&
    $("#view-browser") && !$("#view-browser").hidden, "browser view");
  log(!!$("#view-browser") && !$("#view-browser").hidden, "browser view opens from the sidebar");
  log(text($("#tab-bookmarks")) === "بوک‌مارک‌ها" &&
    $("#tab-bookmarks").classList.contains("active") &&
    $("#tab-bookmarks").getAttribute("aria-selected") === "true",
    "the bookmarks tab is the active one", text($("#tab-bookmarks")));
  log(text($("#tab-history")) === "تاریخچه", "the history tab is labelled", text($("#tab-history")));
  const keyed = $$("#view-browser [data-i18n]").length;
  log(keyed > 0 && $$("#view-browser [data-i18n]").every((el) => {
    return (el.getAttribute("data-i18n") || "").indexOf("browser.") === 0;
  }), "every browser view label uses a browser.* key", String(keyed));

  await until(() => $$("#bookmarks-list .bm-card").length === 4, "four bookmark cards");
  log($$("#bookmarks-list .bm-card").length === 4, "the fixture's four bookmarks are listed",
    cardTitles().join(" | "));
  log(text($("#browser-total")).indexOf("4") >= 0, "#browser-total counts the bookmarks",
    text($("#browser-total")));
  log($("#btn-bookmark-new").hidden === false && $("#btn-browser-clear-history").hidden === true,
    "the bookmarks tab shows only its own head action");
  log($("#bookmarks-pagination").hidden === true,
    "the bookmark pager stays hidden for a single page of four bookmarks");

  // 2. a card carries title/link/category/description; category and search filter through the API
  const qtCard = findCard("QWebEngine");
  log(!!qtCard, "the Qt bookmark card exists");
  if (qtCard) {
    const title = qtCard.querySelector(".bm-title");
    log(text(title) === "مستندات Qt 6 — QWebEngine", "card title", text(title));
    log((title.getAttribute("href") || "").indexOf("doc.qt.io/qt-6/qtwebengine-overview.html") >= 0,
      "card title links to the URL", title.getAttribute("href"));
    log((text(qtCard.querySelector(".bm-cat")) === "کاری"), "card category chip",
      text(qtCard.querySelector(".bm-cat")));
    log(text(qtCard.querySelector(".bm-desc")).indexOf("مرجع صفحه‌های وب") >= 0,
      "card description", text(qtCard.querySelector(".bm-desc")));
    log(text(qtCard.querySelector(".bm-url")).indexOf("doc.qt.io") >= 0, "card shows the URL",
      text(qtCard.querySelector(".bm-url")));
  }
  const recipeCard = findCard("قورمه");
  log(!!recipeCard && text(recipeCard.querySelector(".bm-cat")) === "بدون دسته",
    "the uncategorized card shows the none chip",
    recipeCard ? text(recipeCard.querySelector(".bm-cat")) : "(missing)");
  const unsafeCard = findCard("آزمایش امنیت لینک");
  const unsafeTitle = unsafeCard ? unsafeCard.querySelector(".bm-title") : null;
  log(!!unsafeTitle && unsafeTitle.tagName === "SPAN" && !unsafeTitle.hasAttribute("href") &&
    unsafeTitle.classList.contains("is-disabled"),
    "the unsafe bookmark title is a non-clickable span",
    unsafeCard ? text(unsafeCard.querySelector(".bm-url")) : "(missing)");
  log($$('a[href^="javascript:"]').length === 0,
    "no javascript: anchor is rendered in the DOM");
  log($$("#bookmarks-list a[href]").every((link) => {
    return /^https?:\/\//i.test(link.getAttribute("href") || "");
  }), "the rendered bookmark links are all http(s)");

  const categorySelect = $("#bookmarks-category");
  const categoryOptions = Array.from(categorySelect.options).map((option) => option.textContent.trim());
  log(categoryOptions.some((label) => label.indexOf("همهٔ دسته‌ها") >= 0 && label.indexOf("4") >= 0),
    "the all-categories option counts every bookmark", categoryOptions.join(" | "));
  log(categoryOptions.some((label) => label.indexOf("بدون دسته") >= 0 && label.indexOf("1") >= 0),
    "the uncategorized option counts its one bookmark", categoryOptions.join(" | "));
  categorySelect.value = "__none__";
  categorySelect.dispatchEvent(new Event("change", { bubbles: true }));
  await until(() => $$("#bookmarks-list .bm-card").length === 1 &&
    !!findCard("قورمه"), "uncategorized filter");
  log($$("#bookmarks-list .bm-card").length === 1 && !!findCard("قورمه"),
    "filtering by «بدون دسته» leaves one card", cardTitles().join(" | "));
  categorySelect.value = "";
  categorySelect.dispatchEvent(new Event("change", { bubbles: true }));
  await until(() => $$("#bookmarks-list .bm-card").length === 4, "filter reset");
  log($$("#bookmarks-list .bm-card").length === 4, "clearing the category filter lists all four");

  const search = $("#bookmarks-search");
  search.value = "قورمه";
  $("#bookmarks-search-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await until(() => $$("#bookmarks-list .bm-card").length === 1 && !!findCard("قورمه"),
    "bookmark search");
  log($$("#bookmarks-list .bm-card").length === 1 && !!findCard("قورمه"),
    "searching the bookmarks leaves one card", cardTitles().join(" | "));
  log($("#bookmarks-pagination").hidden === true,
    "the bookmark pager stays hidden while searching");
  search.value = "";
  $("#bookmarks-search-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await until(() => $$("#bookmarks-list .bm-card").length === 4, "search cleared");
  log($$("#bookmarks-list .bm-card").length === 4, "clearing the search lists all four again");

  // 3. the bookmark dialog creates, edits and deletes
  $("#btn-bookmark-new").click();
  await until(() => !!$("#bm-title"), "bookmark dialog");
  log(!!$("#bm-title") && !!$("#bm-url") && !!$("#bm-desc") && !!$("#bm-category"),
    "the new bookmark dialog has its four fields");
  const chips = $$(".bm-cat-chip");
  log(!!$("#bm-cat-list") && $("#bm-cat-list").options.length >= 2 && chips.length >= 2,
    "the dialog suggests the existing categories", chips.map(text).join(" | "));
  const workChip = chips.find((chip) => text(chip) === "کاری");
  if (workChip) {
    workChip.click();
    log($("#bm-category").value === "کاری" && workChip.classList.contains("is-active"),
      "clicking a category chip fills the input", $("#bm-category").value);
  }
  $("#bm-url").value = "https://example.org/new-bookmark";
  $("#bm-title").value = "";
  $$("#modal-root .modal .actions button.primary")[0].click();
  const errorShown = await until(() => {
    const error = $("#modal-root .modal p.error");
    return error && !error.hidden && text(error) === "عنوان لازم است." ? error : null;
  }, "empty title error");
  log(!!errorShown && !!$("#bm-title"),
    "an empty title shows the exact error and keeps the dialog open",
    errorShown ? text(errorShown) : "(no error)");
  $("#bm-title").value = "بوک‌مارک آزمایشی";
  $("#bm-url").value = "https://example.org/new-bookmark";
  $("#bm-desc").value = "توضیح آزمایشی برای پروب";
  $("#bm-category").value = "آزمون";
  $$("#modal-root .modal .actions button.primary")[0].click();
  await until(() => !!findCard("بوک‌مارک آزمایشی") && !$("#bm-title"), "saved bookmark");
  log(!!findCard("بوک‌مارک آزمایشی"), "saving the dialog adds a fifth card", cardTitles().join(" | "));
  log(text($("#browser-total")).indexOf("5") >= 0, "the bookmark total follows the new card",
    text($("#browser-total")));
  log($("#bookmarks-pagination").hidden === true,
    "the bookmark pager stays hidden for five bookmarks");

  const createdCard = findCard("بوک‌مارک آزمایشی");
  createdCard.querySelector('.bm-actions button[title="ویرایش"]').click();
  await until(() => $("#bm-title") && $("#bm-title").value === "بوک‌مارک آزمایشی", "edit dialog");
  log($("#bm-title").value === "بوک‌مارک آزمایشی" &&
    $("#bm-url").value.indexOf("example.org/new-bookmark") >= 0 &&
    $("#bm-category").value === "آزمون", "the edit dialog is prefilled");
  $("#bm-title").value = "بوک‌مارک ویرایش‌شده";
  $$("#modal-root .modal .actions button.primary")[0].click();
  await until(() => !!findCard("بوک‌مارک ویرایش‌شده") && !findCard("بوک‌مارک آزمایشی"),
    "edited bookmark");
  log(!!findCard("بوک‌مارک ویرایش‌شده") && !findCard("بوک‌مارک آزمایشی"),
    "editing the title changes the card", cardTitles().join(" | "));

  findCard("بوک‌مارک ویرایش‌شده").querySelector(".bm-actions .row-action--danger").click();
  await until(() => !!findConfirm(), "bookmark delete confirmation");
  log(!!findConfirm(), "deleting a bookmark asks first");
  findConfirm().click();
  await until(() => $$("#bookmarks-list .bm-card").length === 4 &&
    !findCard("بوک‌مارک ویرایش‌شده"), "bookmark deleted");
  log($$("#bookmarks-list .bm-card").length === 4 && !findCard("بوک‌مارک ویرایش‌شده"),
    "confirming the deletion removes the card", cardTitles().join(" | "));
  log($("#bookmarks-pagination").hidden === true,
    "the bookmark pager remains hidden after delete returns to four");

  // 4. the history tab groups the days, paginates, scrolls, deletes one row and clears everything
  const vb = $("#view-browser");
  log(getComputedStyle(vb).overflowY === "auto", "the browser view itself scrolls",
    getComputedStyle(vb).overflowY);
  $("#tab-history").click();
  await until(() => location.hash === "#/browser/history" &&
    $("#browser-history-pane") && !$("#browser-history-pane").hidden &&
    $$("#history-list .hist-row").length === 50, "history view");
  log(!$("#browser-history-pane").hidden && $("#tab-history").classList.contains("active"),
    "the history tab opens its pane");
  log($("#btn-browser-clear-history").hidden === false && $("#btn-bookmark-new").hidden === true,
    "the history tab shows only its own head action");
  const days = $$("#history-list .hist-day").map(text);
  log(days.length >= 2 && days[0].indexOf("امروز") === 0 && days[1].indexOf("دیروز") === 0,
    "history day headings name today and yesterday", days.slice(0, 4).join(" | "));
  const rows = $$("#history-list .hist-row");
  log(rows.length === 50, "the first history page lists 50 of 58 visits", String(rows.length));
  log(text($("#history-page-info")) === "نمایش ۱ تا ۵۰ از ۵۸",
    "the history pager reports the first page range", text($("#history-page-info")));
  const times = rows.map((row) => text(row.querySelector(".hist-time")));
  log(times.every((time) => /^[0-9۰-۹]{2}:[0-9۰-۹]{2}$/.test(time)),
    "every history row shows a HH:MM time", times.join(" | "));
  const historyTitles = rows.map((row) => text(row.querySelector(".hist-title")));
  log(historyTitles.some((title) => title.indexOf("QWebEngine") >= 0) &&
    historyTitles.some((title) => title.indexOf("قورمه") >= 0),
    "history rows show their titles", historyTitles.join(" | "));
  log(text($("#browser-total")).indexOf("58") >= 0, "#browser-total counts the visits",
    text($("#browser-total")));

  vb.scrollTop = 300;
  await sleep(50);
  log(vb.scrollTop > 0, "the browser view can scroll with a full history page",
    "scrollTop=" + vb.scrollTop + " scrollHeight=" + vb.scrollHeight +
    " clientHeight=" + vb.clientHeight);

  const pageButtons = () => $$("#history-page-controls .chats-page-btn");
  const page2Btn = pageButtons().find((button) => text(button) === "۲");
  log(!!page2Btn, "the history pager has a page 2 button",
    pageButtons().map(text).join(" | "));
  if (page2Btn) {
    page2Btn.click();
    await until(() => $$("#history-list .hist-row").length === 8 &&
      text($("#history-page-info")) === "نمایش ۵۱ تا ۵۸ از ۵۸", "history page 2");
    log($$("#history-list .hist-row").length === 8,
      "the second history page lists the remaining 8 visits",
      String($$("#history-list .hist-row").length));
    log(text($("#history-page-info")) === "نمایش ۵۱ تا ۵۸ از ۵۸",
      "the history pager reports the second page range", text($("#history-page-info")));
    const prevBtn = pageButtons().find((button) => text(button) === "قبلی");
    log(!!prevBtn && !prevBtn.disabled, "the history pager has an enabled previous button");
    if (prevBtn) {
      const started = performance.now();
      prevBtn.click();
      let waited = 0;
      while ($$("#history-list .hist-row").length !== 50 && waited < 5000) {
        await sleep(5);
        waited += 5;
      }
      const elapsed = performance.now() - started;
      log($$("#history-list .hist-row").length === 50,
        "the previous button returns to 50 history rows",
        String($$("#history-list .hist-row").length));
      log(elapsed < 150, "rendering the 50-row history page stays under 150ms",
        elapsed.toFixed(1) + " ms");
    }
  }

  $$("#history-list .hist-row")[0].querySelector(".row-action--danger").click();
  await until(() => !!findConfirm(), "history delete confirmation");
  log(!!findConfirm(), "deleting a history row asks first");
  findConfirm().click();
  await until(() => $$("#history-list .hist-row").length === 50 &&
    text($("#history-page-info")) === "نمایش ۱ تا ۵۰ از ۵۷", "history row deleted");
  log($$("#history-list .hist-row").length === 50 &&
    text($("#history-page-info")) === "نمایش ۱ تا ۵۰ از ۵۷",
    "confirming removes one history row and updates the total",
    text($("#history-page-info")));

  $("#btn-browser-clear-history").click();
  await until(() => !!findConfirm(), "clear history confirmation");
  log(!!findConfirm(), "clearing all history asks first");
  findConfirm().click();
  await until(() => $$("#history-list .hist-row").length === 0 &&
    !$("#history-empty").hidden, "history cleared");
  log($$("#history-list .hist-row").length === 0 && !$("#history-empty").hidden,
    "clearing the history leaves the empty state",
    text($("#history-empty")));
  log(text($("#browser-total")).indexOf("0") >= 0, "the history total resets to zero",
    text($("#browser-total")));

  // 5. switching the interface language re-renders this view in English
  window.vaultShellApp.setLanguage("en");
  await until(() => document.documentElement.lang === "en" &&
    text($("#tab-bookmarks")) === "Bookmarks" &&
    text($("#browser-crumb")) === "History", "english labels");
  log(document.documentElement.lang === "en" && text($("#tab-bookmarks")) === "Bookmarks",
    "changing the language re-renders the browser tabs", text($("#tab-bookmarks")));
  log(!$("#view-browser").hidden && text($("#browser-crumb")) === "History",
    "the browser view stays open after the language switch", text($("#browser-crumb")));
  window.vaultShellApp.setLanguage("fa");
  await until(() => document.documentElement.lang === "fa" &&
    text($("#tab-bookmarks")) === "بوک‌مارک‌ها", "persian labels");
  log(document.documentElement.lang === "fa" && text($("#tab-bookmarks")) === "بوک‌مارک‌ها",
    "the language switch back restores the Persian labels", text($("#tab-bookmarks")));
}

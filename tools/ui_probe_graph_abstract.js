/* Probe: the knowledge-graph card shows the clicked entity's abstract, loaded lazily and cached.
 *   ./.venv/bin/python tools/ui_probe.py /tmp/sv_graph_abstract.png tools/ui_probe_graph_abstract.js
 */
async function (lines, log, until, sleep) {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  async function api(method, params) {
    const response = await fetch("/api/call", {
      method: "POST",
      headers: {
        "X-Vault-Token": window.sessionStorage.getItem("vault_token") || "",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ method: method, params: params || {} })
    });
    const data = await response.json();
    if (!data.ok) {
      throw new Error(method + ": " + ((data.error && data.error.message) || "failed"));
    }
    return data.result;
  }

  const person = "/گراف دانش/افراد/آزمون فرد.md";
  const company = "/گراف دانش/شرکت ها/آزمون شرکت.md";
  const secure = "/گراف دانش/افراد/آزمون امن.md";

  await api("vault.mkdir", { path: "/گراف دانش/افراد" });
  await api("vault.mkdir", { path: "/گراف دانش/شرکت ها" });
  await api("vault.write_file", {
    path: person,
    content: "# آزمون فرد\n\nچکیدهٔ آزمون فرد برای probe.\n\n## بخش\n\n- جزئیات\n"
  });
  await api("vault.write_file", {
    path: company,
    content: "# آزمون شرکت\n\nچکیدهٔ آزمون شرکت برای probe.\n"
  });
  await api("vault.write_file", {
    path: secure,
    content: "# آزمون امن\n\nنباید دیده شود.\n"
  });
  await api("vault.set_sensitivity", { path: secure, level: "secretfile" });
  await api("vault.set_relations", {
    path: company,
    relations: [
      { label: "مدیر", target: person, value: "" },
      { label: "دسترسی", target: secure, value: "" }
    ]
  });

  // Wait for the app's own first route to finish before changing the hash, so the graph is not
  // loaded twice while the selection card is already open.
  await until(() => !!$("#view-welcome") && $("#view-welcome").hidden, "initial route settled");
  await sleep(1500);

  location.hash = "#/graph";
  await until(() => !!$("#graph-info") && !$("#view-graph").hidden &&
    !$("#graph-controls").hidden, "graph view");
  await sleep(500);

  async function selectByName(name) {
    const input = $("#graph-search");
    input.value = name;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const item = await until(() => $$(".graph-search-item").find((el) => el.textContent.indexOf(name) >= 0),
      "search result " + name);
    if (item) { item.click(); }
    return item;
  }

  // 1. the clicked entity's abstract sits above the action buttons, in the body text color
  const personItem = await selectByName("آزمون فرد");
  log(!!personItem, "the person node is reachable through graph search");
  await until(() => {
    const ab = $("#graph-info .graph-info__abstract");
    return ab && ab.textContent === "چکیدهٔ آزمون فرد برای probe.";
  }, "person abstract");
  const personAbstract = $("#graph-info .graph-info__abstract");
  log(!!personAbstract && personAbstract.textContent === "چکیدهٔ آزمون فرد برای probe.",
    "the card shows the clicked entity's abstract",
    personAbstract ? personAbstract.textContent : "(none)");

  const actions = $("#graph-info .graph-info__actions");
  const above = !!(personAbstract && actions &&
    (personAbstract.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING));
  log(above, "the abstract sits above the action buttons");
  log(!!personAbstract && personAbstract.dir === "auto", "the abstract carries dir=auto",
    personAbstract ? personAbstract.dir : "");
  const color = personAbstract ? getComputedStyle(personAbstract).color : "";
  log(!!color && color !== "rgb(0, 0, 0)", "the abstract has a readable computed color", color);

  // 2. another entity gets its own abstract
  const companyItem = await selectByName("آزمون شرکت");
  log(!!companyItem, "the company node is reachable through graph search");
  await until(() => {
    const ab = $("#graph-info .graph-info__abstract");
    return ab && ab.textContent === "چکیدهٔ آزمون شرکت برای probe.";
  }, "company abstract");
  const companyAbstract = $("#graph-info .graph-info__abstract");
  log(!!companyAbstract && companyAbstract.textContent === "چکیدهٔ آزمون شرکت برای probe.",
    "clicking another node shows its own abstract",
    companyAbstract ? companyAbstract.textContent : "(none)");

  // 3. a secretfile node shows no abstract, no error and opens no approval dialog
  const secureItem = await selectByName("آزمون امن");
  log(!!secureItem, "the secretfile node is reachable through graph search");
  await until(() => {
    const title = $("#graph-info .graph-info__title");
    return title && title.textContent.indexOf("آزمون امن") >= 0;
  }, "secret node card");
  await sleep(800);
  const secretAbstract = $("#graph-info .graph-info__abstract");
  log(secretAbstract === null, "a secretfile node shows no abstract",
    secretAbstract ? secretAbstract.textContent : "null");
  const modalRoot = $("#modal-root");
  log(!!modalRoot && modalRoot.children.length === 0,
    "no approval dialog or modal opened for the secretfile node",
    modalRoot ? modalRoot.textContent.trim().slice(0, 60) : "");

  // 4. going back to a cached node shows the abstract at once, without waiting
  const backItem = await selectByName("آزمون فرد");
  const cached = $("#graph-info .graph-info__abstract");
  log(!!backItem && !!cached && cached.textContent === "چکیدهٔ آزمون فرد برای probe.",
    "a revisited node shows its cached abstract immediately",
    cached ? cached.textContent : "(none)");
}

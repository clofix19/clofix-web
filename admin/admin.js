/* CloFix site admin: edit data/products.json in the browser. No inline HTML; all text via textContent. */
(function () {
  "use strict";
  var DRAFT_KEY = "clofix-admin-products-draft";
  var DATA_URL = "/data/products.json";
  var URL_OK = /^(\/(?!\/)\S*|https?:\/\/\S+)$/;
  var ID_OK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  var listEl = document.getElementById("list");
  var previewEl = document.getElementById("preview");
  var statusEl = document.getElementById("status");
  var countEl = document.getElementById("count");
  var products = [];

  function $(id) { return document.getElementById(id); }

  function say(message, kind) {
    statusEl.textContent = message || "";
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function slug(name) {
    return String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function normalize(list) {
    return (Array.isArray(list) ? list : []).map(function (p, i) {
      return {
        id: String(p.id || slug(p.name) || "product-" + (i + 1)),
        name: String(p.name || ""),
        tagline: String(p.tagline || ""),
        url: String(p.url || ""),
        badge: String(p.badge || ""),
        visible: p.visible !== false,
        order: i + 1
      };
    });
  }

  function problems(p, index) {
    var out = [];
    if (!p.name.trim()) out.push("Name is required.");
    if (p.name.length > 60) out.push("Name is longer than 60 characters.");
    if (p.tagline.length > 200) out.push("Tagline is longer than 200 characters.");
    if (!URL_OK.test(p.url)) out.push("Link must start with / or https://");
    if (p.badge.length > 20) out.push("Badge is longer than 20 characters.");
    if (!ID_OK.test(p.id)) out.push("ID may only contain a-z, 0-9 and dashes.");
    var dup = products.some(function (q, j) { return j !== index && q.id === p.id; });
    if (dup) out.push("ID is used by another product.");
    return out;
  }

  function allValid() {
    return products.every(function (p, i) { return problems(p, i).length === 0; });
  }

  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(products)); } catch (e) { /* storage may be off */ }
  }

  function field(labelText, value, onInput, opts) {
    opts = opts || {};
    var label = el("label", opts.full ? "full" : "");
    label.appendChild(document.createTextNode(labelText));
    var input = opts.multiline ? el("textarea") : el("input");
    if (!opts.multiline) input.type = "text";
    input.value = value;
    input.maxLength = opts.max || 200;
    input.autocomplete = "off";
    input.addEventListener("input", function () { onInput(input.value); });
    label.appendChild(input);
    return label;
  }

  function move(index, delta) {
    var target = index + delta;
    if (target < 0 || target >= products.length) return;
    var item = products.splice(index, 1)[0];
    products.splice(target, 0, item);
    changed(true);
  }

  function renderItem(p, index) {
    var errs = problems(p, index);
    var box = el("div", "item" + (p.visible ? "" : " hidden") + (errs.length ? " invalid" : ""));

    var head = el("div", "item-head");
    head.appendChild(el("span", "title", p.name || "New product"));
    var up = el("button", "btn small-btn", "Up");
    up.type = "button"; up.disabled = index === 0;
    up.addEventListener("click", function () { move(index, -1); });
    var down = el("button", "btn small-btn", "Down");
    down.type = "button"; down.disabled = index === products.length - 1;
    down.addEventListener("click", function () { move(index, 1); });
    var del = el("button", "btn small-btn ghost", "Delete");
    del.type = "button";
    del.addEventListener("click", function () {
      if (!window.confirm("Delete \"" + (p.name || "this product") + "\"?")) return;
      products.splice(index, 1);
      changed(true);
    });
    [up, down, del].forEach(function (b) { head.appendChild(b); });
    box.appendChild(head);

    var fields = el("div", "fields");
    function bind(key, transform) {
      return function (v) { p[key] = transform ? transform(v) : v; changed(false); };
    }
    fields.appendChild(field("Name", p.name, function (v) {
      p.name = v;
      changed(false);
    }, { max: 60 }));
    fields.appendChild(field("Link (e.g. /clofix-one)", p.url, bind("url")));
    fields.appendChild(field("Tagline", p.tagline, bind("tagline"), { full: true, multiline: true }));
    fields.appendChild(field("Badge (optional, e.g. New)", p.badge, bind("badge"), { max: 20 }));
    fields.appendChild(field("ID (lowercase, dashes)", p.id, bind("id", function (v) { return v.toLowerCase(); }), { max: 40 }));

    var vis = el("label", "check full");
    var cb = el("input");
    cb.type = "checkbox"; cb.checked = p.visible;
    cb.addEventListener("change", function () { p.visible = cb.checked; changed(true); });
    vis.appendChild(cb);
    vis.appendChild(document.createTextNode("Show on the homepage"));
    fields.appendChild(vis);
    box.appendChild(fields);

    errs.forEach(function (e) { box.appendChild(el("div", "err-text", e)); });
    return box;
  }

  function renderPreview() {
    previewEl.textContent = "";
    products.filter(function (p) { return p.visible && p.name.trim(); }).forEach(function (p) {
      var c = el("div", "pcard");
      var h = el("h3");
      h.appendChild(el("span", "", p.name));
      if (p.badge) h.appendChild(el("span", "badge", p.badge));
      c.appendChild(h);
      c.appendChild(el("p", "", p.tagline));
      previewEl.appendChild(c);
    });
    if (!previewEl.firstChild) previewEl.appendChild(el("p", "muted", "No visible products."));
  }

  function renderList() {
    listEl.textContent = "";
    products.forEach(function (p, i) { listEl.appendChild(renderItem(p, i)); });
    if (!products.length) listEl.appendChild(el("p", "muted", "No products yet. Add one."));
  }

  /** rebuild = true re-renders the editable list (needed for add/delete/move); typing only refreshes the rest. */
  function changed(rebuild) {
    products.forEach(function (p, i) { p.order = i + 1; });
    countEl.textContent = "(" + products.length + ")";
    saveDraft();
    if (rebuild) renderList();
    else refreshValidity();
    renderPreview();
    if (!allValid()) say("Fix the highlighted fields before saving.", "warn");
    else say("Unsaved changes are kept in this browser.", "");
  }

  function refreshValidity() {
    var items = listEl.children;
    products.forEach(function (p, i) {
      var box = items[i];
      if (!box) return;
      var title = box.querySelector(".title");
      if (title) title.textContent = p.name || "New product";
      var errs = problems(p, i);
      box.classList.toggle("invalid", errs.length > 0);
      Array.prototype.slice.call(box.querySelectorAll(".err-text")).forEach(function (n) { n.remove(); });
      errs.forEach(function (e) { box.appendChild(el("div", "err-text", e)); });
    });
  }

  function json() {
    return JSON.stringify({ version: 1, products: products }, null, 2) + "\n";
  }

  function requireValid() {
    if (allValid()) return true;
    say("Fix the highlighted fields first.", "err");
    return false;
  }

  function load(forceServer) {
    var draft = null;
    if (!forceServer) {
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { draft = null; }
    }
    if (Array.isArray(draft) && draft.length) {
      products = normalize(draft);
      changed(true);
      say("Loaded your unsaved draft from this browser.", "warn");
      return;
    }
    fetch(DATA_URL, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        products = normalize(data.products);
        changed(true);
        say("Loaded the current product list.", "ok");
      })
      .catch(function (e) {
        products = [];
        changed(true);
        say("Could not load " + DATA_URL + " (" + e.message + "). You can still add products and export them.", "err");
      });
  }

  $("addBtn").addEventListener("click", function () {
    var n = products.length + 1;
    products.push({ id: "product-" + n, name: "", tagline: "", url: "/", badge: "New", visible: true, order: n });
    changed(true);
    var last = listEl.lastElementChild;
    if (last) { var input = last.querySelector("input"); if (input) input.focus(); }
  });

  $("exportBtn").addEventListener("click", function () {
    if (!requireValid()) return;
    var blob = new Blob([json()], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "products.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    say("Downloaded products.json. Replace data/products.json in the repository and commit it.", "ok");
  });

  $("copyBtn").addEventListener("click", function () {
    if (!requireValid()) return;
    navigator.clipboard.writeText(json()).then(
      function () { say("JSON copied.", "ok"); },
      function () { say("Copy was blocked by the browser. Use Download instead.", "err"); }
    );
  });

  $("importFile").addEventListener("change", function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var list = Array.isArray(data) ? data : data.products;
        if (!Array.isArray(list)) throw new Error("expected a products array");
        products = normalize(list);
        changed(true);
        say("Imported " + products.length + " products.", "ok");
      } catch (e) {
        say("Could not import: " + e.message, "err");
      }
      ev.target.value = "";
    };
    reader.readAsText(file);
  });

  $("resetBtn").addEventListener("click", function () {
    if (!window.confirm("Discard your changes and reload the published list?")) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
    load(true);
  });

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  $("publishBtn").addEventListener("click", function () {
    if (!requireValid()) return;
    var repo = $("ghRepo").value.trim();
    var branch = $("ghBranch").value.trim() || "main";
    var token = $("ghToken").value.trim();
    var message = $("ghMsg").value.trim() || "Update products";
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { say("Repository must look like owner/name.", "err"); return; }
    if (!token) { say("Enter an access token to publish.", "err"); return; }

    var api = "https://api.github.com/repos/" + repo + "/contents/data/products.json";
    var headers = { Accept: "application/vnd.github+json", Authorization: "Bearer " + token, "X-GitHub-Api-Version": "2022-11-28" };
    say("Publishing…", "");
    fetch(api + "?ref=" + encodeURIComponent(branch), { headers: headers })
      .then(function (r) {
        if (r.status === 404) return null; // first publish
        if (!r.ok) throw new Error("GitHub said " + r.status + " while reading the file");
        return r.json();
      })
      .then(function (current) {
        var body = { message: message, content: utf8ToBase64(json()), branch: branch };
        if (current && current.sha) body.sha = current.sha;
        return fetch(api, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: JSON.stringify(body) });
      })
      .then(function (r) {
        if (!r.ok) throw new Error("GitHub said " + r.status + (r.status === 401 || r.status === 403 ? " (check the token permissions)" : ""));
        $("ghToken").value = "";
        try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
        say("Published. The site updates after GitHub Pages rebuilds (usually within a minute or two).", "ok");
      })
      .catch(function (e) { say("Publish failed: " + e.message, "err"); });
  });

  load(false);
})();

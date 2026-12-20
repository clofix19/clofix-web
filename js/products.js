/**
 * Homepage "Our Products" grid.
 * Reads /data/products.json (edited in /admin/). If the file cannot be loaded
 * (offline, file://), the static cards already in the page stay as they are.
 */
(function () {
  var grid = document.getElementById("cfProductsGrid");
  if (!grid) return;

  function text(tag, cls, value) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = value;
    return el;
  }

  function safeUrl(url) {
    // Only same-site paths and http(s) links; never javascript: or data: URLs.
    return /^(\/(?!\/)|https?:\/\/|#)/.test(url) ? url : "#";
  }

  function card(product) {
    var a = document.createElement("a");
    a.className = "cf-products__card";
    a.href = safeUrl(String(product.url || "#"));
    if (/^https?:/.test(a.getAttribute("href"))) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    var head = text("div", "cf-products__head", "");
    head.appendChild(text("h3", "cf-products__name notranslate", product.name));
    if (product.badge) head.appendChild(text("span", "cf-products__badge", product.badge));
    a.appendChild(head);
    a.appendChild(text("p", "cf-products__tagline", product.tagline || ""));
    a.appendChild(text("span", "cf-products__go", "Explore →"));
    return a;
  }

  var base = location.protocol === "file:" ? "data/products.json" : "/data/products.json";
  fetch(base, { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var list = (data.products || [])
        .filter(function (p) { return p && p.visible !== false && p.name; })
        .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      if (!list.length) return;
      grid.textContent = "";
      list.forEach(function (p) { grid.appendChild(card(p)); });
    })
    .catch(function () { /* keep the static fallback cards */ });
})();

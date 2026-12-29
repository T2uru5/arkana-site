/* Support page. Reads open JSON files from the same site, renders with textContent only.
   Card details live only in data/config.json. No external requests, no storage, no cookies. */
(function () {
  "use strict";
  var STATUS = { needed: "Нужно", collected: "Собрано", bought: "Куплено", received: "Получено" };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function load(name) {
    return fetch(new URL("../data/" + name + ".json", document.baseURI), { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(name + " " + r.status); return r.json(); });
  }
  function isHttps(u) {
    try { return new URL(u, document.baseURI).protocol === "https:"; } catch (e) { return false; }
  }
  function money(n) { return Math.round(n).toLocaleString("ru-RU").replace(/ /g, " ") + " ₸"; }
  function amountText(it) {
    if (typeof it.amount_text === "string" && it.amount_text) return { t: it.amount_text, tbd: false };
    if (typeof it.amount_kzt === "number") return { t: (it.approx ? "≈ " : "") + money(it.amount_kzt), tbd: false };
    return { t: "уточняется", tbd: true };
  }

  function renderItem(it) {
    var li = el("li", "need");
    li.appendChild(el("h3", "", it.title));
    li.appendChild(el("p", "", it.why));
    var meta = el("div", "meta");
    var a = amountText(it);
    if (it.status !== "received") meta.appendChild(el("span", "sum" + (a.tbd ? " tbd" : ""), a.t));
    var st = STATUS[it.status] ? it.status : "needed";
    meta.appendChild(el("span", "badge " + st, STATUS[st]));
    if (it.receipt_url && isHttps(it.receipt_url)) {
      var r = el("a", "receipt", "Чек");
      r.href = it.receipt_url; r.rel = "noopener";
      r.setAttribute("aria-label", "Чек: " + it.title);
      meta.appendChild(r);
    }
    li.appendChild(meta);
    return li;
  }

  function fail(node, msg) { clear(node); node.appendChild(el("span", "error", msg)); }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy") ? ok() : no(new Error("copy")); } catch (e) { no(e); }
      document.body.removeChild(t);
    });
  }

  function initPay() {
    var num = byId("card-number"), rec = byId("recipient"), btn = byId("copy-card"), st = byId("copy-status");
    load("config").then(function (c) {
      var card = String(c.CARD_NUMBER || "").replace(/\s+/g, "");
      if (!/^\d{16}$/.test(card) || !c.RECIPIENT_NAME) throw new Error("config");
      clear(num); num.textContent = card.replace(/(\d{4})(?=\d)/g, "$1 ");
      clear(rec); rec.textContent = String(c.RECIPIENT_NAME);
      btn.disabled = false;
      btn.addEventListener("click", function () {
        copyText(card).then(function () { st.textContent = "Номер карты скопирован."; })
          .catch(function () { st.textContent = "Не удалось скопировать. Выделите номер и скопируйте вручную."; });
        setTimeout(function () { st.textContent = ""; }, 6000);
      });
    }).catch(function () {
      var m = "Не удалось загрузить реквизиты. Не переводите деньги, пока не увидите их на этой странице.";
      fail(num, m); clear(rec);
    });
  }

  function initItems() {
    var list = byId("needs-list"), lt = byId("long-term"), got = byId("received-list");
    load("items").then(function (d) {
      clear(got); (d.received || []).forEach(function (it) { got.appendChild(renderItem(it)); });
      clear(list); (d.items || []).forEach(function (it) { list.appendChild(renderItem(it)); });
      clear(lt); if (d.long_term) lt.appendChild(renderItem(d.long_term));
    }).catch(function () {
      var m = "Не удалось загрузить список. Он лежит в открытом файле data/items.json.";
      clear(list); list.appendChild(el("li", "need", m)); clear(lt); clear(got);
    });
  }

  function initReports() {
    var list = byId("reports-list");
    load("reports").then(function (d) {
      clear(list);
      var rs = (d.reports || []);
      if (!rs.length) { list.appendChild(el("li", "", "Отчётов пока нет. Они будут появляться здесь.")); return; }
      rs.forEach(function (r) {
        var li = el("li");
        var ok = typeof r.url === "string" && (isHttps(r.url) && /^https:\/\//i.test(r.url) || /^(?![a-z][a-z0-9+.-]*:)(?!\/\/)(?!\\)[^\s]+$/i.test(r.url));
        if (ok) { var a = el("a", "", r.title || r.period); a.href = r.url; li.appendChild(a); }
        else li.appendChild(el("span", "", r.title || r.period));
        if (r.period) li.appendChild(el("span", "", " · " + r.period));
        list.appendChild(li);
      });
    }).catch(function () { clear(list); list.appendChild(el("li", "", "Не удалось загрузить список отчётов.")); });
  }

  function initSupporters() {
    var list = byId("supporters-list");
    load("supporters").then(function (d) {
      clear(list);
      var xs = (d.supporters || []).filter(function (s) { return s && s.consent_public === true && s.name; });
      if (!xs.length) { list.appendChild(el("li", "", "Пока список пуст.")); return; }
      xs.forEach(function (s) { list.appendChild(el("li", "", String(s.name))); });
    }).catch(function () { clear(list); list.appendChild(el("li", "", "Не удалось загрузить список.")); });
  }

  function init() { initPay(); initItems(); initReports(); initSupporters(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

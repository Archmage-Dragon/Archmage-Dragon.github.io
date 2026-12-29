/* vguft.me upgrade layer: contents drawer, search, deep links, copy buttons, optional newsletter signup. */
(function () {
  "use strict";
  var doc = document, $ = function (id) { return doc.getElementById(id); };
  var EXEC = document.documentElement.getAttribute("data-signup-endpoint");
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- contents drawer ---------- */
  var drawer = $("toc"), openBtn = $("toc-open"), lastFocus = null;
  function openToc() {
    lastFocus = doc.activeElement; drawer.hidden = false; openBtn.setAttribute("aria-expanded", "true");
    doc.documentElement.style.overflow = "hidden";
    setTimeout(function () { $("q").focus(); }, 30);
  }
  function closeToc(noFocus) {
    drawer.hidden = true; openBtn.setAttribute("aria-expanded", "false"); doc.documentElement.style.overflow = "";
    if (!noFocus && lastFocus) lastFocus.focus();
  }
  if (drawer && openBtn) {
    openBtn.addEventListener("click", openToc);
    drawer.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]")) closeToc();
      var a = e.target.closest("a[href^='#']");
      if (a) closeToc(true);
    });
    doc.addEventListener("keydown", function (e) {
      if (drawer.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); closeToc(); }
      if (e.key === "Tab") {
        var f = [].slice.call(drawer.querySelectorAll("a, button, input, summary")).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && doc.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && doc.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  /* ---------- current chapter in the header + TOC ---------- */
  var tocLinks = [].slice.call(doc.querySelectorAll("a[data-toc]"));
  var secs = tocLinks.map(function (a) { return $(a.getAttribute("data-toc")); });
  var cur = $("toc-cur"), active = -2, ticking = false;
  function syncActive() {
    ticking = false;
    var line = innerHeight * 0.3, idx = -1;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= line) idx = i; });
    if (idx === active) return; active = idx;
    tocLinks.forEach(function (a, i) { if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    if (cur) cur.textContent = idx >= 0 ? tocLinks[idx].textContent.replace(/^\d+/, function (n) { return n + " "; }).trim() : "";
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(syncActive); } }, { passive: true });
  addEventListener("resize", syncActive, { passive: true });
  syncActive();

  /* ---------- deep links on every chapter heading ---------- */
  [].slice.call(doc.querySelectorAll("section.section[id] > .head > h2")).forEach(function (h) {
    var id = h.closest("section").id, a = doc.createElement("a");
    a.className = "x-anchor"; a.href = "#" + id; a.textContent = "#";
    a.setAttribute("aria-label", "Link to this chapter");
    a.addEventListener("click", function (e) {
      var url = location.href.split("#")[0] + "#" + id;
      if (navigator.clipboard) { navigator.clipboard.writeText(url).then(function () { a.textContent = "Link copied"; setTimeout(function () { a.textContent = "#"; }, 1600); }, function () {}); }
      history.replaceState(null, "", "#" + id);
      e.preventDefault(); h.closest("section").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    h.appendChild(a);
  });

  /* ---------- search ---------- */
  var q = $("q"), res = $("q-res"), index = null;
  function buildIndex() {
    index = [].slice.call(doc.querySelectorAll("section.section[id], section.x-sub[id]")).map(function (s) {
      var eb = s.querySelector(".head__eyebrow"), h = s.querySelector("h2");
      var clone = s.cloneNode(true);
      [].slice.call(clone.querySelectorAll("svg, script, .katex-mathml, .x-anchor, form")).forEach(function (n) { n.remove(); });
      return { id: s.id, title: (eb ? eb.textContent + " — " : "") + (h ? h.textContent.replace(/#$/, "") : s.id), text: clone.textContent.replace(/\s+/g, " ") };
    });
  }
  function esc(t) { return t.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function run() {
    var term = q.value.trim().toLowerCase();
    if (!term) { res.innerHTML = ""; return; }
    if (!index) buildIndex();
    var words = term.split(/\s+/).filter(Boolean), out = [];
    index.forEach(function (e) {
      var lt = e.text.toLowerCase(), ltitle = e.title.toLowerCase(), score = 0, first = -1;
      for (var i = 0; i < words.length; i++) {
        var p = lt.indexOf(words[i]); if (p < 0 && ltitle.indexOf(words[i]) < 0) return;
        score += (ltitle.indexOf(words[i]) >= 0 ? 5 : 0) + (lt.split(words[i]).length - 1);
        if (first < 0 || (p >= 0 && p < first)) first = p;
      }
      var a = Math.max(0, first - 50), snip = (a > 0 ? "…" : "") + e.text.slice(a, a + 130) + "…";
      out.push({ e: e, score: score, snip: snip });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    var re = new RegExp("(" + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "gi");
    res.innerHTML = out.length ? out.slice(0, 8).map(function (o) {
      return '<li><a href="#' + o.e.id + '">' + esc(o.e.title) + "<small>" + esc(o.snip).replace(re, "<mark>$1</mark>") + "</small></a></li>";
    }).join("") : '<li class="x-search__none">No matches. Try another word.</li>';
  }
  if (q) { var t; q.addEventListener("input", function () { clearTimeout(t); t = setTimeout(run, 80); }); }

  /* ---------- copy buttons ---------- */
  [].slice.call(doc.querySelectorAll("[data-copy]")).forEach(function (b) {
    b.addEventListener("click", function () {
      var el = $(b.getAttribute("data-copy")); if (!el) return;
      var txt = el.textContent;
      var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, function () {});
      else { var r = doc.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { doc.execCommand("copy"); done(); } catch (e) {} }
    });
  });

  /* ---------- optional newsletter signup (never blocks reading) ---------- */
  var EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
  var relay = null, relayReady = null, pending = {}, seq = 0;
  function getRelay() {
    if (relayReady) return relayReady;
    relayReady = new Promise(function (resolve, reject) {
      var fr = doc.createElement("iframe");
      fr.title = "Newsletter signup service"; fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1;
      fr.style.cssText = "position:absolute;width:1px;height:1px;border:0;left:-9999px;top:0";
      var to = setTimeout(function () { relayReady = null; fr.remove(); reject(new Error("relay timeout")); }, 35000);
      addEventListener("message", function (e) {
        var d = e.data || {};
        if (!/googleusercontent\.com$|google\.com$/.test(new URL(e.origin).hostname)) return;
        if (d.type === "vguft-relay-ready") { clearTimeout(to); relay = e.source; resolve(relay); }
        if (d.type === "vguft-signup-result" && pending[d.id]) { pending[d.id](d.res || { outcome: "error" }); delete pending[d.id]; }
      });
      fr.src = EXEC + "?relay=1";
      doc.body.appendChild(fr);
    });
    return relayReady;
  }
  function signupOnce(email, name) {
    return getRelay().then(function (w) {
      return new Promise(function (resolve) {
        var id = "s" + (++seq); pending[id] = resolve;
        setTimeout(function () { if (pending[id]) { delete pending[id]; resolve({ outcome: "timeout" }); } }, 15000);
        w.postMessage({ type: "vguft-signup", id: id, email: email, name: name || "" }, "*");
      });
    });
  }
  function signup(email, name) {
    return signupOnce(email, name).then(function (r) {
      return (r && (r.outcome === "saved" || r.outcome === "refused")) ? r : signupOnce(email, name);
    }, function () { return signupOnce(email, name); });
  }
  var banner = $("sub-banner");
  function hideBanner(remember) {
    if (!banner) return; banner.hidden = true; doc.body.classList.remove("x-has-banner");
    if (remember) store.set("vguft-banner", remember);
  }
  [].slice.call(doc.querySelectorAll("form[data-signup]")).forEach(function (f) {
    var msg = f.querySelector(".x-subform__msg"), btn = f.querySelector("button[type=submit]");
    var em = f.querySelector("input[type=email]"), nm = f.querySelector("input[name=name]");
    if (store.get("vguft-email") && !em.value) em.value = store.get("vguft-email");
    em.addEventListener("focus", function () { getRelay().catch(function () {}); }, { once: true });
    function say(t, cls) { msg.textContent = t; msg.className = "x-subform__msg" + (cls ? " " + cls : ""); }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = em.value.trim(), name = nm ? nm.value.trim() : "";
      if (!email || email.length > 254 || !EMAIL.test(email)) { say("Please enter a valid email, like name@example.com.", "is-err"); em.setAttribute("aria-invalid", "true"); em.focus(); return; }
      em.removeAttribute("aria-invalid"); btn.disabled = true; say("Saving…");
      signup(email, name).then(function (r) {
        btn.disabled = false;
        if (r && r.outcome === "saved") {
          say("You're on the list. Thank you!", "is-ok"); store.set("vguft-email", email); store.set("vguft-banner", "subscribed");
          if (f.closest("#sub-banner")) setTimeout(function () { hideBanner("subscribed"); }, 1800);
        } else if (r && r.outcome === "refused") say("That email didn't go through: " + (r.refusal || "please check it."), "is-err");
        else say("We couldn't reach the signup service. Please try again in a minute, or message us on Telegram.", "is-err");
      }, function () { btn.disabled = false; say("We couldn't reach the signup service. Please try again in a minute, or message us on Telegram.", "is-err"); });
    });
  });
  if (banner) {
    banner.querySelector("[data-dismiss]").addEventListener("click", function () { hideBanner("dismissed"); });
    banner.addEventListener("keydown", function (e) { if (e.key === "Escape") hideBanner("dismissed"); });
    var seen = store.get("vguft-banner");
    if (!seen && !/#subscribe/.test(location.hash)) {
      var shown = false, show = function () {
        if (shown) return; shown = true; banner.hidden = false; doc.body.classList.add("x-has-banner");
        removeEventListener("scroll", onScroll);
      };
      var onScroll = function () { var g = $("gravity"); if (g && g.getBoundingClientRect().top < innerHeight) show(); };
      addEventListener("scroll", onScroll, { passive: true });
      var foot = $("subscribe");
      if (foot && window.IntersectionObserver) new IntersectionObserver(function (en) {
        if (en[0].isIntersecting && !banner.hidden) { banner.hidden = true; doc.body.classList.remove("x-has-banner"); }
      }).observe(foot);
      setTimeout(show, 45000);
    }
  }
})();

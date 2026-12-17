(function () {
  var host = window.parent, dragging = false, last = { t: 0, d: 0, playing: false };
  function $(id) { return document.getElementById(id); }
  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? String(h) + ":" : "") + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0");
  }
  function send(msg) { try { host.postMessage(msg, "*"); } catch (e) { } }

  function setCover(url) {
    var cover = $("cover"), bg = $("bgimg");
    if (url) {
      if (cover.dataset.src !== url) {
        var img = document.createElement("img");
        img.src = url; img.alt = ""; img.referrerPolicy = "no-referrer";
        cover.replaceChildren(img); cover.dataset.src = url;
        if (bg.dataset.src !== url) { bg.src = url; bg.dataset.src = url; bg.classList.add("on"); }
      }
    } else if (cover.dataset.src) {
      cover.dataset.src = ""; bg.classList.remove("on"); bg.removeAttribute("src");
      cover.innerHTML = '<div class="ph"><svg viewBox="0 0 24 24"><path d="M12 3a4 4 0 0 1 4 4v4a4 4 0 0 1-8 0V7a4 4 0 0 1 4-4z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg></div>';
    }
  }

  function paint() {
    var d = last.d || 0, t = Math.min(last.t || 0, d || 0), r = d > 0 ? t / d : 0;
    $("fill").style.width = (r * 100).toFixed(3) + "%";
    $("knob").style.left = (r * 100).toFixed(3) + "%";
    $("cur").textContent = fmt(t);
    $("dur").textContent = fmt(d);
    $("kvDur").textContent = d ? fmt(d) : "—";
    if (!dragging) {
      $("range").max = String(Math.max(1, Math.round(d || 1)));
      $("range").value = String(t);
    }
    $("toggle").innerHTML = last.playing
      ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z"/></svg>';
    $("toggle").setAttribute("aria-label", last.playing ? "暂停" : "播放");
    $("art").classList.toggle("spin", !!last.playing);
    $("right").classList.toggle("pulse", !!last.playing);
  }

  window.addEventListener("message", function (e) {
    var d = e.data || {};
    if (d.type === "pod-state") {
      if (!dragging) last.t = Number(d.position) || 0;
      last.d = Number(d.duration) || 0;
      last.playing = !!d.playing;
      $("title").textContent = d.title || "播客";
      $("sub").textContent = [d.show || "播客", d.date || ""].filter(Boolean).join(" · ");
      $("showName").textContent = d.show || "播客";
      $("epInfo").textContent = [d.title || "", d.date || ""].filter(Boolean).join("  ·  ");
      $("kvShow").textContent = d.show || "—";
      $("kvEp").textContent = d.title || "—";
      setCover(d.cover || "");
      paint();
    } else if (d.type === "pod-gone") {
      $("title").textContent = "播客已停止";
      $("sub").textContent = "";
      last.playing = false;
      paint();
    }
  });

  $("range").addEventListener("pointerdown", function () { dragging = true; });
  $("range").addEventListener("input", function () {
    var v = Number($("range").value) || 0;
    last.t = v; paint();
  });
  $("range").addEventListener("change", function () {
    dragging = false;
    send({ type: "pod-cmd", cmd: "seek", value: Number($("range").value) || 0 });
  });
  $("bar").addEventListener("click", function (e) {
    var r = $("bar").getBoundingClientRect();
    var p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    var v = p * (last.d || 0);
    last.t = v; $("range").value = String(v); paint();
    send({ type: "pod-cmd", cmd: "seek", value: v });
  });
  $("toggle").onclick = function () { send({ type: "pod-cmd", cmd: "toggle" }); };
  $("prev").onclick = function () { send({ type: "pod-cmd", cmd: "prev" }); };
  $("next").onclick = function () { send({ type: "pod-cmd", cmd: "next" }); };
  $("close").onclick = function () { send({ type: "pod-cmd", cmd: "close" }); };
  $("vol").oninput = function () { send({ type: "pod-cmd", cmd: "volume", value: Number(this.value) / 100 }); };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") send({ type: "pod-cmd", cmd: "close" });
    else if (e.code === "Space") { e.preventDefault(); send({ type: "pod-cmd", cmd: "toggle" }); }
  });

  /* ---------- 播放外观（背景动效） ---------- */
  var LOOKS = { none: "静态背景", aurora: "极光漫游", nebula: "星云呼吸", ripple: "月下涟漪", firefly: "林间萤火", meteor: "流星夜空" };
  function applyLook(k) {
    if (!Object.prototype.hasOwnProperty.call(LOOKS, k)) k = "aurora";
    document.documentElement.dataset.background = k;
    var name = $("look-name"); if (name) name.textContent = LOOKS[k];
    var cards = document.querySelectorAll(".look-card");
    for (var i = 0; i < cards.length; i++) cards[i].setAttribute("aria-pressed", String(cards[i].dataset.background === k));
    try { localStorage.setItem("kugou-pod-background", k); } catch (e) { }
  }
  var lookSaved = "aurora";
  try { lookSaved = localStorage.getItem("kugou-pod-background") || "aurora"; } catch (e) { }
  applyLook(lookSaved);
  var lookDialog = $("look-dialog");
  if (lookDialog) {
    $("look-open").onclick = function () { lookDialog.showModal(); };
    $("look-close").onclick = $("look-done").onclick = function () { lookDialog.close(); };
    document.querySelector(".look-grid").addEventListener("click", function (e) {
      var card = e.target.closest("[data-background]");
      if (card) applyLook(card.dataset.background);
    });
    lookDialog.addEventListener("click", function (e) {
      if (e.target !== lookDialog) return;
      var r = lookDialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) lookDialog.close();
    });
    lookDialog.addEventListener("close", function () { $("look-open").focus(); });
  }

  send({ type: "pod-hello" });
})();

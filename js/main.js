/* Müzeye Ses Ver — oynatıcı ve "eser bul" formu */
(function () {
  "use strict";
  /* Sayfa script olmadan da okunur; script yalnız oynatıcıyı ve eser bulmayı ekler. */

  var TOPLAM_ESER = document.querySelectorAll(".eser").length;

  /* ---------- Açılışta en üstten başla ----------
     Sayfa her açılışta (yenileme ve #eser-N içeren bağlantı dahil) kapaktan başlar:
     tarayıcının kaldığı yeri hatırlaması kapatılır, adresteki # silinir. */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (location.hash && history.replaceState) {
    history.replaceState(null, "", location.pathname + location.search);
  }
  /* Ziyaretçi sayfa yüklenirken kaydırmaya / dokunmaya başladıysa
     onu geri en üste çekme. */
  var ziyaretciHareketEtti = false;
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (olay) {
    window.addEventListener(olay, function () { ziyaretciHareketEtti = true; }, { once: true, passive: true });
  });
  function enUste() {
    if (ziyaretciHareketEtti) return;
    /* Yumuşak kaydırmayı anlık kapat: sayfa açılırken kayarak gitmesin */
    var kok = document.documentElement;
    var eski = kok.style.scrollBehavior;
    kok.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    kok.style.scrollBehavior = eski;
  }
  enUste();
  window.addEventListener("load", enUste);

  /* ---------- Oynatıcı ---------- */
  var TEL_YOLU = "M0 10 Q 12.5 0 25 10 T 50 10 T 75 10 T 100 10";

  var ikonlar =
    '<svg class="ikon-cal" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/></svg>' +
    '<svg class="ikon-durdur" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';

  function tel(sinif) {
    return (
      '<svg class="' + sinif + '" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + TEL_YOLU + '"/></svg>'
    );
  }

  function sure(saniye) {
    if (!isFinite(saniye)) return "0:00";
    var d = Math.floor(saniye / 60);
    var s = Math.floor(saniye % 60);
    return d + ":" + (s < 10 ? "0" : "") + s;
  }

  var calanSes = null;
  var calanKutu = null;

  function durdurDiger(kutu) {
    if (calanSes && calanKutu !== kutu) {
      calanSes.pause();
    }
  }

  document.querySelectorAll(".dinle").forEach(function (kutu) {
    var ad = kutu.getAttribute("data-ad");

    kutu.setAttribute("data-durum", "hazir");
    kutu.innerHTML =
      '<button type="button" class="dinle__dugme">' +
      '<span class="dinle__ikon">' + ikonlar + "</span>" +
      '<span class="dinle__yazi">Sesini dinle</span>' +
      '<span class="gizli">: ' + ad + "</span>" +
      "</button>" +
      '<div class="dinle__tel">' + tel("tel-taban") + tel("tel-ilerleme") + "</div>" +
      '<p class="dinle__durum" aria-live="polite"></p>';

    var dugme = kutu.querySelector(".dinle__dugme");
    var yazi = kutu.querySelector(".dinle__yazi");
    var durum = kutu.querySelector(".dinle__durum");
    var ses = null;

    function durumYaz(metin) { durum.textContent = metin; }

    function ayarla(yeni) {
      kutu.setAttribute("data-durum", yeni);
      /* Düğmenin adı durumu söyler ("Durdur" / "Sesini dinle"); ayrıca aria-pressed gerekmez */
      yazi.textContent = yeni === "caliyor" ? "Durdur" : "Sesini dinle";
      if (yeni === "hata") dugme.setAttribute("aria-disabled", "true");
    }

    function hazirla() {
      ses = new Audio();
      ses.preload = "none"; /* dosya yalnızca düğmeye basınca indirilir */
      ses.src = kutu.getAttribute("data-ses");

      ses.addEventListener("playing", function () {
        calanSes = ses;
        calanKutu = kutu;
        ayarla("caliyor");
      });
      ses.addEventListener("pause", function () {
        ayarla("hazir");
        if (ses.currentTime > 0 && !ses.ended) {
          durumYaz("Duraklatıldı, " + sure(ses.currentTime) + " / " + sure(ses.duration));
        }
      });
      ses.addEventListener("ended", function () {
        ayarla("hazir");
        kutu.style.setProperty("--ilerleme", "0%");
        durumYaz("Kayıt bitti. Tekrar dinlemek için düğmeye basın.");
      });
      ses.addEventListener("timeupdate", function () {
        if (!ses.duration) return;
        kutu.style.setProperty("--ilerleme", (ses.currentTime / ses.duration) * 100 + "%");
        durumYaz(sure(ses.currentTime) + " / " + sure(ses.duration));
      });
      ses.addEventListener("error", function () {
        ayarla("hata");
        durumYaz("Bu eserin ses kaydı henüz eklenmedi.");
      });
    }

    dugme.addEventListener("click", function () {
      if (kutu.getAttribute("data-durum") === "hata") return;
      if (!ses) hazirla();
      if (ses.paused) {
        durdurDiger(kutu);
        durumYaz("Yükleniyor…");
        var p = ses.play();
        if (p && p.catch) {
          p.catch(function (hataNesnesi) {
            if (hataNesnesi && hataNesnesi.name === "NotAllowedError") {
              ayarla("hazir");
              durumYaz("Tarayıcı sesi engelledi. Çalmak için düğmeye tekrar basın.");
            } else if (kutu.getAttribute("data-durum") !== "hata") {
              ayarla("hata");
              durumYaz("Bu eserin ses kaydı henüz eklenmedi.");
            }
          });
        }
      } else {
        ses.pause();
      }
    });
  });

  /* ---------- Eser numarasıyla bul ---------- */
  var form = document.getElementById("bul");
  if (form) {
    var giris = form.querySelector("input");
    var hata = form.querySelector(".bul__hata");

    form.addEventListener("submit", function (olay) {
      olay.preventDefault();
      var no = parseInt(giris.value, 10);
      if (!no || no < 1 || no > TOPLAM_ESER) {
        giris.setAttribute("aria-invalid", "true");
        hata.textContent = "1 ile " + TOPLAM_ESER + " arasında bir eser numarası yazın.";
        giris.focus();
        return;
      }
      giris.removeAttribute("aria-invalid");
      hata.textContent = "";
      var hedef = document.getElementById("eser-" + no);
      history.pushState(null, "", "#eser-" + no);
      hedef.scrollIntoView();
      hedef.querySelector("h2").focus({ preventScroll: true });
    });

    /* Üst çubuktaki "Eser bul" kutuya gidince imleç de oraya geçsin,
       telefonda klavye açılsın */
    document.querySelectorAll('a[href="#bul"]').forEach(function (bag) {
      bag.addEventListener("click", function () {
        /* tarayıcı bağlantıyı açtıktan sonra odakla, yoksa odak sıfırlanır */
        setTimeout(function () { giris.focus({ preventScroll: true }); }, 0);
      });
    });

    giris.addEventListener("input", function () {
      if (giris.getAttribute("aria-invalid")) {
        giris.removeAttribute("aria-invalid");
        hata.textContent = "";
      }
    });
  }
})();

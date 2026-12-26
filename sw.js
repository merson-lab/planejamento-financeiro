// Service worker do Meu Financeiro.
// Arquivos do app: tenta a internet primeiro (assim toda atualização aparece na hora) e, sem
// internet, usa a última cópia guardada.
// Bibliotecas, fontes e imagens de outros sites: têm versão fixa, então usa a cópia guardada primeiro.
// Os dados do usuário NÃO ficam aqui: ficam no armazenamento do próprio app e no Firebase.
var CACHE = "planejamento-v12";
var CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-512-maskable.png"];
var LIBS = [
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js",
  "https://cdn.jsdelivr.net/npm/twemoji@14.0.2/dist/twemoji.min.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js"
];
var HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com", "images.unsplash.com"];

function daBiblioteca(url) {
  return HOSTS.indexOf(url.hostname) >= 0 || (url.hostname === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0);
}
// Só guarda respostas confirmadas (status 200), para nunca guardar um erro.
function buscarEGuardar(endereco) {
  return fetch(endereco, { mode: "cors", credentials: "omit" }).then(function (res) {
    if (!res.ok) throw new Error("status " + res.status);
    var copia = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(endereco, copia); }).catch(function () {}).then(function () { return res; });
  });
}

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(
        CORE.map(function (u) { return c.add(u).catch(function () {}); })
          .concat(LIBS.map(function (u) { return buscarEGuardar(u).catch(function () {}); }))
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k.indexOf("planejamento-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (!daBiblioteca(url)) return;   // Firebase (login e dados) e outros: o navegador resolve
    e.respondWith(
      caches.match(req.url).then(function (hit) {
        return hit || buscarEGuardar(req.url).catch(function () { return fetch(req); });
      })
    );
    return;
  }

  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copia); }).catch(function () {}); }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});

// Tocar no aviso abre o app.
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) {
      return l.length ? l[0].focus() : self.clients.openWindow("./");
    })
  );
});

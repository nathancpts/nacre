// Vérifie que le moteur web du téléphone est assez récent. Écrit en JavaScript ancien exprès.
(function () {
  if ('structuredClone' in window && window.CSS && CSS.supports && CSS.supports('color', 'color-mix(in srgb, red, blue)')) return;
  window.__vieux = true;
  var N = window.NacreNative, url = 'https://play.google.com/store/apps/details?id=com.google.android.webview';
  document.addEventListener('DOMContentLoaded', function () {
    var r = document.getElementById('root');
    r.innerHTML = '<div style="padding:96px 28px;font:400 17px/1.45 system-ui,sans-serif;color:#26232b"><h1 style="font-size:30px;font-weight:500;line-height:1.15;margin:0 0 14px">Une mise à jour est nécessaire</h1><p style="margin:0 0 14px">Nacre utilise « Android System WebView », un composant de ton téléphone. Sa version est trop ancienne ici.</p><p style="margin:0 0 28px">Mets-le à jour dans le Play Store, ainsi que Chrome, puis rouvre Nacre.</p><button id="maj" style="font:600 17px system-ui,sans-serif;color:#fff;background:#26232b;border:0;border-radius:99px;padding:16px 28px">Ouvrir le Play Store</button></div>';
    document.getElementById('maj').onclick = function () { if (N) N.open(url); else window.open(url); };
    if (N) N.ready();
  });
})();

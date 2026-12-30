const CACHE_NAME = 'localtools-pwa-v21';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css',
  './css/components.css',
  './css/layout.css',
  './css/themes.css',
  './core/app.js',
  './core/color.js',
  './core/handoff.js',
  './core/home.js',
  './core/image.js',
  './core/pdf.js',
  './core/registry.js',
  './core/router.js',
  './core/storage.js',
  './core/utils.js',
  './components/categoryWheel.js',
  './components/commandPalette.js',
  './components/copy.js',
  './components/dataModal.js',
  './components/download.js',
  './components/dropzone.js',
  './components/fileList.js',
  './components/progress.js',
  './components/sendTo.js',
  './components/shortcutsModal.js',
  './components/toast.js',
  './tools/pdf/merge-pdf/tool.js',
  './tools/pdf/split-pdf/tool.js',
  './tools/pdf/organize-pdf/tool.js',
  './tools/pdf/images-to-pdf/tool.js',
  './tools/pdf/pdf-to-images/tool.js',
  './tools/pdf/watermark-pdf/tool.js',
  './tools/pdf/page-numbers-pdf/tool.js',
  './tools/pdf/compress-pdf/tool.js',
  './tools/image/compress-image/tool.js',
  './tools/image/resize-image/tool.js',
  './tools/image/convert-image/tool.js',
  './tools/image/crop-image/tool.js',
  './tools/image/metadata-stripper/tool.js',
  './tools/creator/social-resize/tool.js',
  './tools/creator/social-resize/canvas.js',
  './tools/creator/carousel-splitter/tool.js',
  './tools/creator/carousel-splitter/canvas.js',
  './tools/creator/thumbnail-maker/tool.js',
  './tools/creator/thumbnail-maker/canvas.js',
  './tools/creator/caption-hashtag-counter/tool.js',
  './tools/creator/caption-hashtag-counter/counter.js',
  './tools/developer/json-formatter/tool.js',
  './tools/developer/base64/tool.js',
  './tools/developer/url-encoder/tool.js',
  './tools/developer/uuid-generator/tool.js',
  './tools/developer/regex-tester/tool.js',
  './tools/developer/markdown-previewer/tool.js',
  './tools/developer/snippet-vault/tool.js',
  './tools/developer/jwt-decoder/tool.js',
  './tools/design/color-tool/tool.js',
  './tools/design/gradient-generator/tool.js',
  './tools/design/box-shadow/tool.js',
  './tools/design/border-radius/tool.js',
  './tools/text/text-utilities/tool.js',
  './tools/text/diff-checker/tool.js',
  './tools/utilities/password-generator/tool.js',
  './tools/utilities/qr-generator/tool.js',
  './vendor/qrcode-generator/qrcode.mjs',
  './vendor/qrcode-generator/qrcode_UTF8.mjs',
  './vendor/pdf-lib/pdf-lib.esm.min.js',
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
  './vendor/jszip/jszip.min.js',
  './vendor/marked/marked.esm.js',
  './vendor/dompurify/purify.es.mjs',
  './vendor/gsap/index.js',
  './vendor/gsap/gsap-core.js',
  './vendor/gsap/CSSPlugin.js',
  './vendor/gsap/Draggable.js',
  './vendor/gsap/InertiaPlugin.js',
  './vendor/gsap/utils/matrix.js',
  './vendor/gsap/utils/VelocityTracker.js',
  './assets/icons/favicon.svg',
  './assets/icons/favicon-16.png',
  './assets/icons/favicon-32.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (url.pathname.includes('/vendor/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

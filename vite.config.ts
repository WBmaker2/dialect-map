import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";

// media-src에 data:를 허용하는 이유: 제작 마법사에서 붙인 30KB 이하 음원을
// data URL로 교사 팩 JSON에 담아 오프라인에서도 재생하기 때문이다.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'";

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

/**
 * 빌드가 끝나면 dist 파일 목록을 읽어 서비스 워커를 생성한다.
 * - 앱 셸·텍스트 콘텐츠·아이콘은 설치 시 선캐시한다.
 * - 음원(audio/)은 첫 재생 시 런타임 캐시에 담는다(용량·저작권·선택 로드 이유).
 * - CSP는 빌드 결과에만 메타 태그로 넣어 개발 서버의 HMR을 막지 않는다.
 */
function dialectPwaPlugin(): Plugin {
  let outDir = resolve(process.cwd(), "dist");
  return {
    name: "dialect-pwa",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: CSP,
          },
          injectTo: "head-prepend",
        },
      ];
    },
    closeBundle() {
      const files = walk(outDir);
      const precache = files
        .map((file) => toPosix(relative(outDir, file)))
        .filter((file) => file !== "sw.js" && !file.startsWith("audio/"))
        .sort((a, b) => {
          if (a === "index.html") return -1;
          if (b === "index.html") return 1;
          return a.localeCompare(b);
        });
      // 파일 목록뿐 아니라 내용까지 해시에 넣는다. index.html·public 파일처럼 이름이 그대로인 파일이
      // 바뀌어도 서비스 워커가 새 버전으로 갱신되게 하기 위해서다.
      const version = createHash("sha256")
        .update(
          precache
            .map((path) => `${path}:${createHash("sha256").update(readFileSync(join(outDir, path))).digest("hex")}`)
            .join("\n"),
        )
        .digest("hex")
        .slice(0, 12);

      const sw = `/* 방언 지도 서비스 워커 — 빌드 시 자동 생성 */
const PRECACHE = 'dialect-map-precache-${version}';
const AUDIO_CACHE = 'dialect-map-audio-v2';
const PRECACHE_PATHS = ${JSON.stringify(precache)};
const PRECACHE_URLS = PRECACHE_PATHS.map((path) => new URL(path, self.registration.scope).href);
const INDEX_URL = new URL('index.html', self.registration.scope).href;
const META_URL = new URL('__precache_meta__', self.registration.scope).href;

self.addEventListener('install', (event) => {
  // 새 버전은 기다린다(skipWaiting 없음). 이미 열린 탭이 옛 캐시의 index.html과 자산을 함께 쓰는 동안
  // 옛 캐시를 지워 화면이 비는 일을 막기 위해서다.
  event.waitUntil(
    caches.open(PRECACHE).then(async (cache) => {
      await cache.addAll(PRECACHE_URLS);
      // 이 캐시가 어느 서비스 워커 버전의 것인지 표시해 둔다.
      await cache.put(META_URL, new Response(PRECACHE));
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    for (const key of keys) {
      if (!key.startsWith('dialect-map-precache-') || key === PRECACHE) continue;
      const cache = await caches.open(key);
      const marker = await cache.match(META_URL);
      const meta = marker ? await marker.text() : null;
      if (meta === '__legacy__') {
        // 이미 한 번 넘겨받은 이전 캐시는 이제 정리한다.
        await caches.delete(key);
      } else {
        // 이전 버전 캐시는 이번 한 번만 남긴다. 새 서비스 워커가 열린 페이지를 넘겨받아도
        // 옛 index.html이 찾는 옛 자산을 계속 내줄 수 있게 하기 위해서다. 다음 버전에서 정리된다.
        await cache.put(META_URL, new Response('__legacy__'));
      }
    }
    const latestKeys = await caches.keys();
    await Promise.all(
      latestKeys
        .filter((key) => key.startsWith('dialect-map-') && key !== PRECACHE && key !== AUDIO_CACHE && !key.startsWith('dialect-map-precache-'))
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

// 업데이트 안내에서 사용자가 ‘새로고침’을 눌렀을 때만 기다리던 새 버전을 활성화한다.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 음원: 캐시 퍼스트. 첫 재생 성공 후 오프라인에서도 재생할 수 있다.
  // 브라우저 오디오는 Range 요청을 보내므로, Range 헤더 없는 주소를 캐시 키로 삼아
  // 처음 한 번은 전체 파일(200)을 받아 캐시하고, 요청에 Range가 있으면 캐시에서 206 조각을 잘라 응답한다.
  if (url.pathname.includes('/audio/')) {
    event.respondWith((async () => {
      const cache = await caches.open(AUDIO_CACHE);
      const audioKey = new Request(url.origin + url.pathname, { method: 'GET' });

      async function serveWithRange(fullResponse, rangeHeader) {
        if (!rangeHeader) return fullResponse;
        const match = /^bytes=(\\d*)-(\\d*)$/.exec(rangeHeader.trim());
        if (!match) return fullResponse;
        const buffer = await fullResponse.clone().arrayBuffer();
        const total = buffer.byteLength;
        let start;
        let end;
        if (match[1] === '') {
          const suffix = Number(match[2]);
          if (!Number.isFinite(suffix) || suffix <= 0) return new Response('', { status: 416 });
          start = Math.max(0, total - suffix);
          end = total - 1;
        } else {
          start = Number(match[1]);
          end = match[2] === '' ? total - 1 : Math.min(Number(match[2]), total - 1);
        }
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
          return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
        }
        const headers = new Headers();
        headers.set('Content-Type', fullResponse.headers.get('Content-Type') || 'audio/mpeg');
        headers.set('Accept-Ranges', 'bytes');
        headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + total);
        headers.set('Content-Length', String(end - start + 1));
        return new Response(buffer.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });
      }

      const cached = await cache.match(audioKey);
      if (cached) {
        try {
          return await serveWithRange(cached, request.headers.get('range'));
        } catch {
          return cached;
        }
      }

      try {
        const fullResponse = await fetch(audioKey, { cache: 'no-store' });
        if (fullResponse.ok && fullResponse.status === 200) {
          await cache.put(audioKey, fullResponse.clone());
          return await serveWithRange(fullResponse, request.headers.get('range'));
        }
        return fullResponse;
      } catch {
        return new Response('', { status: 404, statusText: 'Audio not cached' });
      }
    })());
    return;
  }

  // 해시 라우팅 앱이므로 모든 페이지 이동은 index.html로 응답한다.
  // 현재 버전 캐시 → (이전 버전이 남아 있으면) 다른 캐시 → 네트워크 순서다.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(PRECACHE);
      const own = await cache.match(INDEX_URL);
      if (own) return own;
      const previous = await caches.match(INDEX_URL);
      if (previous) return previous;
      try {
        return await fetch(request);
      } catch {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })());
    return;
  }

  // 현재 버전 캐시에 없으면 이전 버전 캐시도 찾아본 뒤 네트워크로 간다.
  event.respondWith((async () => {
    const cache = await caches.open(PRECACHE);
    const own = await cache.match(request, { ignoreSearch: true });
    if (own) return own;
    const previous = await caches.match(request, { ignoreSearch: true });
    if (previous) return previous;
    try {
      return await fetch(request);
    } catch {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
`;

      writeFileSync(join(outDir, "sw.js"), sw, "utf8");
      console.log(`\n[PWA] sw.js 생성 · 선캐시 ${precache.length}개 파일 · 버전 ${version}`);
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [dialectPwaPlugin()],
  build: {
    target: "es2022",
    cssCodeSplit: false,
    sourcemap: false,
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    restoreMocks: true,
  },
});

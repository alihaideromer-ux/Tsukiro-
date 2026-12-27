import test from "node:test";
import assert from "node:assert/strict";
import { searchAniNeko, resolveAniNeko } from "../src/anineko.mjs";
import { isAllowedHost } from "../src/proxy-policy.mjs";

function withFetch(mock, run) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  return Promise.resolve().then(run).finally(() => { globalThis.fetch = original; });
}

test("AniNeko search parses the documented card layout and returns a provider-specific path", async () => {
  await withFetch(async input => {
    const url = new URL(input);
    assert.equal(url.hostname, "anineko.to");
    assert.equal(url.pathname, "/browser");
    assert.equal(url.searchParams.get("keyword"), "Frieren");
    return new Response('<article class="nv-anime-card"><h3 class="nv-anime-title"><a href="/watch/frieren" title="Frieren: Beyond Journey\'s End">Frieren</a></h3></article>');
  }, async () => {
    const result = await searchAniNeko("Frieren");
    assert.equal(result.provider, "AniNeko");
    assert.equal(result.results.length, 1);
    assert.equal(result.results[0].providerId, "/watch/frieren");
    assert.equal(result.results[0].score, 88);
  });
});

test("AniNeko resolves a Sub episode through its server button and a direct HLS embed", async () => {
  const requested = [];
  await withFetch(async (input, options) => {
    const url = new URL(input);
    requested.push(url.hostname + url.pathname);
    assert.equal(options.headers["User-Agent"].includes("Chrome/131"), true);
    if (url.hostname === "anineko.to" && url.pathname === "/watch/frieren") {
      return new Response('<article class="nv-info-episode-item"><a class="nv-info-episode-main" href="/watch/frieren/ep-1"><strong>Episode 1</strong><span>The Beginning</span></a></article>');
    }
    if (url.hostname === "anineko.to" && url.pathname === "/watch/frieren/ep-1") {
      return new Response('<button class="nv-server-btn" data-video="https://vibeplayer.site/embed/frieren">Main 1080p</button>');
    }
    if (url.hostname === "vibeplayer.site" && url.pathname === "/embed/frieren") {
      return new Response('<script>const file = "https://cdn.example/master.m3u8";</script>');
    }
    throw new Error("Unexpected AniNeko request " + url.href);
  }, async () => {
    const result = await resolveAniNeko({ title: "Frieren", providerId: "/watch/frieren", ep: 1, type: "sub" });
    assert.equal(result.found, true);
    assert.equal(result.available, true);
    assert.equal(result.sources.length, 1);
    assert.equal(result.sources[0].type, "hls");
    assert.equal(result.sources[0].quality, "1080p");
    assert.equal(result.sources[0].audio, "sub");
    assert.equal(result.sources[0].url, "https://cdn.example/master.m3u8");
    assert.deepEqual(requested, [
      "anineko.to/watch/frieren",
      "anineko.to/watch/frieren/ep-1",
      "vibeplayer.site/embed/frieren"
    ]);
  });
});

test("AniNeko does not claim Dub support", async () => {
  const result = await resolveAniNeko({ title: "Frieren", providerId: "/watch/frieren", ep: 1, type: "dub" });
  assert.equal(result.available, false);
  assert.equal(result.reason, "dub_not_supported");
});

test("AniNeko host policy is exact and rejects lookalike domains", () => {
  const env = { ALLOWED_HOSTS: "" };
  for (const host of ["anineko.to", "www.anineko.to", "vibeplayer.site", "embed.vibeplayer.site", "bibiemb.xyz", "otakuvid.online"]) {
    assert.equal(isAllowedHost(host, env), true, host);
  }
  for (const host of ["evil-anineko.to", "anineko.to.evil.test", "fakevibeplayer.site", "vibeplayer.site.evil"]) {
    assert.equal(isAllowedHost(host, env), false, host);
  }
});

test("AniNeko rejects invalid provider identities and unsupported embed hosts", async () => {
  await assert.rejects(
    resolveAniNeko({ title: "Frieren", providerId: "https://evil.example/watch/frieren", ep: 1, type: "sub" }),
    /Invalid AniNeko series ID/
  );
  await withFetch(async input => {
    const url = new URL(input);
    if (url.hostname === "anineko.to" && url.pathname === "/watch/frieren") {
      return new Response('<article class="nv-info-episode-item"><a class="nv-info-episode-main" href="/watch/frieren/ep-1"><strong>Episode 1</strong></a></article>');
    }
    if (url.hostname === "anineko.to" && url.pathname === "/watch/frieren/ep-1") {
      return new Response('<button class="nv-server-btn" data-video="https://evil.example/embed/frieren">Bad server</button>');
    }
    throw new Error("Unexpected request " + url.href);
  }, async () => {
    await assert.rejects(
      resolveAniNeko({ title: "Frieren", providerId: "/watch/frieren", ep: 1, type: "sub" }),
      /Unapproved AniNeko embed host/
    );
  });
});


test("AniNeko accepts whitespace around HTML attributes and its canonical www redirect", async () => {
  const requested = [];
  await withFetch(async (input, options) => {
    const url = new URL(input);
    requested.push(url.hostname);
    assert.equal(options.redirect, "manual");
    if (url.hostname === "anineko.to") {
      return new Response(null, { status: 301, headers: { Location: "https://www.anineko.to/browser?keyword=Frieren" } });
    }
    return new Response('<article class = "nv-anime-card"><h3 class = "nv-anime-title"><a href = "/watch/frieren" title = "Frieren">Frieren</a></h3></article>');
  }, async () => {
    const result = await searchAniNeko("Frieren");
    assert.equal(result.results.length, 1);
    assert.equal(result.results[0].providerId, "/watch/frieren");
    assert.deepEqual(requested, ["anineko.to", "www.anineko.to"]);
  });
});

test("AniNeko refuses redirects to unapproved hosts before following them", async () => {
  await withFetch(async () => new Response(null, {
    status: 302,
    headers: { Location: "https://evil.example/collect" }
  }), async () => {
    await assert.rejects(searchAniNeko("Frieren"), /redirected outside its approved provider hosts/);
  });
});

console.log("AniNeko provider tests passed.");

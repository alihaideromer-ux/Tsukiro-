export function isAllowedHost(hostname, env) {
  const allowed = (env.ALLOWED_HOSTS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
  // Xanime rotates media across xanivsrcN.org hosts. Trust only this exact
  // numbered hostname family; do not allow arbitrary suffixes or subdomains.
  if (/^xanivsrc\d+\.org$/.test(host)) return true;
  // AnimeGG pages and embeds are served from this provider domain.
  if (host === "animegg.org" || host.endsWith(".animegg.org")) return true;
  // AniNeko and the embed hosts used by its documented generic player adapter.
  const aninekoHosts = ["anineko.to","vibeplayer.site","bibiemb.xyz","otakuvid.online"];
  if (aninekoHosts.some(domain => host === domain || host.endsWith("." + domain))) return true;
  // MegaPlay media delivery may rotate among these associated CDN families.
  const megaplayMedia = ["kotocdn.site","mewstream.buzz","lostproject.club","voltara.click"];
  if (megaplayMedia.some(domain => host === domain || host.endsWith("." + domain))) return true;
  return allowed.some(domain => host === domain || host.endsWith("." + domain));
}

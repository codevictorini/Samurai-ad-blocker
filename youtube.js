// YouTube: sla advertenties over en verberg advertentieblokken.
(async () => {
  let enabled = true;
  let whitelist = [];
  try {
    const data = await chrome.storage.local.get(["enabled", "whitelist"]);
    if (data.enabled === false) enabled = false;
    whitelist = data.whitelist || [];
  } catch (e) {
    return;
  }
  if (!enabled) return;
  if (whitelist.some((h) => h === "youtube.com" || h.endsWith(".youtube.com"))) return;

  const css = `
    #masthead-ad,
    #player-ads,
    ytd-ad-slot-renderer,
    ytd-in-feed-ad-layout-renderer,
    ytd-banner-promo-renderer,
    ytd-statement-banner-renderer,
    ytd-promoted-sparkles-web-renderer,
    ytd-promoted-video-renderer,
    ytd-display-ad-renderer,
    ytd-companion-slot-renderer,
    ytd-action-companion-ad-renderer,
    ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],
    .ytp-ad-overlay-container,
    .ytp-ad-overlay-slot,
    .video-ads.ytp-ad-module > .ytp-ad-overlay-slot,
    tp-yt-paper-dialog:has(ytd-enforcement-message-view-model) { display: none !important; }
  `;
  const style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  const skipButtons = [
    ".ytp-skip-ad-button",
    ".ytp-ad-skip-button",
    ".ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button-container button"
  ].join(",");

  function handleAds() {
    const player = document.querySelector(".html5-video-player");
    if (!player) return;
    const adShowing =
      player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");
    if (!adShowing) return;

    const video = player.querySelector("video.html5-main-video") || document.querySelector("video");
    if (video) {
      try {
        video.muted = true;
        video.playbackRate = 16;
        if (Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = video.duration;
        }
      } catch (e) {}
    }
    document.querySelectorAll(skipButtons).forEach((btn) => btn.click());
  }

  setInterval(handleAds, 300);
})();

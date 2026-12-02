// YouTube: sla resterende advertenties over en verberg advertentieblokken.
// Gebeurtenisgestuurd (MutationObserver) in plaats van continu pollen: veel minder CPU.
(async () => {
  let data;
  try {
    data = await chrome.storage.local.get(["enabled", "pausedUntil", "whitelist", "settings"]);
  } catch (e) {
    return;
  }
  if (data.enabled === false || (data.pausedUntil || 0) > Date.now()) return;
  if ((data.settings || {}).youtube === false) return;
  if ((data.whitelist || []).some((h) => h === "youtube.com" || h.endsWith(".youtube.com"))) return;

  const css = `
    #masthead-ad, #player-ads, ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer,
    ytd-banner-promo-renderer, ytd-statement-banner-renderer, ytd-promoted-sparkles-web-renderer,
    ytd-promoted-video-renderer, ytd-display-ad-renderer, ytd-companion-slot-renderer,
    ytd-action-companion-ad-renderer, .ytp-ad-overlay-container, .ytp-ad-overlay-slot,
    ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"],
    tp-yt-paper-dialog:has(ytd-enforcement-message-view-model) { display: none !important; }
  `;
  const style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  const skipSel = ".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button-container button";
  let fallback = 0;

  function handle() {
    const player = document.querySelector(".html5-video-player");
    if (!player) return;
    const ad = player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");
    if (!ad) {
      if (fallback) { clearInterval(fallback); fallback = 0; }
      return;
    }
    const video = player.querySelector("video.html5-main-video") || document.querySelector("video");
    if (video) {
      try {
        video.muted = true;
        video.playbackRate = 16;
        if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = video.duration;
      } catch (e) {}
    }
    document.querySelectorAll(skipSel).forEach((b) => b.click());
    // Alleen zolang er een advertentie speelt, tikt er een korte timer mee
    if (!fallback) fallback = setInterval(handle, 250);
  }

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; handle(); });
  };

  const start = () => {
    new MutationObserver(schedule).observe(document.documentElement, {
      subtree: true, attributes: true, attributeFilter: ["class"], childList: true
    });
    handle();
  };
  if (document.documentElement) start();
  else document.addEventListener("readystatechange", start, { once: true });
})();

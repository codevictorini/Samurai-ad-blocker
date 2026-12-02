// Draait in de pagina zelf (MAIN world) op YouTube:
// verwijdert advertentiegegevens uit de spelerdata voordat de speler ze ziet.
(() => {
  const prune = (o, depth) => {
    try {
      if (!o || typeof o !== "object" || (depth || 0) > 3) return o;
      if (Array.isArray(o)) {
        if (o.length <= 12) o.forEach((x) => prune(x, (depth || 0) + 1));
        return o;
      }
      if ("adPlacements" in o) o.adPlacements = [];
      if ("playerAds" in o) o.playerAds = [];
      if ("adSlots" in o) o.adSlots = [];
      if ("adBreakHeartbeatParams" in o) delete o.adBreakHeartbeatParams;
      if (o.playerResponse) prune(o.playerResponse, (depth || 0) + 1);
      if (o.response) prune(o.response, (depth || 0) + 1);
    } catch (e) {}
    return o;
  };

  try {
    const origParse = JSON.parse;
    JSON.parse = function (text, reviver) {
      return prune(origParse.call(this, text, reviver));
    };
  } catch (e) {}

  try {
    const origJson = Response.prototype.json;
    Response.prototype.json = function () {
      return origJson.apply(this, arguments).then((r) => prune(r));
    };
  } catch (e) {}

  try {
    let value;
    Object.defineProperty(window, "ytInitialPlayerResponse", {
      configurable: true,
      get() { return value; },
      set(v) { value = prune(v); }
    });
  } catch (e) {}
})();

import json, os, struct, zlib

OUT = "."
os.makedirs(f"{OUT}/rules", exist_ok=True)
os.makedirs(f"{OUT}/icons", exist_ok=True)

AD_DOMAINS = """
doubleclick.net googlesyndication.com googleadservices.com adservice.google.com
googletagservices.com 2mdn.net adnxs.com adsrvr.org advertising.com adform.net
amazon-adsystem.com criteo.com criteo.net taboola.com outbrain.com rubiconproject.com
pubmatic.com openx.net casalemedia.com indexww.com smartadserver.com moatads.com
adsafeprotected.com serving-sys.com mathtag.com contextweb.com yieldmo.com
sharethrough.com teads.tv media.net bidswitch.net 33across.com lijit.com sovrn.com
sonobi.com triplelift.com gumgum.com appnexus.com adcolony.com applovin.com
mopub.com inmobi.com revcontent.com mgid.com zedo.com adroll.com quantserve.com
scorecardresearch.com bluekai.com krxd.net demdex.net everesttech.net rlcdn.com
tapad.com exelator.com eyeota.net adition.com adtech.de adtechus.com popads.net
popcash.net propellerads.com exoclick.com juicyads.com trafficjunky.net clickadu.com
adsterra.com hilltopads.net onclickads.net adhese.com adhese.net improvedigital.com
adscience.nl adzerk.net carbonads.com buysellads.com bsa.network ads-twitter.com
ads.linkedin.com ads.pinterest.com ads.tiktok.com adsymptotic.com agkn.com
bounceexchange.com cdn.carbonads.com connectad.io conversantmedia.com
dotomi.com emxdgt.com lkqd.net lockerdome.com nativeads.com nexac.com
omnitagjs.com onetag-sys.com openx.com outbrainimg.com sitescout.com smaato.net
spotxchange.com springserve.com stackadapt.com tidaltv.com undertone.com
videohub.tv yieldlab.net yieldoptimizer.com zemanta.com adblade.com
adk2x.com admaster.cc admixer.net adnium.com adplxmd.com ad-delivery.net
ad.gt adspsp.com adsco.re adxpansion.com bidr.io brightcove-ads.com
clickaine.com clicksor.com content.ad cpmstar.com cpx.to displayads.com
engageya.com fastclick.net getclicky.com google-analytics.com hotjar.com
hotjar.io mouseflow.com crazyegg.com fullstory.com luckyorange.com
imrworldwide.com chartbeat.net sessioncam.com statcounter.com
ioam.de ivwbox.de xiti.com atinternet-solutions.com
""".split()

AD_DOMAINS += open("tools/more_domains.txt").read().split()
AD_DOMAINS = sorted(set(d.strip().lower() for d in AD_DOMAINS if "." in d and "?" not in d))

TYPES = ["script", "image", "sub_frame", "xmlhttprequest", "ping",
         "media", "stylesheet", "font", "object", "other", "websocket"]

rules = []
rid = 1
# Domeinregels, in blokken van 50 domeinen
for i in range(0, len(AD_DOMAINS), 50):
    rules.append({
        "id": rid, "priority": 1,
        "action": {"type": "block"},
        "condition": {"requestDomains": AD_DOMAINS[i:i+50], "resourceTypes": TYPES},
    })
    rid += 1

# URL-patroonregels (specifiek genoeg om false positives te vermijden)
URL_FILTERS = [
    "||youtube.com/pagead/",
    "||youtube.com/api/stats/ads",
    "||youtube.com/ptracking",
    "||youtube.com/get_midroll_",
    "||googlevideo.com/*&oad=",
    "/pagead/js/adsbygoogle.js",
    "/pagead/viewthroughconversion/",
    "/adsbygoogle.js",
    "/doubleclick/",
    "/ads/prebid",
    "/prebid.js",
    "/gpt.js?",
    "/show_ads.js",
    "/ad-manager.js",
    "/adframe.js",
    "/advertisement.js",
    "/adserver/",
    "/ad-server/",
    "/adbanner.",
    "/ad_banner.",
    "/adsense/",
    "/ads/banner",
    "/google_ads.",
    "/adsystem/",
    "&adunit=",
    "/adx/ads",
    "/ads.js?",
    "||youtube.com/api/stats/qoe?*adformat",
    "||youtube.com/youtubei/v1/log_event?*ad",
]
for f in URL_FILTERS:
    rules.append({
        "id": rid, "priority": 1,
        "action": {"type": "block"},
        "condition": {"urlFilter": f, "resourceTypes": TYPES},
    })
    rid += 1

with open(f"{OUT}/rules/ads.json", "w") as fh:
    json.dump(rules, fh, indent=1)
print("regels:", len(rules), "domeinen:", len(AD_DOMAINS))


# --- Iconen (pure Python PNG) ---
def make_png(size):
    cx = cy = (size - 1) / 2
    r = size / 2 - 0.5
    px = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if d <= r - 0.7:
                # witte balk (verbodsteken)
                bar = abs(y - cy) < size * 0.09 and abs(x - cx) < size * 0.30
                row += bytes((255, 255, 255, 255)) if bar else bytes((217, 48, 37, 255))
            elif d <= r + 0.5:
                a = int(255 * max(0, min(1, r + 0.5 - d)))
                row += bytes((217, 48, 37, a))
            else:
                row += bytes((0, 0, 0, 0))
        px.append(bytes(row))
    raw = b"".join(px)

    def chunk(t, data):
        c = struct.pack(">I", len(data)) + t + data
        return c + struct.pack(">I", zlib.crc32(t + data) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))

for s in (16, 32, 48, 128):
    with open(f"{OUT}/icons/icon{s}.png", "wb") as fh:
        fh.write(make_png(s))
print("iconen klaar")

const L=require('../lists.js');
const sample=`[Adblock Plus 2.0]
! comment
||ads.example.com^
||tracker.net^$third-party
||cdn.foo.com^$script,image,domain=site.com|~sub.site.com
/banner/ads/*
/ads?/
@@||good.example.com^$script
@@||ads.example.com/ok.js
||bad.com/path^$important,image
||x.com^$popup
||*/evil
||unicodé.com^
||a.b.com^$~script
##.ad-box
site.com##div[id^="ad-"]
~site.com##.nope
site.com##.a:-abp-has(.b)
example.org#@#.ad
-ad-banner.
||pgl-style.com^
`;
const r=L.buildFromText(sample);
console.log(JSON.stringify(r.rules,null,0).replace(/\},\{"id"/g,'},\n{"id"'));
console.log('generic',r.generic,'domains',r.domainCount,JSON.stringify(r.buckets));

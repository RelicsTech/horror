// Printed matter: small HTML pages photographed to .cache/print/<name>.png, then encoded by textures.py
import { createRequire } from 'module';
import fs from 'fs';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), OUT = ROOT + '.cache/print/';
fs.mkdirSync(OUT, { recursive: true });
const font = (p) => 'data:font/woff2;base64,' + fs.readFileSync(ROOT + 'node_modules/@fontsource/' + p).toString('base64');
const F = `@font-face{font-family:S;src:url(${font('ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2')});font-weight:600}@font-face{font-family:S;src:url(${font('ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2')})}@font-face{font-family:M;src:url(${font('ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')})}@font-face{font-family:C;src:url(${font('libre-caslon-text/files/libre-caslon-text-latin-400-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:100vw;height:100vh;overflow:hidden;font-family:S;color:#1c1b18;background:#ddd5c0}`;
const paper = (c = '#e3dcc8') => `background:${c};background-image:radial-gradient(circle at 20% 15%,rgba(120,90,40,.10),transparent 40%),radial-gradient(circle at 85% 90%,rgba(90,70,30,.14),transparent 45%)`;
const gap = (n) => `<b style="background:#1c1b18;padding:0 ${n * 5}px">&nbsp;</b>`;
// woven things: one knot at a time, with the uneven dye and wear of something forty years old
const weave = (W, H, k, pick) => `<body style="background:#222"><canvas width=${W * k} height=${H * k} style="width:100vw;height:100vh;display:block"></canvas><script>
let q=7;const R=()=>(q=(q*16807)%2147483647)/2147483647,W=${W},H=${H},K=${k},c=document.querySelector('canvas').getContext('2d'),row=Array.from({length:H},()=>.9+R()*.16),pick=${pick};let ab=1;
for(let y=0;y<H;y++){if(y%9==0)ab=.93+R()*.13;for(let x=0;x<W;x++){const h=pick(x,y,W,H),n=parseInt(h.slice(1),16),wear=1+.22*Math.exp(-(((x/W-.55)/.28)**2+((y/H-.45)/.3)**2)),l=row[y]*ab*(.88+R()*.24)*wear;
for(let j=0;j<K;j++)for(let i=0;i<K;i++){const e=l*(j==K-1?.62:1)*(i==((x+y)%2?0:K-1)?.8:1)*(.95+R()*.1);c.fillStyle='rgb('+[(n>>16)*e,(n>>8&255)*e,(n&255)*e].map(v=>Math.min(255,v|0))+')';c.fillRect(x*K+i,y*K+j,1,1)}}}
</script>`;
const RUG = `(x,y,W,H)=>{const a=Math.min(x,W-1-x),b=Math.min(y,H-1-y),d=Math.min(a,b),C={r:'#6e2a24',d:'#451c1b',n:'#232a3a',k:'#a8946c',t:'#7f5a38',g:'#4a5442'};
if(x<4||x>W-5)return x%2?C.k:'#8d7c5c';if(d<9)return C.d;if(d<11)return C.k;if(d<30){const u=(a<b?y:x)%22-11,v=d-20;const m=Math.abs(u)+Math.abs(v);return m<3?C.k:m<6?C.r:m<8?C.t:C.n}if(d<32)return C.k;if(d<36)return C.d;
const X=x-W/2,Y=y-H/2;const s=Math.floor(Math.abs(X)/3)*3,z=Math.floor(Math.abs(Y)/3)*3;const px=((s+38)%76)-38,m=Math.abs(px)+z*.95;if(m<7)return C.k;if(m<13)return C.n;if(m<21)return C.g;if(m<25)return C.k;if(m<34)return C.t;if(m<37)return C.d;
const e=(s%19)+(z%17);return e<4?C.k:e<7?C.n:C.r}`;
const AFGHAN = `(x,y)=>{const S=24,u=x%S,v=y%S,d=Math.max(Math.abs(u-S/2+.5),Math.abs(v-S/2+.5)),i=Math.floor(x/S)*2+Math.floor(y/S)*3,A=['#8f4a2c','#a8863e','#4f6350','#6d3b44','#3f5468'],B=['#c0a878','#b7a892','#b3956a'];return d>10.4?'#2a2522':d>7.4?A[i%5]:d>4.2?B[i%3]:d>1.6?A[(i+2)%5]:'#d2c29a'}`;
const ph = `data:image/webp;base64,${fs.readFileSync(ROOT + 'public/img/laura.webp').toString('base64')}`;
const P = {
  missing: [512, 676, `<body style="${paper('#ece7da')};text-align:center;padding:24px 26px"><h1 style="font-size:88px;letter-spacing:-3px;color:#a01d12;line-height:1">MISSING</h1><img src="${ph}" style="width:290px;height:352px;object-fit:cover;margin:10px 0 12px"><h2 style="font-size:42px;line-height:1">LAURA CARTER</h2><p style="font-size:21px;line-height:1.35;margin-top:10px">42. Last seen January 11, driving toward Mill Creek.<br><b>Merrill County Sheriff</b></p>`],
  rug: [1024, 712, weave(256, 178, 4, RUG)],
  afghan: [512, 512, weave(144, 144, 4, AFGHAN)],
  coldstart: [512, 690, `<body style="${paper('#ece8dc')};padding:34px 36px"><b style="font-size:27px">STANDBY PLANT</b><p style="font-size:19px;margin-top:4px">If the mains go off</p><ol style="font:20px/1.5 M;margin:20px 0 0 24px;padding:0"><li>Fuel tap ON.</li><li>Choke OUT.</li><li>Turn the key. Hold it until she catches.</li></ol><p style="font:27px/1.25 C;color:#27405e;margin:30px 0 0 6px">Check the oil every Sunday.<br>R. Palmer</p>`],
  map: [1024, 788, `<body style="${paper('#e6dfc8')};position:relative"><svg width=1024 height=788 style="position:absolute"><g stroke="#c9bf9f" stroke-width=1.5>${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 80} 0V788M0 ${i * 80}H1024"/>`).join('')}</g><path d="M300 -10C330 150 410 250 400 420S470 640 440 800" stroke="#8fb2bf" stroke-width=11 fill=none /><path d="M0 650H1024" stroke="#b5452f" stroke-width=8 /><path d="M180 650C190 520 250 440 400 420S620 380 690 360S880 300 1030 210" stroke="#5f594c" stroke-width=5 fill=none /><path d="M690 0V650M80 0V788M0 160H1024" stroke="#8d8572" stroke-width=2 /><rect x=392 y=407 width=17 height=26 fill="#e6dfc8" stroke="#3a372f" stroke-width=3 transform="rotate(82 400 420)" /><circle cx=690 cy=360 r=9 fill="#3a372f" /><g font-family=S fill="#3a372f"><text x=706 y=392 font-size=30>ARDITH</text><text x=24 y=634 font-size=21>HIGHWAY 30</text><text x=228 y=420 font-size=21>ROUTE 2</text><text x=846 y=344 font-size=21>ROUTE 2</text><text x=424 y=462 font-size=17>BRIDGE</text><text x=318 y=92 font-size=19 fill="#4c7886">MILL CREEK</text><text x=620 y=745 font-size=26 letter-spacing=3>MERRILL COUNTY</text></g></svg>`],
  sign: [512, 246, `<body style="background:#e9e6da;border:9px solid #243a2c;text-align:center;padding:30px 10px;color:#243a2c"><h1 style="font-size:38px;line-height:1.05">ARDITH EXCHANGE</h1><p style="font-size:28px;margin-top:10px">Caretaker lives here</p><p style="font-size:22px;margin-top:10px">Please knock and give him a minute.</p>`],
  plate: [512, 128, `<body style="background:#1d2a22;color:#d8dccb;display:grid;place-items:center;text-align:center;border:5px solid #8b8f80"><p style="font-size:42px;letter-spacing:2px;font-weight:600">ARDITH MUTUAL TEL. CO.</p>`],
  letter: [512, 362, `<body style="${paper('#eeeade')};padding:26px 30px;font-size:17px;line-height:1.42"><b style="font-size:22px">PLAINS MUTUAL TELEPHONE</b><br><br>Mr. Roy Palmer<br>Ardith Exchange<br><br>The Ardith switch goes out of service on Friday. All lines move to fiber. The equipment will stay in place.<br><br>We would be glad to have you stay on in the building as caretaker.`],
  note: [256, 256, `<body style="background:#f0dc78;padding:22px 24px;font:33px/1.2 C">Soup, 14<br>Bread, 2<br>Candles<br>Aspirin<br><s>Wool socks</s>`],
  calendar: [512, 698, `<body style="background:#efede6;text-align:center"><div style="height:236px;background:linear-gradient(#7fa0b5,#d9d3b4 60%,#8a7a45 61%,#b29a4e)"></div><p style="font-size:15px;margin-top:6px">ARDITH CO-OP &nbsp; Feed, fuel and friendly advice</p><h1 style="font-size:44px">DECEMBER</h1><table style="width:92%;margin:8px auto;font-size:23px;border-collapse:collapse" cellpadding=9>${(() => { let s = '<tr>' + 'SMTWTFS'.split('').map((x) => `<th>${x}`).join(''), d = 0; for (let r = 0; r < 5; r++) { s += '<tr>'; for (let c = 0; c < 7; c++, d++) s += `<td style="border:1px solid #b9b4a6;${d > 0 && d < 19 ? 'background:linear-gradient(to top right,transparent 47%,#7a5a4a 48%,#7a5a4a 52%,transparent 53%)' : ''}">${d > 0 && d < 32 ? d : ''}`; } return s; })()}</table>`],
  poster: [512, 706, `<body style="${paper('#d9c99b')};text-align:center;padding:38px 26px;color:#26352c"><h1 style="font:58px/1.02 C">Your neighbor is waiting</h1><svg width=250 height=290 viewBox="0 0 250 290" style="margin:20px 0"><rect x=50 y=170 width=150 height=86 rx=12 fill="#26352c"/><circle cx=125 cy=212 r=34 fill="#d9c99b"/><circle cx=125 cy=212 r=11 fill="#26352c"/><path d="M34 120C70 70 180 70 216 120L206 156 168 148 162 126C140 116 110 116 88 126L82 148 44 156Z" fill="#26352c"/></svg><p style="font:25px/1.3 C">Keep party line calls to five minutes.<br>Somebody may need the line more than you.</p><p style="font-size:17px;margin-top:26px">ARDITH MUTUAL TELEPHONE COMPANY</p>`],
  mdf_strip: [512, 32, `<body style="background:#d8d2bd;font:16px/32px M;white-space:nowrap">&nbsp;101 102 103 104 105 106 107 108 109 110 111 112 113 114 115`],
  labels: [1024, 18, `<body style="background:#e4dfcd;font:13px/18px M;white-space:nowrap;word-spacing:18px">101 102 103 104 105 106 107 108 109 110 111 112 113 114 115 116 117 118 119 120 121`],
  keypad: [256, 256, `<body style="background:#b9b3a2;display:grid;grid-template-columns:repeat(3,1fr);gap:11px;padding:12px">${'1 2 3 4 5 6 7 8 9 * 0 #'.split(' ').map((x) => `<div style="background:#e6e2d6;border-radius:7px;display:grid;place-items:center;font-size:28px;font-weight:600">${x}</div>`).join('')}`],
};
const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const [n, [w, h, html]] of Object.entries(P)) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>${F}</style>${html}`); await p.waitForTimeout(80);
  await p.screenshot({ path: `${OUT}${n}.png` }); await p.close();
}
await b.close(); console.log(Object.keys(P).length, 'prints');

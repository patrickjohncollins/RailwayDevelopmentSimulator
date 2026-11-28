// ---- Data (approximate, hand-entered for the prototype) ----
const TOWNS=[
 ['den','Denver',-104.99,39.74,715000,1609,0.3],['dia','Denver Airport',-104.67,39.86,60000,1650,0],
 ['aur','Aurora',-104.83,39.73,390000,1650,0],['lak','Lakewood',-105.08,39.70,156000,1660,0],
 ['gol','Golden',-105.22,39.76,20000,1730,0.3],['bou','Boulder',-105.27,40.01,105000,1655,0.3],
 ['lon','Longmont',-105.10,40.17,100000,1520,0],['lov','Loveland',-105.07,40.40,76000,1530,0],
 ['foc','Fort Collins',-105.08,40.59,170000,1525,0.1],['gre','Greeley',-104.71,40.42,108000,1430,0],
 ['cas','Castle Rock',-104.86,39.37,75000,1890,0],['cos','Colorado Springs',-104.82,38.83,480000,1840,0.2],
 ['pue','Pueblo',-104.61,38.25,111000,1430,0],['wop','Woodland Park',-105.06,38.99,8000,2580,0.5],
 ['can','Cañon City',-105.24,38.44,17000,1630,0.5],['ids','Idaho Springs',-105.51,39.74,1800,2300,2],
 ['geo','Georgetown',-105.70,39.71,1100,2600,1.5],['sil','Silverthorne',-106.07,39.63,5000,2650,2],
 ['key','Keystone',-105.97,39.60,1300,2830,4],['fri','Frisco',-106.10,39.57,3000,2770,2],
 ['bre','Breckenridge',-106.04,39.48,5100,2925,4],['cop','Copper Mountain',-106.15,39.50,400,2960,6],
 ['vai','Vail',-106.37,39.64,4900,2500,4],['avo','Avon',-106.52,39.63,6000,2280,2.5],
 ['eag','Eagle',-106.83,39.66,7000,1990,0.5],['gws','Glenwood Springs',-107.32,39.55,10000,1760,2],
 ['rif','Rifle',-107.78,39.53,10000,1630,0.2],['asp','Aspen',-106.82,39.19,7000,2410,4],
 ['lea','Leadville',-106.29,39.25,2600,3094,1],['fai','Fairplay',-106.00,39.22,700,3030,1],
 ['bvi','Buena Vista',-106.13,38.84,2900,2430,1.5],['sal','Salida',-105.99,38.53,5700,2140,1.5],
 ['wip','Winter Park',-105.78,39.89,1000,2740,4],['gra','Granby',-105.94,40.09,2100,2430,1.5],
 ['kre','Kremmling',-106.39,40.06,1500,2240,0.5],['ste','Steamboat Springs',-106.83,40.48,13000,2050,2.5],
 ['est','Estes Park',-105.52,40.38,5900,2290,3]
].map(([id,n,lon,lat,pop,el,vis])=>({id,n,lon,lat,pop,el,vis}));
const TOWN=Object.fromEntries(TOWNS.map(t=>[t.id,t]));
// mountain ranges: lon, lat, sx, sy (deg), height 0..1, name
const RANGES=[[-105.66,39.95,0.17,0.62,1,'Front Range'],[-105.62,39.45,0.2,0.3,0.8,''],[-106.2,39.95,0.13,0.35,0.8,'Gore Range'],
 [-106.12,39.33,0.11,0.32,1,'Tenmile and Mosquito'],[-106.42,38.95,0.12,0.5,1,'Sawatch Range'],[-107.0,39.1,0.18,0.25,0.95,'Elk Mountains'],
 [-107.25,39.95,0.28,0.2,0.6,'Flat Tops'],[-105.05,38.82,0.1,0.11,0.9,'Pikes Peak'],[-106.6,40.55,0.1,0.35,0.6,'Park Range'],
 [-105.75,40.4,0.2,0.18,0.8,''],[-105.3,38.1,0.1,0.18,0.6,'Wet Mountains']];
function terr(lon,lat){let s=0;for(const[x,y,sx,sy,h]of RANGES){const a=(lon-x)/sx,b=(lat-y)/sy;s+=h*Math.exp(-(a*a+b*b)/2)}return Math.min(1,s)}
// existing rail, approximate geometry. kind: main | disused | urban | heritage
const P=id=>[TOWN[id].lon,TOWN[id].lat];
const EXIST=[
 {n:'BNSF Front Range (freight)',k:'main',p:[P('foc'),P('lov'),P('lon'),[-105.05,39.95],P('den')]},
 {n:'Joint Line (freight)',k:'main',p:[P('den'),[-104.92,39.55],P('cas'),[-104.88,39.1],P('cos'),[-104.7,38.5],P('pue')]},
 {n:'UP Greeley Sub (freight)',k:'main',p:[P('gre'),[-104.78,40.1],[-104.92,39.85],P('den')]},
 {n:'Moffat Route (California Zephyr)',k:'main',p:[P('den'),[-105.18,39.88],[-105.48,39.93],[-105.64,39.91],P('wip'),P('gra'),P('kre'),[-106.7,39.87],[-107.07,39.65],P('gws'),P('rif')]},
 {n:'Craig Branch (freight)',k:'main',p:[[-106.7,39.87],[-106.82,40.2],P('ste')]},
 {n:'Tennessee Pass Line (dormant)',k:'disused',p:[[-107.07,39.65],P('eag'),P('avo'),[-106.43,39.59],[-106.31,39.36],P('lea'),P('bvi'),P('sal'),P('can'),P('pue')]},
 {n:'Georgetown Loop (heritage)',k:'heritage',p:[P('geo'),[-105.73,39.70]]},
 {n:'RTD A Line',k:'urban',p:[P('den'),[-104.8,39.79],P('dia')]},
 {n:'RTD W Line',k:'urban',p:[P('den'),P('lak'),[-105.16,39.73],P('gol')]},
 {n:'RTD B Line',k:'urban',p:[P('den'),[-105.03,39.86]]},
 {n:'RTD R Line',k:'urban',p:[[-104.88,39.6],[-104.85,39.68],P('aur'),[-104.79,39.76]]},
 {n:'RTD light rail south',k:'urban',p:[P('den'),[-104.99,39.66],[-104.92,39.58],[-104.88,39.55]]},
];
const MODES={
 hsr:{n:'High speed',vmax:300,grade:0.035,newC:60,upgC:30,st:150,train:40,tkm:45,stop:4,dwell:2,curv:1.05,col:'#d0103a',hw:30},
 reg:{n:'Regional',vmax:130,grade:0.03,newC:20,upgC:6,st:25,train:12,tkm:25,stop:2.5,dwell:1,curv:1.12,col:'#1f5fbf',hw:60},
 tram:{n:'Tram',vmax:50,grade:0.07,newC:30,upgC:30,st:3,train:4.5,tkm:12,stop:0.6,dwell:0.4,curv:1.15,col:'#178a5c',hw:10}
};
// SIM-001: local equirectangular distance, scaled by the cosine of the mean latitude so it works anywhere on Earth
const KY=111.32,kx=lat=>KY*Math.cos(lat*Math.PI/180);
const km=(a,b)=>Math.hypot((a.lon-b.lon)*kx((a.lat+b.lat)/2),(a.lat-b.lat)*KY);
function segDist(p,a,b){const KX=kx(p.lat),ax=a[0]*KX,ay=a[1]*KY,bx=b[0]*KX,by=b[1]*KY,px=p.lon*KX,py=p.lat*KY,dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;let t=L?((px-ax)*dx+(py-ay)*dy)/L:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-ax-t*dx,py-ay-t*dy)}
function nearExisting(p){let m=1e9;for(const e of EXIST){if(e.k==='heritage')continue;for(let i=0;i<e.p.length-1;i++)m=Math.min(m,segDist(p,e.p[i],e.p[i+1]))}return m}
function urbanPop(p){let s=0;for(const t of TOWNS){const r=1.5+Math.sqrt(t.pop)/160;s+=t.pop*(1+t.vis)*Math.exp(-km(p,t)/r)}return s}
function elev(p){if(p.id&&TOWN[p.id])return TOWN[p.id].el;let w=0,s=0;for(const t of TOWNS){const d=km(p,t)+0.5,k=1/(d*d);w+=k;s+=k*t.el}return s/w+terr(p.lon,p.lat)*400}
function seg(a,b,mode){
 const M=MODES[mode],d=km(a,b),N=14;let m=0,mmax=0,ex=0,urb=0;
 for(let i=0;i<=N;i++){const f=i/N,p={lon:a.lon+(b.lon-a.lon)*f,lat:a.lat+(b.lat-a.lat)*f};const t=terr(p.lon,p.lat);m+=t/(N+1);mmax=Math.max(mmax,t);if(nearExisting(p)<3)ex++;if(urbanPop(p)>150000)urb++}
 ex/=N+1;urb/=N+1;if(mode==='tram')ex=0;
 const ea=elev(a),eb=elev(b),ridge=Math.max(0,mmax-0.35)*900;
 const climb=Math.abs(ea-eb)+ridge, len=d*M.curv, grade=climb/(len*1000||1);
 const tunnel=grade>M.grade?Math.min(len*0.9,len*(1-M.grade/grade)*0.7):0;
 const base=len*((1-ex)*M.newC+ex*M.upgC)*(1+1.4*m)*(1+0.6*urb);
 const cost=base+tunnel*M.newC*3;
 const v=mode==='hsr'?M.vmax*(1-0.5*m):mode==='reg'?M.vmax*(1-0.35*m):M.vmax;
 const time=len/v*60+M.stop+M.dwell;
 return {d,len,m,ex,urb,climb,grade,tunnel,cost,time,v};
}
function analyzeLine(L){
 const M=MODES[L.mode],segs=[];for(let i=0;i<L.st.length-1;i++)segs.push(seg(L.st[i],L.st[i+1],L.mode));
 const len=segs.reduce((s,x)=>s+x.len,0),time=segs.reduce((s,x)=>s+x.time,0),tunnel=segs.reduce((s,x)=>s+x.tunnel,0);
 const rt=2*time+12,fleet=L.st.length>1?Math.ceil(rt/L.hw*1.1):0;
 const civil=segs.reduce((s,x)=>s+x.cost,0),stations=L.st.length*M.st,trains=fleet*M.train;
 const tkm=2*len*(L.hours*60/L.hw)*365,opex=tkm*M.tkm/1e6;
 return {segs,len,time,tunnel,rt,fleet,civil,stations,trains,capex:civil+stations+trains,opex,tkm};
}
const skey=s=>s.id||(s.lon.toFixed(3)+','+s.lat.toFixed(3));
function stationPop(s){const t=s.id&&TOWN[s.id];if(t)return t.pop*(1+t.vis);return Math.min(urbanPop(s),60000)}
function network(lines,opt={}){
 const A=lines.map(analyzeLine);
 // expanded graph nodes: key|line
 const nodes=new Map(),adj=new Map(),info=new Map();
 const add=(u,v,w)=>{if(!adj.has(u))adj.set(u,[]);adj.get(u).push([v,w])};
 lines.forEach((L,li)=>{if(L.st.length<2)return;L.st.forEach((s,i)=>{const k=skey(s);info.set(k,s);const n=k+'|'+li;add('in:'+k,n,L.hw/2+(nodes.has(k)?0:0));add(n,'out:'+k,0);nodes.set(k,1);
  if(i>0){const w=A[li].segs[i-1].time;const p=skey(L.st[i-1])+'|'+li;add(p,n,w);add(n,p,w)}})});
 // transfers: out:k -> in:k with penalty
 for(const k of nodes.keys())add('out:'+k,'in:'+k,5);
 const keys=[...nodes.keys()];const lineRiders=lines.map(()=>0);let total=0,rev=0,carKm=0;const pairs=[];
 for(const a of keys){
  // dijkstra from in:a
  const dist=new Map([['in:'+a,0]]),prev=new Map(),done=new Set();const q=[['in:'+a,0]];
  while(q.length){q.sort((x,y)=>x[1]-y[1]);const[u,du]=q.shift();if(done.has(u))continue;done.add(u);for(const[v,w]of adj.get(u)||[]){const nd=du+w;if(nd<(dist.get(v)??1e9)){dist.set(v,nd);prev.set(v,u);q.push([v,nd])}}}
  for(const b of keys){if(b<=a)continue;const tr=dist.get('out:'+b);if(tr==null)continue;
   const sa=info.get(a),sb=info.get(b),d=km(sa,sb);if(d<6)continue;
   // terrain along OD for car
   let m=0;for(let i=0;i<=8;i++){const f=i/8;m+=terr(sa.lon+(sb.lon-sa.lon)*f,sa.lat+(sb.lat-sa.lat)*f)/9}
   const dCar=d*(1.2+0.3*m),vCar=100-35*m;let tCar=dCar/vCar*60+10;if(opt.ski&&m>0.15)tCar*=1.35;
   const tRail=tr+8,share=0.5/(1+Math.exp((tRail-tCar)/25));
   const T=0.012*Math.pow(stationPop(sa),0.75)*Math.pow(stationPop(sb),0.75)/Math.pow(Math.max(d,5),1.4)*share;
   if(T<1)continue;
   // lines used
   const used=new Set();let u='out:'+b;while(prev.has(u)){const p=u.split('|');if(p.length>1)used.add(+p[1]);u=prev.get(u)}
   const hsr=[...used].some(i=>lines[i].mode==='hsr');if([...used].every(i=>lines[i].mode==='tram')&&d<15)continue;
   used.forEach(i=>lineRiders[i]+=2*T);total+=2*T;rev+=2*T*(2.5+0.12*d)*(hsr?1.5:1);carKm+=2*T*dCar*0.6;
   pairs.push({a:sa,b:sb,T:2*T,tRail,tCar,share})}
 }
 // tram local riders
 lines.forEach((L,li)=>{if(L.mode!=='tram'||L.st.length<2)return;const f=Math.sqrt(10/L.hw)*Math.min(1,L.hours/18);let r=0;L.st.forEach(s=>{r+=900*Math.pow(Math.min(4,urbanPop(s)/100000),0.7)*f});lineRiders[li]+=r;total+=r;rev+=r*2.5;carKm+=r*4*0.4});
 const capex=A.reduce((s,x)=>s+x.capex,0),opex=A.reduce((s,x)=>s+x.opex,0),revY=rev*340/1e6;
 const life=(capex+30*(opex-revY))/(Math.max(total,1)*340*30)*1e6;
 return {A,lineRiders,total,capex,opex,revY,recovery:opex?revY/opex:0,co2:carKm*340*0.17/1000,perTrip:life,pairs};
}
// SIM-015: letter grade from lifetime cost per trip (USD)
function grade(perTrip){return perTrip<8?'A':perTrip<15?'B':perTrip<30?'C':perTrip<60?'D':'F'}
// SHR-002, SHR-003: share codes and sanitizing proposals that come from other people
function encodeProposal(o){const j=JSON.stringify(o);return typeof btoa==='function'?btoa(unescape(encodeURIComponent(j))):Buffer.from(j,'utf8').toString('base64')}
function decodeProposal(s){const t=String(s).trim();return JSON.parse(typeof atob==='function'?decodeURIComponent(escape(atob(t))):Buffer.from(t,'base64').toString('utf8'))}
function sanitizeProposal(p){
 if(!p||!Array.isArray(p.lines))throw new Error('Not a proposal');
 const str=(v,d,n)=>String(v==null||v===''?d:v).slice(0,n);
 return {name:str(p.name,'Imported',80),author:str(p.author,'',40),scen:typeof p.scen==='string'&&/^[a-z0-9]{1,20}$/.test(p.scen)?p.scen:'sandbox',
  lines:p.lines.slice(0,50).filter(l=>l&&MODES[l.mode]&&Array.isArray(l.st)).map(l=>({name:str(l.name,'Line',60),mode:l.mode,
   hw:Math.min(240,Math.max(2,+l.hw||30)),hours:Math.min(24,Math.max(1,+l.hours||18)),color:/^#[0-9a-f]{6}$/i.test(l.color)?l.color:'',
   st:l.st.slice(0,100).filter(s=>s&&Number.isFinite(+s.lon)&&Number.isFinite(+s.lat)&&Math.abs(+s.lat)<=90&&Math.abs(+s.lon)<=180)
    .map(s=>({id:TOWN[s.id]?s.id:undefined,name:str(s.name,'Stop',60),lon:+s.lon,lat:+s.lat}))})),
  comments:(Array.isArray(p.comments)?p.comments:[]).slice(0,200).map(c=>({who:str(c&&c.who,'',40),at:str(c&&c.at,'General',80),text:str(c&&c.text,'',1000)}))};
}
if(typeof module!=='undefined')module.exports={TOWNS,TOWN,MODES,network,analyzeLine,seg,terr,km,EXIST,RANGES,urbanPop,stationPop,grade,encodeProposal,decodeProposal,sanitizeProposal};

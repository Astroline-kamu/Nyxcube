(function(){const i=document.createElement("link").relList;if(i&&i.supports&&i.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))s(o);new MutationObserver(o=>{for(const a of o)if(a.type==="childList")for(const l of a.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&s(l)}).observe(document,{childList:!0,subtree:!0});function t(o){const a={};return o.integrity&&(a.integrity=o.integrity),o.referrerPolicy&&(a.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?a.credentials="include":o.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function s(o){if(o.ep)return;o.ep=!0;const a=t(o);fetch(o.href,a)}})();function Xe(e,i,t){return e<i?i:e>t?t:e}function Ge(e,i,t){const s=Xe((t-e)/(i-e),0,1);return s*s*(3-2*s)}function li(e){return e-Math.floor(e)}function bt(e,i){return li(Math.sin(e*127.1+i*311.7)*43758.5453123)}function je(e,i){const t=Math.floor(e),s=Math.floor(i),o=e-t,a=i-s,l=o*o*(3-2*o),r=a*a*(3-2*a),c=bt(t,s),d=bt(t+1,s),h=bt(t,s+1),n=bt(t+1,s+1);return c+(d-c)*l+(h-c)*r+(c-d-h+n)*l*r}function ci(e,i){let t=e,s=i,o=0,a=.56,l=1;for(let r=0;r<4;r++){let c=1-Math.abs(je(t,s)*2-1);c=c*c*l,l=Xe(c*1.45,.25,1),o+=c*a;const d=(t*.8-s*.6)*2.07+17.3,h=(t*.6+s*.8)*2.07-11.9;t=d,s=h,a*=.48}return o}function cs(e,i){let t=e,s=i,o=0,a=.55;for(let l=0;l<3;l++){o+=je(t,s)*a;const r=(t*.8-s*.6)*2.03+7.1,c=(t*.6+s*.8)*2.03+13.7;t=r,s=c,a*=.48}return Xe(o,0,1)}function j(e){return Math.sin(e*21e-5)*1650+Math.sin(e*49e-5+.9)*520}const ue=[{id:"ARCH_DRAGON",name:"龙门石拱 DRAGON ARCH",kind:"ARCH",start:{x:j(-2350),y:540,z:-2350},end:{x:j(-1700),y:550,z:-1700},curveX:0,curveY:22,radiusX:480,radiusY:390,overburdenAdd:0,beaconColor:"#58f0ff"},{id:"CAVERN_VALKYRIE",name:"瓦尔基里山洞 VALKYRIE CAVERN",kind:"CAVERN",start:{x:j(900),y:495,z:900},end:{x:j(3750),y:530,z:3750},curveX:280,curveY:75,radiusX:345,radiusY:270,overburdenAdd:2850,beaconColor:"#58f0ff"},{id:"ARCH_RIFT",name:"裂谷天桥 RIFT ARCH",kind:"ARCH",start:{x:j(5450),y:560,z:5450},end:{x:j(6060),y:560,z:6060},curveX:0,curveY:26,radiusX:460,radiusY:380,overburdenAdd:0,beaconColor:"#ffba42"},{id:"CAVERN_FROST",name:"霜脊隧道 FROST SPINE TUNNEL",kind:"CAVERN",start:{x:j(8600),y:525,z:8600},end:{x:j(11600),y:565,z:11600},curveX:-320,curveY:85,radiusX:340,radiusY:270,overburdenAdd:2950,beaconColor:"#4effb4"},{id:"CAVERN_EAST_PASS",name:"东岳穿山洞 EAST MASSIF BORE",kind:"CAVERN",start:{x:4600,y:1120,z:1800},end:{x:7400,y:1160,z:3600},curveX:210,curveY:65,radiusX:330,radiusY:260,overburdenAdd:2650,beaconColor:"#ffba42"},{id:"CAVERN_WEST_ABYSS",name:"西渊溶洞 WEST ABYSS CAVERN",kind:"CAVERN",start:{x:-5800,y:1020,z:6400},end:{x:-4900,y:980,z:3500},curveX:-230,curveY:60,radiusX:335,radiusY:265,overburdenAdd:2700,beaconColor:"#9a8cff"},{id:"ARCH_SOUTH",name:"南峡石门 SOUTH GATE ARCH",kind:"ARCH",start:{x:j(-6400),y:530,z:-6400},end:{x:j(-5820),y:540,z:-5820},curveX:0,curveY:20,radiusX:460,radiusY:385,overburdenAdd:0,beaconColor:"#58f0ff"}];function he(e,i){const t=Xe(i,0,1),s=e.end.x-e.start.x,o=e.end.y-e.start.y,a=e.end.z-e.start.z,l=Math.hypot(s,a)||1,r=a/l,c=-s/l,d=Math.sin(t*Math.PI),h=Math.cos(t*Math.PI)*Math.PI,n={x:e.start.x+s*t+r*e.curveX*d,y:e.start.y+o*t+e.curveY*d,z:e.start.z+a*t+c*e.curveX*d},m=s+r*e.curveX*h,g=o+e.curveY*h,p=a+c*e.curveX*h,f=Math.hypot(m,g,p)||1,u={x:m/f,y:g/f,z:p/f},v=u.z,b=-u.x,A=Math.hypot(v,b)||1,y={x:v/A,y:0,z:b/A},S={x:u.y*y.z-u.z*y.y,y:u.z*y.x-u.x*y.z,z:u.x*y.y-u.y*y.x},C=e.kind==="CAVERN"?1+.14*Math.pow(Math.abs(t-.5)*2,3):1;return{center:n,tangent:u,right:y,up:S,rx:e.radiusX*C,ry:e.radiusY*C}}function di(e,i){let t=0;for(let s=0;s<ue.length;s++){const o=ue[s];if(o.kind!=="CAVERN"||o.overburdenAdd<=0)continue;const a=Math.min(o.start.x,o.end.x)-2400,l=Math.max(o.start.x,o.end.x)+2400,r=Math.min(o.start.z,o.end.z)-2400,c=Math.max(o.start.z,o.end.z)+2400;if(e<a||e>l||i<r||i>c)continue;const d=o.end.x-o.start.x,h=o.end.z-o.start.z,n=d*d+h*h||1,m=((e-o.start.x)*d+(i-o.start.z)*h)/n;if(m<-.25||m>1.25)continue;const g=he(o,Xe(m,0,1)),p=Math.hypot(e-g.center.x,i-g.center.z),f=Ge(-.04,.13,m)*Ge(1.04,.87,m),u=1-Ge(o.radiusX*.5,o.radiusX*5.8,p),v=.78+.34*Math.abs(Math.sin(e*.0011+i*9e-4))+.16*Math.cos(e*.0023-i*.0019),b=o.overburdenAdd*f*u*v;b>t&&(t=b)}return t}function hi(e,i){for(let t=0;t<ue.length;t++){const s=ue[t];if(s.kind!=="CAVERN")continue;if(Math.hypot(e-s.start.x,i-s.start.z)<s.radiusX*1.05||Math.hypot(e-s.end.x,i-s.end.z)<s.radiusX*1.05)return!0}return!1}function fi(e,i){const t=j(i),s=Math.abs(e-t),o=Ge(540,2200,s),a=Math.hypot((e-j(-9200))/950,(i+9200)/2100),l=Ge(.6,1.35,a),r=(je(e*85e-6+3.1,i*85e-6-1.7)-.5)*4200,c=(je(e*85e-6-5.4,i*85e-6+4.2)-.5)*4200,d=e+r,h=i+c,n=cs(d*58e-6+2.4,h*58e-6-3.8),m=Ge(.24,.78,n),g=Ge(.62,.94,n),p=ci(d*145e-6,h*145e-6),u=cs(e*24e-5+9.2,i*24e-5-6.1)*520+p*(750+m*2550)+Math.pow(Xe(p,0,1.4),2.1)*g*1950,v=.45+.95*je(e*42e-5+1.2,i*42e-5-2.3),b=Ge(480,1550,s)*(540*v),A=di(e,i),S=240+(je(e*4e-4,i*4e-4)-.5)*70+(u*o+b)*l+A;return Math.max(120,S)}function Ct(e){let i=null,t=1/0;for(let s=0;s<ue.length;s++){const o=ue[s],a=o.end.x-o.start.x,l=o.end.y-o.start.y,r=o.end.z-o.start.z,c=a*a+l*l+r*r||1,d=((e.x-o.start.x)*a+(e.y-o.start.y)*l+(e.z-o.start.z)*r)/c;if(d<-.35||d>1.35)continue;const h=Xe(d,0,1),n=he(o,h),m=e.x-n.center.x,g=e.y-n.center.y,p=e.z-n.center.z,f=m*n.right.x+g*n.right.y+p*n.right.z,u=m*n.up.x+g*n.up.y+p*n.up.z,v=Math.hypot(f/n.rx,u/n.ry),b=d>=-.02&&d<=1.02,A=b&&v<=1.18,y=Math.hypot(e.x-o.start.x,e.y-o.start.y,e.z-o.start.z),S=Math.hypot(e.x-o.end.x,e.y-o.end.y,e.z-o.end.z),C=Math.min(y,S)<620&&v<1.35,L=A?v:v+10+Math.min(y,S)*.001;L<t&&(t=L,i={tunnel:o,t:d,insideLength:b,insideBore:A,nearPortal:C,center:n.center,dx:f,dy:u,normR:v,floorY:n.center.y-n.ry,ceilingY:n.center.y+n.ry,distToStart:y,distToEnd:S})}return i}const $e=Math.PI/180,De=180/Math.PI,Kt=1.943844,_t=3.6,Zt=3.28084,Jt=539957e-9,ye=1852,Je=9.80665;function M(e,i,t){return e<i?i:e>t?t:e}function te(e,i,t){return e+(i-e)*t}function rt(e){let i=e%(Math.PI*2);return i<0&&(i+=Math.PI*2),i}function lt(e,i){let t=(e-i+Math.PI)%(Math.PI*2);return t<0&&(t+=Math.PI*2),t-Math.PI}function Te(e,i){return fi(e,i)}function Cs(e,i,t){const s=Math.sin(e),o=Math.cos(e),a=Math.sin(i),l=Math.cos(i),r=Math.sin(t),c=Math.cos(t),d={x:s*l,y:a,z:o*l},h={x:o,y:0,z:-s},n={x:-s*a,y:l,z:-o*a},m={x:h.x*c-n.x*r,y:h.y*c-n.y*r,z:h.z*c-n.z*r},g={x:n.x*c+h.x*r,y:n.y*c+h.y*r,z:n.z*c+h.z*r};return{right:m,up:g,forward:d}}function $(e,i){const t=e.x-i.pos.x,s=e.y-i.pos.y,o=e.z-i.pos.z,{right:a,up:l,forward:r}=i.basis;return{x:t*a.x+s*a.y+o*a.z,y:t*l.x+s*l.y+o*l.z,z:t*r.x+s*r.y+o*r.z}}function ks(e){const i=M(e,0,2e4),t=i<11e3?288.15-.0065*i:216.65,s=Math.sqrt(1.4*287.05*t),o=Math.exp(-i/8500);return{speedOfSound:s,sigma:o}}function ds(e=82){return{rpm:e,egt:690,nozzle:44,fuelFlow:6200,afterburner:!1,abStage:0}}function pi(){const i=j(-4800),t=-2100,s=j(t),o=Math.atan2(s-i,t- -4800),a=0,l=0,r=245,c=Cs(o,a,l),d={x:i,y:540,z:-4800},h=Math.max(0,d.y-Te(d.x,d.z)),n=ks(d.y);return{pos:d,vel:{x:c.forward.x*r,y:c.forward.y*r,z:c.forward.z*r},heading:o,pitch:a,roll:l,speed:r,ias:r*Math.sqrt(n.sigma),mach:r/n.speedOfSound,aoa:2.4,beta:0,gLoad:1,maxG:1.4,vsi:c.forward.y*r,agl:h,throttle:.74,boostEnergy:100,afterburner:!1,gearDown:!1,airbrake:!1,flaps:0,fuelLbs:15800,maxFuelLbs:18400,fuelInternalFwd:.89,fuelInternalAft:.86,fuelWings:.81,shield:100,shieldRegenDelay:0,armor:100,hull:100,weaponHeat:14,capacitor:96,engines:[ds(84),ds(83.6)],stickPitch:0,stickRoll:0,stickYaw:0,stall:!1,overG:!1,pullUp:!1,bingoFuel:!1,sonicFlash:0,gHistory:new Array(72).fill(1),basis:c,canardDefl:0,elevonL:0,elevonR:0,rudderDefl:0,rollRateDeg:0,rollAccelDeg:0,turnRateDeg:0,turnAccelDeg:0,pitchRateDeg:0,longAccel:0,latAccel:0,inCavern:!1,activeTunnelName:null}}function ui(e,i){const t=i==="IMP"?e*Kt:e*_t;return Math.round(t).toString().padStart(3,"0")}function hs(e,i){const t=i==="IMP"?e*Zt:e;return Math.max(0,Math.round(t)).toString()}function gi(e,i){if(i==="IMP"){const s=e*Jt;return s>=10,s.toFixed(1)}return(e/1e3).toFixed(1)}function vi(e,i,t){const s=e.aircraft,o=e.avionics,a=s.mach,l=s.activeTunnelName;let r=!1;Math.abs(i.throttleDelta)>.001?(o.cruiseLock="OFF",s.throttle=M(s.throttle+i.throttleDelta*t*.65,0,1)):o.cruiseLock==="BOOST"?s.throttle=1:o.cruiseLock==="CRUISE"&&(s.throttle=.72);let c=i.pitch,d=i.roll,h=i.yaw;if((Math.abs(i.pitch)>.04||Math.abs(i.roll)>.04||Math.abs(i.yaw)>.04)&&o.autopilot!=="MANUAL"&&(o.autopilot="MANUAL"),o.autopilot==="PATROL"){const ge=s.pos.z>-7500&&s.pos.z<12600&&Math.abs(s.pos.x-j(s.pos.z))<2600&&Math.cos(s.heading)>-.15;let V,fe=!1;if(ge){const pe=s.pos.z+1050,Fe=Ct(s.pos);if(Fe&&Fe.insideLength&&Fe.normR<1.35)V=he(Fe.tunnel,M(Fe.t+.16,0,1)).center,fe=!0;else{const ze=ue.find(Ye=>Math.abs(Ye.start.x-j(Ye.start.z))<900&&Ye.start.z>s.pos.z-200&&Ye.start.z<s.pos.z+3200);ze?(V=ze.start,fe=!0):(V={x:j(pe),y:530+Math.sin(pe*4e-4)*55,z:pe},fe=!0)}}else{const pe=ue[ue.length-1];V=s.pos.z>12e3?{x:4200,y:2450,z:3200}:s.pos.x>1600&&s.pos.z>-4e3?{x:j(-7400),y:1200,z:-7400}:{x:pe.start.x,y:pe.start.y+40,z:pe.start.z}}const Ee=V.x-s.pos.x,Le=V.z-s.pos.z,Ze=Math.atan2(Ee,Le),Oe=lt(Ze,s.heading),ut=M(Oe*1.35,-.66,.66)-s.roll;d=M(ut*1.75,-.78,.78),h=M(Oe*.65,-.45,.45);const gt=Te(s.pos.x+s.basis.forward.x*1100,s.pos.z+s.basis.forward.z*1100),wt=(fe?V.y:Math.max(gt+380,M(V.y,1200,3200)))-s.pos.y,vt=M(wt*65e-5,-.22,.24)-s.pitch;if(c=M(vt*1.6,-.42,.42),o.cruiseLock==="OFF"){const pe=s.speed<225?.78:s.speed>275?.58:.68;s.throttle=te(s.throttle,pe,t*.6)}}else o.autopilot==="ALT_HOLD"&&(d=M(-s.roll*1.8,-.6,.6),c=M(-s.pitch*2.2,-.5,.5));s.stickPitch=te(s.stickPitch,c,M(t*9.5,0,1)),s.stickRoll=te(s.stickRoll,d,M(t*11,0,1)),s.stickYaw=te(s.stickYaw,h,M(t*8,0,1));const m=ks(s.pos.y),g=M((s.ias-60)/140,.35,1.35),p=Math.max(s.speed,65),f=2.45*M(g,.45,1.1),u=.86*M(g,.42,1.12),v=Math.min(u,7.75*Je/p),b=Math.min(u*.72,3.15*Je/p),A=s.stickRoll*f;s.roll+=A*t,s.roll>Math.PI&&(s.roll-=Math.PI*2),s.roll<-Math.PI&&(s.roll+=Math.PI*2);const y=s.stickPitch>=0?s.stickPitch*v:s.stickPitch*b,S=Math.cos(s.roll),C=Math.sin(s.roll),L=s.ias<82?-.25*(1-s.ias/82):0,P=y*S+L;s.pitch=M(s.pitch+P*t,-1.42,1.42);const k=Je*Math.tan(M(s.roll,-1.28,1.28))/p,w=y*C/Math.max(.28,Math.cos(s.pitch)),D=s.stickYaw*.45,O=k*.72+w+D;s.heading=rt(s.heading+O*t);const U=A*De,F=O*De,W=P*De,R=1/Math.max(t,.004);s.rollAccelDeg=te(s.rollAccelDeg,M((U-s.rollRateDeg)*R,-999,999),M(t*8.5,0,1)),s.turnAccelDeg=te(s.turnAccelDeg,M((F-s.turnRateDeg)*R,-300,300),M(t*8.5,0,1)),s.rollRateDeg=U,s.turnRateDeg=F,s.pitchRateDeg=W;const B=s.fuelLbs<=10,G=o.abilities.overdriveActive>0,x=B?0:s.throttle,ae=(x>.84||G)&&!B;s.afterburner=ae&&(s.boostEnergy>2||G);const H=s.afterburner?G?1:M((x-.84)/.16,.25,1):0;o.cruiseLock==="BOOST"?s.boostEnergy=M(Math.max(s.boostEnergy,34)+t*4,34,100):s.afterburner&&!G?s.boostEnergy=M(s.boostEnergy-t*(11+H*12),0,100):s.boostEnergy=M(s.boostEnergy+t*(G?18:14),0,100),s.shieldRegenDelay>0?s.shieldRegenDelay=Math.max(0,s.shieldRegenDelay-t):s.shield<100&&(s.shield=M(s.shield+t*7.5,0,100)),s.weaponHeat=M(s.weaponHeat-t*22,8,100),s.capacitor=M(s.capacitor+t*(s.afterburner?-4:11),15,100);for(let ge=0;ge<2;ge++){const V=s.engines[ge],fe=ge===0?.25:-.3,Ee=B?12:58+x*42+H*4.5+fe,Le=B?240:480+x*360+H*245+fe*14,Ze=s.afterburner?65+H*35:22+(1-x)*38,Oe=B?0:1450+Math.pow(x,1.7)*9800+H*26500,at=Ee>V.rpm?2.4:1.7;V.rpm=te(V.rpm,Ee,M(t*at,0,1)),V.egt=te(V.egt,Le,M(t*1.9,0,1)),V.nozzle=te(V.nozzle,Ze,M(t*3.8,0,1)),V.fuelFlow=te(V.fuelFlow,Oe,M(t*2.5,0,1)),V.afterburner=s.afterburner,V.abStage=H}const _=(s.engines[0].fuelFlow+s.engines[1].fuelFlow)/3600;s.fuelLbs=Math.max(0,s.fuelLbs-_*t*2.8);const oe=s.fuelLbs/s.maxFuelLbs;s.fuelWings=M((oe-.55)/.45,0,1),s.fuelInternalAft=M((oe-.12)/.72,0,1),s.fuelInternalFwd=M(oe/.65,0,1);const Ne=17.5*(.45+.55*m.sigma),be=12.8*(.42+.58*m.sigma),Me=x*Ne+H*be,Se=38e-6,we=Math.exp(-Math.pow((s.mach-1.02)/.14,2))*2.4,Re=(s.airbrake?8.5:0)+(s.gearDown?5.2:0),Ke=Math.pow(Math.max(0,Math.abs(s.gLoad)-1),1.5)*1.45,ee=Se*s.speed*s.speed*(.4+.6*m.sigma)+we+Re+Ke,He=-Je*Math.sin(s.pitch),We=Me-ee+He;s.longAccel=te(s.longAccel,We,M(t*9,0,1)),s.latAccel=te(s.latAccel,O*s.speed,M(t*9,0,1)),s.speed=M(s.speed+We*t,62,740),s.ias=s.speed*Math.sqrt(m.sigma),s.mach=s.speed/m.speedOfSound,s.basis=Cs(s.heading,s.pitch,s.roll);const ve=S*Math.cos(s.pitch)+y*s.speed/Je+Math.abs(C)*Math.abs(k)*s.speed/Je*.42;s.gLoad=te(s.gLoad,M(ve,-3.2,9.6),M(t*7.5,0,1)),s.gLoad>s.maxG&&(s.maxG=s.gLoad);const Ae=M(2.2+(s.gLoad-1)*2.15+(s.ias<120?(120-s.ias)*.19:0)+(s.gearDown?1.8:0),-4.5,28);s.aoa=te(s.aoa,Ae,M(t*6.5,0,1)),s.beta=te(s.beta,-s.stickYaw*6.5,M(t*6,0,1));const le=M(s.aoa*.65,-4,16)*$e,Ce=s.beta*.5*$e,Ie=s.basis.forward.x*Math.cos(le)-s.basis.up.x*Math.sin(le)+s.basis.right.x*Math.sin(Ce),ke=s.basis.forward.y*Math.cos(le)-s.basis.up.y*Math.sin(le)+s.basis.right.y*Math.sin(Ce),xe=s.basis.forward.z*Math.cos(le)-s.basis.up.z*Math.sin(le)+s.basis.right.z*Math.sin(Ce),Ve=Math.hypot(Ie,ke,xe)||1;s.vel.x=Ie/Ve*s.speed,s.vel.y=ke/Ve*s.speed,s.vel.z=xe/Ve*s.speed,s.pos.x+=s.vel.x*t,s.pos.y+=s.vel.y*t,s.pos.z+=s.vel.z*t,s.pos.y>17500&&(s.pos.y=17500,s.pitch>0&&(s.pitch=te(s.pitch,0,t*3)));const Z=Ct(s.pos),ht=!!(Z&&(Z.insideBore||Z.nearPortal));s.inCavern=!!(Z&&Z.tunnel.kind==="CAVERN"&&Z.insideLength&&Z.normR<=1.2),s.activeTunnelName=Z&&Z.insideLength&&Z.normR<=1.25?Z.tunnel.name:null;const J=Te(s.pos.x,s.pos.z);if(s.vsi=s.vel.y,ht&&Z){const ge=Z.floorY,V=Z.ceilingY;if(s.agl=Math.max(0,s.pos.y-ge),s.pos.y<ge+26?(s.pos.y=ge+26,s.pitch=Math.max(s.pitch,.08)):Z.insideLength&&s.pos.y>V-26&&(s.pos.y=V-26,s.pitch=Math.min(s.pitch,-.06)),Z.insideLength&&Math.abs(Z.dx)>Z.tunnel.radiusX*.86){const fe=he(Z.tunnel,M(Z.t,0,1)),Ee=fe.rx*.84,Le=Z.dx>0?Ee-Z.dx:-Ee-Z.dx;s.pos.x+=fe.right.x*Le,s.pos.z+=fe.right.z*Le,s.roll=te(s.roll,0,.25)}}else s.agl=Math.max(0,s.pos.y-J),s.pos.y<J+28&&(s.pos.y=J+28,s.pitch=Math.max(s.pitch,.26),s.roll=te(s.roll,0,.5),s.agl=28,r=!0);s.canardDefl=M(s.stickPitch*.9+(s.aoa-4)*.03,-1,1),s.elevonL=M(-s.stickPitch*.75+s.stickRoll*.75,-1,1),s.elevonR=M(-s.stickPitch*.75-s.stickRoll*.75,-1,1),s.rudderDefl=M(s.stickYaw*.9,-1,1),s.flaps=te(s.flaps,s.gearDown?1:M((145-s.ias)/70,0,.5),t*2.5),s.stall=s.aoa>17.5||s.ias<78,s.overG=s.gLoad>8.2||s.gLoad<-2.6;const _e={x:s.pos.x+s.vel.x*2.6,y:s.pos.y+s.vel.y*2.6,z:s.pos.z+s.vel.z*2.6},it=Ct(_e),zt=!!(ht||it&&(it.insideBore||it.nearPortal)),Pt=Te(_e.x,_e.z);s.pullUp=!s.gearDown&&!zt&&(s.agl<130||_e.y<Pt+75),s.bingoFuel=s.fuelLbs<3800;const ft=a<1&&s.mach>=1;ft?s.sonicFlash=1:s.sonicFlash=Math.max(0,s.sonicFlash-t*1.8),Math.floor(o.missionTime*12)!==Math.floor((o.missionTime+t)*12)&&(s.gHistory.push(s.gLoad),s.gHistory.length>72&&s.gHistory.shift());const pt=s.activeTunnelName&&s.activeTunnelName!==l?s.activeTunnelName:null;return{crossedMach1:ft,terrainCrashRecovered:r,enteredTunnelName:pt}}function Ls(){return{gunRounds:510,maxGunRounds:510,aim9x:4,maxAim9x:4,aim120d:6,maxAim120d:6,gbu38:2,maxGbu38:2,chaff:60,flares:60,bayOpenTimer:0,railCooldowns:[0,0],stations:[{id:"L1",label:"9X",weapon:"AIM-9X",loaded:!0,bay:"LEFT"},{id:"L2",label:"9X",weapon:"AIM-9X",loaded:!0,bay:"LEFT"},{id:"C1",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"C2",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"C3",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"C4",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"C5",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"C6",label:"120D",weapon:"AIM-120D",loaded:!0,bay:"CENTER"},{id:"G1",label:"GBU",weapon:"GBU-38",loaded:!0,bay:"CENTER"},{id:"G2",label:"GBU",weapon:"GBU-38",loaded:!0,bay:"CENTER"},{id:"R1",label:"9X",weapon:"AIM-9X",loaded:!0,bay:"RIGHT"},{id:"R2",label:"9X",weapon:"AIM-9X",loaded:!0,bay:"RIGHT"}]}}function mi(){return{masterMode:"AA",masterArm:!0,selectedWeapon:"AIM-120D",opticsMode:"DUSK",hudColor:"CYAN",units:"IMP",autopilot:"PATROL",mouseFlight:!1,hudOnlyMode:!1,radarMode:"TWS",radarRangeNm:20,radarAzimuth:0,radarSweepDir:1,leftMfdPage:"RADAR",rightMfdPage:"SMS",lockedTargetId:"B1",lockAnim:1,irLockQuality:0,activeWaypoint:0,lampTestTimer:0,audioEnabled:!1,missileWarning:!1,rwrSpike:!1,hitFlash:0,shieldFlash:.78,gunVibration:0,cmCooldown:0,abilities:{empCooldown:0,empMax:12,empWave:0,shieldCooldown:0,shieldMax:15,overdriveCooldown:0,overdriveMax:18,overdriveActive:0},waveNumber:1,score:0,killCount:0,missionTime:0,cruiseLock:"OFF",showAxisModal:!1,showHelp:!1,radio:{speaker:"AWACS AEGIS",text:"空域扫描完成 · 发现 4 架敌机与 2 处防空阵地，允许自由交战",tone:"INFO",remaining:5.5,duration:5.5}}}function yi(){return ue.slice(0,5).map((e,i)=>({id:i+1,name:e.name,pos:{...e.start}}))}function bi(){const e=Te(2600,6200)+12,i=Te(-3400,12800)+12;return[{id:"B1",callsign:"BANDIT-1",model:"SU-57",threatClass:"STEALTH",iff:"HOSTILE",pos:{x:350,y:1650,z:-600},vel:{x:-45,y:0,z:185},heading:.15,pitch:0,roll:.22,speed:225,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:18,aiPhase:.4,orbitCenter:{x:800,y:2050,z:3200},orbitRadius:4200,orbitAlt:2050,shield:100,maxShield:100,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"B2",callsign:"BANDIT-2",model:"J-35X",threatClass:"STEALTH",iff:"HOSTILE",pos:{x:-1600,y:2150,z:4800},vel:{x:140,y:0,z:-180},heading:2.35,pitch:.03,roll:-.22,speed:240,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:26,aiPhase:1.9,orbitCenter:{x:-1800,y:2300,z:6800},orbitRadius:5200,orbitAlt:2300,shield:100,maxShield:100,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"B3",callsign:"BANDIT-3",model:"SU-35S",threatClass:"INTERCEPTOR",iff:"HOSTILE",pos:{x:4600,y:2650,z:9800},vel:{x:-160,y:0,z:-160},heading:3.9,pitch:0,roll:.15,speed:245,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:32,aiPhase:3.1,orbitCenter:{x:3600,y:2700,z:10500},orbitRadius:6200,orbitAlt:2700,shield:80,maxShield:80,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"B4",callsign:"BANDIT-4",model:"MIG-31M",threatClass:"ELITE",iff:"HOSTILE",pos:{x:-5200,y:3150,z:14400},vel:{x:190,y:0,z:-220},heading:2.4,pitch:-.02,roll:.12,speed:295,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:38,aiPhase:4.5,orbitCenter:{x:-3800,y:3100,z:13500},orbitRadius:6800,orbitAlt:3100,shield:150,maxShield:150,hp:140,maxHp:140,empStunTimer:0,respawnTimer:0},{id:"F1",callsign:"VIPER-2",model:"XF-27",threatClass:"WINGMAN",iff:"FRIENDLY",pos:{x:-1950,y:3580,z:-7600},vel:{x:20,y:0,z:255},heading:.08,pitch:.01,roll:-.05,speed:255,alive:!0,radarLockingUs:!1,threatLevel:0,fireCooldown:999,aiPhase:.9,orbitCenter:{x:-2400,y:3600,z:1500},orbitRadius:6200,orbitAlt:3600,shield:100,maxShield:100,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"F2",callsign:"VIPER-3",model:"XF-27",threatClass:"WINGMAN",iff:"FRIENDLY",pos:{x:2350,y:3820,z:-5800},vel:{x:-15,y:0,z:248},heading:-.06,pitch:0,roll:.04,speed:248,alive:!0,radarLockingUs:!1,threatLevel:0,fireCooldown:999,aiPhase:2.2,orbitCenter:{x:2600,y:3850,z:2400},orbitRadius:6500,orbitAlt:3850,shield:100,maxShield:100,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"G1",callsign:"SAM-ALPHA",model:"SA-17",threatClass:"SAM SITE",iff:"GROUND",pos:{x:2600,y:e,z:6200},vel:{x:0,y:0,z:0},heading:0,pitch:0,roll:0,speed:0,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:28,aiPhase:0,orbitCenter:{x:2600,y:e,z:6200},orbitRadius:0,orbitAlt:e,shield:60,maxShield:60,hp:100,maxHp:100,empStunTimer:0,respawnTimer:0},{id:"G2",callsign:"SAM-BRAVO",model:"SA-21",threatClass:"SAM SITE",iff:"GROUND",pos:{x:-3400,y:i,z:12800},vel:{x:0,y:0,z:0},heading:0,pitch:0,roll:0,speed:0,alive:!0,radarLockingUs:!1,threatLevel:1,fireCooldown:34,aiPhase:0,orbitCenter:{x:-3400,y:i,z:12800},orbitRadius:0,orbitAlt:i,shield:90,maxShield:90,hp:120,maxHp:120,empStunTimer:0,respawnTimer:0}]}function zs(){const e={aircraft:pi(),avionics:mi(),stores:Ls(),contacts:bi(),missiles:[],tracers:[],flares:[],explosions:[],popups:[],waypoints:yi(),logs:[],nextLogId:1};return K(e,"INFO","XF-27 VALKYRIE NEURAL COCKPIT ONLINE"),K(e,"INFO","AESA TWS ACTIVE · 4 HOSTILE AIR / 2 SAM"),K(e,"WARN","BANDIT-1 DESIGNATED · MASTER ARM LIVE"),e}function Ps(e){const i=Math.floor(e),t=Math.floor(i/3600)%24,s=Math.floor(i/60)%60,o=i%60;return`${String(t).padStart(2,"0")}:${String(s).padStart(2,"0")}:${String(o).padStart(2,"0")}`}function K(e,i,t){e.logs.unshift({id:e.nextLogId++,time:Ps(e.avionics.missionTime),level:i,text:t}),e.logs.length>18&&e.logs.pop()}function re(e,i,t,s="INFO",o=4.2){e.avionics.radio={speaker:i,text:t,tone:s,remaining:o,duration:o}}function nt(e,i,t,s,o){e.popups.push({id:e.nextLogId++,pos:{...i},text:t,subtext:o,color:s,age:0,maxAge:1.55}),e.popups.length>24&&e.popups.shift()}function Bt(e,i,t,s,o){let a=t;if(i.shield>0){const l=Math.min(i.shield,a);i.shield-=l,a-=l,i.shield<=0&&a<=0?nt(e,s,`-${Math.round(l)}`,"#5cf2ff","SHIELD DOWN"):a<=0&&nt(e,s,`-${Math.round(l)}`,"#5cf2ff","SHLD")}if(a>0&&(i.hp=Math.max(0,i.hp-a),nt(e,s,`-${Math.round(t)}`,t>=100?"#ffba42":"#ff6a82",t>=100?"CRIT":"HULL")),i.hp<=0){i.alive=!1,i.radarLockingUs=!1,i.respawnTimer=22;const l=i.threatClass==="ELITE"?2400:i.iff==="GROUND"?1500:1200;return e.avionics.killCount++,e.avionics.score+=l,e.avionics.waveNumber=1+Math.floor(e.avionics.killCount/4),e.explosions.push({pos:{...i.pos},age:0,maxAge:1.9,radius:195,kind:"BLAST"}),nt(e,i.pos,"DESTROYED","#ffba42",`+${l} PTS`),K(e,"KILL",`${o} KILL! ${i.callsign} (${i.model}) +${l}`),re(e,"AWACS AEGIS",`命中确认！${i.callsign} (${i.model}) 击落 · +${l} PTS`,"KILL",4.5),!0}return!1}function Mi(e){const i=e.avionics,t=e.aircraft,s=e.contacts.filter(l=>!l.alive||l.iff==="FRIENDLY"?!1:i.masterMode==="AG"?l.iff==="GROUND":l.iff==="HOSTILE"||l.iff==="GROUND").map(l=>({contact:l,dist:Math.hypot(l.pos.x-t.pos.x,l.pos.y-t.pos.y,l.pos.z-t.pos.z)})).sort((l,r)=>l.dist-r.dist);if(s.length===0)return i.lockedTargetId=null,null;const o=s.findIndex(l=>l.contact.id===i.lockedTargetId),a=s[(o+1)%s.length].contact;return i.lockedTargetId=a.id,i.lockAnim=0,K(e,"INFO",`LOCK -> ${a.callsign} (${a.model}) ${(Math.hypot(a.pos.x-t.pos.x,a.pos.z-t.pos.z)*Jt).toFixed(1)} NM`),a}function Qt(e){if(!e.avionics.lockedTargetId)return null;const i=e.contacts.find(t=>t.id===e.avionics.lockedTargetId);return i&&i.alive?i:null}function Si(e,i){const t=M(i*14,-2200,6500);return e==="AIM-120D"?{rMax:34*ye+t,rTr:17*ye+t*.5,rMin:1.4*ye}:e==="AIM-9X"?{rMax:9.5*ye+t*.25,rTr:4.8*ye+t*.15,rMin:.45*ye}:{rMax:1.6*ye,rTr:.9*ye,rMin:.15*ye}}function Ti(e){const i=e.aircraft;let t=i.pos.x,s=i.pos.y,o=i.pos.z,a=i.vel.x,l=i.vel.y,r=i.vel.z;const c=.25;for(let d=0;d<120;d++){t+=a*c,s+=l*c,o+=r*c,l-=9.81*c;const h=Te(t,o);if(s<=h)return{x:t,y:h,z:o}}return null}function Ai(e){const i=e.avionics,t=e.aircraft,s=e.stores;if(!i.masterArm)return K(e,"WARN","MASTER ARM SAFE — WEAPON INHIBITED"),null;const o=i.selectedWeapon;if(o==="GUN")return null;const a=s.railCooldowns[0]<=0?0:s.railCooldowns[1]<=0?1:-1;if(a===-1)return null;const l=s.stations.find(m=>m.weapon===o&&m.loaded);if(!l)return K(e,"WARN",`${o} EXPENDED — NO STORES`),null;const r=Qt(e);if(o==="AIM-120D"&&s.aim120d<=0||o==="AIM-9X"&&s.aim9x<=0||o==="GBU-38"&&s.gbu38<=0)return null;l.loaded=!1,s.bayOpenTimer=2.6,s.railCooldowns[a]=i.abilities.overdriveActive>0?.9:1.9,o==="AIM-120D"&&s.aim120d--,o==="AIM-9X"&&s.aim9x--,o==="GBU-38"&&s.gbu38--;const c=l.bay==="LEFT"?-2.6:l.bay==="RIGHT"?2.6:a===0?-1.4:1.4,d={x:t.pos.x+t.basis.right.x*c-t.basis.up.x*1.4+t.basis.forward.x*4,y:t.pos.y+t.basis.right.y*c-t.basis.up.y*1.4+t.basis.forward.y*4,z:t.pos.z+t.basis.right.z*c-t.basis.up.z*1.4+t.basis.forward.z*4},h=o==="GBU-38"?t.speed:t.speed+125;e.missiles.push({id:`M-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,weapon:o,fromPlayer:!0,targetId:r?r.id:null,pos:d,vel:{x:t.basis.forward.x*h,y:t.basis.forward.y*h-(o==="GBU-38"?8:0),z:t.basis.forward.z*h},speed:h,age:0,maxAge:o==="AIM-120D"?38:o==="AIM-9X"?20:32,active:!0,trail:[{...d}]});const n=o==="AIM-120D"?"FOX-3":o==="AIM-9X"?"FOX-2":"PICKLE GBU-38";return K(e,"ALERT",`${n} AWAY${r?` -> ${r.callsign}`:" (MADDOG)"}`),re(e,"VALKYRIE-1",`${n} 发射${r?` · 追踪目标 ${r.callsign}`:""}`,"INFO",3),o}function Ci(e){const i=e.stores,t=e.aircraft,s=e.avionics;if(s.cmCooldown>0||i.flares<=0&&i.chaff<=0)return!1;i.flares>0&&(i.flares=Math.max(0,i.flares-2)),i.chaff>0&&(i.chaff=Math.max(0,i.chaff-2)),s.cmCooldown=.65;for(const a of[-1,1]){const l={x:t.pos.x+t.basis.right.x*a*2.2-t.basis.forward.x*5,y:t.pos.y+t.basis.right.y*a*2.2-t.basis.forward.y*5,z:t.pos.z+t.basis.right.z*a*2.2-t.basis.forward.z*5};e.flares.push({pos:l,vel:{x:t.vel.x*.55+t.basis.right.x*a*28-t.basis.up.x*16,y:t.vel.y*.55+t.basis.right.y*a*28-t.basis.up.y*16,z:t.vel.z*.55+t.basis.right.z*a*28-t.basis.up.z*16},age:0,maxAge:3.4})}let o=!1;for(const a of e.missiles)!a.fromPlayer&&a.active&&Math.random()<.78&&(a.targetId=null,o=!0);for(const a of e.contacts)a.radarLockingUs&&(a.radarLockingUs=!1,a.threatLevel=1,a.fireCooldown=Math.max(a.fireCooldown,9));return o&&(s.score+=250,re(e,"VALKYRIE AI","诱饵弹生效 · 来袭导弹已成功脱锁 (+250)","INFO",3.4)),K(e,"INFO",o?"DECOY OUT · INCOMING THREAT SPOOFED":"DECOY / CHAFF DISPENSED"),!0}function ki(e){const i=e.avionics.abilities,t=e.aircraft;if(i.empCooldown>0)return!1;i.empCooldown=i.empMax,i.empWave=1;let s=0;for(const o of e.missiles)!o.fromPlayer&&o.active&&(o.active=!1,e.explosions.push({pos:{...o.pos},age:0,maxAge:1,radius:90,kind:"EMP"}),s++);for(const o of e.contacts){if(!o.alive||o.iff==="FRIENDLY")continue;if(Math.hypot(o.pos.x-t.pos.x,o.pos.y-t.pos.y,o.pos.z-t.pos.z)<15e3){if(o.radarLockingUs=!1,o.empStunTimer=6.5,o.fireCooldown=Math.max(o.fireCooldown,11),o.shield>0){const l=Math.min(o.shield,55);o.shield-=l,nt(e,o.pos,`EMP -${Math.round(l)}`,"#5cf2ff","SYSTEM JAMMED")}s++}}return K(e,"INFO",`EMP / ECM PULSE DISCHARGED (${s} TARGETS JAMMED)`),re(e,"VALKYRIE AI",`电子战脉冲已释放 · ${s} 个敌方火控链路中断`,"INFO",3.6),!0}function Li(e){const i=e.avionics.abilities,t=e.aircraft;return i.shieldCooldown>0?!1:(i.shieldCooldown=i.shieldMax,t.shield=M(t.shield+50,0,100),t.shieldRegenDelay=0,e.avionics.shieldFlash=1,K(e,"INFO","SHIELD CAPACITOR SURGE +50%"),re(e,"VALKYRIE AI","护盾电容紧急充能完成 · 能量屏障恢复","INFO",3.2),!0)}function zi(e){const i=e.avionics.abilities,t=e.aircraft;return i.overdriveCooldown>0?!1:(i.overdriveCooldown=i.overdriveMax,i.overdriveActive=6.5,t.boostEnergy=100,t.throttle=Math.max(t.throttle,.94),K(e,"WARN","PLASMA OVERDRIVE ENGAGED · 6.5S THRUST & RELOAD BOOST"),re(e,"VALKYRIE AI","超频推进已激活 · 推力与挂架装填效率提升","WARN",3.6),!0)}let Mt=0;function Pi(e,i,t){const s={},o=e.aircraft,a=e.avionics,l=e.stores,r=a.abilities;if(a.missionTime+=t,a.cmCooldown=Math.max(0,a.cmCooldown-t),l.bayOpenTimer=Math.max(0,l.bayOpenTimer-t),l.railCooldowns[0]=Math.max(0,l.railCooldowns[0]-t),l.railCooldowns[1]=Math.max(0,l.railCooldowns[1]-t),a.hitFlash=Math.max(0,a.hitFlash-t*1.5),a.shieldFlash=Math.max(0,a.shieldFlash-t*.42),a.lampTestTimer=Math.max(0,a.lampTestTimer-t),a.lockAnim=M(a.lockAnim+t*4.2,0,1),r.empCooldown=Math.max(0,r.empCooldown-t),r.empWave=Math.max(0,r.empWave-t*1.4),r.shieldCooldown=Math.max(0,r.shieldCooldown-t),r.overdriveCooldown=Math.max(0,r.overdriveCooldown-t),r.overdriveActive=Math.max(0,r.overdriveActive-t),a.radio&&(a.radio.remaining-=t,a.radio.remaining<=0&&(a.radio=null)),a.radarMode!=="STBY"){const n=a.radarMode==="STT"?0:1.75;a.radarAzimuth+=a.radarSweepDir*n*t,a.radarAzimuth>1.05?(a.radarAzimuth=1.05,a.radarSweepDir=-1):a.radarAzimuth<-1.05&&(a.radarAzimuth=-1.05,a.radarSweepDir=1)}if(i&&a.masterArm&&a.selectedWeapon==="GUN"&&l.gunRounds>0&&o.weaponHeat<98){Mt+=t,a.gunVibration=Math.min(1,a.gunVibration+t*8);const n=r.overdriveActive>0?.036:.048;for(;Mt>=n&&l.gunRounds>0;){Mt-=n,l.gunRounds=Math.max(0,l.gunRounds-2),o.weaponHeat=M(o.weaponHeat+2.8,0,100);const m=(Math.random()-.5)*.011,g=(Math.random()-.5)*.011,p=1080,f=o.vel.x+(o.basis.forward.x+o.basis.right.x*m+o.basis.up.x*g)*p,u=o.vel.y+(o.basis.forward.y+o.basis.right.y*m+o.basis.up.y*g)*p,v=o.vel.z+(o.basis.forward.z+o.basis.right.z*m+o.basis.up.z*g)*p;e.tracers.push({pos:{x:o.pos.x+o.basis.right.x*1.1+o.basis.forward.x*6,y:o.pos.y+o.basis.right.y*1.1+o.basis.forward.y*6,z:o.pos.z+o.basis.right.z*1.1+o.basis.forward.z*6},vel:{x:f,y:u,z:v},age:0,maxAge:2.2}),s.gunFired=!0}}else Mt=0,a.gunVibration=Math.max(0,a.gunVibration-t*9);let c=!1;for(const n of e.contacts){if(!n.alive){if(n.respawnTimer-=t,n.respawnTimer<=0&&n.iff==="HOSTILE"){const y=o.heading+(Math.random()-.5)*1.1,S=14e3+Math.random()*12e3;n.pos={x:o.pos.x+Math.sin(y)*S,y:3400+Math.random()*2400,z:o.pos.z+Math.cos(y)*S},n.orbitCenter={...n.pos},n.heading=rt(y+Math.PI),n.alive=!0,n.shield=n.maxShield,n.hp=n.maxHp,n.empStunTimer=0,n.radarLockingUs=!1,n.fireCooldown=20+Math.random()*15,K(e,"WARN",`REINFORCEMENT: ${n.callsign} (${n.model}) INBOUND`)}continue}n.empStunTimer>0&&(n.empStunTimer=Math.max(0,n.empStunTimer-t));const m=Math.hypot(n.pos.x-o.pos.x,n.pos.y-o.pos.y,n.pos.z-o.pos.z);if(n.iff==="GROUND"){m<16e3&&n.empStunTimer<=0?(n.threatLevel=m<9500?2:1,n.radarLockingUs=m<9500,n.radarLockingUs&&(c=!0),n.fireCooldown-=t,n.radarLockingUs&&n.fireCooldown<=0&&o.agl>180&&(n.fireCooldown=26+Math.random()*12,fs(e,n),s.enemyMissileLaunch=!0)):(n.threatLevel=0,n.radarLockingUs=!1);continue}n.aiPhase+=t*(n.iff==="FRIENDLY"?.085:.11);let g,p,f;if(n.iff==="FRIENDLY"){const y=n.id==="F1"?-1:1;g=o.pos.x+o.basis.right.x*y*2400+o.basis.forward.x*1600,p=o.pos.z+o.basis.right.z*y*2400+o.basis.forward.z*1600,f=M(o.pos.y+y*240,2e3,7500)}else{const y=o.pos.x*.25+n.orbitCenter.x*.75,S=o.pos.z*.25+n.orbitCenter.z*.75;g=y+Math.sin(n.aiPhase)*n.orbitRadius,p=S+Math.cos(n.aiPhase*.85)*n.orbitRadius,f=n.orbitAlt+Math.sin(n.aiPhase*1.4)*520}const u=Math.atan2(g-n.pos.x,p-n.pos.z),v=lt(u,n.heading),b=M(v*.85,-.45,.45);n.heading=rt(n.heading+b*t),n.roll=M(b*1.45,-.78,.78);const A=f-n.pos.y;if(n.pitch=M(A*5e-4,-.24,.24),n.vel.x=Math.sin(n.heading)*Math.cos(n.pitch)*n.speed,n.vel.y=Math.sin(n.pitch)*n.speed,n.vel.z=Math.cos(n.heading)*Math.cos(n.pitch)*n.speed,n.pos.x+=n.vel.x*t,n.pos.y=Math.max(Te(n.pos.x,n.pos.z)+450,n.pos.y+n.vel.y*t),n.pos.z+=n.vel.z*t,n.iff==="HOSTILE"&&n.empStunTimer<=0){const y=Math.atan2(o.pos.x-n.pos.x,o.pos.z-n.pos.z),S=Math.abs(lt(y,n.heading));m<17500&&S<55*$e?(n.radarLockingUs=m<11500,n.threatLevel=n.radarLockingUs?2:1,n.radarLockingUs&&(c=!0),n.fireCooldown-=t,n.radarLockingUs&&n.fireCooldown<=0&&(n.fireCooldown=28+Math.random()*16,fs(e,n),s.enemyMissileLaunch=!0)):(n.radarLockingUs=!1,n.threatLevel=m<26e3?1:0)}else n.empStunTimer>0&&(n.radarLockingUs=!1)}const d=Qt(e);if(d&&d.iff!=="FRIENDLY"){const n=$(d.pos,o),m=Math.hypot(n.x,n.y,n.z),g=Math.atan2(Math.hypot(n.x,n.y),Math.max(1,n.z));n.z>0&&g<24*$e&&m<11.5*ye?a.irLockQuality=M(a.irLockQuality+t*2.2,0,1):a.irLockQuality=M(a.irLockQuality-t*2.6,0,1)}else{if(a.lockedTargetId){const n=e.contacts.find(m=>m.alive&&m.iff==="HOSTILE");a.lockedTargetId=n?n.id:null,a.lockAnim=0}a.irLockQuality=M(a.irLockQuality-t*3,0,1)}let h=!1;for(const n of e.missiles){if(!n.active)continue;if(n.age+=t,n.age>n.maxAge){n.active=!1;continue}if(n.weapon==="GBU-38"){if(n.vel.y-=9.81*t,n.targetId){const p=e.contacts.find(f=>f.id===n.targetId&&f.alive);if(p){const f=p.pos.x-n.pos.x,u=p.pos.z-n.pos.z,v=Math.hypot(f,u)||1;n.vel.x+=(f/v*260-n.vel.x)*t*1.4,n.vel.z+=(u/v*260-n.vel.z)*t*1.4}}n.pos.x+=n.vel.x*t,n.pos.y+=n.vel.y*t,n.pos.z+=n.vel.z*t;const g=Te(n.pos.x,n.pos.z);if(n.pos.y<=g+12){n.active=!1,e.explosions.push({pos:{x:n.pos.x,y:g+10,z:n.pos.z},age:0,maxAge:2.2,radius:240,kind:"BLAST"});for(const p of e.contacts)p.alive&&p.iff==="GROUND"&&Math.hypot(p.pos.x-n.pos.x,p.pos.z-n.pos.z)<420&&Bt(e,p,240,p.pos,"GBU-38")&&(s.splashCallsign=p.callsign)}}else{const g=n.weapon==="AIM-120D"?1180:n.weapon==="AIM-9X"?920:780,p=n.age<7?240:-18;n.speed=M(n.speed+p*t,240,g);let f=null,u=null;if(n.fromPlayer&&n.targetId){const v=e.contacts.find(b=>b.id===n.targetId&&b.alive);v&&(f=v.pos,u=v.vel)}else!n.fromPlayer&&n.targetId==="PLAYER"&&(h=!0,f=o.pos,u=o.vel);if(f&&u){const v=f.x-n.pos.x,b=f.y-n.pos.y,A=f.z-n.pos.z,y=Math.hypot(v,b,A)||1,S=M(y/Math.max(n.speed,200),0,8),C=f.x+u.x*S-n.pos.x,L=f.y+u.y*S-n.pos.y,P=f.z+u.z*S-n.pos.z,k=Math.hypot(C,L,P)||1,w=Math.hypot(n.vel.x,n.vel.y,n.vel.z)||1,D=n.vel.x/w,O=n.vel.y/w,U=n.vel.z/w,F=n.weapon==="AIM-9X"?6.5:4.2,W=M(t*F,0,1),R=D+(C/k-D)*W,B=O+(L/k-O)*W,G=U+(P/k-U)*W,x=Math.hypot(R,B,G)||1;n.vel.x=R/x*n.speed,n.vel.y=B/x*n.speed,n.vel.z=G/x*n.speed;const ae=n.fromPlayer?150:75;if(y<ae){if(n.active=!1,e.explosions.push({pos:{...n.pos},age:0,maxAge:1.8,radius:190,kind:"BLAST"}),n.fromPlayer&&n.targetId){const H=e.contacts.find(_=>_.id===n.targetId);if(H&&H.alive){const _=n.weapon==="AIM-120D"?210:185;Bt(e,H,_,n.pos,n.weapon)&&(s.splashCallsign=H.callsign)}}else if(!n.fromPlayer){let H=34;if(o.shieldRegenDelay=4.5,o.shield>0){const _=Math.min(o.shield,H);o.shield-=_,H-=_}if(H>0&&o.armor>0){const _=Math.min(o.armor,H);o.armor-=_,H-=_}H>0&&(o.hull=Math.max(15,o.hull-H)),a.hitFlash=1,s.playerHit=!0,K(e,"ALERT",`SHIELD IMPACT · SHLD ${Math.round(o.shield)}% / ARMOR ${Math.round(o.armor)}%`),re(e,"VALKYRIE AI","遭受导弹冲击！护盾吸收伤害，建议按 [R] 护盾充能","WARN",3.8)}}}n.pos.x+=n.vel.x*t,n.pos.y+=n.vel.y*t,n.pos.z+=n.vel.z*t}const m=n.trail[n.trail.length-1];(!m||Math.hypot(n.pos.x-m.x,n.pos.y-m.y,n.pos.z-m.z)>85)&&(n.trail.push({...n.pos}),n.trail.length>26&&n.trail.shift())}e.missiles=e.missiles.filter(n=>n.active),a.missileWarning=h,a.rwrSpike=c||h;for(const n of e.tracers){n.age+=t,n.pos.x+=n.vel.x*t,n.pos.y+=n.vel.y*t,n.pos.z+=n.vel.z*t,n.vel.y-=9.81*t;for(const m of e.contacts){if(!m.alive||m.iff==="FRIENDLY")continue;if(Math.hypot(m.pos.x-n.pos.x,m.pos.y-n.pos.y,m.pos.z-n.pos.z)<115){n.age=n.maxAge,e.explosions.push({pos:{...n.pos},age:0,maxAge:.55,radius:48,kind:"BLAST"}),Bt(e,m,42,n.pos,"VULCAN")&&(s.splashCallsign=m.callsign);break}}}e.tracers=e.tracers.filter(n=>n.age<n.maxAge);for(const n of e.flares)n.age+=t,n.pos.x+=n.vel.x*t,n.pos.y+=n.vel.y*t,n.pos.z+=n.vel.z*t,n.vel.y-=12*t,n.vel.x*=1-t*.45,n.vel.z*=1-t*.45;e.flares=e.flares.filter(n=>n.age<n.maxAge);for(const n of e.explosions)n.age+=t;e.explosions=e.explosions.filter(n=>n.age<n.maxAge);for(const n of e.popups)n.age+=t,n.pos.y+=55*t;return e.popups=e.popups.filter(n=>n.age<n.maxAge),s}function fs(e,i){const t=e.aircraft,s=t.pos.x-i.pos.x,o=t.pos.y-i.pos.y,a=t.pos.z-i.pos.z,l=Math.hypot(s,o,a)||1,r=460;e.missiles.push({id:`EM-${Date.now()}-${Math.random().toString(36).slice(2,5)}`,weapon:"ENEMY_SAM",fromPlayer:!1,targetId:"PLAYER",pos:{...i.pos},vel:{x:s/l*r,y:o/l*r,z:a/l*r},speed:r,age:0,maxAge:16,active:!0,trail:[{...i.pos}]}),K(e,"ALERT",`MISSILE LAUNCH — ${i.callsign} · DECOY [X] OR EMP [F]`),re(e,"WARNING",`敌方导弹来袭 (${i.callsign}) · 按 [X] 诱饵或 [F] EMP 脉冲！`,"WARN",3.6)}const wi=.34,Ri=.44,Ii=.83,St=18;function et(e,i){const t=[],s=e.length;for(let d=0;d<s;d++){const h=e[d],n=e[(d+1)%s],m=h.z>=St,g=n.z>=St;if(m&&t.push(h),m!==g){const p=(St-h.z)/(n.z-h.z);t.push({x:h.x+(n.x-h.x)*p,y:h.y+(n.y-h.y)*p,z:St})}}if(t.length<3)return null;const o=[];let a=1/0,l=-1/0,r=1/0,c=-1/0;for(let d=0;d<t.length;d++){const h=t[d],n=i.focal/h.z,m=i.cx+h.x*n,g=i.cy-h.y*n;o.push({x:m,y:g}),m<a&&(a=m),m>l&&(l=m),g<r&&(r=g),g>c&&(c=g)}return l<-160||a>i.width+160||c<-160||r>i.height+160?null:o}function tt(e,i,t,s,o=.6){e.beginPath(),e.moveTo(i[0].x,i[0].y);for(let a=1;a<i.length;a++)e.lineTo(i[a].x,i[a].y);e.closePath(),e.fillStyle=t,e.fill(),s&&(e.strokeStyle=s,e.lineWidth=o,e.stroke())}function Ei(e,i,t,s){const o=[{dist:38e3,scale:1.18,dusk:"rgba(13, 21, 42, 0.88)",rim:"rgba(130, 178, 255, 0.36)",day:"rgba(38, 66, 98, 0.84)",nvg:"rgba(6, 32, 16, 0.86)",flir:"rgba(28, 35, 45, 0.86)"},{dist:24500,scale:1,dusk:"rgba(10, 18, 34, 0.94)",rim:"rgba(244, 146, 102, 0.34)",day:"rgba(26, 52, 78, 0.92)",nvg:"rgba(4, 24, 12, 0.92)",flir:"rgba(20, 26, 35, 0.92)"}],a=56,l=1.28;for(const r of o){const c=[],d=[];for(let h=0;h<=a;h++){const n=(h/a*2-1)*l,m=i.heading+n,g=i.pos.x+Math.sin(m)*r.dist,p=i.pos.z+Math.cos(m)*r.dist,f=Te(g,p)*r.scale+Math.pow(1-Math.abs(Math.sin(m*9.5+r.dist*1e-4)),2)*980+420,u=Y($({x:g,y:f,z:p},i),s),v=Y($({x:g,y:-1200,z:p},i),s);u&&v&&(c.push(u),d.push(v))}if(!(c.length<4)){e.beginPath(),e.moveTo(c[0].x,c[0].y);for(let h=1;h<c.length;h++)e.lineTo(c[h].x,c[h].y);for(let h=d.length-1;h>=0;h--)e.lineTo(d[h].x,d[h].y);e.closePath(),e.fillStyle=t==="NVG"?r.nvg:t==="FLIR"?r.flir:t==="DAY"?r.day:r.dusk,e.fill(),e.beginPath(),e.moveTo(c[0].x,c[0].y);for(let h=1;h<c.length;h++)e.lineTo(c[h].x,c[h].y);e.strokeStyle=t==="NVG"?"rgba(85, 255, 175, 0.35)":t==="FLIR"?"rgba(220, 236, 255, 0.28)":t==="DAY"?"rgba(185, 236, 255, 0.45)":r.rim,e.lineWidth=1.05,e.stroke()}}}function Di(e,i,t,s,o,a){const l=i.wx-e.wx,r=i.wy-e.wy,c=i.wz-e.wz,d=t.wx-e.wx,h=t.wy-e.wy,n=t.wz-e.wz;let m=r*n-c*h,g=c*d-l*n,p=l*h-r*d;g<0&&(m=-m,g=-g,p=-p);const f=Math.hypot(m,g,p)||1;m/=f,g/=f,p/=f;const u=(e.wy+i.wy+t.wy)/3,v=(e.zCam+i.zCam+t.zCam)/3,b=M(m*wi+g*Ri+p*Ii,-.35,1),A=M(.28+b*.78,.14,1.12),y=M(1-g,0,1),S=M((u-260)/2900,0,1),C=M((u-1950)/950-y*.42,0,1),L=u<305&&y<.18,P=Math.exp(-Math.pow((v-o)/1450,2));let k,w,D;if(s==="NVG"){const R=(16+S*78+C*48)*A+P*38;k=Math.round(M(R*.14,0,255)),w=Math.round(M(R*1.15,0,255)),D=Math.round(M(R*.48,0,255))}else if(s==="FLIR"){const R=(24+S*95+y*28+C*45)*A+P*24;k=Math.round(M(R,0,255)),w=Math.round(M(R+5,0,255)),D=Math.round(M(R+12,0,255))}else if(s==="DAY")if(L)k=Math.round(14+A*22),w=Math.round(58+A*56+P*30),D=Math.round(88+A*74+P*36);else{const R=38+y*34+S*32,B=56+(1-y)*22+S*28,G=74+S*40;k=Math.round(M((R*(1-C)+215*C)*A+P*18,0,255)),w=Math.round(M((B*(1-C)+232*C)*A+P*38,0,255)),D=Math.round(M((G*(1-C)+250*C)*A+P*44,0,255))}else if(L)k=Math.round(8+A*16+P*18),w=Math.round(32+A*48+P*58),D=Math.round(58+A*74+P*68);else{const R=M(b,0,1),B=14+S*38+y*20+R*54,G=22+S*40+y*14+R*30,x=42+S*62+y*18+R*22;k=Math.round(M((B*(1-C)+172*C)*A+P*16,0,255)),w=Math.round(M((G*(1-C)+208*C)*A+P*58,0,255)),D=Math.round(M((x*(1-C)+245*C)*A+P*74,0,255))}const O=M(.95*a+.08,.14,.98),U=`rgba(${k},${w},${D},${O.toFixed(2)})`;let F=null,W=.5;if(P>.34){const R=M(a*P*.82,.08,.8);F=s==="NVG"?`rgba(120,255,195,${R.toFixed(2)})`:`rgba(88,245,255,${R.toFixed(2)})`,W=.85}else if(C>.25||y>.35&&a>.28){const R=M(a*(.14+C*.28+y*.16),.05,.42);F=s==="NVG"?`rgba(110,255,185,${R.toFixed(2)})`:s==="DAY"?`rgba(190,235,255,${R.toFixed(2)})`:`rgba(132,212,255,${R.toFixed(2)})`,W=.55}else if(a>.42){const R=M(a*.11,.03,.14);F=s==="NVG"?`rgba(60,220,140,${R.toFixed(2)})`:`rgba(74,196,240,${R.toFixed(2)})`,W=.4}return{fill:U,stroke:F,lineWidth:W}}function ps(e,i,t,s,o,a,l,r){const c=Math.round(i.pos.x/a),d=Math.round(i.pos.z/a),h=l*2+1,n=l*a,m=new Array(h*h).fill(null);for(let f=-l;f<=l;f++){const u=f+l,v=(d+f)*a;for(let b=-l;b<=l;b++){const A=b+l,y=(c+b)*a,S=Te(y,v),C=$({x:y,y:S,z:v},i);if(C.z<55)continue;const L=Y(C,o);L&&(m[u*h+A]={x:L.x,y:L.y,wx:y,wy:S,wz:v,zCam:C.z,portalCut:r===0&&hi(y,v)})}}const g=(f,u)=>{const v=m[u*h+f],b=m[u*h+f+1],A=m[(u+1)*h+f+1],y=m[(u+1)*h+f];if(!v||!b||!A||!y||v.portalCut||b.portalCut||A.portalCut||y.portalCut)return;if(r>0){const O=(v.wx+A.wx)*.5,U=(v.wz+A.wz)*.5;if(Math.abs(O-i.pos.x)<r&&Math.abs(U-i.pos.z)<r)return}const S=Math.min(v.x,b.x,A.x,y.x),C=Math.max(v.x,b.x,A.x,y.x),L=Math.min(v.y,b.y,A.y,y.y),P=Math.max(v.y,b.y,A.y,y.y);if(C<-140||S>o.width+140||P<-140||L>o.height+140)return;const k=(v.zCam+b.zCam+A.zCam+y.zCam)*.25,w=M(1-k/(n*1.12),.08,1),D=[[v,b,A],[v,A,y]];for(let O=0;O<2;O++){const[U,F,W]=D[O],R=Di(U,F,W,t,s,w);e.beginPath(),e.moveTo(U.x,U.y),e.lineTo(F.x,F.y),e.lineTo(W.x,W.y),e.closePath(),e.fillStyle=R.fill,e.fill(),R.stroke&&(e.strokeStyle=R.stroke,e.lineWidth=R.lineWidth,e.stroke())}},p=l;for(let f=h-2;f>=p;f--)for(let u=h-2;u>=p;u--)g(u,f);for(let f=h-2;f>=p;f--)for(let u=0;u<p;u++)g(u,f);for(let f=0;f<p;f++)for(let u=h-2;u>=p;u--)g(u,f);for(let f=0;f<p;f++)for(let u=0;u<p;u++)g(u,f)}function Ni(e,i,t,s,o,a){const l=s*5400%24e3+900;ps(e,i,t,l,a,1150,17,6600),ps(e,i,t,l,a,480,16,0)}function kt(e,i,t,s,o=1,a=.09){const l=he(e,i),r=12,c=[],d=e.id.length*1.3+t*1.9;for(let h=0;h<=r;h++){const n=h/r,m=-.06*Math.PI+n*1.12*Math.PI,g=1+Math.sin(m*5+d)*a+Math.cos(m*9-d*.7)*(a*.55),p=e.kind==="CAVERN"&&n>.25&&n<.75&&(h+t)%3===0?-.11*Math.sin(n*Math.PI):0,f=Math.cos(m)*l.rx*o*g;let u=Math.sin(m)*l.ry*o*(g+p);(h===0||h===r)&&(u=Math.min(u,-l.ry*1.35));const v={x:l.center.x+l.right.x*f+l.up.x*u,y:l.center.y+l.right.y*f+l.up.y*u,z:l.center.z+l.right.z*f+l.up.z*u};c.push($(v,s))}return c}function Oi(e,i,t,s,o){const a=Math.hypot(t.pos.x-i.start.x,t.pos.z-i.start.z),l=Math.hypot(t.pos.x-i.end.x,t.pos.z-i.end.z),r=6,c=[];for(let f=0;f<=r;f++){const u=f/r;c.push(a>l?u:1-u)}const d=[],h=[];for(let f=0;f<c.length;f++)d.push(kt(i,c[f],f,t,1,.08)),h.push(kt(i,c[f],f+30,t,1.48,.14));const n=d[0].length-1;for(let f=0;f<c.length-1;f++){const u=d[f],v=d[f+1],b=h[f],A=h[f+1];for(let y=0;y<n;y++){const S=et([u[y],u[y+1],v[y+1],v[y]],o);if(!S)continue;tt(e,S,s==="NVG"?"rgba(7, 36, 18, 0.94)":s==="FLIR"?"rgba(26, 32, 42, 0.94)":s==="DAY"?"rgba(28, 44, 62, 0.95)":"rgba(12, 19, 34, 0.95)","rgba(84, 210, 255, 0.14)",.45)}for(let y=0;y<n;y++){const S=et([b[y],b[y+1],A[y+1],A[y]],o);if(!S)continue;const C=Math.sin((y+.5)/n*Math.PI),L=s==="NVG"?`rgba(12, ${Math.round(52+C*46)}, 28, 0.96)`:s==="FLIR"?`rgba(${Math.round(48+C*48)}, ${Math.round(54+C*48)}, ${Math.round(64+C*48)}, 0.96)`:s==="DAY"?`rgba(${Math.round(64+C*52)}, ${Math.round(82+C*52)}, ${Math.round(104+C*52)}, 0.96)`:`rgba(${Math.round(28+C*48)}, ${Math.round(38+C*42)}, ${Math.round(64+C*50)}, 0.96)`,P=C>.65?"rgba(135, 226, 255, 0.32)":"rgba(72, 168, 220, 0.16)";tt(e,S,L,P,.65)}}const m=d[d.length-1],g=h[h.length-1];for(let f=0;f<n;f++){const u=et([g[f],g[f+1],m[f+1],m[f]],o);if(!u)continue;const v=Math.sin((f+.5)/n*Math.PI),b=s==="NVG"?`rgba(10, ${Math.round(42+v*35)}, 22, 0.96)`:s==="DAY"?`rgba(${Math.round(48+v*44)}, ${Math.round(64+v*44)}, ${Math.round(88+v*44)}, 0.96)`:`rgba(${Math.round(22+v*38)}, ${Math.round(30+v*34)}, ${Math.round(52+v*44)}, 0.96)`;tt(e,u,b,"rgba(92, 236, 255, 0.25)",.75)}const p=he(i,.5);for(const f of[.22*Math.PI,.5*Math.PI,.78*Math.PI]){const u={x:p.center.x+p.right.x*Math.cos(f)*p.rx+p.up.x*Math.sin(f)*p.ry,y:p.center.y+p.right.y*Math.cos(f)*p.rx+p.up.y*Math.sin(f)*p.ry,z:p.center.z+p.right.z*Math.cos(f)*p.rx+p.up.z*Math.sin(f)*p.ry},v=Y($(u,t),o);if(!v)continue;const b=M(v.scale*16,1.8,5.5);e.fillStyle=s==="NVG"?"#6dffaa":i.beaconColor,e.beginPath(),e.arc(v.x,v.y,b,0,Math.PI*2),e.fill()}}function Fi(e,i,t,s,o,a,l){const c=[],d=[];for(let g=0;g<=18;g++){const p=g/18;c.push(kt(i,p,g,t,1,.1)),d.push($(he(i,p).center,t))}const h=c[0].length-1,n=s==="NVG"?"#58ffaa":i.beaconColor,m=[];for(let g=0;g<18;g++){const p=d[g].z,f=d[g+1].z;p<-320&&f<-320||m.push({i:g,zMid:(p+f)*.5,tMid:(g+.5)/18})}m.sort((g,p)=>p.zMid-g.zMid);for(let g=0;g<m.length;g++){const{i:p,tMid:f}=m[g],u=c[p],v=c[p+1],b=Math.pow(Math.abs(f-.5)*2,2.1),A=M(.32+b*.68,.32,1),y=et([u[0],u[h],v[h],v[0]],a);if(y){const S=Math.round(8+b*16),C=Math.round(14+b*24),L=Math.round(26+b*38);tt(e,y,s==="NVG"?`rgba(3,${Math.round(18+b*22)},9,0.97)`:`rgba(${S},${C},${L},0.97)`,`rgba(84, 232, 255, ${(.09+b*.14).toFixed(2)})`,.55)}for(let S=0;S<h;S++){const C=et([u[S],u[S+1],v[S+1],v[S]],a);if(!C)continue;const L=(p+S)%2===0?1.1:.88;let P;if(s==="NVG"){const k=Math.round((15+b*30)*L);P=`rgba(3, ${k}, ${Math.round(k*.42)}, 0.98)`}else if(s==="FLIR"){const k=Math.round((20+b*36)*L);P=`rgba(${k}, ${k+4}, ${k+9}, 0.98)`}else{const k=Math.round((12+b*28)*L*A),w=Math.round((17+b*32)*L*A),D=Math.round((30+b*46)*L*A);P=`rgba(${k}, ${w}, ${D}, 0.98)`}tt(e,C,P,"rgba(72, 186, 232, 0.1)",.42)}if(p%2===0){const S=d[p].z>=d[p+1].z?u:v,C=.55+.45*Math.sin(o*5.2-f*16);e.beginPath();let L=!1;for(let P=0;P<=h;P++){const k=Y(S[P],a);if(!k){L=!1;continue}L?e.lineTo(k.x,k.y):(e.moveTo(k.x,k.y),L=!0)}e.strokeStyle=n,e.globalAlpha=M(.18+C*.36,.16,.55),e.lineWidth=1.2,e.stroke(),e.globalAlpha=1}}if(!l){const g=[{t:0,ringIdx:0,signOut:-1},{t:1,ringIdx:18,signOut:1}];g.sort((p,f)=>d[p.ringIdx].z-d[f.ringIdx].z);for(const p of g){const f=d[p.ringIdx];if(f.z<90||f.z>13500)continue;const u=he(i,p.t),v=c[p.ringIdx],b=kt(i,p.t,99+p.ringIdx,t,2.25,.18);for(let y=0;y<h;y++){const S=et([b[y],b[y+1],v[y+1],v[y]],a);if(!S)continue;const C=Math.sin((y+.5)/h*Math.PI),L=s==="NVG"?`rgba(8, ${Math.round(34+C*38)}, 18, 0.96)`:s==="DAY"?`rgba(${Math.round(42+C*46)}, ${Math.round(58+C*48)}, ${Math.round(80+C*48)}, 0.96)`:`rgba(${Math.round(18+C*38)}, ${Math.round(25+C*34)}, ${Math.round(46+C*46)}, 0.96)`;tt(e,S,L,"rgba(92, 232, 255, 0.3)",.8)}for(let y=0;y<3;y++){const S=110+y*240,C=((o*2.8-y*.32)%1+1)%1,L=M(.35+(1-C)*.65,.25,1);for(const P of[-1,1]){const k={x:u.center.x+u.tangent.x*p.signOut*S+u.right.x*P*(u.rx*.96),y:u.center.y-u.ry*.15,z:u.center.z+u.tangent.z*p.signOut*S+u.right.z*P*(u.rx*.96)},w=Y($(k,t),a);if(!w)continue;const D=M(w.scale*20,2,6.5);e.save(),e.globalAlpha=L,e.fillStyle=n,e.beginPath(),e.arc(w.x,w.y,D,0,Math.PI*2),e.fill(),e.restore()}}const A=Y($({x:u.center.x,y:u.center.y+u.ry*1.22,z:u.center.z},t),a);if(A&&f.z<6500&&A.x>60&&A.x<a.width-60){const y=(f.z/1e3).toFixed(1);e.save(),e.font='600 9.5px "JetBrains Mono", monospace',e.textAlign="center",e.fillStyle=n,e.globalAlpha=M(1-f.z/6800,.32,.95),e.fillText(`▼ ${i.name} · ${y} KM ▼`,A.x,A.y),e.restore()}break}}}function Bi(e,i,t){const{aircraft:s,avionics:o}=i,a=Ct(s.pos),l=ue.map(r=>{const c=(r.start.x+r.end.x)*.5,d=(r.start.z+r.end.z)*.5,h=Math.hypot(c-s.pos.x,d-s.pos.z),n=!!(a&&a.tunnel.id===r.id&&a.insideLength);return{tnl:r,dist:h,isCurrent:n}}).filter(r=>r.dist<15500||r.isCurrent).sort((r,c)=>r.isCurrent!==c.isCurrent?r.isCurrent?1:-1:c.dist-r.dist);for(const r of l)r.tnl.kind==="ARCH"?Oi(e,r.tnl,s,o.opticsMode,t):Fi(e,r.tnl,s,o.opticsMode,o.missionTime,t,r.isCurrent);if(s.inCavern){const r=e.createRadialGradient(t.cx,t.cy,Math.min(t.width,t.height)*.22,t.cx,t.cy,Math.max(t.width,t.height)*.72);r.addColorStop(0,"rgba(0, 0, 0, 0)"),r.addColorStop(1,"rgba(2, 6, 14, 0.52)"),e.fillStyle=r,e.fillRect(0,0,t.width,t.height)}}function Ui(){return{x:j(-9200),z:-9200}}function Gi(e,i,t){return{cx:e*.5,cy:t?i*.49:i*.48,focal:Math.min(e,i)*.9,width:e,height:i}}function Y(e,i){if(e.z<=8)return null;const t=i.focal/e.z;return{x:i.cx+e.x*t,y:i.cy-e.y*t,scale:t}}function $i(e){switch(e){case"DAY":return{skyZenith:"#071832",skyMid:"#153b66",skyHorizon:"#568bb8",horizonGlow:"rgba(130, 224, 255, 0.30)",horizonRim:"rgba(165, 240, 255, 0.45)",groundHorizon:"#2a465c",groundDeep:"#101d2b",gridColor:"rgba(110, 215, 255, 0.20)",gridAlpha:.25,ridgeHighlight:"rgba(155, 238, 255, 0.42)",lidarColor:"rgba(115, 242, 255, 0.65)",sunColor:"rgba(255, 248, 225, 0.9)",showStars:!1,scanlineAlpha:0};case"NVG":return{skyZenith:"#010804",skyMid:"#03150a",skyHorizon:"#0b3218",horizonGlow:"rgba(66, 255, 165, 0.22)",horizonRim:"rgba(85, 255, 175, 0.4)",groundHorizon:"#092614",groundDeep:"#020b05",gridColor:"rgba(66, 255, 165, 0.36)",gridAlpha:.45,ridgeHighlight:"rgba(120, 255, 195, 0.58)",lidarColor:"rgba(135, 255, 200, 0.78)",sunColor:"rgba(135, 255, 190, 0.55)",showStars:!0,scanlineAlpha:.1};case"FLIR":return{skyZenith:"#06080d",skyMid:"#0f141d",skyHorizon:"#242c38",horizonGlow:"rgba(210, 230, 255, 0.14)",horizonRim:"rgba(235, 246, 255, 0.3)",groundHorizon:"#2e3744",groundDeep:"#0c1017",gridColor:"rgba(210, 226, 245, 0.24)",gridAlpha:.32,ridgeHighlight:"rgba(240, 248, 255, 0.5)",lidarColor:"rgba(255, 255, 255, 0.7)",sunColor:"rgba(255, 255, 255, 0.9)",showStars:!1,scanlineAlpha:.05};case"DUSK":default:return{skyZenith:"#02050d",skyMid:"#071226",skyHorizon:"#1b2a44",horizonGlow:"rgba(72, 208, 255, 0.24)",horizonRim:"rgba(248, 128, 86, 0.32)",groundHorizon:"#111c30",groundDeep:"#040811",gridColor:"rgba(72, 218, 255, 0.22)",gridAlpha:.28,ridgeHighlight:"rgba(136, 166, 255, 0.42)",lidarColor:"rgba(84, 245, 255, 0.85)",sunColor:"rgba(255, 182, 134, 0.84)",showStars:!0,scanlineAlpha:0}}}const Hi=Array.from({length:95},(e,i)=>({az:i*137.508%360*(Math.PI/180),el:(5+i*47.3%66)*(Math.PI/180),size:i%4===0?1.3:.8,alpha:.22+i%5*.11}));function Wi(e,i,t,s=!1,o=0,a=0){const{aircraft:l,avionics:r}=i,c=$i(r.opticsMode),{width:d,height:h,cx:n,cy:m}=t;if(s&&e.clearRect(0,0,d,h),e.save(),e.translate(o,a),s?xi(e,i,t):(Vi(e,l,c,t),Ei(e,l,r.opticsMode,t),Ni(e,l,r.opticsMode,r.missionTime,c,t),Bi(e,i,t),Yi(e,l,r.opticsMode,t)),qi(e,i,t),Ki(e,i,t),_i(e,i,t),Zi(e,i,t),Qi(e,i,t),c.scanlineAlpha>0){e.fillStyle=r.opticsMode==="NVG"?"rgba(0, 18, 8, 0.15)":"rgba(0, 0, 0, 0.11)";for(let g=0;g<h;g+=3)e.fillRect(0,g,d,1);if(r.opticsMode==="NVG"){const g=e.createRadialGradient(n,m,Math.min(d,h)*.3,n,m,Math.max(d,h)*.74);g.addColorStop(0,"rgba(0,0,0,0)"),g.addColorStop(1,"rgba(0,12,6,0.56)"),e.fillStyle=g,e.fillRect(0,0,d,h)}}r.hudOnlyMode||Ji(e,i,d,h),e.restore()}function xi(e,i,t){const{aircraft:s,avionics:o}=i;for(const a of ue){const l=a.kind==="CAVERN"?[he(a,0),he(a,1)]:[he(a,.5)];let r=1/0,c=l[0];for(const n of l){const m=$(n.center,s);m.z>140&&m.z<r&&(r=m.z,c=n)}if(r>6200)continue;const d=o.opticsMode==="NVG"?"#58ffaa":a.beaconColor,h=Y($({x:c.center.x,y:c.center.y+c.ry*1.24,z:c.center.z},s),t);if(h&&h.x>80&&h.x<t.width-80&&h.y>46&&h.y<t.height-60){const n=(r/1e3).toFixed(1);e.save(),e.font='600 9.5px "JetBrains Mono", monospace',e.textAlign="center",e.fillStyle=d,e.globalAlpha=M(1-r/6500,.28,.9),e.fillText(`▼ ${a.name} · ${n} KM ▼`,h.x,h.y),e.restore()}}if(s.inCavern){const a=e.createRadialGradient(t.cx,t.cy,Math.min(t.width,t.height)*.24,t.cx,t.cy,Math.max(t.width,t.height)*.74);a.addColorStop(0,"rgba(0, 0, 0, 0)"),a.addColorStop(1,"rgba(2, 6, 14, 0.48)"),e.fillStyle=a,e.fillRect(0,0,t.width,t.height)}}function Vi(e,i,t,s){const{width:o,height:a,cx:l,cy:r,focal:c}=s,d=Math.hypot(o,a)*1.45,h=Math.tan(M(i.pitch,-1.32,1.32))*c;e.save(),e.translate(l,r),e.rotate(-i.roll);const n=e.createLinearGradient(0,h-d*.65,0,h);n.addColorStop(0,t.skyZenith),n.addColorStop(.6,t.skyMid),n.addColorStop(1,t.skyHorizon),e.fillStyle=n,e.fillRect(-d,-d*1.2,d*2,h+d*1.2+2);const m=e.createLinearGradient(0,h,0,h+d*.7);m.addColorStop(0,t.groundHorizon),m.addColorStop(.24,t.groundDeep),m.addColorStop(1,"#02050b"),e.fillStyle=m,e.fillRect(-d,h,d*2,d*1.4);const g=e.createLinearGradient(0,h-88,0,h+42);if(g.addColorStop(0,"rgba(0,0,0,0)"),g.addColorStop(.45,t.horizonGlow),g.addColorStop(.68,t.horizonRim),g.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=g,e.fillRect(-d,h-88,d*2,130),e.strokeStyle="rgba(98, 224, 255, 0.08)",e.lineWidth=.65,e.beginPath(),e.arc(0,h+d*.62,d*.84,-Math.PI*.72,-Math.PI*.28),e.stroke(),e.restore(),t.showStars){e.fillStyle="#c8f0ff";for(const b of Hi){const A={x:i.pos.x+Math.sin(b.az)*Math.cos(b.el)*5e4,y:i.pos.y+Math.sin(b.el)*5e4,z:i.pos.z+Math.cos(b.az)*Math.cos(b.el)*5e4},y=Y($(A,i),s);y&&y.x>0&&y.x<o&&y.y>0&&y.y<a&&(e.globalAlpha=b.alpha,e.fillRect(y.x,y.y,b.size,b.size))}e.globalAlpha=1}const p=.28,f=.11,u={x:i.pos.x+Math.sin(p)*Math.cos(f)*6e4,y:i.pos.y+Math.sin(f)*6e4,z:i.pos.z+Math.cos(p)*Math.cos(f)*6e4},v=Y($(u,i),s);if(v&&v.x>-180&&v.x<o+180&&v.y>-180&&v.y<a+180){const b=e.createRadialGradient(v.x,v.y,2,v.x,v.y,115);b.addColorStop(0,t.sunColor),b.addColorStop(.22,t.horizonRim),b.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=b,e.beginPath(),e.arc(v.x,v.y,115,0,Math.PI*2),e.fill();const A=e.createLinearGradient(v.x-165,v.y,v.x+165,v.y);A.addColorStop(0,"rgba(84, 240, 255, 0)"),A.addColorStop(.5,"rgba(130, 232, 255, 0.22)"),A.addColorStop(1,"rgba(84, 240, 255, 0)"),e.fillStyle=A,e.fillRect(v.x-165,v.y-.75,330,1.5)}}function Yi(e,i,t,s){const o=Ui(),a=266,r=[{x:o.x-65,y:a,z:o.z-1400},{x:o.x+65,y:a,z:o.z-1400},{x:o.x+65,y:a,z:o.z+1800},{x:o.x-65,y:a,z:o.z+1800}].map(c=>Y($(c,i),s));r.every(c=>c!==null)&&(e.beginPath(),e.moveTo(r[0].x,r[0].y),e.lineTo(r[1].x,r[1].y),e.lineTo(r[2].x,r[2].y),e.lineTo(r[3].x,r[3].y),e.closePath(),e.fillStyle=t==="FLIR"?"rgba(180,195,210,0.4)":"rgba(10, 20, 32, 0.8)",e.fill(),e.strokeStyle=t==="NVG"?"#4cff9a":"#54f0ff",e.lineWidth=.65,e.stroke());for(let c=o.z-1400;c<=o.z+1800;c+=320)for(const d of[-72,72]){const h=Y($({x:o.x+d,y:a+4,z:c},i),s);h&&(e.fillStyle=c<o.z-1e3?"#ff4a72":t==="NVG"?"#6dffaa":"#64f2ff",e.beginPath(),e.arc(h.x,h.y,M(h.scale*12,1,3),0,Math.PI*2),e.fill())}}function qi(e,i,t){const{aircraft:s,avionics:o}=i,a=o.opticsMode==="FLIR",l=o.opticsMode==="NVG",r=i.contacts.filter(c=>c.alive).map(c=>({contact:c,cam:$(c.pos,s)})).filter(c=>c.cam.z>40).sort((c,d)=>d.cam.z-c.cam.z);for(const{contact:c,cam:d}of r){const h=Y(d,t);if(!h||h.x<-80||h.x>t.width+80||h.y<-80||h.y>t.height+80)continue;if(c.iff==="GROUND"){const p=M(h.scale*24,2.5,16);if(e.save(),e.translate(h.x,h.y),e.fillStyle=a?"#ffffff":l?"#6effa8":"#ff647c",e.fillRect(-p*.45,-p*.32,p*.9,p*.64),c.radarLockingUs){const f=o.missionTime*2%1;e.strokeStyle="rgba(255, 62, 100, 0.72)",e.lineWidth=.7,e.beginPath(),e.arc(0,0,p+f*18,0,Math.PI*2),e.stroke()}e.restore();continue}const n=M(h.scale*16,2,32);e.save(),e.translate(h.x,h.y),e.rotate(c.roll-s.roll);const m=Math.max(2.2,n*.6),g=e.createRadialGradient(0,0,.4,0,0,m*2.2);a?(g.addColorStop(0,"rgba(255, 255, 255, 1)"),g.addColorStop(.45,"rgba(220, 240, 255, 0.65)"),g.addColorStop(1,"rgba(255, 255, 255, 0)")):l?(g.addColorStop(0,"rgba(180, 255, 215, 0.95)"),g.addColorStop(1,"rgba(56, 255, 165, 0)")):(g.addColorStop(0,c.iff==="HOSTILE"?"rgba(255, 128, 108, 0.9)":"rgba(92, 238, 255, 0.92)"),g.addColorStop(1,"rgba(255, 62, 100, 0)")),e.fillStyle=g,e.beginPath(),e.arc(0,0,m*2.2,0,Math.PI*2),e.fill(),e.fillStyle=a?"#f2f7ff":l?"#95ffc8":c.iff==="HOSTILE"?"#161b26":"#142638",e.strokeStyle=a?"#ffffff":c.empStunTimer>0?"#5cf2ff":c.iff==="HOSTILE"?"rgba(255, 92, 122, 0.85)":"rgba(84, 240, 255, 0.85)",e.lineWidth=.7,e.beginPath(),e.moveTo(0,-n*.55),e.lineTo(n*1.15,n*.2),e.lineTo(n*.32,n*.35),e.lineTo(n*.45,n*.6),e.lineTo(0,n*.4),e.lineTo(-n*.45,n*.6),e.lineTo(-n*.32,n*.35),e.lineTo(-n*1.15,n*.2),e.closePath(),e.fill(),e.stroke(),Xi(e,c,s,t,a||l),e.restore()}}function Xi(e,i,t,s,o){const a={x:i.pos.x-i.vel.x*1.8,y:i.pos.y-i.vel.y*1.8,z:i.pos.z-i.vel.z*1.8},l=Y($(i.pos,t),s),r=Y($(a,t),s);if(!l||!r)return;e.save(),e.setTransform(1,0,0,1,0,0);const c=e.createLinearGradient(l.x,l.y,r.x,r.y);c.addColorStop(0,o?"rgba(210, 255, 240, 0.45)":i.iff==="HOSTILE"?"rgba(255, 110, 138, 0.35)":"rgba(84, 240, 255, 0.36)"),c.addColorStop(1,"rgba(84, 240, 255, 0)"),e.strokeStyle=c,e.lineWidth=.85,e.beginPath(),e.moveTo(l.x,l.y),e.lineTo(r.x,r.y),e.stroke(),e.restore()}function Ki(e,i,t){const s=i.aircraft,o=i.avionics.opticsMode==="FLIR";for(const a of i.missiles){if(a.trail.length>1){e.beginPath();let d=!1;for(let h=0;h<a.trail.length;h++){const n=Y($(a.trail[h],s),t);if(!n){d=!1;continue}d?e.lineTo(n.x,n.y):(e.moveTo(n.x,n.y),d=!0)}e.strokeStyle=a.fromPlayer?o?"rgba(255, 255, 255, 0.65)":"rgba(130, 240, 255, 0.62)":"rgba(255, 76, 112, 0.72)",e.lineWidth=1.2,e.stroke()}const l=Y($(a.pos,s),t);if(!l)continue;const r=M(l.scale*15,2.2,12),c=e.createRadialGradient(l.x,l.y,.5,l.x,l.y,r*2.5);c.addColorStop(0,"#ffffff"),c.addColorStop(.32,a.fromPlayer?"#6df5ff":"#ff476c"),c.addColorStop(1,"rgba(84, 240, 255, 0)"),e.fillStyle=c,e.beginPath(),e.arc(l.x,l.y,r*2.5,0,Math.PI*2),e.fill()}}function _i(e,i,t){const s=i.aircraft;for(const o of i.tracers){const a=Y($(o.pos,s),t),l=Y($({x:o.pos.x-o.vel.x*.045,y:o.pos.y-o.vel.y*.045,z:o.pos.z-o.vel.z*.045},s),t);!a||!l||(e.strokeStyle="#92f8ff",e.lineWidth=M(a.scale*1.4,.85,2),e.beginPath(),e.moveTo(l.x,l.y),e.lineTo(a.x,a.y),e.stroke())}for(const o of i.flares){const a=Y($(o.pos,s),t);if(!a)continue;const l=1-o.age/o.maxAge,r=M(a.scale*13,2.5,19)*l,c=e.createRadialGradient(a.x,a.y,.5,a.x,a.y,r*2.8);c.addColorStop(0,`rgba(255, 255, 245, ${l})`),c.addColorStop(.4,`rgba(255, 184, 78, ${l*.85})`),c.addColorStop(1,"rgba(255, 90, 42, 0)"),e.fillStyle=c,e.beginPath(),e.arc(a.x,a.y,r*2.8,0,Math.PI*2),e.fill()}for(const o of i.explosions){const a=Y($(o.pos,s),t);if(!a)continue;const l=o.age/o.maxAge,r=1-l,c=M(a.scale*o.radius*(.35+l*1.15),8,125),d=e.createRadialGradient(a.x,a.y,2,a.x,a.y,c);o.kind==="EMP"?(d.addColorStop(0,`rgba(235, 252, 255, ${r})`),d.addColorStop(.4,`rgba(84, 240, 255, ${r*.8})`),d.addColorStop(1,"rgba(120, 90, 255, 0)")):(d.addColorStop(0,`rgba(255, 252, 240, ${r})`),d.addColorStop(.32,`rgba(255, 152, 68, ${r*.82})`),d.addColorStop(.68,`rgba(255, 58, 92, ${r*.38})`),d.addColorStop(1,"rgba(60, 14, 30, 0)")),e.fillStyle=d,e.beginPath(),e.arc(a.x,a.y,c,0,Math.PI*2),e.fill(),e.strokeStyle=`rgba(140, 240, 255, ${r*.65})`,e.lineWidth=.85,e.beginPath(),e.arc(a.x,a.y,c*(.72+l*.52),0,Math.PI*2),e.stroke()}}function Zi(e,i,t){const{aircraft:s,avionics:o}=i,{width:a,height:l,cx:r,cy:c}=t;if(s.sonicFlash>.01){const d=1-s.sonicFlash,h=Math.min(a,l)*(.16+d*.58);e.save(),e.strokeStyle=`rgba(110, 245, 255, ${s.sonicFlash*.62})`,e.lineWidth=1.1+s.sonicFlash*3.2,e.beginPath(),e.arc(r,c,h,0,Math.PI*2),e.stroke(),e.restore()}if(o.abilities.empWave>.01){const d=1-o.abilities.empWave,h=Math.hypot(a,l)*(.08+d*.62);e.save(),e.strokeStyle=`rgba(92, 242, 255, ${o.abilities.empWave*.85})`,e.lineWidth=1.6+o.abilities.empWave*4,e.beginPath(),e.arc(r,c,h,0,Math.PI*2),e.stroke(),e.strokeStyle=`rgba(157, 140, 255, ${o.abilities.empWave*.55})`,e.lineWidth=.8,e.beginPath(),e.arc(r,c,h*.88,0,Math.PI*2),e.stroke(),e.restore()}if(o.shieldFlash>.01){const d=e.createRadialGradient(r,c,Math.min(a,l)*.25,r,c,Math.max(a,l)*.74);d.addColorStop(0,"rgba(84, 240, 255, 0)"),d.addColorStop(1,`rgba(84, 240, 255, ${(o.shieldFlash*.16).toFixed(3)})`),e.fillStyle=d,e.fillRect(0,0,a,l)}if(s.mach>.88||o.abilities.overdriveActive>0){const d=M(Math.max((s.mach-.88)/.8,o.abilities.overdriveActive>0?.85:0),0,1),h=performance.now()*(o.abilities.overdriveActive>0?.007:.0042);e.save(),e.strokeStyle=o.abilities.overdriveActive>0?`rgba(255, 186, 66, ${(d*.2).toFixed(3)})`:`rgba(110, 238, 255, ${(d*.16).toFixed(3)})`,e.lineWidth=.6;for(let n=0;n<18;n++){const m=n/18*Math.PI*2+Math.sin(n*3.1)*.18,g=(h+n*.37)%1,p=Math.min(a,l)*(.28+g*.42),f=p+38+d*65;e.beginPath(),e.moveTo(r+Math.cos(m)*p,c+Math.sin(m)*p),e.lineTo(r+Math.cos(m)*f,c+Math.sin(m)*f),e.stroke()}e.restore()}}function Ji(e,i,t,s){const{aircraft:o,avionics:a}=i,l=-o.stickRoll*9,r=-o.stickPitch*6;e.save(),e.translate(l,r);const c=t*.34,d=46;e.fillStyle="rgba(6, 10, 16, 0.92)",e.beginPath(),e.moveTo(-20,-20),e.lineTo(t+20,-20),e.lineTo(t+20,d+26),e.lineTo(t-28,d+12),e.lineTo(t*.5+c*.5+36,d+2),e.lineTo(t*.5+c*.5,d-8),e.lineTo(t*.5-c*.5,d-8),e.lineTo(t*.5-c*.5-36,d+2),e.lineTo(28,d+12),e.lineTo(-20,d+26),e.closePath(),e.fill(),e.strokeStyle=a.missileWarning?"rgba(255, 62, 100, 0.48)":"rgba(84, 240, 255, 0.24)",e.lineWidth=.75,e.beginPath(),e.moveTo(28,d+12),e.lineTo(t*.5-c*.5-36,d+2),e.lineTo(t*.5-c*.5,d-8),e.lineTo(t*.5+c*.5,d-8),e.lineTo(t*.5+c*.5+36,d+2),e.lineTo(t-28,d+12),e.stroke(),e.fillStyle="rgba(5, 9, 15, 0.88)",e.beginPath(),e.moveTo(-20,d+18),e.lineTo(22,d+12),e.lineTo(8,s*.62),e.lineTo(24,s+20),e.lineTo(-20,s+20),e.closePath(),e.fill(),e.beginPath(),e.moveTo(t+20,d+18),e.lineTo(t-22,d+12),e.lineTo(t-8,s*.62),e.lineTo(t-24,s+20),e.lineTo(t+20,s+20),e.closePath(),e.fill(),e.strokeStyle="rgba(84, 240, 255, 0.16)",e.lineWidth=.65,e.beginPath(),e.moveTo(22,d+12),e.lineTo(8,s*.62),e.lineTo(24,s+20),e.moveTo(t-22,d+12),e.lineTo(t-8,s*.62),e.lineTo(t-24,s+20),e.stroke(),e.fillStyle="rgba(5, 9, 15, 0.82)",e.beginPath(),e.moveTo(t*.24,s+20),e.lineTo(t*.3,s-18),e.lineTo(t*.7,s-18),e.lineTo(t*.76,s+20),e.closePath(),e.fill(),e.strokeStyle="rgba(84, 240, 255, 0.2)",e.beginPath(),e.moveTo(t*.3,s-18),e.lineTo(t*.7,s-18),e.stroke(),e.restore()}const Ut=.082,us=(()=>{const e=[],i=Ut*1.52,t=Ut*Math.sqrt(3)*1.01;let s=0;const o=(a,l)=>{const c=1+.14*(a*a+l*l);return[a*c,l*c]};for(let a=-11;a<=11;a++)for(let l=-8;l<=8;l++){const r=a*i,c=l*t+(Math.abs(a)%2===1?t*.5:0),d=Math.hypot(r*.85,c*1.08);if(d>1.38)continue;const h=[],n=Ut*.94;for(let g=0;g<6;g++){const p=Math.PI/3*g;h.push(o(r+Math.cos(p)*n,c+Math.sin(p)*n))}const m=(Math.sin(s*12.9898+78.233)*43758.5453%1+1)%1;e.push({u:r,v:c,r:d,seed:m,verts:h}),s++}return e})();function Qi(e,i,t){const{aircraft:s,avionics:o}=i;if(s.shield<=.5&&o.shieldFlash<=.01)return;const{width:a,height:l,cx:r,cy:c}=t,d=a*.5,h=l*.52,n=o.missionTime,m=M(s.shield/100,0,1),g=s.shield<35,p=o.shieldFlash,f=(1-p)*1.48,u=s.shield>0?o.hitFlash:0,v=(1-u)*1.35,b=-s.stickRoll*6,A=-s.stickPitch*4;e.save(),e.translate(b,A);for(let y=0;y<us.length;y++){const S=us[y],C=M((S.r-.64)/.44,0,1),L=.55+.45*Math.sin(n*2.2+S.seed*6.283+S.u*2.4),P=C*C*L*.2*(.35+.65*m);let k=0;if(p>.01){const G=Math.exp(-Math.pow((S.r-f)/.22,2)),x=S.r<f?Math.exp(-(f-S.r)*2.6)*.42:0,ae=.62+.38*Math.sin(S.seed*24+n*14);k=(G+x)*p*ae*.92}let w=0;u>.01&&(w=Math.exp(-Math.pow((S.r-v)/.28,2))*u*(.55+.45*S.seed));const D=P+k+w;if(D<.018)continue;const O=w>k*.7&&w>.06,U=O||g?255:S.seed>.72?126:84,F=O?104:g?96:S.seed>.72?196:242,W=O?132:g?118:255;e.beginPath();for(let G=0;G<6;G++){const x=r+S.verts[G][0]*d,ae=c+S.verts[G][1]*h;G===0?e.moveTo(x,ae):e.lineTo(x,ae)}e.closePath();const R=M(D*(k>.15?.24:.14),0,.28);R>.006&&(e.fillStyle=`rgba(${U}, ${F}, ${W}, ${R.toFixed(3)})`,e.fill());const B=M(D*.9,0,.85);if(e.strokeStyle=`rgba(${U}, ${F}, ${W}, ${B.toFixed(3)})`,e.lineWidth=k>.35||w>.25?.95:.6,e.stroke(),k>.42||w>.35){const G=r+S.verts[0][0]*d,x=c+S.verts[0][1]*h;e.fillStyle=`rgba(235, 253, 255, ${M(D,0,.9).toFixed(2)})`,e.fillRect(G-1,x-1,2,2)}}e.restore()}const ji=ue.filter(e=>e.kind==="CAVERN").slice(0,4),ea=`#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vNdc;
void main() {
  vNdc = POS[gl_VertexID];
  gl_Position = vec4(vNdc, 0.9999, 1.0);
}
`,ta=`#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;

uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj; // (2*focal/W, 2*focal/H, 2*cx/W - 1, 1 - 2*cy/H)
uniform int uOptics; // 0=DUSK, 1=DAY, 2=NVG, 3=FLIR
uniform float uInCavern;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float cx = (vNdc.x - uProj.z) / uProj.x;
  float cy = (vNdc.y - uProj.w) / uProj.y;
  vec3 dir = normalize(uForward + uRight * cx + uUp * cy);

  float el = dir.y;
  vec3 sunDir = normalize(vec3(0.32, 0.12, 0.94));
  float sunDot = max(dot(dir, sunDir), 0.0);

  vec3 skyZenith, skyMid, skyHoriz, gndHoriz, gndDeep, glowCol, rimCol, sunCol;
  if (uOptics == 1) {
    skyZenith = vec3(0.03, 0.10, 0.22);
    skyMid    = vec3(0.09, 0.24, 0.42);
    skyHoriz  = vec3(0.26, 0.48, 0.68);
    gndHoriz  = vec3(0.12, 0.22, 0.32);
    gndDeep   = vec3(0.04, 0.08, 0.13);
    glowCol   = vec3(0.45, 0.85, 1.0);
    rimCol    = vec3(0.75, 0.92, 1.0);
    sunCol    = vec3(1.0, 0.96, 0.86);
  } else if (uOptics == 2) {
    skyZenith = vec3(0.005, 0.028, 0.014);
    skyMid    = vec3(0.012, 0.075, 0.036);
    skyHoriz  = vec3(0.04, 0.19, 0.09);
    gndHoriz  = vec3(0.025, 0.12, 0.06);
    gndDeep   = vec3(0.006, 0.032, 0.015);
    glowCol   = vec3(0.24, 1.0, 0.60);
    rimCol    = vec3(0.34, 1.0, 0.70);
    sunCol    = vec3(0.55, 1.0, 0.76);
  } else if (uOptics == 3) {
    skyZenith = vec3(0.025, 0.032, 0.048);
    skyMid    = vec3(0.06, 0.08, 0.11);
    skyHoriz  = vec3(0.14, 0.17, 0.22);
    gndHoriz  = vec3(0.14, 0.17, 0.22);
    gndDeep   = vec3(0.04, 0.05, 0.07);
    glowCol   = vec3(0.75, 0.85, 0.95);
    rimCol    = vec3(0.90, 0.95, 1.0);
    sunCol    = vec3(1.0, 1.0, 1.0);
  } else {
    // Classic XF-27 VALKYRIE deep twilight synthetic-vision sky + thin warm horizon limb
    skyZenith = vec3(0.008, 0.018, 0.048);
    skyMid    = vec3(0.026, 0.062, 0.135);
    skyHoriz  = vec3(0.095, 0.155, 0.255);
    gndHoriz  = vec3(0.048, 0.085, 0.155);
    gndDeep   = vec3(0.012, 0.024, 0.052);
    glowCol   = vec3(0.26, 0.80, 1.0);
    rimCol    = vec3(0.96, 0.48, 0.30);
    sunCol    = vec3(1.0, 0.74, 0.52);
  }

  vec3 col;
  if (el >= 0.0) {
    float t1 = smoothstep(0.0, 0.24, el);
    float t2 = smoothstep(0.16, 0.75, el);
    col = mix(skyHoriz, skyMid, t1);
    col = mix(col, skyZenith, t2);
  } else {
    float tg = smoothstep(0.0, 0.32, -el);
    col = mix(gndHoriz, gndDeep, tg);
  }

  // Crisp signature horizon band (warm coral rim + cyan atmospheric glow)
  float horizBand = exp(-pow(el * 13.0, 2.0));
  float warmBand  = exp(-pow((el - 0.015) * 20.0, 2.0));
  col += glowCol * horizBand * 0.22;
  col += rimCol * warmBand * (0.22 + 0.28 * pow(sunDot, 2.5));

  // Subtle sun bloom
  float sunDisc = smoothstep(0.9993, 0.99985, sunDot);
  float sunHalo = pow(sunDot, 32.0) * 0.36 + pow(sunDot, 7.0) * 0.10;
  col += sunCol * (sunDisc * 1.1 + sunHalo);

  // Subtle upper-sky stars in DUSK / NVG
  if ((uOptics == 0 || uOptics == 2) && el > 0.07) {
    vec2 starUv = vec2(atan(dir.x, dir.z) * 44.0, asin(clamp(el, -1.0, 1.0)) * 44.0);
    vec2 cell = floor(starUv);
    vec2 f = fract(starUv) - 0.5;
    float rnd = hash21(cell);
    if (rnd > 0.968) {
      float star = smoothstep(0.14, 0.0, length(f)) * smoothstep(0.07, 0.28, el);
      col += (uOptics == 2 ? vec3(0.4, 1.0, 0.68) : vec3(0.72, 0.90, 1.0)) * star * 0.65;
    }
  }

  col *= mix(1.0, 0.68, uInCavern);
  fragColor = vec4(col, 1.0);
}
`,ws=`
uniform vec3 uCavStart[4];
uniform vec3 uCavEnd[4];
uniform vec4 uCavParams[4]; // (curveX, curveY, rx, ry)
uniform float uCavOver[4];

float tHash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 tHash22(vec2 p) {
  return vec2(
    fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123),
    fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453123)
  );
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = tHash21(i);
  float b = tHash21(i + vec2(1.0, 0.0));
  float c = tHash21(i + vec2(0.0, 1.0));
  float d = tHash21(i + vec2(1.0, 1.0));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}

float ridgedFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.56;
  float weight = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise2(p) * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.45, 0.25, 1.0);
    sum += n * amp;
    p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.07 + vec2(17.3, -11.9);
    amp *= 0.48;
  }
  return sum;
}

float macroFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    sum += vnoise2(p) * amp;
    p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.03 + vec2(7.1, 13.7);
    amp *= 0.48;
  }
  return clamp(sum, 0.0, 1.0);
}

float getCanyonCenterX(float z) {
  return sin(z * 0.00021) * 1650.0 + sin(z * 0.00049 + 0.9) * 520.0;
}

vec3 sampleCavCenter(int idx, float t) {
  float ct = clamp(t, 0.0, 1.0);
  vec3 s = uCavStart[idx];
  vec3 e = uCavEnd[idx];
  vec3 d = e - s;
  float hLen = max(length(d.xz), 1.0);
  vec2 perp = vec2(d.z / hLen, -d.x / hLen);
  float bend = sin(ct * 3.14159265);
  return vec3(
    s.x + d.x * ct + perp.x * uCavParams[idx].x * bend,
    s.y + d.y * ct + uCavParams[idx].y * bend,
    s.z + d.z * ct + perp.y * uCavParams[idx].x * bend
  );
}

float cavernOverburdenAt(float x, float z) {
  float addH = 0.0;
  for (int i = 0; i < 4; i++) {
    float ov = uCavOver[i];
    if (ov <= 0.0) continue;
    vec3 s = uCavStart[i];
    vec3 e = uCavEnd[i];
    vec2 d = e.xz - s.xz;
    float lenSq = max(dot(d, d), 1.0);
    float projT = dot(vec2(x, z) - s.xz, d) / lenSq;
    if (projT < -0.25 || projT > 1.25) continue;
    vec3 cen = sampleCavCenter(i, projT);
    float latDist = length(vec2(x, z) - cen.xz);
    float alongMask = smoothstep(-0.04, 0.13, projT) * smoothstep(1.04, 0.87, projT);
    float rx = uCavParams[i].z;
    float latMask = 1.0 - smoothstep(rx * 0.5, rx * 5.8, latDist);
    float crag = 0.78 + 0.34 * abs(sin(x * 0.0011 + z * 0.0009)) + 0.16 * cos(x * 0.0023 - z * 0.0019);
    addH = max(addH, ov * alongMask * latMask * crag);
  }
  return addH;
}

float getAlpineHeight(float x, float z) {
  float canyonX = getCanyonCenterX(z);
  float distFromCanyon = abs(x - canyonX);
  float canyonWall = smoothstep(540.0, 2200.0, distFromCanyon);

  float baseX = (x - getCanyonCenterX(-9200.0)) / 950.0;
  float baseZ = (z + 9200.0) / 2100.0;
  float baseMask = smoothstep(0.6, 1.35, length(vec2(baseX, baseZ)));

  // Domain warp + macro continent/basin variation + 4-octave rotated ridged multifractal
  float warpX = (vnoise2(vec2(x * 0.000085 + 3.1, z * 0.000085 - 1.7)) - 0.5) * 4200.0;
  float warpZ = (vnoise2(vec2(x * 0.000085 - 5.4, z * 0.000085 + 4.2)) - 0.5) * 4200.0;
  vec2 wp = vec2(x + warpX, z + warpZ);

  float macro = macroFbm(wp * 0.000058 + vec2(2.4, -3.8));
  float massifMask = smoothstep(0.24, 0.78, macro);
  float heroPeakMask = smoothstep(0.62, 0.94, macro);

  float ridges = ridgedFbm(wp * 0.000145);
  float foothills = macroFbm(vec2(x, z) * 0.00024 + vec2(9.2, -6.1)) * 520.0;
  float alpineMass =
    foothills +
    ridges * (750.0 + massifMask * 2550.0) +
    pow(clamp(ridges, 0.0, 1.4), 2.1) * heroPeakMask * 1950.0;

  float rimNoise = 0.45 + 0.95 * vnoise2(vec2(x * 0.00042 + 1.2, z * 0.00042 - 2.3));
  float rimCliff = smoothstep(480.0, 1550.0, distFromCanyon) * (540.0 * rimNoise);
  float cavernPeak = cavernOverburdenAt(x, z);

  float floorH = 240.0 + (vnoise2(vec2(x, z) * 0.0004) - 0.5) * 70.0;
  return max(120.0, floorH + (alpineMass * canyonWall + rimCliff) * baseMask + cavernPeak);
}
`,sa=`#version 300 es
precision highp float;
layout(location = 0) in vec2 aCellOffset; // integer grid cell offset in [-halfN, +halfN]
layout(location = 1) in vec3 aBary;       // (1,0,0), (0,1,0), or (0,0,1) for crisp wireframe edges

uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj;
uniform vec2 uDepthAB;
uniform vec2 uGridOrigin; // snapped to exact uCellStep -> ZERO vertex swimming!
uniform float uCellStep;

${ws}

out vec3 vWorldPos;
out vec3 vBary;
out float vCamZ;

void main() {
  // World-space integer lattice ID -> deterministic organic jitter shared identically by all adjacent triangles!
  vec2 cellIdx = floor(uGridOrigin / uCellStep + 0.5) + aCellOffset;
  vec2 jitter = (tHash22(cellIdx) - 0.5) * (uCellStep * 0.66);
  float wx = cellIdx.x * uCellStep + jitter.x;
  float wz = cellIdx.y * uCellStep + jitter.y;
  float wy = getAlpineHeight(wx, wz);

  vWorldPos = vec3(wx, wy, wz);
  vBary = aBary;

  vec3 rel = vWorldPos - uCamPos;
  vec3 cam = vec3(dot(rel, uRight), dot(rel, uUp), dot(rel, uForward));
  vCamZ = cam.z;

  gl_Position = vec4(
    cam.x * uProj.x + cam.z * uProj.z,
    cam.y * uProj.y + cam.z * uProj.w,
    cam.z * uDepthAB.x + uDepthAB.y,
    cam.z
  );
}
`,ia=`#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vBary;
in float vCamZ;

uniform int uOptics;
uniform float uTime;
uniform float uMaxDist;

${ws}

out vec4 fragColor;

void main() {
  // Per-pixel clean elliptical cave mouth cutout
  for (int i = 0; i < 4; i++) {
    vec3 s = uCavStart[i];
    vec3 e = uCavEnd[i];
    vec3 d = e - s;
    float lenSq = max(dot(d, d), 1.0);
    float projT = dot(vWorldPos - s, d) / lenSq;
    if (projT >= -0.05 && projT <= 1.05) {
      vec3 cen = sampleCavCenter(i, projT);
      float hLen = max(length(d.xz), 1.0);
      vec2 rightXZ = vec2(d.z / hLen, -d.x / hLen);
      float lat = dot(vWorldPos.xz - cen.xz, rightXZ);
      float vert = vWorldPos.y - cen.y;
      float rx = uCavParams[i].z * 1.08;
      float ry = uCavParams[i].w * 1.08;
      if (vert > -ry * 1.65) {
        float normR = length(vec2(lat / rx, max(vert, 0.0) / ry));
        if (normR < 1.0) {
          discard;
        }
      }
    }
  }

  // Crisp flat-shaded geometric facet normal (1 uniform tone per low-poly triangle!)
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (flatN.y < 0.0) flatN = -flatN;

  vec3 lightDir = normalize(vec3(0.35, 0.62, 0.70));
  float facetDot = dot(flatN, lightDir);
  float facetShade = clamp(0.45 + facetDot * 0.55, 0.25, 1.15);

  float elevNorm = clamp((vWorldPos.y - 240.0) / 2800.0, 0.0, 1.0);
  float distFade = clamp(1.0 - vCamZ / uMaxDist, 0.0, 1.0);

  // Sweeping cyan LIDAR pulse wave
  float lidarWaveZ = mod(uTime * 5800.0, 24000.0) + 900.0;
  float lidarHit = exp(-pow((vCamZ - lidarWaveZ) / 1400.0, 2.0));

  // Crisp 1px anti-aliased holographic triangle wireframe edges!
  vec3 fw = max(fwidth(vBary), vec3(0.0005));
  vec3 a3 = smoothstep(vec3(0.0), fw * 1.15, vBary);
  float edge = 1.0 - min(min(a3.x, a3.y), a3.z);

  vec3 faceCol, wireCol, fogCol;
  if (uOptics == 1) {
    // DAY tactical blue low-poly
    faceCol = vec3(0.07 + elevNorm * 0.14, 0.14 + elevNorm * 0.18, 0.24 + elevNorm * 0.20) * facetShade;
    wireCol = mix(vec3(0.36, 0.78, 0.98), vec3(0.75, 0.95, 1.0), clamp(elevNorm + lidarHit, 0.0, 1.0));
    fogCol  = vec3(0.26, 0.48, 0.68);
  } else if (uOptics == 2) {
    // NVG emerald low-poly wireframe
    float lum = (0.06 + elevNorm * 0.22) * facetShade;
    faceCol = vec3(lum * 0.14, lum * 1.05, lum * 0.42);
    wireCol = mix(vec3(0.22, 0.88, 0.52), vec3(0.55, 1.0, 0.78), clamp(elevNorm * 0.7 + lidarHit, 0.0, 1.0));
    fogCol  = vec3(0.04, 0.19, 0.09);
  } else if (uOptics == 3) {
    // FLIR monochrome synthetic wireframe
    float lum = (0.08 + elevNorm * 0.28) * facetShade;
    faceCol = vec3(lum, lum * 1.04, lum * 1.10);
    wireCol = vec3(0.84, 0.90, 0.98);
    fogCol  = vec3(0.14, 0.17, 0.22);
  } else {
    // DUSK: Signature XF-27 VALKYRIE deep midnight-indigo low-poly facets + cyan/violet wireframes!
    faceCol = vec3(
      0.028 + elevNorm * 0.085,
      0.052 + elevNorm * 0.115,
      0.110 + elevNorm * 0.185
    ) * facetShade;
    faceCol += vec3(0.04, 0.18, 0.26) * lidarHit;
    wireCol = mix(
      vec3(0.24, 0.74, 0.95),
      vec3(0.54, 0.68, 1.0),
      smoothstep(0.45, 0.85, elevNorm)
    );
    wireCol = mix(wireCol, vec3(0.34, 0.98, 1.0), lidarHit);
    fogCol  = vec3(0.095, 0.155, 0.255);
  }

  float wireAlpha = clamp(distFade * (0.24 + elevNorm * 0.28 + lidarHit * 0.52), 0.04, 0.82);
  vec3 col = mix(faceCol, wireCol, edge * wireAlpha);

  float fogAmt = smoothstep(0.45, 1.0, clamp(vCamZ / uMaxDist, 0.0, 1.0));
  col = mix(col, fogCol, fogAmt * 0.92);

  fragColor = vec4(col, 1.0);
}
`,aa=`#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aBary;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aMeta; // x = emissive rib glow, y = cavern interior depth

uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj;
uniform vec2 uDepthAB;

out vec3 vWorldPos;
out vec3 vBary;
out vec3 vColor;
out vec2 vMeta;
out float vCamZ;

void main() {
  vWorldPos = aPos;
  vBary = aBary;
  vColor = aColor;
  vMeta = aMeta;

  vec3 rel = aPos - uCamPos;
  vec3 cam = vec3(dot(rel, uRight), dot(rel, uUp), dot(rel, uForward));
  vCamZ = cam.z;

  gl_Position = vec4(
    cam.x * uProj.x + cam.z * uProj.z,
    cam.y * uProj.y + cam.z * uProj.w,
    cam.z * uDepthAB.x + uDepthAB.y,
    cam.z
  );
}
`,oa=`#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vBary;
in vec3 vColor;
in vec2 vMeta;
in float vCamZ;

uniform int uOptics;
uniform float uTime;

out vec4 fragColor;

void main() {
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 lightDir = normalize(vec3(0.35, 0.62, 0.70));
  float facetShade = clamp(0.42 + abs(dot(flatN, lightDir)) * 0.56, 0.22, 1.05);
  float interiorDim = mix(1.0, 0.52, vMeta.y);

  // Crisp low-poly wireframe edge matching TERRAIN_FS identically!
  vec3 fw = max(fwidth(vBary), vec3(0.0005));
  vec3 a3 = smoothstep(vec3(0.0), fw * 1.15, vBary);
  float edge = 1.0 - min(min(a3.x, a3.y), a3.z);

  float lidarWaveZ = mod(uTime * 5800.0, 24000.0) + 900.0;
  float lidarHit = exp(-pow((vCamZ - lidarWaveZ) / 1400.0, 2.0)) * (1.0 - vMeta.y * 0.55);

  vec3 faceCol, wireCol, fogCol;
  if (uOptics == 1) {
    faceCol = vec3(0.09, 0.16, 0.27) * facetShade * interiorDim;
    wireCol = vec3(0.45, 0.85, 1.0);
    fogCol  = vec3(0.26, 0.48, 0.68);
  } else if (uOptics == 2) {
    float l = 0.12 * facetShade * interiorDim;
    faceCol = vec3(l * 0.14, l * 1.05, l * 0.42);
    wireCol = vec3(0.32, 0.96, 0.62);
    fogCol  = vec3(0.04, 0.19, 0.09);
  } else if (uOptics == 3) {
    float l = 0.15 * facetShade * interiorDim;
    faceCol = vec3(l, l * 1.04, l * 1.10);
    wireCol = vec3(0.84, 0.90, 0.98);
    fogCol  = vec3(0.14, 0.17, 0.22);
  } else {
    // Deep midnight-indigo low-poly facets seamlessly matching TERRAIN_FS!
    faceCol = vec3(0.042, 0.072, 0.145) * facetShade * interiorDim;
    faceCol += vec3(0.04, 0.18, 0.26) * lidarHit;
    wireCol = mix(vec3(0.28, 0.78, 0.98), vec3(0.38, 0.98, 1.0), lidarHit);
    fogCol  = vec3(0.095, 0.155, 0.255);
  }

  float wireAlpha = clamp(0.26 + lidarHit * 0.52 - vMeta.y * 0.08, 0.14, 0.78);
  vec3 rockCol = mix(faceCol, wireCol, edge * wireAlpha);

  // Glowing holographic interior LIDAR guide ribs & runway edge markers
  float pulse = 0.72 + 0.28 * sin(uTime * 5.0 - vCamZ * 0.006);
  vec3 emissiveCol = (uOptics == 2) ? vec3(0.32, 1.0, 0.64) : vColor;
  vec3 col = mix(rockCol, emissiveCol * (1.15 * pulse), vMeta.x);

  float fogAmt = smoothstep(8500.0, 24000.0, vCamZ) * (1.0 - vMeta.y * 0.8);
  col = mix(col, fogCol, fogAmt * 0.9);

  fragColor = vec4(col, 1.0);
}
`;function gs(e,i,t){const s=e.createShader(i);if(!s)throw new Error("WebGL2 createShader failed");if(e.shaderSource(s,t),e.compileShader(s),!e.getShaderParameter(s,e.COMPILE_STATUS)){const o=e.getShaderInfoLog(s)||"unknown shader error";throw e.deleteShader(s),new Error(`GLSL compile error: ${o}`)}return s}function Gt(e,i,t){const s=gs(e,e.VERTEX_SHADER,i),o=gs(e,e.FRAGMENT_SHADER,t),a=e.createProgram();if(e.attachShader(a,s),e.attachShader(a,o),e.linkProgram(a),e.deleteShader(s),e.deleteShader(o),!e.getProgramParameter(a,e.LINK_STATUS)){const l=e.getProgramInfoLog(a)||"unknown link error";throw e.deleteProgram(a),new Error(`GLSL link error: ${l}`)}return a}function na(e){const i=e.replace("#",""),t=parseInt(i,16);return[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255]}function Ue(e,i){return{x:e.x-i.x,y:e.y-i.y,z:e.z-i.z}}function ra(e,i){return{x:e.y*i.z-e.z*i.y,y:e.z*i.x-e.x*i.z,z:e.x*i.y-e.y*i.x}}function la(e,i){return e.x*i.x+e.y*i.y+e.z*i.z}function Qe(e){const i=Math.hypot(e.x,e.y,e.z)||1;return{x:e.x/i,y:e.y/i,z:e.z/i}}function vs(e,i,t,s,o,a,l,r,c=!1){const d=Ue(t,i),h=Ue(s,i),n=ra(d,h);let m=i,g=t,p=s;la(n,o)>0&&(g=s,p=t);const f=[1,0,0],u=[0,1,c?1:0],v=[0,0,1];e.push(m.x,m.y,m.z,f[0],f[1],f[2],a[0],a[1],a[2],l,r),e.push(g.x,g.y,g.z,u[0],u[1],u[2],a[0],a[1],a[2],l,r),e.push(p.x,p.y,p.z,v[0],v[1],v[2],a[0],a[1],a[2],l,r)}function me(e,i,t,s,o,a,l,r,c){vs(e,i,t,s,a,l,r,c),vs(e,i,s,o,a,l,r,c)}function ot(e,i,t,s,o,a,l){const r=he(e,i),c=[],d=e.id.length*1.37+t*1.93;for(let h=0;h<=a;h++){const n=h/a,m=n*Math.PI,g=1+Math.sin(m*5+d)*o+Math.cos(m*9-d*.7)*(o*.5),p=e.kind==="CAVERN"&&n>.22&&n<.78&&(h+t)%3===0?-.11*Math.sin(n*Math.PI):0;let f=Math.cos(m)*r.rx*s*g,u=Math.sin(m)*r.ry*s*(g+p);if(l){const v=-r.center.y-160,b=-r.center.y+120;h===0||h===a?(f*=s>1.1?1.48:1.06,u=v):h===1||h===a-1?(f*=s>1.1?1.24:1.02,u=b):s>1.1&&(h===2||h===a-2)&&(f*=1.08,u=Math.min(u,-r.ry*.12))}else h===0||h===a?u=-r.ry*.86:(h===1||h===a-1)&&(u=-r.ry*.32);c.push({x:r.center.x+r.right.x*f+r.up.x*u,y:r.center.y+r.right.y*f+r.up.y*u,z:r.center.z+r.right.z*f+r.up.z*u})}return{pts:c,center:r.center}}function ca(){const e=[];for(const o of ue){const a=na(o.beaconColor);if(o.kind==="ARCH"){const n=[],m=[];for(let y=0;y<=6;y++){const S=y/6;n.push(ot(o,S,y,1,.08,12,!0)),m.push(ot(o,S,y+40,1.46,.14,12,!0))}for(let y=0;y<6;y++){const S=n[y],C=n[y+1],L=m[y],P=m[y+1];for(let k=0;k<12;k++){const w={x:(S.pts[k].x+C.pts[k+1].x)*.5,y:(S.pts[k].y+C.pts[k+1].y)*.5,z:(S.pts[k].z+C.pts[k+1].z)*.5},D={x:(S.center.x+C.center.x)*.5,y:(S.center.y+C.center.y)*.5,z:(S.center.z+C.center.z)*.5},O=Qe(Ue(D,w));me(e,S.pts[k],S.pts[k+1],C.pts[k+1],C.pts[k],O,[.14,.2,.3],0,0);const U={x:(L.pts[k].x+P.pts[k+1].x)*.5,y:(L.pts[k].y+P.pts[k+1].y)*.5,z:(L.pts[k].z+P.pts[k+1].z)*.5},F=Qe(Ue(U,D));me(e,L.pts[k],L.pts[k+1],P.pts[k+1],P.pts[k],F,[.2,.28,.4],0,0)}}const g=he(o,0),p=he(o,1),f={x:-g.tangent.x,y:-g.tangent.y,z:-g.tangent.z},u=p.tangent;for(let y=0;y<12;y++)me(e,m[0].pts[y],m[0].pts[y+1],n[0].pts[y+1],n[0].pts[y],f,[.18,.25,.36],0,0),me(e,m[6].pts[y],m[6].pts[y+1],n[6].pts[y+1],n[6].pts[y],u,[.18,.25,.36],0,0);const v=Math.floor(6/2),b=n[v],A=n[v+1];for(let y=2;y<10;y++){const S={x:(b.pts[y].x+b.pts[y+1].x)*.5,y:(b.pts[y].y+b.pts[y+1].y)*.5,z:(b.pts[y].z+b.pts[y+1].z)*.5},C=Qe(Ue(b.center,S)),L=O=>({x:O.x+C.x*4,y:O.y+C.y*4,z:O.z+C.z*4}),P=L(b.pts[y]),k=L(b.pts[y+1]),w=L({x:b.pts[y].x+(A.pts[y].x-b.pts[y].x)*.14,y:b.pts[y].y+(A.pts[y].y-b.pts[y].y)*.14,z:b.pts[y].z+(A.pts[y].z-b.pts[y].z)*.14}),D=L({x:b.pts[y+1].x+(A.pts[y+1].x-b.pts[y+1].x)*.14,y:b.pts[y+1].y+(A.pts[y+1].y-b.pts[y+1].y)*.14,z:b.pts[y+1].z+(A.pts[y+1].z-b.pts[y+1].z)*.14});me(e,P,k,D,w,C,a,1,0)}continue}const l=28,r=14,c=[];for(let d=0;d<=l;d++){const h=d/l;c.push(ot(o,h,d,1,.1,r,!1))}for(let d=0;d<l;d++){const h=c[d],n=c[d+1],m=(d+.5)/l,g=Math.sin(m*Math.PI);for(let p=0;p<r;p++){const f={x:(h.pts[p].x+n.pts[p+1].x)*.5,y:(h.pts[p].y+n.pts[p+1].y)*.5,z:(h.pts[p].z+n.pts[p+1].z)*.5},u={x:(h.center.x+n.center.x)*.5,y:(h.center.y+n.center.y)*.5,z:(h.center.z+n.center.z)*.5},v=Qe(Ue(u,f));me(e,h.pts[p],h.pts[p+1],n.pts[p+1],n.pts[p],v,[.14,.2,.3],0,g)}if(me(e,h.pts[0],h.pts[r],n.pts[r],n.pts[0],{x:0,y:1,z:0},[.1,.16,.24],0,g),d>0&&d%3===0)for(let f=1;f<r-1;f++){const u={x:(h.pts[f].x+h.pts[f+1].x)*.5,y:(h.pts[f].y+h.pts[f+1].y)*.5,z:(h.pts[f].z+h.pts[f+1].z)*.5},v=Qe(Ue(h.center,u)),b=L=>({x:L.x+v.x*5,y:L.y+v.y*5,z:L.z+v.z*5}),A=b(h.pts[f]),y=b(h.pts[f+1]),S=b({x:h.pts[f].x+(n.pts[f].x-h.pts[f].x)*.12,y:h.pts[f].y+(n.pts[f].y-h.pts[f].y)*.12,z:h.pts[f].z+(n.pts[f].z-h.pts[f].z)*.12}),C=b({x:h.pts[f+1].x+(n.pts[f+1].x-h.pts[f+1].x)*.12,y:h.pts[f+1].y+(n.pts[f+1].y-h.pts[f+1].y)*.12,z:h.pts[f+1].z+(n.pts[f+1].z-h.pts[f+1].z)*.12});me(e,A,y,C,S,v,a,.92,g*.4)}}for(const d of[{t:0,tInner:.04,ring:c[0],signOut:-1},{t:1,tInner:.96,ring:c[l],signOut:1}]){const h=he(o,d.t),n=ot(o,d.t,120+d.t*10,1.44,.14,r,!0),m=ot(o,d.tInner,125+d.t*10,1.54,.14,r,!0),g={x:h.tangent.x*d.signOut,y:h.tangent.y*d.signOut,z:h.tangent.z*d.signOut};for(let p=0;p<r;p++){me(e,n.pts[p],n.pts[p+1],d.ring.pts[p+1],d.ring.pts[p],g,[.18,.25,.36],0,.05);const f={x:(n.pts[p].x+m.pts[p+1].x)*.5,y:(n.pts[p].y+m.pts[p+1].y)*.5,z:(n.pts[p].z+m.pts[p+1].z)*.5},u=Qe(Ue(f,h.center));me(e,n.pts[p],n.pts[p+1],m.pts[p+1],m.pts[p],u,[.18,.25,.36],0,.05)}}}const i=j(-9200),t=-9200,s=266;me(e,{x:i-65,y:s,z:t-1400},{x:i+65,y:s,z:t-1400},{x:i+65,y:s,z:t+1800},{x:i-65,y:s,z:t+1800},{x:0,y:1,z:0},[.08,.14,.22],0,0);for(const o of[-66,66])me(e,{x:i+o-3,y:s+2,z:t-1400},{x:i+o+3,y:s+2,z:t-1400},{x:i+o+3,y:s+2,z:t+1800},{x:i+o-3,y:s+2,z:t+1800},{x:0,y:1,z:0},[.34,.94,1],.95,0);return new Float32Array(e)}function da(e){const i=e*2,t=i*i*6,s=new Float32Array(t*5);let o=0;const a=(l,r,c,d,h)=>{s[o++]=l,s[o++]=r,s[o++]=c,s[o++]=d,s[o++]=h};for(let l=-e;l<e;l++)for(let r=-e;r<e;r++)(r+l&1)===0?(a(r,l,1,0,0),a(r+1,l,0,1,0),a(r+1,l+1,0,0,1),a(r,l,1,0,0),a(r+1,l+1,0,1,0),a(r,l+1,0,0,1)):(a(r,l,1,0,0),a(r+1,l,0,1,0),a(r,l+1,0,0,1),a(r+1,l,1,0,0),a(r+1,l+1,0,1,0),a(r,l+1,0,0,1));return{verts:s,vertCount:t}}function ha(e){switch(e){case"DAY":return 1;case"NVG":return 2;case"FLIR":return 3;case"DUSK":default:return 0}}class fa{canvas;gl=null;available=!1;skyProg;terrainProg;structProg;emptyVao;terrainVao;terrainVertCount=0;structVao;structVertCount=0;skyU;terU;strU;cavStartFlat=new Float32Array(12);cavEndFlat=new Float32Array(12);cavParamsFlat=new Float32Array(16);cavOverFlat=new Float32Array(4);cellStep=480;halfCells=42;constructor(i){this.canvas=i;const t=i.getContext("webgl2",{antialias:!0,alpha:!1,depth:!0,powerPreference:"high-performance"});if(!t)return;this.gl=t;try{this.skyProg=Gt(t,ea,ta),this.terrainProg=Gt(t,sa,ia),this.structProg=Gt(t,aa,oa)}catch(d){console.error("[GLWorldRenderer] shader init failed:",d),this.gl=null;return}for(let d=0;d<4;d++){const h=ji[d];h&&(this.cavStartFlat[d*3]=h.start.x,this.cavStartFlat[d*3+1]=h.start.y,this.cavStartFlat[d*3+2]=h.start.z,this.cavEndFlat[d*3]=h.end.x,this.cavEndFlat[d*3+1]=h.end.y,this.cavEndFlat[d*3+2]=h.end.z,this.cavParamsFlat[d*4]=h.curveX,this.cavParamsFlat[d*4+1]=h.curveY,this.cavParamsFlat[d*4+2]=h.radiusX,this.cavParamsFlat[d*4+3]=h.radiusY,this.cavOverFlat[d]=h.overburdenAdd)}this.emptyVao=t.createVertexArray();const s=da(this.halfCells);this.terrainVertCount=s.vertCount,this.terrainVao=t.createVertexArray(),t.bindVertexArray(this.terrainVao);const o=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,o),t.bufferData(t.ARRAY_BUFFER,s.verts,t.STATIC_DRAW);const a=20;t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,a,0),t.enableVertexAttribArray(1),t.vertexAttribPointer(1,3,t.FLOAT,!1,a,8);const l=ca();this.structVertCount=l.length/11,this.structVao=t.createVertexArray(),t.bindVertexArray(this.structVao);const r=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,r),t.bufferData(t.ARRAY_BUFFER,l,t.STATIC_DRAW);const c=44;t.enableVertexAttribArray(0),t.vertexAttribPointer(0,3,t.FLOAT,!1,c,0),t.enableVertexAttribArray(1),t.vertexAttribPointer(1,3,t.FLOAT,!1,c,12),t.enableVertexAttribArray(2),t.vertexAttribPointer(2,3,t.FLOAT,!1,c,24),t.enableVertexAttribArray(3),t.vertexAttribPointer(3,2,t.FLOAT,!1,c,36),t.bindVertexArray(null),this.skyU={uRight:t.getUniformLocation(this.skyProg,"uRight"),uUp:t.getUniformLocation(this.skyProg,"uUp"),uForward:t.getUniformLocation(this.skyProg,"uForward"),uProj:t.getUniformLocation(this.skyProg,"uProj"),uOptics:t.getUniformLocation(this.skyProg,"uOptics"),uInCavern:t.getUniformLocation(this.skyProg,"uInCavern")},this.terU={uCamPos:t.getUniformLocation(this.terrainProg,"uCamPos"),uRight:t.getUniformLocation(this.terrainProg,"uRight"),uUp:t.getUniformLocation(this.terrainProg,"uUp"),uForward:t.getUniformLocation(this.terrainProg,"uForward"),uProj:t.getUniformLocation(this.terrainProg,"uProj"),uDepthAB:t.getUniformLocation(this.terrainProg,"uDepthAB"),uGridOrigin:t.getUniformLocation(this.terrainProg,"uGridOrigin"),uCellStep:t.getUniformLocation(this.terrainProg,"uCellStep"),uMaxDist:t.getUniformLocation(this.terrainProg,"uMaxDist"),uOptics:t.getUniformLocation(this.terrainProg,"uOptics"),uTime:t.getUniformLocation(this.terrainProg,"uTime"),uCavStart:t.getUniformLocation(this.terrainProg,"uCavStart"),uCavEnd:t.getUniformLocation(this.terrainProg,"uCavEnd"),uCavParams:t.getUniformLocation(this.terrainProg,"uCavParams"),uCavOver:t.getUniformLocation(this.terrainProg,"uCavOver")},this.strU={uCamPos:t.getUniformLocation(this.structProg,"uCamPos"),uRight:t.getUniformLocation(this.structProg,"uRight"),uUp:t.getUniformLocation(this.structProg,"uUp"),uForward:t.getUniformLocation(this.structProg,"uForward"),uProj:t.getUniformLocation(this.structProg,"uProj"),uDepthAB:t.getUniformLocation(this.structProg,"uDepthAB"),uOptics:t.getUniformLocation(this.structProg,"uOptics"),uTime:t.getUniformLocation(this.structProg,"uTime")},t.useProgram(this.terrainProg),t.uniform3fv(this.terU.uCavStart,this.cavStartFlat),t.uniform3fv(this.terU.uCavEnd,this.cavEndFlat),t.uniform4fv(this.terU.uCavParams,this.cavParamsFlat),t.uniform1fv(this.terU.uCavOver,this.cavOverFlat),this.available=!0}syncSize(){if(!this.gl)return;const i=Math.min(window.devicePixelRatio||1,2),t=this.canvas.getBoundingClientRect(),s=Math.max(1,Math.round(t.width*i)),o=Math.max(1,Math.round(t.height*i));(this.canvas.width!==s||this.canvas.height!==o)&&(this.canvas.width=s,this.canvas.height=o),this.gl.viewport(0,0,s,o)}render(i,t,s,o){const a=this.gl;if(!a)return;this.syncSize();const{aircraft:l,avionics:r}=i,c=ha(r.opticsMode),d=t.cx+s,h=t.cy+o,n=2*t.focal/t.width,m=2*t.focal/t.height,g=2*d/t.width-1,p=1-2*h/t.height,f=4,u=52e3,v=(u+f)/(u-f),b=-2*u*f/(u-f);a.clearDepth(1),a.clear(a.DEPTH_BUFFER_BIT),a.disable(a.DEPTH_TEST),a.depthMask(!1),a.disable(a.CULL_FACE),a.useProgram(this.skyProg),a.uniform3f(this.skyU.uRight,l.basis.right.x,l.basis.right.y,l.basis.right.z),a.uniform3f(this.skyU.uUp,l.basis.up.x,l.basis.up.y,l.basis.up.z),a.uniform3f(this.skyU.uForward,l.basis.forward.x,l.basis.forward.y,l.basis.forward.z),a.uniform4f(this.skyU.uProj,n,m,g,p),a.uniform1i(this.skyU.uOptics,c),a.uniform1f(this.skyU.uInCavern,l.inCavern?1:0),a.bindVertexArray(this.emptyVao),a.drawArrays(a.TRIANGLES,0,3),a.enable(a.DEPTH_TEST),a.depthFunc(a.LEQUAL),a.depthMask(!0),a.disable(a.CULL_FACE),a.useProgram(this.terrainProg);const A=Math.round(l.pos.x/this.cellStep)*this.cellStep,y=Math.round(l.pos.z/this.cellStep)*this.cellStep,S=this.halfCells*this.cellStep*.96;a.uniform3f(this.terU.uCamPos,l.pos.x,l.pos.y,l.pos.z),a.uniform3f(this.terU.uRight,l.basis.right.x,l.basis.right.y,l.basis.right.z),a.uniform3f(this.terU.uUp,l.basis.up.x,l.basis.up.y,l.basis.up.z),a.uniform3f(this.terU.uForward,l.basis.forward.x,l.basis.forward.y,l.basis.forward.z),a.uniform4f(this.terU.uProj,n,m,g,p),a.uniform2f(this.terU.uDepthAB,v,b),a.uniform2f(this.terU.uGridOrigin,A,y),a.uniform1f(this.terU.uCellStep,this.cellStep),a.uniform1f(this.terU.uMaxDist,S),a.uniform1i(this.terU.uOptics,c),a.uniform1f(this.terU.uTime,r.missionTime),a.bindVertexArray(this.terrainVao),a.drawArrays(a.TRIANGLES,0,this.terrainVertCount),a.enable(a.CULL_FACE),a.cullFace(a.BACK),a.frontFace(a.CCW),a.useProgram(this.structProg),a.uniform3f(this.strU.uCamPos,l.pos.x,l.pos.y,l.pos.z),a.uniform3f(this.strU.uRight,l.basis.right.x,l.basis.right.y,l.basis.right.z),a.uniform3f(this.strU.uUp,l.basis.up.x,l.basis.up.y,l.basis.up.z),a.uniform3f(this.strU.uForward,l.basis.forward.x,l.basis.forward.y,l.basis.forward.z),a.uniform4f(this.strU.uProj,n,m,g,p),a.uniform2f(this.strU.uDepthAB,v,b),a.uniform1i(this.strU.uOptics,c),a.uniform1f(this.strU.uTime,r.missionTime),a.bindVertexArray(this.structVao),a.drawArrays(a.TRIANGLES,0,this.structVertCount),a.bindVertexArray(null)}}function pa(e){switch(e){case"AMBER":return{primary:"#ffc857",glow:"rgba(255, 200, 87, 0.34)",dim:"rgba(255, 200, 87, 0.62)",faint:"rgba(255, 200, 87, 0.2)",accent:"#63e8ff",warn:"#ff8e3c",alert:"#ff3e64",friendly:"#54e6ff"};case"GREEN":return{primary:"#46ffa2",glow:"rgba(70, 255, 162, 0.34)",dim:"rgba(70, 255, 162, 0.62)",faint:"rgba(70, 255, 162, 0.18)",accent:"#54f0ff",warn:"#ffbe42",alert:"#ff3e64",friendly:"#54e6ff"};case"CYAN":default:return{primary:"#5cf2ff",glow:"rgba(92, 242, 255, 0.32)",dim:"rgba(136, 224, 248, 0.64)",faint:"rgba(92, 242, 255, 0.18)",accent:"#9d8cff",warn:"#ffba42",alert:"#ff3e64",friendly:"#4effb4"}}}function ua(e,i,t){const{aircraft:s,avionics:o}=i,a=pa(o.hudColor),{width:l,height:r,cx:c,cy:d,focal:h}=t,n=l<1180?255:378,m=Math.max(146,l*.5-n-62),g=M(Math.min(l*.195,m),144,256),p=M(r*.275,160,265);e.save(),e.strokeStyle=a.primary,e.fillStyle=a.primary,e.shadowColor=a.glow,e.shadowBlur=2,e.lineCap="butt",e.lineJoin="miter";const f={x:s.pos.x+s.vel.x*20,y:s.pos.y+s.vel.y*20,z:s.pos.z+s.vel.z*20},u=Y($(f,s),t),v=u?M(u.x,c-g*.72,c+g*.72):c,b=u?M(u.y,d-p*.75,d+p*.75):d,A=Qt(i),y=i.waypoints[o.activeWaypoint]??i.waypoints[0];ga(e,i,c,Math.max(102,d-p-42),g*1.56,A,y,a),va(e,s.pitch,s.roll,c,d,h,g,p,a),ma(e,c,d,a),ya(e,v,b,s.aoa,s.gearDown||s.aoa>8,a),ba(e,i,c-g-14,d,p*1.38,a),Ma(e,i,c+g+14,d,p*1.38,a),Sa(e,i,c,d,g,p,a),Ta(e,i,c,d+p*.94,g,a),Aa(e,i,t,Math.min(g,p)*.96,a),Ca(e,i,t,v,b,g,p,A,y,a),ka(e,i,t),za(e,i,c,d,g,p,a),Pa(e,i,l,r),e.restore()}function ga(e,i,t,s,o,a,l,r){const{aircraft:c}=i,d=rt(c.heading)*De%360,h=o*.5,n=o/72;e.save();const m=86,g=s-22,p=t-h*.72-m;e.strokeStyle=r.faint,e.lineWidth=.65,e.beginPath(),e.moveTo(p,g+5),e.lineTo(p+8,g),e.lineTo(p+m,g),e.stroke(),e.fillStyle=c.weaponHeat>72?r.alert:r.primary,e.fillRect(p+10,g+3,(m-10)*(c.weaponHeat/100),2),e.font='500 7.5px "JetBrains Mono", monospace',e.fillStyle=r.dim,e.textAlign="left",e.fillText(`THERM ${Math.round(c.weaponHeat)}%`,p+10,g-3);const f=t+h*.72;e.strokeStyle=r.faint,e.beginPath(),e.moveTo(f,g),e.lineTo(f+m-8,g),e.lineTo(f+m,g+5),e.stroke(),e.fillStyle=r.accent,e.fillRect(f,g+3,(m-10)*(c.capacitor/100),2),e.textAlign="right",e.fillText(`PWR ${Math.round(c.capacitor)}%`,f+m-10,g-3),e.save(),e.beginPath(),e.rect(t-h,s-18,o,30),e.clip(),e.strokeStyle=r.faint,e.lineWidth=.6,e.beginPath(),e.moveTo(t-h,s),e.lineTo(t+h,s),e.stroke(),e.font='500 9px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="bottom";const u=Math.floor(d/5)*5-38;for(let S=u;S<=u+80;S+=5){const C=t+(S-d)*n;if(C<t-h||C>t+h)continue;const L=(S%10+10)%10===0;if(e.strokeStyle=L?r.dim:r.faint,e.beginPath(),e.moveTo(C,s),e.lineTo(C,s-(L?5:2.5)),e.stroke(),L){const P=(S%360+360)%360,k=P===0?"N":P===90?"E":P===180?"S":P===270?"W":String(P).padStart(3,"0");e.fillStyle=P%90===0?r.primary:r.dim,e.fillText(k,C,s-7)}}const v=Math.atan2(l.pos.x-c.pos.x,l.pos.z-c.pos.z),b=t+M(lt(v,c.heading)*De,-35,35)*n;if(e.strokeStyle=r.accent,e.lineWidth=.8,e.beginPath(),e.moveTo(b,s+2),e.lineTo(b-3.5,s+6.5),e.lineTo(b+3.5,s+6.5),e.closePath(),e.stroke(),a){const S=Math.atan2(a.pos.x-c.pos.x,a.pos.z-c.pos.z),C=t+M(lt(S,c.heading)*De,-35,35)*n;e.fillStyle=r.alert,e.beginPath(),e.moveTo(C,s+1),e.lineTo(C-3.5,s+5),e.lineTo(C,s+9),e.lineTo(C+3.5,s+5),e.closePath(),e.fill()}e.restore();const A=Math.round(d)%360,y=String(A===0?360:A).padStart(3,"0");e.fillStyle="rgba(3, 10, 18, 0.7)",e.fillRect(t-19,s-24,38,15),e.strokeStyle=r.primary,e.lineWidth=.7,e.beginPath(),e.moveTo(t-14,s-24),e.lineTo(t-19,s-24),e.lineTo(t-19,s-9),e.lineTo(t-14,s-9),e.moveTo(t+14,s-24),e.lineTo(t+19,s-24),e.lineTo(t+19,s-9),e.lineTo(t+14,s-9),e.moveTo(t,s-9),e.lineTo(t,s-1),e.stroke(),e.fillStyle=r.primary,e.font='600 10.5px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="middle",e.fillText(y,t,s-16.5),e.restore()}function va(e,i,t,s,o,a,l,r,c){e.save(),e.beginPath(),e.rect(s-l+14,o-r+14,(l-14)*2,(r-14)*2),e.clip(),e.translate(s,o),e.rotate(-t);const d=i*De,h=a*$e,n=Math.tan(M(i,-1.32,1.32))*a;if(e.font='500 8.5px "JetBrains Mono", monospace',e.textBaseline="middle",Math.abs(n)<r+100){e.strokeStyle=c.primary,e.lineWidth=.75;const p=42,f=l*.88;e.beginPath(),e.moveTo(-f,n),e.lineTo(-p,n),e.moveTo(p,n),e.lineTo(f,n),e.stroke()}const m=Math.max(-85,Math.floor((d-28)/5)*5),g=Math.min(85,Math.ceil((d+28)/5)*5);for(let p=m;p<=g;p+=5){if(p===0)continue;const f=(d-p)*h;if(Math.abs(f)>r+30)continue;const u=M(1-Math.abs(f)/(r*1.08),.16,.82),v=p<0,b=56,A=p%10===0?22:11,y=v?-4:4;if(e.globalAlpha=u,e.strokeStyle=c.primary,e.lineWidth=p%10===0?.7:.55,e.setLineDash(v?[4,3]:[]),e.beginPath(),e.moveTo(-b,f+y),e.lineTo(-b,f),e.lineTo(-b-A,f),e.moveTo(b,f+y),e.lineTo(b,f),e.lineTo(b+A,f),e.stroke(),e.setLineDash([]),p%10===0||Math.abs(p)===5){const S=`${p>0?"+":""}${p}`;e.fillStyle=c.dim,e.textAlign="right",e.fillText(S,-b-A-5,f),e.textAlign="left",e.fillText(S,b+A+5,f)}}e.globalAlpha=1,e.restore()}function ma(e,i,t,s){e.save(),e.strokeStyle=s.primary,e.fillStyle=s.primary,e.lineWidth=.85,e.beginPath(),e.moveTo(i-11,t),e.lineTo(i-4,t),e.moveTo(i+4,t),e.lineTo(i+11,t),e.moveTo(i,t-11),e.lineTo(i,t-4),e.moveTo(i,t+4),e.lineTo(i,t+11),e.stroke(),e.fillRect(i-.75,t-.75,1.5,1.5),e.restore()}function ya(e,i,t,s,o,a){e.save(),e.strokeStyle=a.dim,e.lineWidth=.8;const l=4.5;if(e.beginPath(),e.arc(i,t,l,0,Math.PI*2),e.moveTo(i-l-8,t),e.lineTo(i-l,t),e.moveTo(i+l,t),e.lineTo(i+l+8,t),e.moveTo(i,t-l),e.lineTo(i,t-l-5),e.stroke(),o){const r=M((s-8.1)*3.4,-24,24);e.strokeStyle=s>16?a.warn:a.faint,e.lineWidth=.7,e.beginPath(),e.arc(i,t+r,19,Math.PI*.78,Math.PI*1.22),e.stroke()}e.restore()}function ba(e,i,t,s,o,a){const{aircraft:l,avionics:r}=i,c=o*.5,d=r.units==="IMP"?l.ias*Kt:l.ias*_t,h=r.units==="IMP"?20:40,n=o/(r.units==="IMP"?185:350);e.save(),e.strokeStyle=a.faint,e.lineWidth=.7,e.beginPath(),e.moveTo(t-24,s-c-8),e.lineTo(t+4,s-c-4),e.lineTo(t+4,s+c+4),e.lineTo(t-24,s+c+8),e.stroke();const m=t+9,g=M(l.throttle,0,1);e.strokeStyle="rgba(255, 62, 100, 0.25)",e.lineWidth=1.2,e.beginPath(),e.moveTo(m,s-c),e.lineTo(m,s+c),e.stroke(),e.strokeStyle=l.afterburner?"#ff3e64":a.primary,e.lineWidth=1.5,e.beginPath(),e.moveTo(m,s+c),e.lineTo(m,s+c-o*g),e.stroke(),e.save(),e.beginPath(),e.rect(t-58,s-c,64,o),e.clip(),e.strokeStyle=a.dim,e.fillStyle=a.dim,e.lineWidth=.6,e.font='500 8.5px "JetBrains Mono", monospace',e.textAlign="right",e.textBaseline="middle";const p=Math.floor(d/h)*h;for(let f=p-h*6;f<=p+h*6;f+=h){if(f<0)continue;const u=s-(f-d)*n;if(u<s-c||u>s+c)continue;const v=f%(h*2)===0;e.beginPath(),e.moveTo(t+4,u),e.lineTo(t+4-(v?7:3.5),u),e.stroke(),v&&e.fillText(String(f),t-6,u)}e.restore(),e.strokeStyle=l.stall?a.alert:a.primary,e.lineWidth=.85,e.beginPath(),e.moveTo(t+3,s),e.lineTo(t-4,s+9),e.lineTo(t-46,s+9),e.moveTo(t+3,s),e.lineTo(t-4,s-9),e.stroke(),e.fillStyle=l.stall?a.alert:"#f0fdff",e.font='600 13px "JetBrains Mono", monospace',e.textAlign="right",e.textBaseline="middle",e.fillText(ui(l.ias,r.units),t-8,s),e.fillStyle=a.dim,e.font='600 8px "Orbitron", "JetBrains Mono", monospace',e.textAlign="right",e.fillText(r.units==="IMP"?"VEL KTS":"VEL KMH",t+4,s-c-13),e.font='500 9.5px "JetBrains Mono", monospace',e.fillStyle=l.mach>=1?a.warn:a.primary,e.fillText(`M ${l.mach.toFixed(2)}`,t+4,s+c+17),e.fillStyle=a.dim,e.font='500 8.5px "JetBrains Mono", monospace',e.fillText(`α ${l.aoa.toFixed(1)}°`,t+4,s+c+29),e.restore()}function Ma(e,i,t,s,o,a){const{aircraft:l,avionics:r}=i,c=o*.5,d=r.units==="IMP"?l.pos.y*Zt:l.pos.y,h=r.units==="IMP"?500:200,n=o/(r.units==="IMP"?3200:1200);e.save(),e.strokeStyle=a.faint,e.lineWidth=.7,e.beginPath(),e.moveTo(t+24,s-c-8),e.lineTo(t-4,s-c-4),e.lineTo(t-4,s+c+4),e.lineTo(t+24,s+c+8),e.stroke(),e.save(),e.beginPath(),e.rect(t-6,s-c,68,o),e.clip(),e.strokeStyle=a.dim,e.fillStyle=a.dim,e.lineWidth=.6,e.font='500 8.5px "JetBrains Mono", monospace',e.textAlign="left",e.textBaseline="middle";const m=Math.floor(d/h)*h;for(let p=m-h*5;p<=m+h*5;p+=h){if(p<0)continue;const f=s-(p-d)*n;if(f<s-c||f>s+c)continue;const u=p%(h*2)===0;if(e.beginPath(),e.moveTo(t-4,f),e.lineTo(t-4+(u?7:3.5),f),e.stroke(),u){const v=r.units==="IMP"?(p/1e3).toFixed(1):String(p);e.fillText(v,t+6,f)}}e.restore();const g=s-M(l.vsi/85,-1,1)*(c*.78);e.fillStyle=a.primary,e.beginPath(),e.moveTo(t-6,g),e.lineTo(t-11.5,g-3),e.lineTo(t-11.5,g+3),e.closePath(),e.fill(),e.strokeStyle=l.pullUp?a.alert:a.primary,e.lineWidth=.85,e.beginPath(),e.moveTo(t-3,s),e.lineTo(t+4,s+9),e.lineTo(t+56,s+9),e.moveTo(t-3,s),e.lineTo(t+4,s-9),e.stroke(),e.fillStyle=l.pullUp?a.alert:"#f0fdff",e.font='600 12.5px "JetBrains Mono", monospace',e.textAlign="left",e.textBaseline="middle",e.fillText(hs(l.pos.y,r.units),t+8,s),e.fillStyle=a.dim,e.font='600 8px "Orbitron", "JetBrains Mono", monospace',e.textAlign="left",e.fillText(r.units==="IMP"?"ALT FT":"ALT M",t-4,s-c-13),e.font='500 9.5px "JetBrains Mono", monospace',e.fillStyle=l.agl<350?a.warn:a.primary,e.fillText(`AGL ${hs(l.agl,r.units)}`,t-4,s+c+17),e.restore()}function Sa(e,i,t,s,o,a,l){const r=i.aircraft;e.save(),e.lineCap="butt";const c=y=>{const{radius:S,centerAng:C,halfSpan:L,dirSign:P,mainNorm:k,subNorm:w,mainColor:D,subColor:O,ticks:U,label:F,valueText:W,subText:R,textOutwardOffset:B,textAlignMode:G}=y,x=C-L,ae=C+L;e.shadowBlur=0,e.strokeStyle=l.faint,e.lineWidth=1,e.beginPath(),e.arc(t,s,S,x,ae,!1),e.stroke();const H=S+6.5;e.strokeStyle="rgba(88, 240, 255, 0.10)",e.lineWidth=.7,e.beginPath(),e.arc(t,s,H,x,ae,!1),e.stroke();for(let ve=-U;ve<=U;ve++){const Ae=C+ve/U*L,le=ve===0,Ce=Math.abs(ve)===U,Ie=le?7.5:Ce?5.5:3.2,ke=S-(le?2.5:0),xe=S+Ie;e.strokeStyle=le?"#e8fbff":l.dim,e.lineWidth=le?1.25:.65,e.beginPath(),e.moveTo(t+Math.cos(Ae)*ke,s+Math.sin(Ae)*ke),e.lineTo(t+Math.cos(Ae)*xe,s+Math.sin(Ae)*xe),e.stroke()}const _=M(k,-1,1),oe=C+P*_*L;Math.abs(_)>.015&&(e.save(),e.strokeStyle=D,e.shadowColor=D,e.shadowBlur=7,e.lineWidth=2.6,e.beginPath(),e.arc(t,s,S,C,oe,oe<C),e.stroke(),e.restore());const Ne=M(w,-1,1),be=C+P*Ne*L;Math.abs(Ne)>.02&&(e.save(),e.strokeStyle=O,e.shadowColor=O,e.shadowBlur=5,e.lineWidth=1.25,e.beginPath(),e.arc(t,s,H,C,be,be<C),e.stroke(),e.restore());const Me=t+Math.cos(oe)*S,Se=s+Math.sin(oe)*S,we=Math.cos(oe),Re=Math.sin(oe),Ke=-Re,ee=we;e.fillStyle=Math.abs(_)>.04?D:"#dff8ff",e.beginPath(),e.moveTo(Me-we*5.5,Se-Re*5.5),e.lineTo(Me+Ke*3.2-we*1.2,Se+ee*3.2-Re*1.2),e.lineTo(Me+we*2.5,Se+Re*2.5),e.lineTo(Me-Ke*3.2-we*1.2,Se-ee*3.2-Re*1.2),e.closePath(),e.fill();const He=t+Math.cos(C)*(S+B),We=s+Math.sin(C)*(S+B);if(e.shadowBlur=0,e.textBaseline="middle",e.textAlign=G,G==="center")e.font='600 8px "Orbitron", "JetBrains Mono", monospace',e.fillStyle=l.dim,e.fillText(F,He,We-5.5),e.font='600 9.5px "JetBrains Mono", monospace',e.fillStyle=Math.abs(_)>.65?l.warn:"#e8fbff",e.fillText(`${W}  ·  ${R}`,He,We+6.5);else{const ve=C+P*(L+.09),Ae=t+Math.cos(ve)*(S+B*.5),le=s+Math.sin(ve)*(S+B*.5),Ce=C+P*M(_,-.78,.78)*L,Ie=t+Math.cos(Ce)*(S+B),ke=s+Math.sin(Ce)*(S+B);e.font='600 7.5px "Orbitron", "JetBrains Mono", monospace',e.fillStyle=l.dim,e.fillText(F,Ae,le),e.font='600 9px "JetBrains Mono", monospace',e.fillStyle=Math.abs(_)>.65?D:"#e8fbff",e.fillText(W,Ie,ke-5),e.font='500 8px "JetBrains Mono", monospace',e.fillStyle=l.dim,e.fillText(R,Ie,ke+6)}},d=(y,S=1)=>`${y>=0?"+":""}${y.toFixed(S)}`,h=Math.min(a*.98,Math.max(o*.96,175)),n=M(r.roll/1.15+r.rollRateDeg/210,-1,1),m=M(r.turnRateDeg/26,-1,1),g=r.turnRateDeg>.6?"►":r.turnRateDeg<-.6?"◄":"◆";c({radius:h,centerAng:Math.PI*.5,halfSpan:44*$e,dirSign:-1,mainNorm:n,subNorm:m,mainColor:Math.abs(r.rollRateDeg)>70?l.warn:l.primary,subColor:Math.abs(r.latAccel)>45?l.warn:l.accent,ticks:6,label:"ROLL // TURN",valueText:`旋 ${d(r.rollRateDeg,0)}°/s (${d(r.rollAccelDeg,0)}°/s²)`,subText:`${g}${Math.abs(r.turnRateDeg).toFixed(1)}°/s · 横${d(r.latAccel,0)}m/s²`,textOutwardOffset:24,textAlignMode:"center"});const p=Math.min(o-22,a*.96),f=M(r.pitchRateDeg/24,-1,1),u=M((r.gLoad-1)/5.5,-1,1);c({radius:p,centerAng:0,halfSpan:34*$e,dirSign:-1,mainNorm:f,subNorm:u,mainColor:Math.abs(f)>.72?l.warn:l.primary,subColor:r.overG?l.alert:l.accent,ticks:4,label:"PITCH",valueText:`${d(r.pitchRateDeg,1)}°/s`,subText:`${r.gLoad.toFixed(1)}G`,textOutwardOffset:-14,textAlignMode:"right"});const v=M(r.longAccel/22,-1,1),b=M(r.turnAccelDeg/55,-1,1),A=r.longAccel<-3.5?l.alert:r.longAccel>6.5?l.warn:l.primary;c({radius:p,centerAng:Math.PI,halfSpan:34*$e,dirSign:1,mainNorm:v,subNorm:b,mainColor:A,subColor:l.accent,ticks:4,label:"ACCEL",valueText:`${d(r.longAccel,1)}m/s²`,subText:`α${d(r.turnAccelDeg,0)}°/s²`,textOutwardOffset:-14,textAlignMode:"left"}),e.restore()}function Ta(e,i,t,s,o,a){const l=i.aircraft;e.save(),e.shadowBlur=0;const r=t-o-4;e.save(),e.translate(r,s),e.strokeStyle=a.faint,e.lineWidth=.65,e.beginPath(),e.ellipse(0,0,14,5,0,0,Math.PI*2),e.stroke(),e.strokeStyle=a.alert,e.lineWidth=1,e.beginPath(),e.arc(0,0,14,Math.PI+l.roll*.4-.4,Math.PI+l.roll*.4+.4),e.stroke(),e.restore();const c=t+o+4;e.save(),e.translate(c,s),e.strokeStyle=a.dim,e.lineWidth=.65,e.beginPath(),e.moveTo(-9,0),e.lineTo(9,0),e.moveTo(0,-9),e.lineTo(0,9),e.stroke();const d=M(l.stickRoll*7.5,-8,8),h=M((l.gLoad-1)*1.3,-8,8);e.strokeStyle=(l.overG,a.alert),e.lineWidth=1.1,e.beginPath(),e.moveTo(0,0),e.lineTo(d,h),e.stroke(),e.fillStyle=l.overG?a.alert:a.primary,e.font='600 9px "JetBrains Mono", monospace',e.textAlign="left",e.fillText(`${l.gLoad.toFixed(1)}G`,12,3),e.restore(),e.restore()}function Aa(e,i,t,s,o){const{aircraft:a,avionics:l}=i,{cx:r,cy:c,width:d,height:h}=t;e.save(),e.shadowBlur=0,e.strokeStyle="rgba(92, 242, 255, 0.08)",e.lineWidth=.55,e.setLineDash([6,10]),e.beginPath(),e.arc(r,c,s,0,Math.PI*2),e.stroke(),e.setLineDash([]);for(const m of i.contacts){if(!m.alive||m.iff==="FRIENDLY")continue;const g=$(m.pos,a),p=Y(g,t);if(p!==null&&p.x>60&&p.x<d-60&&p.y>60&&p.y<h-60)continue;const u=Math.atan2(-g.y,g.x),v=m.id===l.lockedTargetId,b=r+Math.cos(u)*s,A=c+Math.sin(u)*s;e.save(),e.translate(b,A),e.rotate(u),e.fillStyle=v?o.warn:"rgba(255, 62, 100, 0.65)";const y=v?9.5:5.5;if(e.beginPath(),e.moveTo(y,0),e.lineTo(-y*.45,-y*.52),e.lineTo(-y*.1,0),e.lineTo(-y*.45,y*.52),e.closePath(),e.fill(),e.restore(),v){const S=Math.round(Math.atan2(Math.hypot(g.x,g.y),g.z)*De);e.fillStyle=o.warn,e.font='600 8.5px "JetBrains Mono", monospace',e.textAlign="center",e.fillText(`${S}°`,r+Math.cos(u)*(s-16),c+Math.sin(u)*(s-16)+3)}}const n=Math.floor(l.missionTime*10)%2===0;for(const m of i.missiles){if(m.fromPlayer||!m.active)continue;const g=$(m.pos,a),p=Math.atan2(-g.y,g.x),f=Math.hypot(g.x,g.y,g.z),u=s*.84,v=r+Math.cos(p)*u,b=c+Math.sin(p)*u;e.save(),e.translate(v,b),e.rotate(p),e.fillStyle=n?"#ff3e64":"#ffffff",e.beginPath(),e.moveTo(11,0),e.lineTo(-5,-6),e.lineTo(-1,0),e.lineTo(-5,6),e.closePath(),e.fill(),e.restore(),e.fillStyle="#ff3e64",e.font='700 8.5px "JetBrains Mono", monospace',e.textAlign="center",e.fillText(`MSL ${(f/1e3).toFixed(1)}K`,r+Math.cos(p)*(u-20),c+Math.sin(p)*(u-20)+3)}e.restore()}function Ca(e,i,t,s,o,a,l,r,c,d){const{aircraft:h,avionics:n}=i,{cx:m,cy:g}=t,p=Y($(c.pos,h),t);p&&Math.abs(p.x-m)<a&&Math.abs(p.y-g)<l&&(e.save(),e.strokeStyle=d.accent,e.lineWidth=.7,e.beginPath(),e.moveTo(p.x,p.y-6),e.lineTo(p.x+6,p.y),e.lineTo(p.x,p.y+6),e.lineTo(p.x-6,p.y),e.closePath(),e.stroke(),e.font='500 8px "JetBrains Mono", monospace',e.fillStyle=d.accent,e.textAlign="center",e.fillText(`W${c.id}`,p.x,p.y+14),e.restore());for(const u of i.contacts){if(!u.alive||u.id===n.lockedTargetId)continue;const v=$(u.pos,h),b=Y(v,t);!b||b.x<40||b.x>t.width-40||b.y<40||b.y>t.height-40||(e.save(),u.iff==="FRIENDLY"?(e.strokeStyle=d.friendly,e.fillStyle=d.friendly,e.lineWidth=.65,e.beginPath(),e.arc(b.x,b.y,4.5,0,Math.PI*2),e.stroke(),e.font='500 8px "JetBrains Mono", monospace',e.fillText(u.callsign,b.x+8,b.y+2.5)):(e.strokeStyle=u.empStunTimer>0?d.primary:"rgba(255, 86, 120, 0.58)",e.lineWidth=.65,e.beginPath(),e.moveTo(b.x,b.y-5),e.lineTo(b.x+5,b.y),e.lineTo(b.x,b.y+5),e.lineTo(b.x-5,b.y),e.closePath(),e.stroke()),e.restore())}if(r){const u=$(r.pos,h),v=Math.hypot(u.x,u.y,u.z),b=h.vel.x-r.vel.x,A=h.vel.y-r.vel.y,y=h.vel.z-r.vel.z,S=(r.pos.x-h.pos.x)/(v||1),C=(r.pos.y-h.pos.y)/(v||1),L=(r.pos.z-h.pos.z)/(v||1),P=b*S+A*C+y*L,k=Math.round(n.units==="IMP"?P*Kt:P*_t),w=Y(u,t),D=w!==null&&w.x>40&&w.x<t.width-40&&w.y>40&&w.y<t.height-40;if(w&&D){e.save();const O=r.empStunTimer>0?d.primary:r.radarLockingUs?d.alert:"#ff5276";e.strokeStyle=O,e.fillStyle=O;const F=16*(1+Math.pow(1-n.lockAnim,2)*1.1),W=n.missionTime*.7;e.lineWidth=.85,e.save(),e.translate(w.x,w.y),e.rotate(W);for(let be=0;be<6;be++){const Me=be*Math.PI/3+.14,Se=(be+1)*Math.PI/3-.14;e.beginPath(),e.moveTo(Math.cos(Me)*F,Math.sin(Me)*F),e.lineTo(Math.cos(Se)*F,Math.sin(Se)*F),e.stroke()}e.restore(),e.lineWidth=.7,e.beginPath(),e.moveTo(w.x,w.y-6),e.lineTo(w.x+6,w.y),e.lineTo(w.x,w.y+6),e.lineTo(w.x-6,w.y),e.closePath(),e.stroke();const R=w.x+17,B=w.y-14,G=118;e.strokeStyle=O,e.lineWidth=.65,e.beginPath(),e.moveTo(w.x+11,w.y-7),e.lineTo(R+4,B),e.lineTo(R+G,B),e.stroke();const x=n.units==="IMP"?"NM":"KM";e.fillStyle="#f0fcff",e.font='600 8.5px "JetBrains Mono", monospace',e.textAlign="left",e.fillText(`${r.callsign} // ${r.model}`,R+6,B-4),e.fillStyle=r.empStunTimer>0?d.primary:d.dim,e.font='500 7.5px "JetBrains Mono", monospace';const ae=r.empStunTimer>0?"EMP JAM":r.threatClass;e.fillText(`${ae} · ${gi(v,n.units)}${x} Vc${k>=0?"+":""}${k}`,R+6,B+9);const H=R+6,_=G-10,oe=M(r.shield/r.maxShield,0,1),Ne=M(r.hp/r.maxHp,0,1);e.fillStyle="rgba(88, 240, 255, 0.16)",e.fillRect(H,B+14,_,2),e.fillStyle="#58f0ff",e.fillRect(H,B+14,_*oe,2),e.fillStyle="rgba(255, 62, 100, 0.18)",e.fillRect(H,B+18,_,2),e.fillStyle="#ff4b72",e.fillRect(H,B+18,_*Ne,2),e.restore()}if(n.masterMode==="AA"&&(n.selectedWeapon==="AIM-120D"||n.selectedWeapon==="AIM-9X")&&La(e,i,v,P,m+a-22,g,l*.96,d),n.masterMode==="AA"&&n.selectedWeapon==="AIM-9X"){e.save(),e.strokeStyle=n.irLockQuality>.72?d.warn:d.faint,e.lineWidth=.65,e.setLineDash([4,5]),e.beginPath(),e.arc(m,g,46,0,Math.PI*2),e.stroke(),e.setLineDash([]);const U=w&&n.irLockQuality>.45?m+(w.x-m)*n.irLockQuality:m,F=w&&n.irLockQuality>.45?g+(w.y-g)*n.irLockQuality:g,W=n.irLockQuality>.72?8.5:5.5;e.strokeStyle=n.irLockQuality>.72?d.warn:d.primary,e.lineWidth=.85,e.beginPath(),e.moveTo(U,F-W),e.lineTo(U+W,F),e.lineTo(U,F+W),e.lineTo(U-W,F),e.closePath(),e.stroke(),e.restore()}n.selectedWeapon==="GUN"&&ms(e,i,t,r,v,d)}else n.selectedWeapon==="GUN"&&ms(e,i,t,null,0,d);if(n.masterMode==="AG"||n.selectedWeapon==="GBU-38"){const u=Ti(i);if(u){const v=Y($(u,h),t);v&&v.x>0&&v.x<t.width&&v.y>0&&v.y<t.height&&(e.save(),e.strokeStyle=d.primary,e.lineWidth=.7,e.setLineDash([5,5]),e.beginPath(),e.moveTo(s,o+7),e.lineTo(v.x,v.y-12),e.stroke(),e.setLineDash([]),e.beginPath(),e.arc(v.x,v.y,11,0,Math.PI*2),e.moveTo(v.x-16,v.y),e.lineTo(v.x-11,v.y),e.moveTo(v.x+11,v.y),e.lineTo(v.x+16,v.y),e.moveTo(v.x,v.y-16),e.lineTo(v.x,v.y-11),e.moveTo(v.x,v.y+11),e.lineTo(v.x,v.y+16),e.stroke(),e.font='600 8.5px "JetBrains Mono", monospace',e.textAlign="center",e.fillText("CCIP",v.x,v.y+24),e.restore())}}const f=i.missiles.find(u=>u.fromPlayer&&u.active);if(f){const u=i.contacts.find(A=>A.id===f.targetId&&A.alive),v=u?Math.max(0,Math.round(Math.hypot(u.pos.x-f.pos.x,u.pos.y-f.pos.y,u.pos.z-f.pos.z)/Math.max(f.speed,250))):Math.max(0,Math.round(f.maxAge-f.age));e.save();const b=g+l+14;e.strokeStyle=d.warn,e.lineWidth=.75,e.beginPath(),e.moveTo(m-58,b+7),e.lineTo(m+58,b+7),e.stroke(),e.fillStyle=d.warn,e.font='600 9.5px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="middle",e.fillText(`MSL ACT · TTI ${String(v).padStart(2,"0")}S`,m,b),e.restore()}}function ka(e,i,t){const s=i.aircraft;e.save(),e.textAlign="center",e.textBaseline="middle";for(const o of i.popups){const a=Y($(o.pos,s),t);if(!a)continue;const l=o.age/o.maxAge,r=M(1-l*l,0,1),c=-l*26;e.globalAlpha=r,e.fillStyle=o.color,e.font='700 13px "Orbitron", "JetBrains Mono", monospace',e.fillText(o.text,a.x,a.y+c),o.subtext&&(e.font='600 8.5px "JetBrains Mono", monospace',e.fillStyle="#e8fbff",e.fillText(o.subtext,a.x,a.y+c+13))}e.globalAlpha=1,e.restore()}function La(e,i,t,s,o,a,l,r){const{avionics:c}=i,d=Si(c.selectedWeapon,s),h=c.selectedWeapon==="AIM-120D"?42*1852:12*1852,n=a-l*.5,m=a+l*.5,g=y=>m-M(y/h,0,1)*l,p=g(d.rMax),f=g(d.rTr),u=g(d.rMin),v=g(t);e.save(),e.strokeStyle=r.faint,e.fillStyle=r.primary,e.lineWidth=.65,e.beginPath(),e.moveTo(o,n),e.lineTo(o,m),e.moveTo(o-6,p),e.lineTo(o,p),e.lineTo(o,u),e.lineTo(o-6,u),e.stroke(),e.fillStyle=r.faint,e.strokeStyle=r.primary,e.fillRect(o-6,f,6,u-f),e.strokeRect(o-6,f,6,u-f);const b=t<=d.rMax&&t>=d.rMin,A=t<=d.rTr&&t>=d.rMin;e.fillStyle=A?r.warn:r.primary,e.beginPath(),e.moveTo(o-8,v),e.lineTo(o-14,v-3),e.lineTo(o-14,v+3),e.closePath(),e.fill(),e.font='500 8.5px "JetBrains Mono", monospace',e.textAlign="right",e.fillText(`${(t*Jt).toFixed(1)}`,o-17,v+3),b&&c.masterArm&&(Math.floor(c.missionTime*5)%2===0||A)&&(e.fillStyle=A?r.warn:r.primary,e.font='600 9.5px "Orbitron", "JetBrains Mono", monospace',e.textAlign="right",e.fillText(A?"SHOOT":"IN RNG",o-2,n-10)),e.restore()}function ms(e,i,t,s,o,a){const{aircraft:l}=i,{cx:r,cy:c}=t;e.save(),e.strokeStyle=a.dim,e.lineWidth=.7;const d=M((l.gLoad-1)*14,-22,65),h=[],n=[];for(let m=1;m<=7;m++){const g=m/7,p=g*g*(58+d)+g*24,f=5.5+(1-g)*28;h.push([r-f,c+p]),n.push([r+f,c+p])}if(e.beginPath(),h.forEach(([m,g],p)=>p===0?e.moveTo(m,g):e.lineTo(m,g)),e.stroke(),e.beginPath(),n.forEach(([m,g],p)=>p===0?e.moveTo(m,g):e.lineTo(m,g)),e.stroke(),s&&o<4500){const m=o/1080,g={x:s.pos.x+s.vel.x*m,y:s.pos.y+s.vel.y*m+.5*9.81*m*m,z:s.pos.z+s.vel.z*m},p=Y($(g,l),t);if(p){e.strokeStyle=o<1800?a.warn:a.primary,e.lineWidth=.85,e.beginPath(),e.arc(p.x,p.y,13,0,Math.PI*2),e.stroke(),e.fillRect(p.x-1,p.y-1,2,2);const f=M(1-o/3500,0,1);e.lineWidth=1.5,e.beginPath(),e.arc(p.x,p.y,9.5,-Math.PI*.5,-Math.PI*.5+f*Math.PI*2),e.stroke()}}e.restore()}function za(e,i,t,s,o,a,l){const{aircraft:r,avionics:c}=i,d=Math.floor(c.missionTime*6)%2===0;if(e.save(),e.textAlign="center",e.textBaseline="middle",r.pullUp){e.strokeStyle=l.alert,e.shadowColor="rgba(255, 62, 100, 0.65)",e.lineWidth=1.4;const h=o*.36,n=a*.36;d&&(e.beginPath(),e.moveTo(t-h,s-n),e.lineTo(t+h,s+n),e.moveTo(t+h,s-n),e.lineTo(t-h,s+n),e.stroke()),e.fillStyle=l.alert,e.font='600 15px "Orbitron", "JetBrains Mono", monospace',e.fillText("▲ PULL UP ▲",t,s-a*.56)}else c.missileWarning?(e.fillStyle=d?l.alert:l.warn,e.shadowColor="rgba(255, 62, 100, 0.65)",e.font='600 12.5px "Orbitron", "JetBrains Mono", monospace',e.fillText("! MISSILE INBOUND · [X] DECOY / [F] EMP !",t,s-a*.56)):r.stall?(e.fillStyle=l.alert,e.font='600 13px "Orbitron", "JetBrains Mono", monospace',d&&e.fillText("STALL · LOWER NOSE",t,s-a*.56)):r.overG?(e.fillStyle=l.warn,e.font='600 12.5px "Orbitron", "JetBrains Mono", monospace',e.fillText("! OVER-G LIMIT !",t,s-a*.56)):r.shield<35?(e.fillStyle=l.alert,e.font='600 12px "Orbitron", "JetBrains Mono", monospace',d&&e.fillText("SHIELD CRITICAL · [R] SURGE",t,s-a*.56)):c.rwrSpike?(e.fillStyle=l.warn,e.font='600 11px "Orbitron", "JetBrains Mono", monospace',e.fillText("RWR LOCK SPIKE · HOSTILE RADAR",t,s-a*.56)):c.abilities.overdriveActive>0?(e.fillStyle=l.warn,e.font='600 11.5px "Orbitron", "JetBrains Mono", monospace',e.fillText(`OVERDRIVE ACTIVE · ${c.abilities.overdriveActive.toFixed(1)}S`,t,s-a*.56)):r.sonicFlash>.2&&(e.fillStyle=l.primary,e.font='600 12px "Orbitron", "JetBrains Mono", monospace',e.fillText("SUPERSONIC · MACH 1.0+",t,s-a*.56));e.restore()}function Pa(e,i,t,s){const{aircraft:o,avionics:a}=i,l=t*.5,r=s*.5,c=Math.hypot(l,r);if(o.gLoad>7){const d=M((o.gLoad-7)/2.6,0,.78),h=e.createRadialGradient(l,r,c*(.54-d*.24),l,r,c);h.addColorStop(0,"rgba(0,0,0,0)"),h.addColorStop(1,`rgba(0,0,0,${d.toFixed(2)})`),e.fillStyle=h,e.fillRect(0,0,t,s)}else if(o.gLoad<-2.1){const d=M((-o.gLoad-2.1)/1.8,0,.36);e.fillStyle=`rgba(180, 20, 42, ${d.toFixed(2)})`,e.fillRect(0,0,t,s)}a.hitFlash>.01&&(e.fillStyle=`rgba(255, 50, 82, ${(a.hitFlash*.34).toFixed(2)})`,e.fillRect(0,0,t,s))}function wa(e,i,t,s){const o=i.avionics,a=[];return e.clearRect(0,0,t,s),o.leftMfdPage==="HSI"?Ia(e,i,t,s,a):o.leftMfdPage==="RWR"?Ea(e,i,t,s):Ra(e,i,t,s,a),a}function Ra(e,i,t,s,o){const{aircraft:a,avionics:l}=i,r=t*.5,c=s*.5,d=Math.min(t,s)*.43,h=l.radarRangeNm*ye;e.save(),e.lineWidth=.65;for(let u=1;u<=3;u++){const v=d*u/3;e.strokeStyle=u===3?l.missileWarning?"rgba(255, 62, 100, 0.72)":"rgba(88, 240, 255, 0.38)":"rgba(88, 240, 255, 0.16)",e.setLineDash(u===2?[3,4]:[]),e.beginPath(),e.arc(r,c,v,0,Math.PI*2),e.stroke()}e.setLineDash([]);for(let u=0;u<360;u+=30){const v=u*Math.PI/180-a.heading-Math.PI*.5,b=u%90===0,A=d-(b?5:2.5);if(e.strokeStyle=b?"rgba(88, 240, 255, 0.65)":"rgba(88, 240, 255, 0.22)",e.lineWidth=.6,e.beginPath(),e.moveTo(r+Math.cos(v)*A,c+Math.sin(v)*A),e.lineTo(r+Math.cos(v)*d,c+Math.sin(v)*d),e.stroke(),b){const y=u===0?"N":u===90?"E":u===180?"S":"W";e.fillStyle=u===0?"#58f0ff":"rgba(136, 224, 248, 0.68)",e.font='600 7.5px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="middle",e.fillText(y,r+Math.cos(v)*(d+8),c+Math.sin(v)*(d+8))}}if(e.strokeStyle="rgba(88, 240, 255, 0.12)",e.lineWidth=.5,e.beginPath(),e.moveTo(r-d,c),e.lineTo(r+d,c),e.moveTo(r,c-d),e.lineTo(r,c+d),e.stroke(),l.radarMode!=="STBY"){const u=l.missionTime*1.55%(Math.PI*2)-Math.PI*.5,v=14,A=.95/v;for(let y=0;y<v;y++){const S=u-y*A,C=S-A-.004,L=Math.pow(1-y/v,1.8)*.22;e.fillStyle=`rgba(88, 240, 255, ${L.toFixed(3)})`,e.beginPath(),e.moveTo(r,c),e.arc(r,c,d,C,S),e.closePath(),e.fill()}e.strokeStyle="rgba(150, 250, 255, 0.88)",e.lineWidth=.85,e.beginPath(),e.moveTo(r,c),e.lineTo(r+Math.cos(u)*d,c+Math.sin(u)*d),e.stroke()}const n=Math.cos(a.heading),m=Math.sin(a.heading),g=(u,v)=>{const b=u-a.pos.x,A=v-a.pos.z;return{x:r+(b*n-A*m)/h*d,y:c-(b*m+A*n)/h*d}};e.save(),e.beginPath(),e.arc(r,c,d-1.5,0,Math.PI*2),e.clip();const p=g(0,-800),f=g(0,2400);e.strokeStyle="rgba(78, 255, 180, 0.55)",e.lineWidth=1.6,e.beginPath(),e.moveTo(p.x,p.y),e.lineTo(f.x,f.y),e.stroke();for(const u of i.contacts){if(!u.alive)continue;const v=g(u.pos.x,u.pos.z);if(Math.hypot(v.x-r,v.y-c)>d-3)continue;const b=u.id===l.lockedTargetId;u.iff!=="FRIENDLY"&&o.push({id:u.id,x:v.x,y:v.y}),Rs(e,u,v.x,v.y,a.heading,b,l.units)}for(const u of i.missiles){const v=g(u.pos.x,u.pos.z);Math.hypot(v.x-r,v.y-c)>d-2||(e.fillStyle=u.fromPlayer?"#58f0ff":"#ff3e64",e.beginPath(),e.arc(v.x,v.y,2,0,Math.PI*2),e.fill())}e.restore(),e.strokeStyle="#ffffff",e.fillStyle="#58f0ff",e.lineWidth=.85,e.beginPath(),e.moveTo(r,c-5),e.lineTo(r+4,c+3.5),e.lineTo(r,c+1.5),e.lineTo(r-4,c+3.5),e.closePath(),e.fill(),e.stroke(),e.restore()}function Rs(e,i,t,s,o,a,l){e.save();const r=i.iff==="FRIENDLY"?"#4effb4":i.iff==="GROUND"?"#ffba42":"#ff4268";if(e.strokeStyle=r,e.fillStyle=r,e.lineWidth=a?.9:.7,i.speed>10){const c=i.heading-o;e.beginPath(),e.moveTo(t,s),e.lineTo(t+Math.sin(c)*11,s-Math.cos(c)*11),e.stroke()}if(i.iff==="HOSTILE"?(e.beginPath(),e.moveTo(t,s-4),e.lineTo(t+3.6,s+2.5),e.lineTo(t-3.6,s+2.5),e.closePath(),e.fill()):i.iff==="FRIENDLY"?(e.beginPath(),e.arc(t,s,3,0,Math.PI*2),e.stroke()):(e.beginPath(),e.moveTo(t,s-3.5),e.lineTo(t+3.5,s),e.lineTo(t,s+3.5),e.lineTo(t-3.5,s),e.closePath(),e.stroke()),a){e.strokeStyle="#ffcf54",e.lineWidth=.85,e.beginPath(),e.moveTo(t-6.5,s-6.5+2.5),e.lineTo(t-6.5,s-6.5),e.lineTo(t-6.5+2.5,s-6.5),e.moveTo(t+6.5-2.5,s-6.5),e.lineTo(t+6.5,s-6.5),e.lineTo(t+6.5,s-6.5+2.5),e.moveTo(t+6.5,s+6.5-2.5),e.lineTo(t+6.5,s+6.5),e.lineTo(t+6.5-2.5,s+6.5),e.moveTo(t-6.5+2.5,s+6.5),e.lineTo(t-6.5,s+6.5),e.lineTo(t-6.5,s+6.5-2.5),e.stroke();const h=l==="IMP"?String(Math.round(i.pos.y*Zt/1e3)).padStart(2,"0"):(i.pos.y/1e3).toFixed(1);e.font='500 7px "JetBrains Mono", monospace',e.textAlign="left",e.fillStyle="#ffcf54",e.fillText(h,t+7.5,s+2)}e.restore()}function Ia(e,i,t,s,o){const{aircraft:a,avionics:l}=i,r=t*.5,c=s*.5,d=Math.min(t,s)*.43,h=l.radarRangeNm*ye*.85;e.save(),e.translate(r,c),e.strokeStyle="rgba(88, 240, 255, 0.36)",e.lineWidth=.65,e.beginPath(),e.arc(0,0,d,0,Math.PI*2),e.stroke();for(let f=0;f<360;f+=90){const u=f*Math.PI/180-a.heading-Math.PI*.5,v=f===0?"N":f===90?"E":f===180?"S":"W";e.fillStyle="#58f0ff",e.font='600 7.5px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="middle",e.fillText(v,Math.cos(u)*(d+8),Math.sin(u)*(d+8))}const n=Math.cos(a.heading),m=Math.sin(a.heading),g=(f,u)=>{const v=f-a.pos.x,b=u-a.pos.z;return{x:(v*n-b*m)/h*d,y:-((v*m+b*n)/h)*d}};e.strokeStyle="rgba(154, 140, 255, 0.58)",e.lineWidth=.8,e.beginPath(),i.waypoints.forEach((f,u)=>{const v=g(f.pos.x,f.pos.z);u===0?e.moveTo(v.x,v.y):e.lineTo(v.x,v.y)}),e.stroke(),i.waypoints.forEach((f,u)=>{const v=g(f.pos.x,f.pos.z),b=u===l.activeWaypoint;e.strokeStyle=b?"#ffcf54":"#9a8cff",e.beginPath(),e.arc(v.x,v.y,b?4:2.8,0,Math.PI*2),e.stroke()});for(const f of i.contacts){if(!f.alive)continue;const u=g(f.pos.x,f.pos.z);if(Math.hypot(u.x,u.y)>d-3)continue;const v=f.id===l.lockedTargetId;f.iff!=="FRIENDLY"&&o.push({id:f.id,x:r+u.x,y:c+u.y}),Rs(e,f,u.x,u.y,a.heading,v,l.units)}e.strokeStyle="#ffffff",e.lineWidth=.85,e.beginPath(),e.moveTo(0,-5),e.lineTo(0,5),e.moveTo(-5,1),e.lineTo(5,1),e.stroke();const p=String(Math.round(rt(a.heading)*De)%360).padStart(3,"0");e.fillStyle="rgba(136, 224, 248, 0.78)",e.font='500 7.5px "JetBrains Mono", monospace',e.textAlign="left",e.fillText(`HDG ${p}°`,-t*.46,s*.45),e.restore()}function Ea(e,i,t,s){const{aircraft:o}=i,a=t*.5,l=s*.5,r=Math.min(t,s)*.43;e.save(),e.strokeStyle="rgba(88, 240, 255, 0.36)",e.lineWidth=.65,e.beginPath(),e.arc(a,l,r,0,Math.PI*2),e.stroke(),e.strokeStyle="rgba(255, 186, 66, 0.28)",e.setLineDash([3,3]),e.beginPath(),e.arc(a,l,r*.56,0,Math.PI*2),e.stroke(),e.setLineDash([]),e.strokeStyle="rgba(255, 62, 100, 0.36)",e.beginPath(),e.arc(a,l,r*.25,0,Math.PI*2),e.stroke();for(const c of i.contacts){if(!c.alive||c.iff==="FRIENDLY"||c.threatLevel===0)continue;const d=Math.atan2(c.pos.x-o.pos.x,c.pos.z-o.pos.z)-o.heading,h=c.radarLockingUs?r*.44:r*.78,n=a+Math.sin(d)*h,m=l-Math.cos(d)*h,g=c.iff==="GROUND"?c.model.replace("SA-",""):c.model.slice(0,2),p=c.radarLockingUs?"#ff3e64":"#ffba42";c.radarLockingUs&&(e.strokeStyle="rgba(255, 62, 100, 0.55)",e.setLineDash([3,3]),e.beginPath(),e.moveTo(a,l),e.lineTo(n,m),e.stroke(),e.setLineDash([])),e.fillStyle=p,e.font='600 8px "JetBrains Mono", monospace',e.textAlign="center",e.textBaseline="middle",e.fillText(g,n,m)}e.restore()}class Da{ctx=null;masterGain=null;engineOsc=null;engineGain=null;abNoiseGain=null;irOsc=null;irGain=null;enabled=!1;warnCooldown=0;toggle(){return this.enabled?(this.enabled=!1,this.masterGain&&this.ctx&&this.masterGain.gain.setTargetAtTime(1e-4,this.ctx.currentTime,.08)):(this.init(),this.enabled=!0,this.ctx&&this.ctx.state==="suspended"&&this.ctx.resume(),this.masterGain&&this.ctx&&this.masterGain.gain.setTargetAtTime(.32,this.ctx.currentTime,.08),this.playClick()),this.enabled}isEnabled(){return this.enabled}init(){if(this.ctx)return;const i=window.AudioContext||window.webkitAudioContext,t=new i;this.ctx=t;const s=t.createGain();s.gain.value=1e-4,s.connect(t.destination),this.masterGain=s;const o=t.createOscillator();o.type="sawtooth",o.frequency.value=68;const a=t.createBiquadFilter();a.type="lowpass",a.frequency.value=210;const l=t.createGain();l.gain.value=.14,o.connect(a),a.connect(l),l.connect(s),o.start(),this.engineOsc=o,this.engineGain=l;const r=t.sampleRate*2,c=t.createBuffer(1,r,t.sampleRate),d=c.getChannelData(0);for(let f=0;f<r;f++)d[f]=Math.random()*2-1;const h=t.createBufferSource();h.buffer=c,h.loop=!0;const n=t.createBiquadFilter();n.type="bandpass",n.frequency.value=340,n.Q.value=.7;const m=t.createGain();m.gain.value=.03,h.connect(n),n.connect(m),m.connect(s),h.start(),this.abNoiseGain=m;const g=t.createOscillator();g.type="triangle",g.frequency.value=380;const p=t.createGain();p.gain.value=1e-4,g.connect(p),p.connect(s),g.start(),this.irOsc=g,this.irGain=p}update(i,t){if(!this.enabled||!this.ctx||!this.engineOsc||!this.engineGain||!this.abNoiseGain)return;const s=this.ctx.currentTime,{aircraft:o,avionics:a}=i,l=(o.engines[0].rpm-50)/55;if(this.engineOsc.frequency.setTargetAtTime(55+l*85,s,.1),this.engineGain.gain.setTargetAtTime(.09+o.throttle*.12,s,.1),this.abNoiseGain.gain.setTargetAtTime(.025+o.mach*.03+(o.afterburner?.14*o.engines[0].abStage:0),s,.12),this.irOsc&&this.irGain)if(a.masterMode==="AA"&&a.selectedWeapon==="AIM-9X"&&a.masterArm){const c=a.irLockQuality>.72,d=Math.sin(a.missionTime*(c?48:16))*(c?35:55),h=c?1080+d:390+a.irLockQuality*240+d;this.irOsc.frequency.setTargetAtTime(h,s,.04),this.irGain.gain.setTargetAtTime(c?.11:.045,s,.06)}else this.irGain.gain.setTargetAtTime(1e-4,s,.05);this.warnCooldown-=t,this.warnCooldown<=0&&(a.missileWarning?(this.playTone(1380,.08,"sawtooth",.18),setTimeout(()=>this.playTone(960,.08,"sawtooth",.18),100),this.warnCooldown=.42):o.pullUp?(this.playTone(880,.12,"square",.16),setTimeout(()=>this.playTone(1180,.14,"square",.16),130),this.warnCooldown=.65):o.stall?(this.playTone(540,.09,"sawtooth",.12),this.warnCooldown=.38):a.rwrSpike&&(this.playTone(1650,.045,"sine",.09),this.warnCooldown=.85))}playClick(){this.playTone(1120,.025,"square",.08)}playLockChirp(){this.playTone(920,.04,"sine",.12),setTimeout(()=>this.playTone(1360,.06,"sine",.12),55)}playMissileLaunch(){if(!this.enabled||!this.ctx||!this.masterGain)return;const i=this.ctx.currentTime,t=this.ctx.createOscillator();t.type="sawtooth",t.frequency.setValueAtTime(240,i),t.frequency.exponentialRampToValueAtTime(72,i+.55);const s=this.ctx.createGain();s.gain.setValueAtTime(.32,i),s.gain.exponentialRampToValueAtTime(.001,i+.6),t.connect(s),s.connect(this.masterGain),t.start(i),t.stop(i+.62)}playGunPulse(){this.playTone(135+Math.random()*25,.036,"sawtooth",.16)}playFlarePop(){this.playTone(420,.045,"triangle",.14),setTimeout(()=>this.playTone(290,.05,"triangle",.11),60)}playSonicBoom(){this.playTone(75,.28,"sine",.35)}playSplashConfirm(){this.playTone(740,.07,"triangle",.16),setTimeout(()=>this.playTone(987,.08,"triangle",.16),85),setTimeout(()=>this.playTone(1480,.14,"triangle",.18),175)}playTone(i,t,s,o){if(!this.enabled||!this.ctx||!this.masterGain)return;const a=this.ctx.currentTime,l=this.ctx.createOscillator();l.type=s,l.frequency.value=i;const r=this.ctx.createGain();r.gain.setValueAtTime(o,a),r.gain.exponentialRampToValueAtTime(8e-4,a+t),l.connect(r),r.connect(this.masterGain),l.start(a),l.stop(a+t+.01)}}const Is=[{id:"flat_flipped",label:"上下左右翻转",patch:{pitchSrc:"x",pitchInvert:!0,rollSrc:"z",rollInvert:!0,yawSrc:"y",yawInvert:!0}},{id:"flat_std",label:"平握 · 屏幕朝上",patch:{pitchSrc:"x",pitchInvert:!1,rollSrc:"z",rollInvert:!1,yawSrc:"y",yawInvert:!1}},{id:"upright_hotas",label:"竖握 · 飞行摇杆",patch:{pitchSrc:"x",pitchInvert:!1,rollSrc:"y",rollInvert:!1,yawSrc:"z",yawInvert:!1}}],Tt={enabled:!0,controlStyle:"ATTITUDE",pitchSrc:"x",pitchInvert:!0,rollSrc:"z",rollInvert:!0,yawSrc:"y",yawInvert:!0,maxTiltDeg:32,deadzoneDeg:3.5},ys="nyxcube_flight_axis_bind_v2",Na=380,Oa=180/Math.PI,bs=Math.PI/180,Lt=Math.SQRT1_2,Fa=[Lt,-Lt,0,0],Ba=[Lt,Lt,0,0];function Ua(e){return[e[0],-e[1],-e[2],-e[3]]}function $t(e,i){const[t,s,o,a]=e,[l,r,c,d]=i;return[t*l-s*r-o*c-a*d,t*r+s*l+o*d-a*c,t*c-s*d+o*l+a*r,t*d+s*c-o*r+a*l]}function Xt(e){const i=Math.hypot(e[0],e[1],e[2],e[3])||1;return[e[0]/i,e[1]/i,e[2]/i,e[3]/i]}function Pe(e,i,t){return e<i?i:e>t?t:e}function Ga(e){const i=e[0]<0?[-e[0],-e[1],-e[2],-e[3]]:e,t=Math.hypot(i[1],i[2],i[3]),o=(t>1e-6?2*Math.atan2(t,i[0])/t:2)*Oa;return{x:i[1]*o,y:i[2]*o,z:i[3]*o}}function Ht(e,i,t){const s=Math.abs(e);if(s<=i)return 0;const o=Math.max(8,t-i),a=Pe((s-i)/o,0,1);return e>=0?a:-a}function Ms(e){if(!e)return null;if(typeof e.qw=="number"&&typeof e.qx=="number"&&typeof e.qy=="number"&&typeof e.qz=="number")return Xt([e.qw,e.qx,e.qy,e.qz]);const i=e.q;return Array.isArray(i)&&i.length===4?Xt([Number(i[0]),Number(i[1]),Number(i[2]),Number(i[3])]):null}class $a{binding;ws=null;reconnectTimer=null;callbacks;latestQuat=[1,0,0,0];refQuat=[1,0,0,0];hasPose=!1;resting=!0;engaged=!1;lastLegacyTapMs=0;lastPoseRxMs=0;telemetry={wsConnected:!1,link:"offline",hz:0,battery:null,hasPose:!1,resting:!0,engaged:!1,rawDeg:{x:0,y:0,z:0},mappedDeg:{pitch:0,roll:0,yaw:0},norm:{pitch:0,roll:0,yaw:0},lastBtnPulseMs:0};constructor(i){this.callbacks=i,this.binding=this.loadBinding(),this.connect()}loadBinding(){try{const i=window.localStorage.getItem(ys);if(i){const t=JSON.parse(i);return{...Tt,...t,maxTiltDeg:Pe(Number(t.maxTiltDeg??Tt.maxTiltDeg),14,65),deadzoneDeg:Pe(Number(t.deadzoneDeg??Tt.deadzoneDeg),0,14)}}}catch{}return{...Tt}}saveBinding(){try{window.localStorage.setItem(ys,JSON.stringify(this.binding))}catch{}}getBinding(){return{...this.binding}}updateBinding(i){return this.binding={...this.binding,...i,maxTiltDeg:Pe(Number(i.maxTiltDeg??this.binding.maxTiltDeg),14,65),deadzoneDeg:Pe(Number(i.deadzoneDeg??this.binding.deadzoneDeg),0,14)},this.saveBinding(),this.getBinding()}applyPreset(i){const t=Is.find(s=>s.id===i);return t?this.updateBinding(t.patch):this.getBinding()}recenter(i=!1){this.refQuat=[...this.latestQuat],this.telemetry.rawDeg={x:0,y:0,z:0},this.telemetry.mappedDeg={pitch:0,roll:0,yaw:0},this.telemetry.norm={pitch:0,roll:0,yaw:0},i&&fetch("/api/solver/recenter",{method:"POST"}).catch(()=>{})}yieldToAutopilot(){this.engaged=!1,this.telemetry.engaged=!1}dispose(){if(this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}}connect(){this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null);const t=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws`;let s;try{s=new WebSocket(t)}catch{this.scheduleReconnect();return}this.ws=s,s.onopen=()=>{this.telemetry.wsConnected=!0},s.onclose=()=>{this.telemetry.wsConnected=!1,this.telemetry.link="offline",this.telemetry.hz=0,this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}},s.onmessage=o=>{try{const a=JSON.parse(String(o.data));this.handleMessage(a)}catch{}}}scheduleReconnect(){this.reconnectTimer===null&&(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.connect()},1600))}handleMessage(i){const t=String(i.event||"");if(t==="cloud_frame"){const s=Ms(i);s&&(this.latestQuat=s,this.hasPose||(this.refQuat=[...s],this.hasPose=!0,this.telemetry.hasPose=!0),this.lastPoseRxMs=performance.now()),typeof i.hz=="number"&&(this.telemetry.hz=Math.round(i.hz)),typeof i.still=="number"||typeof i.still=="boolean"?(this.resting=!!i.still,this.telemetry.resting=this.resting):typeof i.resting=="boolean"&&(this.resting=i.resting,this.telemetry.resting=i.resting);return}if(t==="status"){const s=!!i.serial_connected,o=!!i.udp_connected;this.telemetry.link=s?"usb":o?"wifi":"offline";const a=i.wifi;a&&typeof a.bat=="number"&&a.bat>=0&&(this.telemetry.battery=Math.round(a.bat));return}if(t==="solver_recentered"||t==="cloud_calibrated"){const s=i.frame,o=Ms(s);o&&(this.latestQuat=o),this.recenter(!1),this.callbacks.onCalibrated?.();return}if(t==="btn_fire"){this.telemetry.lastBtnPulseMs=performance.now(),this.callbacks.onFire();return}if(t==="btn_boost"){this.telemetry.lastBtnPulseMs=performance.now(),this.callbacks.onToggleBoost();return}if(t==="cloud_state"){const s=performance.now();this.telemetry.lastBtnPulseMs=s,this.callbacks.onFire(),this.lastLegacyTapMs>0&&s-this.lastLegacyTapMs<=Na?(this.lastLegacyTapMs=0,this.callbacks.onToggleBoost()):this.lastLegacyTapMs=s}}sampleFlightInput(i,t){const s={active:!1,overrideAutopilot:!1,pitch:0,roll:0,yaw:0},o=performance.now();if(!(this.hasPose&&o-this.lastPoseRxMs<1500))return this.telemetry.hz=0,s;const l=$t(Ua(this.refQuat),this.latestQuat),r=Xt($t($t(Fa,l),Ba)),c=Ga(r);this.telemetry.rawDeg=c;const d=this.binding,h=c[d.pitchSrc]*(d.pitchInvert?-1:1),n=c[d.rollSrc]*(d.rollInvert?-1:1),m=c[d.yawSrc]*(d.yawInvert?-1:1);this.telemetry.mappedDeg={pitch:h,roll:n,yaw:m};const g=Ht(h,d.deadzoneDeg,d.maxTiltDeg),p=Ht(n,d.deadzoneDeg,d.maxTiltDeg),f=Ht(m,d.deadzoneDeg,d.maxTiltDeg);if(this.telemetry.norm={pitch:g,roll:p,yaw:f},!d.enabled)return s;const u=Math.max(Math.abs(h),Math.abs(n),Math.abs(m));if(!this.engaged&&u>Math.max(7.5,d.deadzoneDeg+4)&&(this.engaged=!0),this.telemetry.engaged=this.engaged,!this.engaged)return s;if(d.controlStyle==="ATTITUDE"){const S=48/Math.max(15,d.maxTiltDeg),C=62/Math.max(15,d.maxTiltDeg),L=Pe((Math.abs(h)<=d.deadzoneDeg?0:h)*bs*S,-1.12,1.12),P=Pe((Math.abs(n)<=d.deadzoneDeg?0:n)*bs*C,-1.22,1.22),k=Math.cos(t),w=Math.abs(k)>.65?k:k>=0?.65:-.65,D=L-i,O=Pe(D*1.45/w,-1,1),U=Pe((P-t)*1.85,-1,1),F=Pe(f*1.1,-1,1);return{active:!0,overrideAutopilot:!0,pitch:O,roll:U,yaw:F}}const v=S=>Math.sign(S)*(.45*Math.abs(S)+.55*S*S),b=v(g),A=v(p),y=v(f);return{active:Math.abs(b)>.005||Math.abs(A)>.005||Math.abs(y)>.005,overrideAutopilot:Math.abs(b)>.04||Math.abs(A)>.04||Math.abs(y)>.04,pitch:b,roll:A,yaw:y}}}const ce={gun:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M4 16V8.5C4 6.5 5 5 5.5 4C6 5 7 6.5 7 8.5V16H4Z"/>
    <path d="M8.5 16V7C8.5 5 9.5 3.2 10 2.2C10.5 3.2 11.5 5 11.5 7V16H8.5Z"/>
    <path d="M13 16V8.5C13 6.5 14 5 14.5 4C15 5 16 6.5 16 8.5V16H13Z"/>
    <line x1="3" y1="18" x2="17" y2="18"/>
  </svg>`,aim9x:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 2.5L12 6V15.5H8V6L10 2.5Z"/>
    <path d="M8 7L5 9.5V11L8 9.5M12 7L15 9.5V11L12 9.5"/>
    <path d="M8 13.5L5.5 16.5H8M12 13.5L14.5 16.5H12"/>
    <circle cx="10" cy="2.5" r="1.2"/>
  </svg>`,aim120d:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 1.8L11.6 5.5V16.5H8.4V5.5L10 1.8Z"/>
    <path d="M8.4 9.5L4.5 11.8H8.4M11.6 9.5L15.5 11.8H11.6"/>
    <path d="M8.4 14.5L6 17.2H8.4M11.6 14.5L14 17.2H11.6"/>
    <path d="M4 5.5A7.5 7.5 0 0 1 16 5.5" stroke-dasharray="2 2" opacity="0.65"/>
  </svg>`,gbu38:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square">
    <path d="M10 2.5C12.5 5 13 8 12.5 13H7.5C7 8 7.5 5 10 2.5Z"/>
    <path d="M7.5 13L5.5 16.5H14.5L12.5 13"/>
    <line x1="10" y1="6.5" x2="10" y2="10.5"/>
    <line x1="8" y1="8.5" x2="12" y2="8.5"/>
  </svg>`,emp:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10.8 4.2L7.2 10.4H10.3L9.2 15.8L12.8 9.6H9.7L10.8 4.2Z"/>
    <path d="M4.2 6A7.5 7.5 0 0 0 4.2 14"/>
    <path d="M15.8 6A7.5 7.5 0 0 1 15.8 14"/>
    <path d="M2.2 4A10.2 10.2 0 0 0 2.2 16" opacity="0.55"/>
    <path d="M17.8 4A10.2 10.2 0 0 1 17.8 16" opacity="0.55"/>
  </svg>`,shield:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="miter">
    <path d="M10 2.2L16.5 4.8V9.8C16.5 13.8 13.6 16.6 10 18C6.4 16.6 3.5 13.8 3.5 9.8V4.8L10 2.2Z"/>
    <path d="M10 6.5V13.5M6.8 10H13.2"/>
  </svg>`,overdrive:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="square">
    <path d="M4.5 11.5L10 6L15.5 11.5"/>
    <path d="M4.5 16L10 10.5L15.5 16"/>
    <path d="M7.5 5.2L10 2.7L12.5 5.2" opacity="0.65"/>
  </svg>`,decoy:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">
    <circle cx="10" cy="10" r="2.1"/>
    <path d="M10 2.5V5.5M10 14.5V17.5M2.5 10H5.5M14.5 10H17.5"/>
    <path d="M4.7 4.7L6.8 6.8M13.2 13.2L15.3 15.3M15.3 4.7L13.2 6.8M6.8 13.2L4.7 15.3"/>
  </svg>`,fire:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <circle cx="10" cy="10" r="5.5"/>
    <path d="M10 1.8V5.2M10 14.8V18.2M1.8 10H5.2M14.8 10H18.2"/>
    <circle cx="10" cy="10" r="1" fill="currentColor"/>
  </svg>`,hull:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M10 2.5L16.5 6.2V13.8L10 17.5L3.5 13.8V6.2L10 2.5Z"/>
    <path d="M10 2.5V17.5" opacity="0.45"/>
  </svg>`,boost:`<svg class="sc-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">
    <path d="M11 2.2L5.5 11H10L9 17.8L14.5 9H10L11 2.2Z"/>
  </svg>`,warn:`<svg class="sc-ico sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3">
    <path d="M10 2.8L17.8 16.5H2.2L10 2.8Z"/>
    <line x1="10" y1="8" x2="10" y2="12.2"/>
    <circle cx="10" cy="14.4" r="0.7" fill="currentColor"/>
  </svg>`,lock:`<svg class="sc-ico sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M10 2.5L17.5 10L10 17.5L2.5 10L10 2.5Z"/>
    <circle cx="10" cy="10" r="1.4" fill="currentColor"/>
  </svg>`},Ha={DUSK:"DUSK",DAY:"DAY",NVG:"NVG",FLIR:"FLIR"},Wa={PATROL:"PTRL",ALT_HOLD:"HOLD",MANUAL:"MAN"},xa={CYAN:"CYN",GREEN:"GRN",AMBER:"AMB"};function Va(e,i){e.innerHTML=`
    <div class="cockpit-root" id="cockpit-root">
      <canvas id="world-gl-canvas" class="world-gl-canvas"></canvas>
      <canvas id="main-canvas" class="main-canvas"></canvas>

      <!-- Overhead Canopy Strut Telemetry & Warning Annunciator Matrix -->
      <header class="overhead-bar" id="overhead-bar">
        <div class="overhead-cluster">
          <span class="pulse-pip" id="stick-pip"></span>
          <span class="ship-code">XF-27 VALKYRIE</span>
          <button class="strut-btn stick-chip" id="btn-stick-status" title="StickS3 体感飞控与轴向映射 [I]">STICK: SIM</button>
          <span class="meta-chip" id="hdr-wave">W01 · 6 TGT · 0 KILL</span>
          <span class="meta-chip" id="hdr-score">000,000</span>
          <span class="meta-chip dim" id="hdr-clock">00:00:00</span>
        </div>

        <!-- Inline Overhead Diegetic Warning Text Matrix (always legible when triggered + BIT self-test) -->
        <div class="overhead-warnings" id="overhead-warnings">
          <span class="warn-tag alert" id="w-pullup">${ce.warn}PULL UP</span>
          <span class="warn-tag alert" id="w-msl">${ce.warn}MSL LAUNCH</span>
          <span class="warn-tag warn" id="w-rwr">RWR SPIKE</span>
          <span class="warn-tag alert" id="w-stall">STALL</span>
          <span class="warn-tag warn" id="w-overg">OVER-G</span>
          <span class="warn-tag alert" id="w-shld">SHLD LOW</span>
          <span class="warn-tag warn" id="w-bingo">BINGO FUEL</span>
          <span class="warn-tag info" id="w-ab">MAX AB</span>
        </div>

        <div class="overhead-cluster">
          <button class="strut-btn accent" id="btn-axis" title="StickS3 轴向映射与反转 [I]">轴向[I]</button>
          <button class="strut-btn" id="btn-level" title="将当前握姿校平为零点 [L]">校平[L]</button>
          <button class="strut-btn" id="btn-bit" title="座舱告警自检 BIT">BIT</button>
          <button class="strut-btn" id="btn-optics" title="切换光电模式 [V]">DUSK</button>
          <button class="strut-btn" id="btn-color" title="切换全息配色 [K]">CYN</button>
          <button class="strut-btn" id="btn-units" title="英制/公制 [U]">IMP</button>
          <button class="strut-btn" id="btn-hud-only" title="隐藏侧翼 [H]">HUD</button>
          <button class="strut-btn" id="btn-audio" title="音效">SFX</button>
          <button class="strut-btn accent" id="btn-help" title="键位指南 [?]">[?]</button>
          <button class="strut-btn exit-btn" id="btn-exit" title="返回 3D 粒子云视界">← 退出</button>
        </div>
      </header>

      <!-- Floating Single-Line Radio / AI Comms Subtitle -->
      <div class="radio-toast" id="radio-toast">
        <div class="radio-eq"><i></i><i></i><i></i><i></i></div>
        <span class="radio-speaker" id="radio-speaker">AWACS</span>
        <span class="radio-text" id="radio-text"></span>
      </div>

      <!-- True Wide-Angle Fisheye 3D Perspective Cockpit Stage (Outer edges flare larger!) -->
      <div class="holo-stage" id="holo-stage">
        <!-- LEFT FISHEYE-FLARED OPEN-LINE WING (Upper-Mid Left, outer edge flares toward pilot!) -->
        <aside class="sc-wing left" id="wing-left">
          <!-- Status & Warning Header Line -->
          <div class="sc-wing-meta">
            <span>PROPULSION // DEF</span>
            <span class="sc-state-txt" id="left-state">NOMINAL</span>
          </div>

          <!-- Layered Everspace 2 Shield / Hull Hairlines with Crisp SVG Icons -->
          <div class="sc-integrity">
            <div class="sc-line-stat">
              <span class="sc-stat-id">${ce.shield}SHLD</span>
              <div class="sc-hair-track"><div class="sc-hair-fill shld" id="bar-shield"></div></div>
              <em id="val-shield">100</em>
            </div>
            <div class="sc-line-stat">
              <span class="sc-stat-id">${ce.hull}HULL</span>
              <div class="sc-hair-track"><div class="sc-hair-fill hull" id="bar-hull"></div></div>
              <em id="val-hull">100</em>
            </div>
          </div>

          <!-- Star Citizen Centerpiece: Tall White-to-Red BOOST Pillar + Interactive Red THR Rail -->
          <div class="sc-boost-zone">
            <div class="sc-boost-meta">
              <span class="sc-boost-ico">${ce.boost}</span>
              <span class="sc-boost-readout" id="val-boost">100</span>
              <span class="sc-thr-pct" id="val-thr">74%</span>
            </div>
            <div class="sc-boost-pair">
              <div class="sc-col-stack">
                <span class="sc-col-lbl">BOOST</span>
                <div class="sc-boost-pillar">
                  <div class="sc-boost-fill" id="bar-boost"></div>
                </div>
              </div>
              <div class="sc-col-stack">
                <span class="sc-col-lbl thr">THR</span>
                <div class="sc-thr-rail" id="thr-rail" title="拖动调节推力 (Shift/Ctrl 或滚轮)">
                  <div class="sc-thr-ab"></div>
                  <div class="sc-thr-fill" id="bar-thr"></div>
                  <div class="sc-thr-caret" id="knob-thr"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Hollow Star Citizen Flight-Mode Pills -->
          <div class="sc-mode-strip">
            <button class="sc-pill" id="chip-ap" title="自动驾驶 [P]">PTRL</button>
            <button class="sc-pill" id="chip-cpld" title="鼠标直飞 [M]">CPLD</button>
            <button class="sc-pill" id="chip-brk" title="减速板 [B]">BRK</button>
            <button class="sc-pill" id="chip-gear" title="起落架 [G]">GEAR</button>
          </div>
        </aside>

        <!-- LOWER-LEFT DIEGETIC RECESSED IN-COCKPIT RADAR SCREEN (Projected inside angled glass screen!) -->
        <section class="diegetic-radar-screen" id="diegetic-radar-screen" title="点击雷达目标锁敌">
          <div class="screen-recess-header">
            <span class="scr-tag" id="scr-mode-tag">AESA // 3D SENSOR</span>
            <div class="scr-btns">
              <button class="disc-btn" id="btn-disc-mode">3D</button>
              <button class="disc-btn" id="btn-rng">20NM</button>
            </div>
          </div>
          <div class="screen-projection-well">
            <canvas id="left-mfd-canvas"></canvas>
            <div class="screen-scan-overlay"></div>
          </div>
          <div class="screen-recess-footer">
            <span class="scr-lock" id="scr-lock-txt">LOCK // BANDIT-1</span>
            <span class="scr-dist" id="scr-dist-txt">5.6 NM</span>
          </div>
        </section>

        <!-- RIGHT FISHEYE-FLARED OPEN-LINE WING (Full Vertical Span, outer edge flares toward pilot!) -->
        <aside class="sc-wing right" id="wing-right">
          <div class="sc-wing-meta">
            <span>ORDNANCE // TACTICAL</span>
            <span class="sc-state-txt" id="right-state">CLEAR</span>
          </div>

          <!-- Sparse 2-Column Icon + Line Layout: Left = Weapons (with ammo icons), Right = Tactical Devices (EMP/SHLD/OVRD/FIRE) -->
          <div class="sc-right-cols">
            <div class="sc-col-list">
              <button class="sc-item" data-wpn="GUN">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.gun}<span class="sc-item-name">VULCAN</span></span>
                  <span class="sc-item-num" id="cnt-gun">510</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-gun"></div></div>
              </button>
              <button class="sc-item" data-wpn="AIM-9X">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.aim9x}<span class="sc-item-name">AIM-9X</span></span>
                  <span class="sc-item-num" id="cnt-9x">4/4</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-9x"></div></div>
              </button>
              <button class="sc-item" data-wpn="AIM-120D">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.aim120d}<span class="sc-item-name">AIM-120D</span></span>
                  <span class="sc-item-num" id="cnt-120d">6/6</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-120d"></div></div>
              </button>
              <button class="sc-item" data-wpn="GBU-38">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.gbu38}<span class="sc-item-name">GBU-38</span></span>
                  <span class="sc-item-num" id="cnt-gbu">2/2</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-gbu"></div></div>
              </button>
            </div>

            <div class="sc-col-list">
              <button class="sc-item dev" id="dev-emp" title="电子战 EMP 脉冲 [F]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.emp}<span class="sc-item-name">EMP [F]</span></span>
                  <span class="sc-item-num" id="val-emp">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill dev" id="bar-dev-emp"></div></div>
              </button>
              <button class="sc-item dev" id="dev-shld" title="护盾紧急充能 [R]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.shield}<span class="sc-item-name">SHLD [R]</span></span>
                  <span class="sc-item-num" id="val-shld">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill dev" id="bar-dev-shld"></div></div>
              </button>
              <button class="sc-item dev" id="dev-ovrd" title="等离子超频 [T]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.overdrive}<span class="sc-item-name">OVRD [T]</span></span>
                  <span class="sc-item-num" id="val-ovrd">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill warn" id="bar-dev-ovrd"></div></div>
              </button>
              <button class="sc-item fire blue-btn-a" id="btn-fire" title="StickS3 中心蓝键：单击发射 / 双击恒定加速 [Space]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ce.fire}<span class="sc-item-name">FIRE · BtnA</span></span>
                  <span class="sc-item-num" id="val-rail">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill fire" id="bar-rail"></div></div>
              </button>
            </div>
          </div>

          <!-- Star Citizen Bottom-Right Vertical HYD/CAP Micro-Pillars + Hollow Icon Pills -->
          <div class="sc-right-footer">
            <div class="sc-vbar-pair">
              <div class="sc-vbar">
                <div class="sc-vbar-track"><div class="sc-vbar-fill" id="mv-fuel"></div></div>
                <span>HYD</span>
              </div>
              <div class="sc-vbar">
                <div class="sc-vbar-track"><div class="sc-vbar-fill cap" id="mv-cap"></div></div>
                <span>CAP</span>
              </div>
            </div>
            <div class="sc-footer-pills">
              <button class="sc-pill ico-pill" id="chip-lock" title="切换锁定 [Tab]">${ce.lock}LOCK</button>
              <button class="sc-pill ico-pill" id="dev-decoy" title="诱饵干扰弹 [X]">${ce.decoy}<em id="val-decoy">60</em></button>
              <button class="sc-pill arm" id="chip-arm" title="武器总开关 [Backspace]">ARM</button>
            </div>
          </div>
        </aside>
      </div>

      <!-- Compact Restore Trigger when [H] Clean HUD Mode is active -->
      <button class="hud-restore-btn" id="btn-hud-restore">展开 3D 全息投影 [H]</button>

      <!-- Tactical Pilot Kneeboard Help Overlay -->
      <aside class="help-overlay" id="help-overlay" aria-hidden="true">
        <div class="help-card">
          <div class="help-header">
            <div>
              <div class="help-kicker">XF-27 VALKYRIE // WIDE-ANGLE 3D HOLOGRAPHIC COCKPIT</div>
              <h2>飞行操纵与战术系统指南</h2>
            </div>
            <button class="help-close" id="btn-help-close">✕</button>
          </div>
          <div class="help-grid">
            <div class="help-section">
              <h3>STICKS3 体感与键鼠 FLIGHT</h3>
              <ul>
                <li><kbd>倾斜 StickS3</kbd> <span>俯仰 / 滚转 / 偏航（按 <kbd>I</kbd> 绑轴）</span></li>
                <li><kbd>中心蓝键 BtnA</kbd> <span>单击发射 · 双击锁定恒定高速加速</span></li>
                <li><kbd>L</kbd> <span>将当前握姿一键校平为零点</span></li>
                <li><kbd>W/S/A/D</kbd> + <kbd>Q/E</kbd> <span>键盘俯仰 / 滚转 / 偏航</span></li>
                <li><kbd>Shift</kbd> / <kbd>Ctrl</kbd> 或滚轮 <span>微调推力与加力 Boost</span></li>
                <li><kbd>P</kbd> / <kbd>B</kbd> / <kbd>G</kbd> <span>自动驾驶 / 减速板 / 起落架</span></li>
              </ul>
            </div>
            <div class="help-section">
              <h3>武器与设备 COMBAT &amp; DEVICES</h3>
              <ul>
                <li><kbd>Tab</kbd> 或点击左下内嵌雷达屏 <span>切换锁定目标</span></li>
                <li><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> <span>火神炮 / AIM-9X / AIM-120D / GBU-38</span></li>
                <li><kbd>Space</kbd> <span>发射导弹 / 机炮扫射</span></li>
                <li><kbd>X</kbd> / <kbd>F</kbd> <span>诱饵干扰弹 / EMP 电子战脉冲</span></li>
                <li><kbd>R</kbd> / <kbd>T</kbd> <span>护盾充能 (+50%) / 等离子超频</span></li>
                <li><kbd>V</kbd> / <kbd>K</kbd> / <kbd>H</kbd> <span>光电模式 / 配色 / 隐藏侧翼</span></li>
              </ul>
            </div>
          </div>
          <div class="help-footer">
            <button class="strut-btn" id="btn-rearm-help">全装补给 REARM</button>
            <button class="strut-btn" id="btn-reset-help">重置空域 RESET</button>
          </div>
        </div>
      </aside>

      <!-- StickS3 6DoF Axis Mapping & Inversion Modal (Persisted in localStorage) -->
      <aside class="help-overlay" id="axis-overlay" aria-hidden="true">
        <div class="help-card axis-card">
          <div class="help-header">
            <div>
              <div class="help-kicker">NYXCUBE-50 // STICKS3 6DOF 体感飞控与轴向映射</div>
              <h2>轴向绑定、反转与握姿校平</h2>
            </div>
            <div class="axis-hdr-right">
              <span class="axis-link-badge" id="axis-link-badge">离线 / 模拟模式</span>
              <button class="help-close" id="btn-axis-close">✕</button>
            </div>
          </div>

          <div class="axis-top-bar">
            <button class="axis-pill active" id="axis-toggle-en">StickS3 接管: 开</button>
            <button class="axis-pill active" id="axis-style-att">体感随动 · 自动改平 (推荐)</button>
            <button class="axis-pill" id="axis-style-stk">HOTAS 速率摇杆 (可滚筒)</button>
            <button class="axis-pill warn" id="axis-btn-level">校平当前握姿 [L]</button>
            <button class="axis-pill accent" id="axis-btn-hwcal" title="静止 0.6 秒重校 StickS3 陀螺仪零偏">硬件校准</button>
          </div>

          <div class="axis-preset-row">
            <span class="axis-row-lbl">快捷预设</span>
            <div class="axis-preset-btns">
              ${Is.map(z=>`<button class="axis-pill" data-axis-preset="${z.id}">${z.label}</button>`).join("")}
              <button class="axis-pill accent" id="axis-flip-ud">一键上下反向</button>
              <button class="axis-pill accent" id="axis-flip-lr">一键左右反向</button>
            </div>
          </div>

          <div class="axis-bind-table">
            <div class="axis-bind-row">
              <span class="axis-name">上下俯仰 Pitch</span>
              <select class="axis-select" id="sel-pitch-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-pitch-inv">正向</button>
            </div>
            <div class="axis-bind-row">
              <span class="axis-name">左右滚转 Roll</span>
              <select class="axis-select" id="sel-roll-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-roll-inv">正向</button>
            </div>
            <div class="axis-bind-row">
              <span class="axis-name">左右偏航 Yaw</span>
              <select class="axis-select" id="sel-yaw-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-yaw-inv">正向</button>
            </div>
          </div>

          <div class="axis-sliders">
            <label class="axis-slider-row">
              <span>满偏角度（越小越灵敏）</span>
              <input type="range" id="rng-max-tilt" min="15" max="60" step="1" value="32" />
              <em id="val-max-tilt">32°</em>
            </label>
            <label class="axis-slider-row">
              <span>中心防抖死区</span>
              <input type="range" id="rng-deadzone" min="0" max="12" step="0.5" value="3.5" />
              <em id="val-deadzone">3.5°</em>
            </label>
          </div>

          <div class="axis-live-box">
            <div class="axis-live-title">实时三轴映射预览（倾斜 StickS3 即可验证上下左右方向）</div>
            <div class="axis-meter-row">
              <span>俯仰 Pitch</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-pitch"></div></div>
              <em id="deg-pitch">+0.0°</em>
            </div>
            <div class="axis-meter-row">
              <span>滚转 Roll</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-roll"></div></div>
              <em id="deg-roll">+0.0°</em>
            </div>
            <div class="axis-meter-row">
              <span>偏航 Yaw</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-yaw"></div></div>
              <em id="deg-yaw">+0.0°</em>
            </div>
          </div>
        </div>
      </aside>
    </div>
  `;const t=e.querySelector("#world-gl-canvas"),s=e.querySelector("#main-canvas"),o=e.querySelector("#left-mfd-canvas"),a=e.querySelector("#holo-stage"),l=e.querySelector("#btn-hud-restore"),r=e.querySelector("#help-overlay"),c=e.querySelector("#axis-overlay"),d=e.querySelector("#stick-pip"),h=e.querySelector("#btn-stick-status"),n=e.querySelector("#hdr-wave"),m=e.querySelector("#hdr-score"),g=e.querySelector("#hdr-clock"),p=e.querySelector("#btn-axis"),f=e.querySelector("#btn-level"),u=e.querySelector("#btn-bit"),v=e.querySelector("#btn-optics"),b=e.querySelector("#btn-color"),A=e.querySelector("#btn-units"),y=e.querySelector("#btn-hud-only"),S=e.querySelector("#btn-audio"),C=e.querySelector("#btn-help"),L=e.querySelector("#btn-exit");h.addEventListener("click",i.toggleAxisModal),p.addEventListener("click",i.toggleAxisModal),f.addEventListener("click",i.recenterStick),L.addEventListener("click",i.exitCockpit),u.addEventListener("click",i.triggerLampTest),v.addEventListener("click",()=>{const z=["DUSK","DAY","NVG","FLIR"],X=v.dataset.opt||"DUSK";i.setOptics(z[(z.indexOf(X)+1)%z.length])}),b.addEventListener("click",i.cycleHudColor),A.addEventListener("click",i.toggleUnits),y.addEventListener("click",i.toggleHudOnly),l.addEventListener("click",i.toggleHudOnly),S.addEventListener("click",i.toggleAudio),C.addEventListener("click",i.toggleHelp),e.querySelector("#btn-help-close").addEventListener("click",i.toggleHelp),e.querySelector("#btn-rearm-help").addEventListener("click",i.rearmStores),e.querySelector("#btn-reset-help").addEventListener("click",i.resetMission),r.addEventListener("click",z=>{z.target===r&&i.toggleHelp()});const P=e.querySelector("#axis-link-badge"),k=e.querySelector("#axis-toggle-en"),w=e.querySelector("#axis-style-att"),D=e.querySelector("#axis-style-stk"),O=e.querySelector("#axis-btn-level"),U=e.querySelector("#axis-flip-ud"),F=e.querySelector("#axis-flip-lr"),W=e.querySelector("#sel-pitch-src"),R=e.querySelector("#sel-roll-src"),B=e.querySelector("#sel-yaw-src"),G=e.querySelector("#btn-pitch-inv"),x=e.querySelector("#btn-roll-inv"),ae=e.querySelector("#btn-yaw-inv"),H=e.querySelector("#rng-max-tilt"),_=e.querySelector("#val-max-tilt"),oe=e.querySelector("#rng-deadzone"),Ne=e.querySelector("#val-deadzone"),be=e.querySelector("#meter-pitch"),Me=e.querySelector("#meter-roll"),Se=e.querySelector("#meter-yaw"),we=e.querySelector("#deg-pitch"),Re=e.querySelector("#deg-roll"),Ke=e.querySelector("#deg-yaw"),ee=z=>{k.textContent=z.enabled?"StickS3 接管: 开":"StickS3 接管: 关",k.classList.toggle("active",z.enabled),w.classList.toggle("active",z.controlStyle==="ATTITUDE"),D.classList.toggle("active",z.controlStyle==="STICK"),W.value=z.pitchSrc,R.value=z.rollSrc,B.value=z.yawSrc,G.textContent=z.pitchInvert?"反向 (-)":"正向 (+)",G.classList.toggle("inverted",z.pitchInvert),x.textContent=z.rollInvert?"反向 (-)":"正向 (+)",x.classList.toggle("inverted",z.rollInvert),ae.textContent=z.yawInvert?"反向 (-)":"正向 (+)",ae.classList.toggle("inverted",z.yawInvert),H.value=String(z.maxTiltDeg),_.textContent=`${Math.round(z.maxTiltDeg)}°`,oe.value=String(z.deadzoneDeg),Ne.textContent=`${z.deadzoneDeg.toFixed(1)}°`};ee(i.getAxisBinding()),e.querySelector("#btn-axis-close").addEventListener("click",i.toggleAxisModal),c.addEventListener("click",z=>{z.target===c&&i.toggleAxisModal()}),k.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({enabled:!z.enabled}))});const He=z=>{ee(i.updateAxisBinding({controlStyle:z}))};w.addEventListener("click",()=>He("ATTITUDE")),D.addEventListener("click",()=>He("STICK")),O.addEventListener("click",i.recenterStick),e.querySelector("#axis-btn-hwcal").addEventListener("click",i.calibrateStickHardware),U.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({pitchInvert:!z.pitchInvert}))}),F.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({rollInvert:!z.rollInvert,yawInvert:!z.yawInvert}))}),e.querySelectorAll("[data-axis-preset]").forEach(z=>{z.addEventListener("click",()=>{ee(i.applyAxisPreset(z.dataset.axisPreset||""))})}),W.addEventListener("change",()=>{ee(i.updateAxisBinding({pitchSrc:W.value}))}),R.addEventListener("change",()=>{ee(i.updateAxisBinding({rollSrc:R.value}))}),B.addEventListener("change",()=>{ee(i.updateAxisBinding({yawSrc:B.value}))}),G.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({pitchInvert:!z.pitchInvert}))}),x.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({rollInvert:!z.rollInvert}))}),ae.addEventListener("click",()=>{const z=i.getAxisBinding();ee(i.updateAxisBinding({yawInvert:!z.yawInvert}))}),H.addEventListener("input",()=>{ee(i.updateAxisBinding({maxTiltDeg:Number(H.value)}))}),oe.addEventListener("input",()=>{ee(i.updateAxisBinding({deadzoneDeg:Number(oe.value)}))});const We=e.querySelector("#w-pullup"),ve=e.querySelector("#w-msl"),Ae=e.querySelector("#w-rwr"),le=e.querySelector("#w-stall"),Ce=e.querySelector("#w-overg"),Ie=e.querySelector("#w-shld"),ke=e.querySelector("#w-bingo"),xe=e.querySelector("#w-ab"),Ve=e.querySelector("#radio-toast"),Z=e.querySelector("#radio-speaker"),ht=e.querySelector("#radio-text"),J=e.querySelector("#left-state"),_e=e.querySelector("#bar-shield"),it=e.querySelector("#bar-hull"),zt=e.querySelector("#val-shield"),Pt=e.querySelector("#val-hull"),ft=e.querySelector("#val-boost"),pt=e.querySelector("#val-thr"),ge=e.querySelector("#bar-boost"),V=e.querySelector("#thr-rail"),fe=e.querySelector("#bar-thr"),Ee=e.querySelector("#knob-thr");let Le=!1;const Ze=z=>{const X=V.getBoundingClientRect(),N=1-(z-X.top)/X.height;i.setThrottle(Math.max(0,Math.min(1,N)))};V.addEventListener("pointerdown",z=>{Le=!0,V.setPointerCapture(z.pointerId),Ze(z.clientY)}),V.addEventListener("pointermove",z=>{Le&&Ze(z.clientY)}),V.addEventListener("pointerup",()=>{Le=!1});const Oe=e.querySelector("#chip-ap"),at=e.querySelector("#chip-cpld"),ut=e.querySelector("#chip-brk"),gt=e.querySelector("#chip-gear");Oe.addEventListener("click",i.cycleAutopilot),at.addEventListener("click",i.toggleMouseFlight),ut.addEventListener("click",i.toggleAirbrake),gt.addEventListener("click",i.toggleGear);const es=e.querySelector("#diegetic-radar-screen"),wt=e.querySelector("#scr-mode-tag"),Rt=e.querySelector("#scr-lock-txt"),vt=e.querySelector("#scr-dist-txt"),pe=e.querySelector("#btn-disc-mode"),Fe=e.querySelector("#btn-rng");pe.addEventListener("click",()=>{const z=["RADAR","HSI","RWR"],X=pe.dataset.page||"RADAR";i.setLeftMfdPage(z[(z.indexOf(X)+1)%z.length])}),Fe.addEventListener("click",()=>i.stepRadarRange(1));const ze=e.querySelector("#right-state"),Ye=Array.from(e.querySelectorAll("[data-wpn]"));Ye.forEach(z=>z.addEventListener("click",()=>i.selectWeapon(z.dataset.wpn)));const Bs=e.querySelector("#cnt-gun"),Us=e.querySelector("#cnt-9x"),Gs=e.querySelector("#cnt-120d"),$s=e.querySelector("#cnt-gbu"),Hs=e.querySelector("#bar-wpn-gun"),Ws=e.querySelector("#bar-wpn-9x"),xs=e.querySelector("#bar-wpn-120d"),Vs=e.querySelector("#bar-wpn-gbu"),ts=e.querySelector("#dev-emp"),ss=e.querySelector("#dev-shld"),is=e.querySelector("#dev-ovrd"),It=e.querySelector("#btn-fire");ts.addEventListener("click",i.triggerEmp),ss.addEventListener("click",i.triggerShieldSurge),is.addEventListener("click",i.triggerOverdrive);let mt=0;It.addEventListener("pointerdown",()=>{i.firePrimary(),i.setGunTrigger(!0);const z=performance.now();mt>0&&z-mt<=360?(mt=0,i.toggleCruiseBoost()):mt=z}),window.addEventListener("pointerup",()=>i.setGunTrigger(!1));const Ys=e.querySelector("#val-emp"),qs=e.querySelector("#val-shld"),Xs=e.querySelector("#val-ovrd"),Ks=e.querySelector("#val-rail"),_s=e.querySelector("#bar-dev-emp"),Zs=e.querySelector("#bar-dev-shld"),Js=e.querySelector("#bar-dev-ovrd"),Qs=e.querySelector("#bar-rail"),js=e.querySelector("#mv-fuel"),ei=e.querySelector("#mv-cap"),ti=e.querySelector("#chip-lock"),si=e.querySelector("#dev-decoy"),ii=e.querySelector("#val-decoy"),Et=e.querySelector("#chip-arm");ti.addEventListener("click",i.cycleTarget),si.addEventListener("click",i.dispenseCM),Et.addEventListener("click",i.toggleMasterArm);const Dt=(z,X)=>{const N=Math.min(50,Math.abs(X)*50);z.style.width=`${N.toFixed(1)}%`,z.style.left=X>=0?"50%":`${(50-N).toFixed(1)}%`};return{glCanvas:t,mainCanvas:s,leftMfdCanvas:o,update:(z,X)=>{const{aircraft:N,avionics:I,stores:se}=z,ie=I.abilities,Be=I.lampTestTimer>0;if(a.style.setProperty("--sway-x",`${(-N.stickRoll*8).toFixed(2)}px`),a.style.setProperty("--sway-y",`${(-N.stickPitch*5).toFixed(2)}px`),X){const ne=X.link!=="offline"||X.hz>0,rs=X.link==="wifi"?"WIFI":X.link==="usb"?"USB":"SIM",ni=X.battery!==null?` ${X.battery}%`:"";h.textContent=ne?`STICK: ${rs} ${X.hz}Hz${ni}`:"STICK: SIM",h.classList.toggle("online",ne),d.classList.toggle("online",ne);const ri=performance.now()-X.lastBtnPulseMs<180;if(It.classList.toggle("btna-flash",ri),I.showAxisModal){P.textContent=ne?`已连接 (${rs} · ${X.hz}Hz)`:"未检测到 StickS3（支持键鼠直飞）",P.classList.toggle("online",ne),Dt(be,X.norm.pitch),Dt(Me,X.norm.roll),Dt(Se,X.norm.yaw);const Ft=ls=>`${ls>=0?"+":""}${ls.toFixed(1)}°`;we.textContent=Ft(X.mappedDeg.pitch),Re.textContent=Ft(X.mappedDeg.roll),Ke.textContent=Ft(X.mappedDeg.yaw)}}It.classList.toggle("boost-locked",I.cruiseLock==="BOOST"),p.classList.toggle("active",I.showAxisModal);const ai=z.contacts.filter(ne=>ne.alive&&ne.iff!=="FRIENDLY").length;n.textContent=`W0${I.waveNumber} · ${ai} TGT · ${I.killCount} KILL`,m.textContent=String(I.score).padStart(6,"0").replace(/(\d{3})(\d{3})/,"$1,$2"),g.textContent=Ps(I.missionTime),v.textContent=Ha[I.opticsMode],v.dataset.opt=I.opticsMode,b.textContent=xa[I.hudColor],A.textContent=I.units,y.classList.toggle("active",I.hudOnlyMode),S.textContent=I.audioEnabled?"SFX ON":"SFX",S.classList.toggle("active",I.audioEnabled),We.classList.toggle("lit",Be||N.pullUp),ve.classList.toggle("lit",Be||I.missileWarning),Ae.classList.toggle("lit",Be||I.rwrSpike),le.classList.toggle("lit",Be||N.stall),Ce.classList.toggle("lit",Be||N.overG),Ie.classList.toggle("lit",Be||N.shield<35),ke.classList.toggle("lit",Be||N.bingoFuel),xe.classList.toggle("lit",Be||N.afterburner),a.classList.toggle("collapsed",I.hudOnlyMode),l.classList.toggle("visible",I.hudOnlyMode),r.classList.toggle("open",I.showHelp),r.setAttribute("aria-hidden",String(!I.showHelp)),c.classList.toggle("open",I.showAxisModal),c.setAttribute("aria-hidden",String(!I.showAxisModal)),I.radio?(Ve.classList.add("visible"),Ve.dataset.tone=I.radio.tone,Z.textContent=I.radio.speaker,ht.textContent=I.radio.text):Ve.classList.remove("visible"),N.pullUp?(J.textContent="PULL UP!",J.className="sc-state-txt alert"):N.stall?(J.textContent="STALL WARN",J.className="sc-state-txt alert"):N.shield<35?(J.textContent="SHIELD LOW",J.className="sc-state-txt alert"):N.inCavern?(J.textContent="CAVERN RUN",J.className="sc-state-txt warn"):I.cruiseLock==="BOOST"?(J.textContent="BOOST LOCK",J.className="sc-state-txt warn"):N.afterburner?(J.textContent=ie.overdriveActive>0?"OVERDRIVE":"MAX BOOST",J.className="sc-state-txt warn"):I.cruiseLock==="CRUISE"?(J.textContent="CRUISE LOCK",J.className="sc-state-txt"):(J.textContent="NOMINAL",J.className="sc-state-txt"),_e.style.width=`${N.shield}%`,it.style.width=`${Math.round((N.armor+N.hull)*.5)}%`,zt.textContent=`${Math.round(N.shield)}`,Pt.textContent=`${Math.round((N.armor+N.hull)*.5)}`,ft.textContent=`${Math.round(N.boostEnergy)}`,ge.style.height=`${N.boostEnergy}%`,ge.classList.toggle("low",N.boostEnergy<26);const Nt=Math.round(N.throttle*100);fe.style.height=`${Nt}%`,fe.classList.toggle("ab",N.afterburner),Ee.style.bottom=`calc(${Nt}% - 1px)`,pt.textContent=N.afterburner?"AB":`${Nt}%`,pt.classList.toggle("ab",N.afterburner),Oe.textContent=Wa[I.autopilot],Oe.classList.toggle("active",I.autopilot!=="MANUAL"),at.classList.toggle("active",I.mouseFlight),ut.classList.toggle("active-warn",N.airbrake),gt.classList.toggle("active",N.gearDown),es.classList.toggle("alert",I.missileWarning),wt.textContent=I.leftMfdPage==="RADAR"?"TAC // RADAR":I.leftMfdPage==="HSI"?"HSI // NAV MAP":"ALR-94 // RWR",pe.textContent=I.leftMfdPage==="RADAR"?"MAP":I.leftMfdPage,pe.dataset.page=I.leftMfdPage,Fe.textContent=`${I.radarRangeNm}NM`;const yt=z.contacts.find(ne=>ne.id===I.lockedTargetId&&ne.alive);if(yt){const ne=(Math.hypot(yt.pos.x-N.pos.x,yt.pos.z-N.pos.z)*539957e-9).toFixed(1);Rt.textContent=`LOCK // ${yt.callsign}`,vt.textContent=`${ne} NM`}else Rt.textContent="SCANNING...",vt.textContent=`${I.radarRangeNm} NM`;I.missileWarning?(ze.textContent="MSL INBOUND!",ze.className="sc-state-txt alert"):I.rwrSpike?(ze.textContent="RWR SPIKE",ze.className="sc-state-txt warn"):(ze.textContent=I.masterArm?"WEAPONS HOT":"SAFE",ze.className="sc-state-txt"),Bs.textContent=String(se.gunRounds),Us.textContent=`${se.aim9x}/${se.maxAim9x}`,Gs.textContent=`${se.aim120d}/${se.maxAim120d}`,$s.textContent=`${se.gbu38}/${se.maxGbu38}`,Hs.style.width=`${se.gunRounds/se.maxGunRounds*100}%`,Ws.style.width=`${se.aim9x/se.maxAim9x*100}%`,xs.style.width=`${se.aim120d/se.maxAim120d*100}%`,Vs.style.width=`${se.gbu38/se.maxGbu38*100}%`,Ye.forEach(ne=>ne.classList.toggle("active",ne.dataset.wpn===I.selectedWeapon));const as=ie.empCooldown<=0;Ys.textContent=as?"RDY":`${ie.empCooldown.toFixed(0)}S`,_s.style.width=`${(1-ie.empCooldown/ie.empMax)*100}%`,ts.classList.toggle("active",as);const os=ie.shieldCooldown<=0;qs.textContent=os?"RDY":`${ie.shieldCooldown.toFixed(0)}S`,Zs.style.width=`${(1-ie.shieldCooldown/ie.shieldMax)*100}%`,ss.classList.toggle("active",os);const ns=ie.overdriveCooldown<=0;Xs.textContent=ie.overdriveActive>0?`${ie.overdriveActive.toFixed(1)}S`:ns?"RDY":`${ie.overdriveCooldown.toFixed(0)}S`,Js.style.width=ie.overdriveActive>0?`${ie.overdriveActive/6.5*100}%`:`${(1-ie.overdriveCooldown/ie.overdriveMax)*100}%`,is.classList.toggle("active",ns||ie.overdriveActive>0);const Ot=Math.min(se.railCooldowns[0],se.railCooldowns[1]),oi=Math.max(0,Math.min(1,1-Ot/1.9));Ks.textContent=Ot<=0?"RDY":`${Ot.toFixed(1)}S`,Qs.style.width=`${oi*100}%`,js.style.height=`${N.fuelLbs/N.maxFuelLbs*100}%`,ei.style.height=`${N.capacitor}%`,ii.textContent=String(se.flares),Et.textContent=I.masterArm?"ARM":"SAFE",Et.classList.toggle("armed",I.masterArm)}}}const Ya=document.getElementById("app");let T=zs();const E=new Da,Q=new Set;let jt=!1,Es=0,ct=0,dt=0,st=!1,Ds=0,Ns=0,Os=[];const qe=new $a({onFire(){q.firePrimary(),T.avionics.selectedWeapon==="GUN"&&(Es=performance.now()+280)},onToggleBoost(){q.toggleCruiseBoost()},onCalibrated(){E.playLockChirp(),re(T,"STICKS3","6DoF 姿态零点已同步校平","INFO",2.4)}}),At=[10,20,40,80],Wt=["TWS","RWS","STT","STBY"],xt=["CYAN","GREEN","AMBER"],Vt=["PATROL","ALT_HOLD","MANUAL"],Yt=["DUSK","DAY","NVG","FLIR"],q={setMasterMode(e){E.playClick(),T.avionics.masterMode=e,e==="AG"?T.avionics.selectedWeapon="GBU-38":e==="AA"&&T.avionics.selectedWeapon==="GBU-38"&&(T.avionics.selectedWeapon="AIM-120D"),K(T,"INFO",`MASTER MODE -> ${e}`)},toggleMasterArm(){E.playClick(),T.avionics.masterArm=!T.avionics.masterArm,K(T,T.avionics.masterArm?"WARN":"INFO",T.avionics.masterArm?"MASTER ARM: LIVE":"MASTER ARM: SAFE")},selectWeapon(e){E.playClick(),T.avionics.selectedWeapon=e,e==="GBU-38"?T.avionics.masterMode="AG":T.avionics.masterMode!=="AA"&&(T.avionics.masterMode="AA"),K(T,"INFO",`STORES SELECTED: ${e}`)},setOptics(e){E.playClick(),T.avionics.opticsMode=e,K(T,"INFO",`EOTS / OPTICS -> ${e}`)},cycleHudColor(){E.playClick();const e=xt.indexOf(T.avionics.hudColor);T.avionics.hudColor=xt[(e+1)%xt.length]},toggleUnits(){E.playClick(),T.avionics.units=T.avionics.units==="IMP"?"MET":"IMP"},cycleAutopilot(){E.playClick();const e=Vt.indexOf(T.avionics.autopilot);T.avionics.autopilot=Vt[(e+1)%Vt.length],T.avionics.autopilot!=="MANUAL"&&qe.yieldToAutopilot(),K(T,"INFO",`AUTOPILOT -> ${T.avionics.autopilot}`)},toggleMouseFlight(){E.playClick(),T.avionics.mouseFlight=!T.avionics.mouseFlight,T.avionics.mouseFlight?T.avionics.autopilot="MANUAL":(ct=0,dt=0)},toggleHudOnly(){E.playClick(),T.avionics.hudOnlyMode=!T.avionics.hudOnlyMode},toggleGear(){E.playClick(),T.aircraft.gearDown=!T.aircraft.gearDown},toggleAirbrake(){E.playClick(),T.aircraft.airbrake=!T.aircraft.airbrake},firePrimary(){Ai(T)&&E.playMissileLaunch()},setGunTrigger(e){jt=e},toggleCruiseBoost(){T.avionics.cruiseLock!=="BOOST"?(T.avionics.cruiseLock="BOOST",T.aircraft.throttle=1,E.playSonicBoom(),K(T,"WARN","STICKS3 BOOST LOCK -> 100% MAX AFTERBURNER"),re(T,"PROPULSION","恒定高速加力已锁定（100% AB）· 再次双击中心蓝键恢复恒定巡航","INFO",3.2)):(T.avionics.cruiseLock="CRUISE",T.aircraft.throttle=.72,E.playClick(),K(T,"INFO","STICKS3 CRUISE LOCK -> 72% CONSTANT CRUISE"),re(T,"PROPULSION","已切回恒定巡航速度（72% 推力）· 再次双击开启加力","INFO",2.8))},dispenseCM(){Ci(T)&&E.playFlarePop()},triggerEmp(){ki(T)&&E.playSonicBoom()},triggerShieldSurge(){Li(T)&&E.playLockChirp()},triggerOverdrive(){zi(T)&&E.playMissileLaunch()},triggerLampTest(){E.playLockChirp(),T.avionics.lampTestTimer=2.6,re(T,"VALKYRIE AI","座舱全告警自检 BIT TEST 执行中 · 各子系统正常","INFO",3)},cycleTarget(){Mi(T)?E.playLockChirp():E.playClick()},cycleWaypoint(){E.playClick(),T.avionics.activeWaypoint=(T.avionics.activeWaypoint+1)%T.waypoints.length},setLeftMfdPage(e){E.playClick(),T.avionics.leftMfdPage=e},stepRadarRange(e){E.playClick();const t=(At.indexOf(T.avionics.radarRangeNm)+e+At.length)%At.length;T.avionics.radarRangeNm=At[t]},cycleRadarMode(){E.playClick();const e=Wt.indexOf(T.avionics.radarMode);T.avionics.radarMode=Wt[(e+1)%Wt.length]},setThrottle(e){T.avionics.cruiseLock="OFF",T.aircraft.throttle=M(e,0,1)},toggleAudio(){T.avionics.audioEnabled=E.toggle()},rearmStores(){E.playLockChirp(),T.stores=Ls(),T.aircraft.fuelLbs=T.aircraft.maxFuelLbs,T.aircraft.shield=100,T.aircraft.armor=100,T.aircraft.hull=100,T.aircraft.boostEnergy=100,re(T,"VALKYRIE AI","弹药、燃油与能量护盾已全部补给至 100%","INFO",3.4)},resetMission(){const e=T.avionics.audioEnabled,i=T.avionics.opticsMode,t=T.avionics.hudColor,s=T.avionics.units;T=zs(),T.avionics.audioEnabled=e,T.avionics.opticsMode=i,T.avionics.hudColor=t,T.avionics.units=s,E.playLockChirp()},toggleHelp(){E.playClick(),T.avionics.showHelp=!T.avionics.showHelp,T.avionics.showHelp&&(T.avionics.showAxisModal=!1)},toggleAxisModal(){E.playClick(),T.avionics.showAxisModal=!T.avionics.showAxisModal,T.avionics.showAxisModal&&(T.avionics.showHelp=!1)},recenterStick(){qe.recenter(!0),E.playLockChirp(),re(T,"STICKS3","已锁零当前陀螺仪零偏并将握姿校平为水平零点","INFO",2.8)},calibrateStickHardware(){E.playClick(),fetch("/api/device/cmd",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cmd:"CALIBRATE"})}).catch(()=>{}),re(T,"STICKS3","已触发硬件 0.6s 静止校准，请保持 StickS3 静止片刻","INFO",3)},getAxisBinding(){return qe.getBinding()},updateAxisBinding(e){return E.playClick(),qe.updateBinding(e)},applyAxisPreset(e){return E.playLockChirp(),qe.applyPreset(e)},exitCockpit(){window.location.href="/cloud"}},de=Va(Ya,q);function Ss(e){const i=Math.min(window.devicePixelRatio||1,2),t=e.getBoundingClientRect(),s=Math.max(1,Math.round(t.width)),o=Math.max(1,Math.round(t.height));return(e.width!==Math.round(s*i)||e.height!==Math.round(o*i))&&(e.width=Math.round(s*i),e.height=Math.round(o*i)),e.getContext("2d").setTransform(i,0,0,i,0,0),{w:s,h:o}}de.leftMfdCanvas.addEventListener("click",e=>{const i=de.leftMfdCanvas.getBoundingClientRect(),t=(e.clientX-i.left)/Math.max(1,i.width)*de.leftMfdCanvas.clientWidth,s=(e.clientY-i.top)/Math.max(1,i.height)*de.leftMfdCanvas.clientHeight;let o=null,a=26;for(const l of Os){const r=Math.hypot(l.x-t,l.y-s);r<a&&(a=r,o=l.id)}if(o){T.avionics.lockedTargetId=o,T.avionics.lockAnim=0;const l=T.contacts.find(r=>r.id===o);l&&(E.playLockChirp(),K(T,"INFO",`SENSOR LOCK -> ${l.callsign} (${l.model})`))}});de.mainCanvas.addEventListener("pointerdown",e=>{e.button===0&&(st=!0,Ds=e.clientX,Ns=e.clientY,de.mainCanvas.setPointerCapture(e.pointerId))});de.mainCanvas.addEventListener("pointermove",e=>{if(st){const i=(e.clientX-Ds)/140,t=(e.clientY-Ns)/140;dt=M(i,-1,1),ct=M(t,-1,1)}else if(T.avionics.mouseFlight){const i=de.mainCanvas.getBoundingClientRect(),t=(e.clientX-i.left)/i.width*2-1,s=(e.clientY-i.top)/i.height*2-1;dt=Math.abs(t)<.06?0:M(t*1.15,-1,1),ct=Math.abs(s)<.06?0:M(s*1.15,-1,1)}});de.mainCanvas.addEventListener("pointerup",()=>{st&&(st=!1,T.avionics.mouseFlight||(ct=0,dt=0))});window.addEventListener("wheel",e=>{if(T.avionics.showHelp||T.avionics.showAxisModal)return;T.avionics.cruiseLock="OFF";const i=e.deltaY<0?.045:-.045;T.aircraft.throttle=M(T.aircraft.throttle+i,0,1)},{passive:!0});window.addEventListener("keydown",e=>{const i=e.code;if((i==="Space"||i==="Tab"||i==="ArrowUp"||i==="ArrowDown"||i==="ArrowLeft"||i==="ArrowRight")&&e.preventDefault(),!e.repeat)if(i==="Space")q.firePrimary();else if(i==="Tab")q.cycleTarget();else if(i==="Digit1")q.selectWeapon("GUN");else if(i==="Digit2")q.selectWeapon("AIM-9X");else if(i==="Digit3")q.selectWeapon("AIM-120D");else if(i==="Digit4")q.selectWeapon("GBU-38");else if(i==="KeyX")q.dispenseCM();else if(i==="KeyF")q.triggerEmp();else if(i==="KeyR")q.triggerShieldSurge();else if(i==="KeyT")q.triggerOverdrive();else if(i==="KeyB")q.toggleAirbrake();else if(i==="KeyG")q.toggleGear();else if(i==="KeyP")q.cycleAutopilot();else if(i==="KeyM")q.toggleMouseFlight();else if(i==="KeyH")q.toggleHudOnly();else if(i==="KeyK"||i==="KeyC")q.cycleHudColor();else if(i==="KeyU")q.toggleUnits();else if(i==="KeyV"){const t=Yt.indexOf(T.avionics.opticsMode);q.setOptics(Yt[(t+1)%Yt.length])}else i==="KeyI"?q.toggleAxisModal():i==="KeyL"?q.recenterStick():i==="Backspace"?q.toggleMasterArm():i==="Slash"||e.key==="?"?q.toggleHelp():i==="Escape"&&(T.avionics.showAxisModal?q.toggleAxisModal():T.avionics.showHelp&&q.toggleHelp());Q.add(i)});window.addEventListener("keyup",e=>{Q.delete(e.code)});window.addEventListener("blur",()=>{Q.clear(),jt=!1,st=!1});function qa(){let e=0,i=0,t=0,s=0;(Q.has("KeyS")||Q.has("ArrowDown"))&&(e+=1),(Q.has("KeyW")||Q.has("ArrowUp"))&&(e-=1),(Q.has("KeyD")||Q.has("ArrowRight"))&&(i+=1),(Q.has("KeyA")||Q.has("ArrowLeft"))&&(i-=1),Q.has("KeyE")&&(t+=1),Q.has("KeyQ")&&(t-=1),(Q.has("ShiftLeft")||Q.has("ShiftRight")||Q.has("Equal"))&&(s+=1),(Q.has("ControlLeft")||Q.has("ControlRight")||Q.has("Minus"))&&(s-=1),e===0&&i===0&&(st||T.avionics.mouseFlight)&&(e=ct,i=dt);const o=qe.sampleFlightInput(T.aircraft.pitch,T.aircraft.roll);return e===0&&i===0&&t===0&&o.active&&(e=o.pitch,i=o.roll,t=o.yaw,o.overrideAutopilot&&T.avionics.autopilot!=="MANUAL"&&(T.avionics.autopilot="MANUAL")),{pitch:M(e,-1,1),roll:M(i,-1,1),yaw:M(t,-1,1),throttleDelta:s,firing:jt||Q.has("Space")||performance.now()<Es}}const qt=new fa(de.glCanvas),Ts=de.mainCanvas.getContext("2d"),Xa=de.leftMfdCanvas.getContext("2d");let As=performance.now();function Fs(e){const i=Math.min(.05,Math.max(.001,(e-As)/1e3));As=e;const t=qa(),s=vi(T,t,i),o=Pi(T,t.firing,i);s.crossedMach1&&(E.playSonicBoom(),K(T,"INFO","MACH 1.00 EXCEEDED · SUPERSONIC CRUISE")),s.enteredTunnelName&&(E.playLockChirp(),K(T,"INFO",`PASSAGE ENTERED -> ${s.enteredTunnelName}`),re(T,"TERRAIN NAV",`穿行中：${s.enteredTunnelName} · 洞内防撞 LIDAR 导引已接管`,"INFO",3.4)),s.terrainCrashRecovered&&K(T,"ALERT","AUTO-GCAS RECOVERY · PULLING CLEAR"),o.gunFired&&E.playGunPulse(),o.splashCallsign&&E.playSplashConfirm(),E.update(T,i);const a=Ss(de.mainCanvas),l=Gi(a.w,a.h,T.avionics.hudOnlyMode),r=T.avionics.gunVibration>0?(Math.random()-.5)*T.avionics.gunVibration*3.5:0,c=T.avionics.gunVibration>0?(Math.random()-.5)*T.avionics.gunVibration*3.5:0;if(qt.available&&qt.render(T,l,r,c),Wi(Ts,T,l,qt.available,r,c),ua(Ts,T,l),!T.avionics.hudOnlyMode){const d=Ss(de.leftMfdCanvas);Os=wa(Xa,T,d.w,d.h)}de.update(T,qe.telemetry),requestAnimationFrame(Fs)}requestAnimationFrame(Fs);

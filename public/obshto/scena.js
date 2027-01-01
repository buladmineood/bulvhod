// Сцената на началната страница: един вход от знака на БулВход, който се разтваря, плаща, гласува, влиза в града и се събира в буквата.
// Зарежда се отделно от dvizhenie.js, след като текстът вече е на екрана.
import { BoxGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, EdgesGeometry, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Shape, SRGBColorSpace, Vector3, WebGLRenderer } from './three/three.js';

const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sm=(t)=>{t=cl(t);return t*t*(3-2*t)};

/** Прави платното в `myasto` и връща функцията, която рисува един кадър. `promeni` се вика, когато трябва нов кадър без превъртане. */
export function scena(myasto, promeni) {
  const R=new WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio,innerWidth<900?1.6:2));R.shadowMap.enabled=true;R.shadowMap.type=PCFSoftShadowMap;myasto.append(R.domElement);
  const S=new Scene,C=new PerspectiveCamera(30,1,.1,300);
  S.add(new HemisphereLight(0xffffff,0x35507c,2.1));
  const L=new DirectionalLight(0xffffff,2.3);L.position.set(5,9,11);L.castShadow=true;L.shadow.mapSize.set(2048,2048);Object.assign(L.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:40});L.shadow.bias=-.0006;L.shadow.normalBias=.03;S.add(L);
  const mat=c=>new MeshLambertMaterial({color:c});
  const bar=(w,h,d,r,q)=>{const s=new Shape,x=w,a=h/2;s.moveTo(r,-a);s.lineTo(x-q,-a);s.absarc(x-q,-a+q,q,-Math.PI/2,0);s.lineTo(x,a-q);s.absarc(x-q,a-q,q,0,Math.PI/2);s.lineTo(r,a);s.absarc(r,a-r,r,Math.PI/2,Math.PI);s.lineTo(0,-a+r);s.absarc(r,-a+r,r,Math.PI,Math.PI*1.5);
    const g=new ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,curveSegments:22});g.translate(0,0,-d/2);return g};
  const put=(g,m,cast=true)=>{const x=new Mesh(g,m);x.castShadow=x.receiveShadow=cast;S.add(x);return x};
  const gold=mat(0xe3b04b),white=mat(0xffffff),blue=mat(0x3a5c92),pale=mat(0xdce5f4),D=1.7;
  const line=put(bar(.9,5.6,D,.1,.1),gold);
  /* Етажите: същата форма като буквата в знака */
  const F=[['Ап. 9','Дължи 32,43 €','!',1,'За, 18,40 %'],['Ап. 8','Платено','v',1,'За, 17,10 %'],['Ап. 5','Платено','v',1,'За, 16,90 %'],['Ап. 3','Платено','v',0,'Без глас, 15,20 %'],['Магазин 1','Платено','v',-1,'Против, 14,60 %'],['Ап. 1','Платено','v',1,'За, 17,80 %']];
  const label=(a,b,ic,dark)=>{const c=document.createElement('canvas');c.width=1280;c.height=256;const x=c.getContext('2d'),m=new MeshBasicMaterial({transparent:true,depthWrite:false});
    const go=()=>{x.clearRect(0,0,1280,256);x.fillStyle=x.strokeStyle=dark?'#10294c':'#fff';x.textBaseline='middle';x.font='700 80px Onest,Arial';x.fillText(a,50,132);x.font='600 66px Onest,Arial';x.textAlign='right';x.fillText(b,1190,132);const w=x.measureText(b).width,X=1190-w-74;x.textAlign='left';x.lineWidth=13;x.lineCap=x.lineJoin='round';x.beginPath();
      if(ic==='v'){x.moveTo(X,132);x.lineTo(X+18,152);x.lineTo(X+50,106)}else if(ic==='x'){x.moveTo(X+4,108);x.lineTo(X+46,150);x.moveTo(X+46,108);x.lineTo(X+4,150)}else if(ic==='-'){x.moveTo(X+4,130);x.lineTo(X+46,130)}else{x.moveTo(X+26,98);x.lineTo(X+26,136);x.moveTo(X+26,158);x.lineTo(X+26,159)}x.stroke();if(m.map)m.map.needsUpdate=true;promeni()};
    go();m.map=new CanvasTexture(c);m.map.colorSpace=SRGBColorSpace;m.map.anisotropy=8;document.fonts.load('700 88px Onest','Ап€').then(()=>document.fonts.load('600 66px Onest','Ап€')).then(go).catch(()=>{});return m};
  const fl=F.map(([a,b,ic,v,vt],i)=>{const w=i%2?4.15:4.7,m=put(bar(w,.85,D,.08,i%2?.1:.42),i?blue:white),g=new PlaneGeometry(4.1,.82);
    const p=label(a,b,ic,!i),q=label(a,vt,v>0?'v':v<0?'x':'-',!i);for(const [k,z] of [[p,0],[q,.002]]){const o=new Mesh(g,k);o.position.set(2.05,0,D/2+.035+z);m.add(o)}return{m,p,q,v,i}});
  const d1=put(bar(2.9,2.625,D,.25,1.31),pale),d2=put(bar(3.2,2.625,D,.25,1.31),pale);
  /* Фондовете и монетите */
  const tank=(x,c)=>{const g=new Group,b=new BoxGeometry(1.75,1.9,1.5);const wall=new Mesh(b,new MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.13,depthWrite:false}));const ed=new LineSegments(new EdgesGeometry(b),new LineBasicMaterial({color:0xdce5f4,transparent:true}));const f=new Mesh(new BoxGeometry(1.62,1.8,1.37),mat(c));g.add(f,wall,ed);g.position.set(x,-4.6,0);S.add(g);return{g,f}};
  const A=tank(1.9,0xdce5f4),B=tank(4.2,0xe3b04b),N=44,coin=new InstancedMesh(new CylinderGeometry(.17,.17,.07,24).rotateX(Math.PI/2),gold,N);coin.castShadow=true;coin.frustumCulled=false;S.add(coin);
  const pipe=put(new BoxGeometry(4.75,.14,.3),gold);pipe.position.set(2.5,-3.25,0);
  /* Градът: други входове, подредени в квартали */
  const city=[];let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let x=-9;x<=9;x++)for(let z=-9;z<=5;z++){if(Math.abs(x)<2&&Math.abs(z)<2||x%4===0||z%5===0)continue;city.push([x*4.1+rnd()*.5,z*4.4+rnd()*.5,1.4+rnd()*5.4,rnd()])}
  const cb=new InstancedMesh(new BoxGeometry(2.3,1,2).translate(.35,.5,0),mat(0x42659e),city.length),cg=new InstancedMesh(new BoxGeometry(.42,1,2.04).translate(-1.05,.5,0),gold,city.length);cb.frustumCulled=cg.frustumCulled=false;S.add(cb,cg);
  const ground=new Mesh(new PlaneGeometry(260,260).rotateX(-Math.PI/2),new MeshLambertMaterial({color:0x1c3b69,transparent:true}));ground.position.y=-2.86;S.add(ground);S.fog=new Fog(0x10294c,40,98);
  const M=new Matrix4,q0=new Quaternion,V=new Vector3,W=new Vector3;
  /* Камерата за всяка сцена: завъртане, височина, разстояние, накъде гледа */
  const K=[[-.62,.3,16.5,2.2,0],[.46,.16,19.5,2.7,0],[-.5,.3,23,2.5,-1.6],[.34,.1,18,2.8,0],[-.72,.62,58,1,-1],[0,0,15.5,2.05,0]];
  let W_=0,H_=0,px=0,py=0;
  const size=()=>{const e=myasto;W_=e.clientWidth;H_=e.clientHeight;R.setSize(W_,H_,false);C.aspect=W_/H_;C.updateProjectionMatrix();promeni()};
  new ResizeObserver(size).observe(myasto);size();
  R.domElement.addEventListener('webglcontextrestored',promeni);
  /* P: мястото в разказа от 0 до 5, t: докъде е стигнала сцена i, mx и my: мишката, palno: пълно движение */
  return(P,t,i,mx,my,palno)=>{
    const a=Math.floor(P),b=Math.min(5,a+1),f=sm(P-a),k=K[a].map((v,n)=>mix(v,K[b][n],f)),w=n=>sm(1-Math.abs(P-n)*1.5);
    const ex=w(1),fu=w(2),vo=w(3),ci=w(4),lo=sm((P-4.35)/.5),it=n=>i===n?t:i>n?1:0;
    const gap=.95+ex*.42+vo*.16,yy=n=>(2.5-n)*gap;
    fl.forEach(({m,p,q,v},n)=>{const mine=n?0:ex*it(1),vt=vo*sm(it(3)*2.2-n*.2);
      m.position.set(1.25+mine*.9+vt*(v>0?.8:0),yy(n),mine*1.5-(v===0?vt*1.1:v<0?-vt*.7:0));m.scale.set(Math.max(.001,1-lo),1,1);m.visible=lo<.995;p.opacity=1-vt;q.opacity=vt});
    line.scale.set(mix(1,1.3/.9,lo),(5*gap+.85+ fu*.9)/5.6,1);line.position.set(mix(0,-.28,lo),-fu*.45,0);
    for(const[d,y]of[[d1,1.4875],[d2,-1.4875]]){d.visible=lo>.005;d.scale.set(Math.max(.001,lo),1,1);d.position.set(1.37,y,0)}
    const fi=it(2);A.g.visible=B.g.visible=pipe.visible=coin.visible=fu>.01;pipe.scale.x=Math.max(.001,fu);pipe.position.x=.45+2.375*fu;
    [[A,.42],[B,.9]].forEach(([x,top])=>{x.g.scale.setScalar(Math.max(.001,fu));const h=Math.max(.02,top*fi);x.f.scale.y=h;x.f.position.y=-.9+.9*h});
    for(let n=0;n<N;n++){const u=cl(fi*1.75-n/N*.75),y=yy(n%6),e=n%3?4.2:1.9,pts=[[5.1,y],[.45,y],[.45,-3.25],[e,-3.25],[e,-5]],z=u*4,j=Math.min(3,Math.floor(z)),l=z-j;
      V.set(mix(pts[j][0],pts[j+1][0],l),mix(pts[j][1],pts[j+1][1],l),j===3?0:1.06);W.setScalar(u>0&&u<1?fu:.001);coin.setMatrixAt(n,M.compose(V,q0,W))}coin.instanceMatrix.needsUpdate=true;
    cb.visible=cg.visible=ground.visible=ci>.01;ground.material.opacity=ci;
    if(ci>.01){city.forEach(([x,z,h,r],n)=>{const g=Math.max(.001,h*sm(ci*1.9-(Math.hypot(x,z)/48)*.9));V.set(x,-2.86,z);cb.setMatrixAt(n,M.compose(V,q0,W.set(1,g,1)));cg.setMatrixAt(n,M.compose(V,q0,W.set(1,g+.25,1)))});cb.instanceMatrix.needsUpdate=cg.instanceMatrix.needsUpdate=true}
    const turn=palno?1:.35,az=k[0]*turn+(palno?mx*.16*(1-lo*.3)+ci*(it(4)-.5)*.5:0),el=k[1]+(palno?my*.08:0),nar=W_<900,di=k[2]*(nar?mix(mix(1.95,1.2,cl((W_/H_-.45)/.8)),1,ci):1);
    C.position.set(k[3]+Math.sin(az)*Math.cos(el)*di,k[4]+Math.sin(el)*di,Math.cos(az)*Math.cos(el)*di);C.lookAt(k[3],k[4],0);
    nar?C.setViewOffset(W_,H_,0,H_*.185,W_,H_):C.setViewOffset(W_,H_,-W_*.21,0,W_,H_);
    R.render(S,C);
  };
}

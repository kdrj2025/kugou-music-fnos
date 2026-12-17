"use strict";
(()=>{
  function Ue(e){
    let t=Pe(e);
    if(t.length)return t.map(({
      time:c,text:o
    }
    )=>({
      time:c,text:o
    }
    ));
    let n=[],a=Number(String(e).match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1e3;
    for(let c of String(e||"").split(/\r?\n/)){
      let o=c.replace(/\[[^\]]*\]/g,"").trim();
      if(o)for(let d of c.matchAll(/\[(\d+):(\d{1,2}(?:\.\d+)?)\]/g)){
        let l=Number(d[2]);
        l<60&&n.push({
          time:Math.max(0,Number(d[1])*60+l+a),text:o
        }
        )
      }
      
    }
    return n.sort((c,o)=>c.time-o.time)
  }
  function Pe(e){
    let t=[],n=String(e||""),a=Number(n.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1e3,c=(o,d)=>Number(o)*60+Number(d);
    for(let o of n.split(/\r?\n/)){
      let d=o.match(/^\[(\d+),(\d+)\](.*)$/);
      if(d){
        let y=Math.max(0,Number(d[1])/1e3+a),P=Number(d[2])/1e3,M=[...d[3].matchAll(/<(\d+),(\d+),\d+>([^<]*)/g)].map(s=>({
          time:y+Number(s[1])/1e3,duration:Number(s[2])/1e3,text:s[3]
        }
        )).filter(s=>s.text);
        M.length&&t.push({
          time:y,end:y+P,text:M.map(s=>s.text).join(""),words:M
        }
        );
        continue
      }
      let l=o.match(/^\[(\d+):(\d{1,2}(?:\.\d+)?)\](.*)$/);
      if(!l||Number(l[2])>=60)continue;
      let i=[...l[3].matchAll(/<(\d+):(\d{1,2}(?:\.\d+)?)>([^<]*)/g)].filter(y=>Number(y[2])<60),w=i.map((y,P)=>({
        time:Math.max(0,c(y[1],y[2])+a),duration:Math.max(0,i[P+1]?c(i[P+1][1],i[P+1][2])-c(y[1],y[2]):.5),text:y[3]
      }
      )).filter(y=>y.text);
      w.length&&t.push({
        time:Math.max(0,c(l[1],l[2])+a),text:w.map(y=>y.text).join(""),words:w
      }
      )
    }
    return t.sort((o,d)=>o.time-d.time)
  }
  var zt=Object.freeze({
    enabled:!1,layout:"double",locked:!1,x:.5,y:.88,fontSize:28,opacity:0,karaoke:!0,activeColor:null,inactiveColor:null
  }
  ),Be=(e,t,n)=>Math.max(t,Math.min(n,e));
  function Ze(e,t=""){
    let n=Pe(t),a=Pe(e);
    return n.length?n:a.length?a:Ue(e)
  }
  function Qe(e,t,n=0){
    let a=e.findLastIndex(i=>i.time<=t),c=a>=0?e[a]:null,o=e[a+1]||null;
    if(!c)return{
      index:a,current:null,next:o,progress:0
    }
    ;
    let d=c.end??o?.time??(n>c.time?n:c.time+5),l=Be((t-c.time)/Math.max(.001,d-c.time),0,1);
    return{
      index:a,current:c,next:o,progress:l
    }
    
  }
  function $t(e,t){
    return Be((t-e.time)/Math.max(.001,e.duration),0,1)
  }
  function et(e){
    let t=typeof Intl.Segmenter=="function"?new Intl.Segmenter("zh",{
      granularity:"grapheme"
    }
    ):null;
    return(e.words||[{
      text:e.text
    }
    ]).flatMap(n=>{
      let a=t?[...t.segment(n.text)].map(c=>c.segment):[...n.text];
      return a.map((c,o)=>({
        text:c,word:e.words?n:null,index:o,count:a.length
      }
      ))
    }
    )
  }
  function tt(e,t,n){
    let a=e.word?$t(e.word,n):t.progress;
    return Be(a*e.count-e.index,0,1)
  }
  function ot({
    setIdle:e,isVisible:t=()=>!0,isBlocked:n=()=>!1,schedule:a=setTimeout,cancel:c=clearTimeout,delay:o=5e3,enabled:d=!0
  }
  ){
    let l=null,i=!1,w=!1;
    function y(){
      l!==null&&c(l),l=null
    }
    function P(s){
      i!==s&&(i=s,e(s))
    }
    function M(){
      y(),!w&&(P(!1),!(!d||!t())&&(l=a(()=>{
        l=null,d&&t()&&!n()&&P(!0)
      }
      ,o)))
    }
    return{
      wake:M,setEnabled(s){
        d=!!s,M()
      }
      ,suspend(){
        y(),P(!1)
      }
      ,dispose(){
        y(),w=!0,P(!1)
      }
      
    }
    
  }
  var Ft='input, textarea, select, button, a[href], [role="button"], [role="checkbox"], [role="slider"], [role="textbox"], [contenteditable]:not([contenteditable="false"])';
  function nt(e,{
    toggle:t,enabled:n=!0,blocked:a=!1
  }
  ){
    return!n||a||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.code!=="Space"&&e.key!==" "||e.target?.isContentEditable||e.target?.closest?.(Ft)?!1:(e.preventDefault(),e.repeat||t(),!0)
  }
  function Rt(e,t){
    return!Number.isFinite(e)||!Number.isFinite(t)||t<=0?0:Math.max(0,Math.min(1,e/t))
  }
  function at(e){
    let t=document.createElement("div");
    t.className="smooth-seek";
    let n=document.createElement("i"),a=document.createElement("i");
    n.className="seek-fill",a.className="seek-thumb",n.setAttribute("aria-hidden","true"),a.setAttribute("aria-hidden","true"),e.before(t),t.append(n,a,e);
    let c=-1;
    function o(d,l){
      let i=Rt(d,l);
      i!==c&&(c=i,n.style.transform=`scaleX(${i})`,a.style.transform=`translate3d(${i*100}%, 0, 0)`)
    }
    return e.addEventListener("input",()=>o(Number(e.value),Number(e.max))),{
      paint(d,l){
        e.max=Number.isFinite(l)?Math.max(0,l):0,e.value=Number.isFinite(d)?d:0,o(Number(e.value),Number(e.max))
      }
      
    }
    
  }
  function rt(){
    let e=Array(12).fill(0),t=0,n=0,a=0;
    return{
      sample(c,o=1/30){
        let d=Math.max(0,Math.min(.1,o)),l=Array.from({
          length:12
        }
        ,(y,P)=>Math.max(0,Math.min(1,c[P]||0))),i=Math.sqrt(l.slice(0,10).reduce((y,P)=>y+P*P,0)/10),w=l.reduce((y,P,M)=>y+Math.max(0,P-e[M]),0)/12;
        if(n*=Math.exp(-d/.11),a=Math.max(0,a-d),!a&&w>.012&&i>.08){
          let y=w/(.035+t*.06);
          n=Math.max(n,Math.min(1,y)),a=.12
        }
        return t+=(i-t)*(1-Math.exp(-d/.5)),e=l,i<.015&&n<.002&&(n=0),n
      }
      ,reset(){
        e.fill(0),t=n=a=0
      }
      
    }
    
  }
  var je=Object.freeze(Array.from({
    length:961
  }
  ,(e,t)=>{
    let n=t%31-15,a=Math.floor(t/31)-15,c=Math.hypot(n,a);
    return{
      col:n,row:a,radius:c,seed:Math.abs(Math.sin(n*127.1+a*311.7))
    }
    
  }
  ).filter(({
    radius:e
  }
  )=>e<=15).map((e,t)=>({
    ...e,index:t
  }
  ))),le=e=>Math.max(0,Math.min(1,Number(e)||0));
  function lt(){
    let e=je.map(()=>({
      height:0,velocity:0,impact:0,delay:-1,launch:0
    }
    ));
    return{
      sample({
        bands:t=[],raw:n=[],sampleRate:a=48e3,strength:c=1,smoothing:o=.75,delta:d=1/30
      }
      ){
        let l=Math.max(0,Number(d)||0);
        if(!l)return e;
        let i=le(o),w=.3+le(c)*1.7,y=Math.min(3,l*60)||1,P=1-Math.pow(.45+i*.53,y),M=n&&n.length>=3,s=M||Array.isArray(t)&&t.length>0,L=(Number(a)||48e3)/(M?n.length*2:2048);
        for(let A of je){
          let p=e[A.index],N=0;
          if(M){
            let T=45*Math.pow(320,A.radius/15),h=Math.max(1,Math.min(n.length-2,Math.round(T/L))),q=(Number(n[h-1])+Number(n[h])+Number(n[h+1]))/765;
            N=Math.pow(le(q),1.7)*w
          }
          else{
            let T=Math.max(0,Math.min(47,Math.round(A.radius/15*47))),h=le(t[Math.max(0,T-1)]),q=le(t[T]),S=le(t[Math.min(47,T+1)]);
            N=Math.pow((h+q+S)/3,1.7)*w
          }
          let v=s?(.07+N*4.8)/4.8:0;
          p.height+=(v-p.height)*P,p.velocity=(v-p.height)/Math.max(l,1/60),p.impact=Math.max(0,Math.min(1,Math.abs(p.velocity)/12)),p.delay=-1,p.launch=v
        }
        return e
      }
      ,reset(){
        for(let t of e)Object.assign(t,{
          height:0,velocity:0,impact:0,delay:-1,launch:0
        }
        )
      }
      
    }
    
  }
  function Wt(e,t,n,a,c,o,d=1){
    e.fillStyle=o,e.globalAlpha=d,e.beginPath(),e.ellipse(t,n,a,c,0,0,Math.PI*2),e.fill()
  }
  function it(e,t,n,a=1){
    e.fillStyle=n,e.globalAlpha=a,e.beginPath(),t.forEach(([c,o],d)=>d?e.lineTo(c,o):e.moveTo(c,o)),e.lineTo(...t[0]),e.fill()
  }
  function Le(e,t,n,a=1,c=1){
    e.strokeStyle=n,e.lineWidth=a,e.globalAlpha=c,e.beginPath(),t.forEach(([o,d],l)=>l?e.lineTo(o,d):e.moveTo(o,d)),e.stroke()
  }
  function st({
    ctx:e,width:t,height:n,motion:a=[],view:c={
      
    }
    
  }
  ){
    let o=t<=850,d=t*.5,l=n*(o?.7:.64),i=Math.min(t/45,n/37)*Math.max(.5,Math.min(2.2,Number(c.zoom)||1)),w=Math.max(.3,Math.min(.8,Number(c.tilt)||.62)),y=Number.isFinite(c.angle)?c.angle:-.32,M=17.35*i,s=M*w,L=(T,h,q=0)=>{
      let S=Math.cos(y),u=Math.sin(y),k=T*S-h*u,j=T*u+h*S;
      return[d+k*i,l+j*i*w-q*i]
    }
    ,A=Math.sin(y),p=Math.cos(y),N=[...je].sort((T,h)=>T.col*A+T.row*p-(h.col*A+h.row*p));
    e.strokeStyle="#7e8a8d",e.lineWidth=Math.max(2,i*.14),e.globalAlpha=.72,e.beginPath(),e.ellipse(d,l,M-i*.35,s-i*.35,0,0,Math.PI*2),e.stroke(),e.strokeStyle="#b7c0bd",e.lineWidth=Math.max(1,i*.07),e.globalAlpha=.58,e.beginPath(),e.ellipse(d,l,M-i*.82,s-i*.82,0,0,Math.PI*2),e.stroke(),e.strokeStyle="#4d595d",e.lineWidth=Math.max(1,i*.07),e.globalAlpha=.68,e.beginPath(),e.ellipse(d,l,M+i*.8,s+i*.8,0,0,Math.PI*2),e.stroke(),e.strokeStyle="#9ca8a8",e.lineWidth=Math.max(1,i*.045),e.globalAlpha=.42,e.beginPath(),e.ellipse(d,l,M+i*1.55,s+i*1.55,0,0,Math.PI*2),e.stroke();
    for(let T=0;
    T<80;
    T++){
      let h=T/80*Math.PI*2,q=L(Math.cos(h)*15.7,Math.sin(h)*15.7),S=L(Math.cos(h)*16.15,Math.sin(h)*16.15);
      Le(e,[q,S],T%5?"#7e8a8d":"#c2cb87",Math.max(1,i*.1),T%5?.62:.88)
    }
    let v=.44;
    for(let T of N){
      let h=a[T.index]||{
        
      }
      ,q=Math.max(0,Math.min(3,Number(h.height)||0)),S=T.col,u=T.row,k=L(S-v,u-v),j=L(S+v,u-v),V=L(S+v,u+v),$=L(S-v,u+v),W=q*4.8,x=L(S-v,u-v,W),G=L(S+v,u-v,W),_=L(S+v,u+v,W),F=L(S-v,u+v,W),I=T.seed,K=I>.985?[205,176,65]:I>.95?[186,112,78]:I>.82?[76,88,91]:[139+I*34,148+I*34,149+I*32],Y=`rgb(${K[0]+q*36},${K[1]+q*36},${K[2]+q*32})`;
      [{
        points:[x,G,j,k],depth:-p
      }
      ,{
        points:[G,_,V,j],depth:A
      }
      ,{
        points:[_,F,$,V],depth:p
      }
      ,{
        points:[F,x,k,$],depth:-A
      }
      ].sort((z,U)=>z.depth-U.depth).forEach(({
        points:z
      }
      )=>it(e,z,Y,1)),it(e,[x,G,_,F],Y,1),Le(e,[x,G,_,F,x],"#687477",Math.max(.35,i*.018),.38),Le(e,[x,G],"#e6ece3",Math.max(.35,i*.014),.22);
      let D=L(S,u,W+.04);
      Wt(e,D[0],D[1],i*.105,i*.065,"#394548",.86),h.impact>.08&&Le(e,[x,F],"#d4bf6d",Math.max(1,i*.06),h.impact*.75)
    }
    e.globalAlpha=1
  }
  function Ht(e,t,n){
    let a=e.slice(0,8).reduce((c,o)=>c+o,0)/8*t;
    return Array.from({
      length:64
    }
    ,(c,o)=>{
      let d=o%8,l=Math.floor(o/8),i=(e[(d*3+l*5)%48]||0)*t,w=Math.max(Math.abs(d-3.5),Math.abs(l-3.5))/3.5,y=(a*.065+i*.035)*w*n;
      return{
        col:d,row:l,x:Math.sign(d-3.5)*y,y:Math.sign(l-3.5)*y,gap:1+i*3
      }
      
    }
    )
  }
  function te(e,t,n,a){
    e.fillStyle=n,e.globalAlpha=a,e.beginPath(),t.forEach(([c,o],d)=>d?e.lineTo(c,o):e.moveTo(c,o)),e.lineTo(...t[0]),e.fill()
  }
  function Ve(e,t,n,a,c,o){
    let d=a*.28;
    te(e,[[t,n],[t+a,n],[t+a,n+a],[t,n+a]],c,o),te(e,[[t,n],[t+d,n-d],[t+a+d,n-d],[t+a,n]],"#d8faff",o*.8),te(e,[[t+a,n],[t+a+d,n-d],[t+a+d,n+a-d],[t+a,n+a]],"#5648c2",o*.85)
  }
  function ct({
    ctx:e,width:t,height:n,centerX:a,centerY:c,radius:o,bands:d,strength:l,accent:i,secondary:w,phase:y=0
  }
  ){
    let P=d.slice(0,8).reduce((u,k)=>u+k,0)/8*l,M=n*.64,s=n-(t<=850?170:142),L=t*.54;
    e.strokeStyle=w,e.lineWidth=1;
    for(let u=-9;
    u<=9;
    u++)e.globalAlpha=.045+P*.09,e.beginPath(),e.moveTo(L+u*12,M),e.lineTo(L+u*t/12,s),e.stroke();
    for(let u=0;
    u<9;
    u++){
      let k=(u/9+y*.12)%1,j=M+k*k*(s-M);
      e.globalAlpha=.03+k*.08+P*.06,e.beginPath(),e.moveTo(0,j),e.lineTo(t,j),e.stroke()
    }
    let A=t*.54,p=n*.43;
    for(let u=0;
    u<92;
    u++){
      let k=Math.min(1,(d[u%48]||0)*l*.6+P*.8),j=(u*.618034+y*(.25+u%3*.035))%1,V=u*2.399963+y*.04,$=.12+j*j,W=A+Math.cos(V)*t*.68*$,x=p+Math.sin(V)*n*.65*$;
      if(x>s-35)continue;
      let G=W>t*.43&&W<t*.94&&x>n*.2&&x<n*.72?.12:1,_=(.035+k*.9)*(.25+j*.75)*G,F=3+j*j*(14+k*65);
      e.strokeStyle=u%3?i:w,e.globalAlpha=_*.25,e.lineWidth=1,e.beginPath(),e.moveTo(W,x),e.lineTo(A+(W-A)*(.85-k*.1),p+(x-p)*(.85-k*.1)),e.stroke(),Ve(e,W,x,F,u%3?i:w,_)
    }
    let N=t<=850?8:11,v=6,T=Math.min(72,Math.floor((t-48)/(N+v))),h=(t-T*(N+v))/2,q=Math.max(3,Math.min(7,Math.floor(n*.08/(N+v))));
    for(let u=0;
    u<T;
    u++){
      let k=(d[Math.floor(u/T*48)]||0)*l,j=Math.round(k*q);
      for(let V=0;
      V<q;
      V++)Ve(e,h+u*(N+v),s-V*(N+v),N,V>=q/2?w:i,V<j?.25+k*.65:.025)
    }
    e.strokeStyle=i,e.lineWidth=1,e.globalAlpha=P*.5;
    let S=o+P*55;
    e.beginPath(),e.moveTo(a-S,c-S),e.lineTo(a+S,c-S),e.lineTo(a+S,c+S),e.lineTo(a-S,c+S),e.lineTo(a-S,c-S),e.stroke(),e.globalAlpha=1
  }
  function ut({
    ctx:e,width:t,height:n,bands:a,strength:c,phase:o=0,accent:d,secondary:l,beat:i=0
  }
  ){
    let w=a.slice(0,8).reduce((M,s)=>M+s,0)/8*c,y=26,P=14;
    for(let M=0;
    M<P;
    M++){
      let s=(M+1)/P,L=.13+s*s*.87,A=t/y*L*.76,p=A*.35,N=n*.35+s*s*n*.49;
      for(let v=0;
      v<y;
      v++){
        let T=(a[Math.floor(v/y*47)]||0)*c,h=Math.min(1,T*.65+w*.6),q=.3+.7*Math.pow(Math.sin(v*.38-M*.5+o*2.4),2),S=(h*.11+i*q*.27)*n*(.3+s*.7),u=t/2+(v-y/2)*t/y*L*1.2,k=N-S,j=u>t*.43&&u<t*.94&&k>n*.2&&k<n*.66?.68:1,V=(.055+h*.5+i*.38)*(.3+s*.7)*j,$=(v+M)%8<4?d:l;
        te(e,[[u,k],[u+A,k],[u+A,k+S],[u,k+S]],$,V*.5),te(e,[[u+A,k],[u+A+p,k-p],[u+A+p,k+S-p],[u+A,k+S]],l,V*.7),te(e,[[u,k],[u+p,k-p],[u+A+p,k-p],[u+A,k]],$,V),e.strokeStyle="#c0faff",e.globalAlpha=V*.6,e.lineWidth=.7,e.beginPath(),e.moveTo(u,k),e.lineTo(u+p,k-p),e.lineTo(u+A+p,k-p),e.stroke()
      }
      
    }
    e.globalAlpha=1
  }
  function dt(e,t,n,a,c){
    if(e.clearRect(0,0,n,n),!t?.complete||!t.naturalWidth||!t.naturalHeight)return!1;
    let o=Math.min(t.naturalWidth,t.naturalHeight),d=(t.naturalWidth-o)/2,l=(t.naturalHeight-o)/2,i=n/8;
    for(let{
      col:w,row:y,x:P,y:M,gap:s
    }
    of Ht(a,c,n))e.drawImage(t,d+w*o/8,l+y*o/8,o/8,o/8,w*i+P+s/2,y*i+M+s/2,i-s,i-s);
    return!0
  }
  function Bt(e,t,n,a,c,o,d){
    let l=a*.38,i=n-c;
    te(e,[[t,i],[t+a,i],[t+a,n],[t,n]],o,d*.55),te(e,[[t+a,i],[t+a+l,i-l],[t+a+l,n-l],[t+a,n]],"#693d9c",d*.75),te(e,[[t,i],[t+l,i-l],[t+a+l,i-l],[t+a,i]],o,d)
  }
  function mt({
    ctx:e,template:t,width:n,height:a,bands:c,strength:o,phase:d=0,accent:l,secondary:i
  }
  ){
    let w=c.slice(0,8).reduce((M,s)=>M+s,0)/8*o,y=c.reduce((M,s)=>M+s,0)/48*o,P=(M,s)=>M>n*.43&&M<n*.94&&s>a*.2&&s<a*.67?.23:1;
    if(t==="pixelcity"){
      let M=[];
      for(let s=0;
      s<3;
      s++)for(let L=0;
      L<64;
      L++){
        let A=L/64*Math.PI*2+d*.14+s*.1,p=n*(.19+s*.105),N=Math.min(1,(c[L%48]||0)*o*.6+w*.65),v=n*.54+Math.cos(A)*p,T=a*.66+Math.sin(A)*p*.27,h=n/95*(1+s*.18);
        M.push({
          x:v,y:T,size:h,value:N,elevation:N*a*(.16+s*.025),ring:s
        }
        )
      }
      M.sort((s,L)=>s.y-L.y);
      for(let s of M)Bt(e,s.x,s.y,s.size,s.elevation,s.ring%2?i:l,(.05+s.value*.8)*P(s.x,s.y-s.elevation))
    }
    else if(t==="pixelrain"){
      let M=n<=850?25:38,s=18,L=n/M,A=(a-140)/s;
      for(let p=0;
      p<M;
      p++){
        let N=Math.min(1,(c[Math.floor(p/M*47)]||0)*o+w*.3),v=(p*.618034+d*(.14+p%4*.03))%1;
        for(let T=0;
        T<s;
        T++){
          let h=(v-T/s+1)%1,q=p*L+L*.22,S=T*A+15,u=(.025+N*Math.pow(1-h,4)*.95)*P(q,S),k=L*(.35+N*.25);
          e.fillStyle=h<.1?"#d5ffe9":p%3?l:i,e.globalAlpha=u,e.fillRect(q,S,k,Math.min(k,A-5)),h<.12&&(e.globalAlpha=u*.2,e.fillRect(q,S+k+3,k,8+N*25))
        }
        
      }
      
    }
    else if(t==="pixelribbon"){
      let M=[];
      for(let s=0;
      s<3;
      s++)for(let L=0;
      L<110;
      L++){
        let A=L/109,p=A*Math.PI*4+d*.8+s*Math.PI*2/3,N=Math.min(1,(c[Math.floor(A*47)]||0)*o+w*.4),v=Math.cos(p),T=.65+(v+1)*.2,h=n*(A*1.2-.1),q=a*.47+Math.sin(p)*a*(.13+N*.12),S=(5+N*17)*T;
        M.push({
          x:h,y:q,size:S,z:v,color:s%2?i:l,alpha:(.04+N*.7)*T*P(h,q)
        }
        )
      }
      M.sort((s,L)=>s.z-L.z);
      for(let s of M)Ve(e,s.x,s.y,s.size,s.color,s.alpha);
      e.strokeStyle=l,e.globalAlpha=y*.15,e.lineWidth=1,e.beginPath(),e.moveTo(0,a*.47),e.lineTo(n,a*.47),e.stroke()
    }
    e.globalAlpha=1
  }
  var De=new Set(["orbit","neon","cinema","focus","nova","tunnel","gold","bounce","wave","party","pixel","pixelwave","pixelcity","pixelrain","pixelribbon","reactor"]);
  function ht({
    canvas:e,artwork:t,coverCanvas:n,requestSpectrum:a,lyricMotion:c=()=>{
      
    }
    
  }
  ){
    let o=e.getContext("2d"),d=n?.getContext("2d"),l=rt(),i=lt(),w={
      angle:-.32,tilt:.62,zoom:1
    }
    ,y=()=>{
      try{
        let C=JSON.parse(localStorage.getItem("dog-music-player-reactor-view")||"null");
        return{
          angle:Number.isFinite(Number(C?.angle))?Number(C.angle):w.angle,tilt:Number.isFinite(Number(C?.tilt))?Math.max(.3,Math.min(.8,Number(C.tilt))):w.tilt,zoom:Number.isFinite(Number(C?.zoom))?Math.max(.5,Math.min(2.2,Number(C.zoom))):w.zoom
        }
        
      }
      catch{
        return{
          ...w
        }
        
      }
      
    }
    ,P=()=>{
      try{
        localStorage.setItem("dog-music-player-reactor-view",JSON.stringify({
          angle:A,tilt:p,zoom:N
        }
        ))
      }
      catch{
        
      }
      
    }
    ,M=y(),s=0,L=.75,A=M.angle,p=M.tilt,N=M.zoom,v=null,T=650,h="",q=!1,S=0,u=.65,k=0,j=0,V=0,$=0,W=[],x=Array(48).fill(0),G=[],_=48e3,F=0,I=0,K=0,Y=0,D=140,z="#80f0dc",U="#8295ff";
    function Ye(){
      F=innerWidth,I=innerHeight;
      let C=Math.min(devicePixelRatio||1,1.5);
      e.width=Math.round(F*C),e.height=Math.round(I*C),o?.setTransform(C,0,0,C,0,0);
      let R=t.getBoundingClientRect();
      s=R.width,n&&h==="pixel"&&(n.width=Math.round(s*C),n.height=Math.round(s*C),d?.setTransform(C,0,0,C,0,0)),K=R.left+R.width/2,Y=R.top+R.height/2,D=R.width/2+22,e.style&&(e.style.cursor=h==="reactor"?v?"grabbing":"grab":"");
      let Z=getComputedStyle(document.body);
      z=Z.getPropertyValue("--accent").trim()||z,U=Z.getPropertyValue("--visual-secondary").trim()||U
    }
    function ie(C=0){
      if(!o||(o.clearRect(0,0,F,I),!De.has(h)))return;
      let R=0;
      x.forEach((f,g)=>{
        let b=W[g]||0;
        x[g]+=(b-f)*(b>f?.9:.38),R+=x[g]
      }
      ),R=R/x.length*u;
      let Z=q?l.sample(W,C||1/30):0;
      if(R>.004&&($+=C*(R*2+Z*2.5)),document.body.style.setProperty("--music-beat",Z.toFixed(3)),document.body.style.setProperty("--music-energy",R.toFixed(3)),c({
        template:h,bands:x,phase:$,strength:u,enabled:q
      }
      ),o.lineCap="round",h==="reactor"){
        let f=i.sample({
          bands:W,raw:G,sampleRate:_,strength:u,beat:Z,smoothing:L,delta:C
        }
        );
        st({
          ctx:o,width:F,height:I,motion:f,view:{
            angle:A,tilt:p,zoom:N
          }
          
        }
        )
      }
      else if(["pixelcity","pixelrain","pixelribbon"].includes(h))mt({
        ctx:o,template:h,width:F,height:I,bands:x,strength:u,phase:$,accent:z,secondary:U
      }
      );
      else if(h==="pixelwave")ut({
        ctx:o,width:F,height:I,bands:x,strength:u,phase:$,accent:z,secondary:U,beat:Z
      }
      );
      else if(h==="pixel"){
        ct({
          ctx:o,width:F,height:I,centerX:K,centerY:Y,radius:D,bands:x,strength:u,accent:z,secondary:U,phase:$
        }
        );
        let f=!!d&&dt(d,t.querySelector(".song-art"),s,x,u);
        t.classList?.toggle("pixel-ready",f&&q)
      }
      else if(h==="orbit"){
        let f=o.createLinearGradient(K-D,Y-D,K+D,Y+D);
        f.addColorStop(0,z),f.addColorStop(1,U),o.strokeStyle=f,o.lineWidth=2;
        for(let g=0;
        g<96;
        g++){
          let b=g/96*Math.PI*2-Math.PI/2,E=2+x[g%48]*64*u;
          o.globalAlpha=.3+x[g%48]*.7,o.beginPath(),o.moveTo(K+Math.cos(b)*D,Y+Math.sin(b)*D),o.lineTo(K+Math.cos(b)*(D+E),Y+Math.sin(b)*(D+E)),o.stroke()
        }
        for(let g=0;
        g<3;
        g++)o.globalAlpha=.16-g*.035,o.lineWidth=1,o.beginPath(),o.ellipse(K,Y,D+55+g*17,D*.72+g*28,$*.08+g*.5,0,Math.PI*2),o.stroke()
      }
      else if(h==="neon"){
        let f=o.createLinearGradient(0,I,F,I*.5);
        f.addColorStop(0,z),f.addColorStop(.5,U),f.addColorStop(1,"#fa77c6"),o.fillStyle=f;
        let g=F/64,b=I-20;
        for(let E=0;
        E<64;
        E++){
          let H=x[Math.floor(E/64*48)],B=3+H*Math.min(I*.35,260)*u;
          o.globalAlpha=.18+H*.48,o.fillRect(E*g,b-B,Math.max(2,g-5),B)
        }
        
      }
      else if(h==="nova"){
        let f=Math.max(F,I)*.8,g=o.createLinearGradient(K-D,0,K+D,I);
        g.addColorStop(0,z),g.addColorStop(.55,U),g.addColorStop(1,"#fa82b5"),o.strokeStyle=g;
        for(let b=0;
        b<112;
        b++){
          let E=b*Math.PI*2/112+$*.035,H=($*.19+b*.618034)%1,B=D+12+H*H*f,J=x[b%48]*u,ee=8+J*110+R*35;
          o.globalAlpha=(1-H)*(.12+J*.8),o.lineWidth=1+J*2,o.beginPath(),o.moveTo(K+Math.cos(E)*B,Y+Math.sin(E)*B),o.lineTo(K+Math.cos(E)*(B+ee),Y+Math.sin(E)*(B+ee)),o.stroke()
        }
        for(let b=0;
        b<5;
        b++){
          let E=($*.22+b/5)%1;
          o.globalAlpha=(1-E)*(.18+R*.5),o.lineWidth=1.5+R*3,o.beginPath(),o.arc(K,Y,D+E*270*u,0,Math.PI*2),o.stroke()
        }
        
      }
      else if(h==="tunnel"){
        let f=Math.max(F,I)*1.15;
        for(let g=0;
        g<12;
        g++){
          let b=($*.16+g/12)%1,E=35+Math.pow(b,2.2)*f,H=$*.045+(1-b)*.28;
          o.strokeStyle=g%2?z:U,o.globalAlpha=.12+b*.32+x[g*4]*u*.32,o.lineWidth=1+x[g*4]*u*2,o.beginPath();
          for(let B=0;
          B<=8;
          B++){
            let J=B*Math.PI/4+H,ee=K+Math.cos(J)*E,he=Y+Math.sin(J)*E*.76;
            B?o.lineTo(ee,he):o.moveTo(ee,he)
          }
          o.stroke()
        }
        o.strokeStyle=z;
        for(let g=0;
        g<48;
        g++){
          let b=g*Math.PI/24+$*.045,E=x[g]*u,H=D+10,B=H+6+E*160;
          o.globalAlpha=.15+E*.65,o.lineWidth=2,o.beginPath(),o.moveTo(K+Math.cos(b)*H,Y+Math.sin(b)*H),o.lineTo(K+Math.cos(b)*B,Y+Math.sin(b)*B),o.stroke()
        }
        
      }
      else if(h==="gold"){
        let f=o.createLinearGradient(0,0,F,I);
        f.addColorStop(0,"#ef7858"),f.addColorStop(.45,z),f.addColorStop(1,U),o.strokeStyle=f;
        for(let g=0;
        g<6;
        g++){
          o.globalAlpha=.14+g*.07,o.lineWidth=g===5?2.5:1,o.beginPath();
          for(let b=0;
          b<=120;
          b++){
            let E=b/120*F,H=b/120*47,B=Math.floor(H),J=H-B,ee=(x[B]*(1-J)+x[Math.min(47,B+1)]*J)*u,he=Math.pow(Math.sin(b/120*Math.PI),.6),He=ee*(45+g*18)*he,fe=I*.66+He*(g%2?-1:1)+g*8;
            b?o.lineTo(E,fe):o.moveTo(E,fe)
          }
          o.stroke()
        }
        o.fillStyle=z;
        for(let g=0;
        g<48;
        g++){
          let b=($*.1+g*.618034)%1,E=g*.381966%1*F,H=I*(1-b);
          o.globalAlpha=Math.sin(b*Math.PI)*(.12+x[g]*.7),o.beginPath(),o.arc(E,H,.8+x[g]*u*3,0,Math.PI*2),o.fill()
        }
        
      }
      else if(h==="focus"){
        o.fillStyle=z;
        for(let b=0;
        b<36;
        b++){
          let E=x[8+b%32]*u,H=x[8+(b+7)%32]*u,B=b*.61803398875%1*F+(E-H)*70,J=b*.381966%1*I-E*90;
          o.globalAlpha=.08+E*.65,o.beginPath(),o.arc(B,J,.8+E*4,0,Math.PI*2),o.fill()
        }
        let f=I-(F<=850?172:152),g=o.createLinearGradient(0,f,F,f);
        g.addColorStop(0,U),g.addColorStop(.5,z),g.addColorStop(1,U),o.strokeStyle=g;
        for(let b of[-1,1]){
          o.globalAlpha=b<0?.36:.16,o.lineWidth=b<0?1.8:1,o.beginPath();
          for(let E=0;
          E<=120;
          E++){
            let H=E/120,B=H*47,J=Math.floor(B),ee=B-J,He=(x[J]*(1-ee)+x[Math.min(47,J+1)]*ee)*u*Math.min(72,I*.12)*Math.sin(H*Math.PI),fe=H*F,_e=f+b*He;
            E?o.lineTo(fe,_e):o.moveTo(fe,_e)
          }
          o.stroke()
        }
        
      }
      else if(["bounce","wave","party"].includes(h)){
        o.strokeStyle=z,o.globalAlpha=.12+R*.3,o.lineWidth=1.5,o.beginPath();
        for(let f=0;
        f<=96;
        f++){
          let g=f/96,b=F*g,E=g*47,H=Math.floor(E),B=E-H,J=(x[H]*(1-B)+x[Math.min(47,H+1)]*B)*u,ee=I*.75-J*75*Math.sin(g*Math.PI);
          f?o.lineTo(b,ee):o.moveTo(b,ee)
        }
        o.stroke();
        for(let f=0;
        f<3;
        f++)o.globalAlpha=.08+R*.14,o.beginPath(),o.arc(K,Y,D+12+f*18+R*40,0,Math.PI*2),o.stroke()
      }
      else{
        o.fillStyle=z;
        for(let f=0;
        f<36;
        f++){
          let g=f*.61803398875%1*F+Math.sin($*.1+f)*24,b=((I+f*.381966%1*I-$*(3+f%5))%I+I)%I;
          o.globalAlpha=.08+x[f%48]*.6,o.beginPath(),o.arc(g,b,.8+x[f%48]*3*u,0,Math.PI*2),o.fill()
        }
        
      }
      o.globalAlpha=1
    }
    function Je(){
      S=0,W=[],x.fill(0),G=[],_=48e3,l.reset(),i.reset(),document.body.style.setProperty("--music-beat","0"),document.body.style.setProperty("--music-energy","0"),t.classList?.remove("pixel-ready"),c({
        template:h,enabled:!1
      }
      ),ie()
    }
    function Ge(){
      q||S===0||Je()
    }
    function xe(C){
      k=0;
      let R=!q&&S>C;
      if(!q&&!R){
        Ge();
        return
      }
      let Z=h==="reactor"?1e3/60:1e3/30;
      if(C-j>=Z){
        let f=Math.min(100,C-V)/1e3;
        V=C,j=C-(C-j)%(1e3/30),ie(f)
      }
      q||S>C?k=requestAnimationFrame(xe):Ge()
    }
    if(typeof document<"u"&&typeof document.addEventListener=="function"){
      let C=f=>f.target?.closest?.("button,a,input,select,textarea,dialog,.lyrics-window,.transport,.album-side");
      document.addEventListener("pointerdown",f=>{
        h!=="reactor"||C(f)||(v={
          x:f.clientX,y:f.clientY
        }
        ,e.style&&(e.style.cursor="grabbing"))
      }
      ,!0);
      let R=f=>{
        h!=="reactor"||!v||(A-=(f.clientX-v.x)*.006,p=Math.max(.3,Math.min(.8,p+(f.clientY-v.y)*.005)),v={
          x:f.clientX,y:f.clientY
        }
        ,P(),ie())
      }
      ,Z=()=>{
        v&&(v=null,e.style&&(e.style.cursor=h==="reactor"?"grab":""))
      }
      ;
      typeof window<"u"&&typeof window.addEventListener=="function"&&(window.addEventListener("pointermove",R),window.addEventListener("pointerup",Z),window.addEventListener("pointercancel",Z)),document.addEventListener("wheel",f=>{
        h!=="reactor"||C(f)||(f.preventDefault(),N=Math.max(.5,Math.min(2.2,N-f.deltaY*.001)),P(),ie())
      }
      ,{
        passive:!1,capture:!0
      }
      )
    }
    return{
      configure({
        template:C,enabled:R,strength:Z,reactorSmoothing:f=L
      }
      ){
        L=Math.max(0,Math.min(1,Number(f)||0)),h!==C&&(W=[],x.fill(0),G=[],_=48e3,$=0,l.reset(),i.reset(),v=null),h=C,u=Z,(h!=="pixel"||!R)&&t.classList?.remove("pixel-ready");
        let b=!!o&&De.has(h)&&R;
        if(b!==q&&(q=b,a(b?h==="reactor"?{
          enabled:!0,template:h
        }
        :!0:!1),b?S=0:(S=performance.now()+T,W=[],G=[],k||(j=V=performance.now(),k=requestAnimationFrame(xe)))),!b&&!q&&(W=[],G=[],S>performance.now()?k||(j=V=performance.now(),k=requestAnimationFrame(xe)):k||Je()),e.hidden=!o||!De.has(h),e.hidden){
          e.width=e.height=1;
          return
        }
        Ye(),ie(),b&&!k&&(j=V=performance.now(),k=requestAnimationFrame(xe))
      }
      ,spectrum(C){
        if(!Array.isArray(C)){
          W=[],G=[],_=48e3;
          return
        }
        W=C.slice(0,48).map(R=>Math.max(0,Math.min(1,Number(R)||0))),G=C.raw&&typeof C.raw.length=="number"?C.raw:[],_=Number(C.sampleRate)||48e3
      }
      ,reset(){
        W=[],x.fill(0),G=[],_=48e3,$=0,l.reset(),i.reset(),document.body.style.setProperty("--music-beat","0"),t.classList?.remove("pixel-ready"),document.body.style.setProperty("--music-energy","0"),c({
          template:h,enabled:!1
        }
        )
      }
      ,resize(){
        e.hidden||(Ye(),ie())
      }
      
    }
    
  }
  var jt=new Set(["focus","bounce","wave","party"]);
  function ft(e){
    let t=null;
    function n(a){
      if(a){
        a.style.removeProperty("--line-motion");
        for(let c of a.children)c.style.removeProperty("--char-motion")
      }
      
    }
    return({
      template:a,bands:c=[],strength:o=0,enabled:d=!1
    }
    )=>{
      let l=e();
      if(l!==t&&(n(t),t=l),!l)return;
      if(!d||!jt.has(a)){
        n(l);
        return
      }
      let i=Math.max(0,Math.min(1,Number(o)||0)),w=p=>Math.max(0,Math.min(1,Number(c[p])||0)),y=Array.from({
        length:8
      }
      ,(p,N)=>w(N)).reduce((p,N)=>p+N,0)/8,P=0,M=0;
      for(let p=8;
      p<40;
      p++){
        let N=w(p)**2;
        P+=N,M+=N*(p-8)/31
      }
      let s=P?M/P:.5,L=Math.sqrt(P/32),A=(y*.55+L*.45)*i;
      l.style.setProperty("--line-motion",a==="bounce"?`translateY(${(-A*16).toFixed(2)}px) scale(${(1+A*.12).toFixed(3)})`:a==="focus"?`translate(${((s-.5)*L*i*12).toFixed(2)}px,${(-A*10).toFixed(2)}px) scale(${(1+A*.045).toFixed(3)})`:"none");
      for(let p=0;
      p<Math.min(l.children.length,160);
      p++){
        let N=l.children[p];
        if(a==="bounce"||a==="focus"){
          N.style.removeProperty("--char-motion");
          continue
        }
        let v=p/Math.max(1,Math.min(l.children.length,160)-1),T=8+v*31,h=0;
        for(let W=8;
        W<40;
        W++)h=Math.max(h,w(W)*Math.exp(-(((W-T)/3)**2)));
        let q=L*.25+h*.75,S=(L*.65+y*.35)*i,u=Math.sin((v-s)*Math.PI*2),k=(q*.75+y*.25)*i,j=a==="wave"?u*S*26:-k*(18+18*Math.max(0,u)),V=a==="party"?u*k*10:0,$=a==="party"?1+k*.14:1;
        N.style.setProperty("--char-motion",`translateY(${j.toFixed(2)}px) rotate(${V.toFixed(2)}deg) scale(${$.toFixed(3)})`)
      }
      
    }
    
  }
  var r=e=>document.querySelector(e),pe=e=>`<svg aria-hidden="true"><use href="#i-${e}"/></svg>`,Ce=e=>String(e??"").replace(/[&<>"']/g,t=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }
  )[t]),Ee=e=>`${Math.floor((e||0)/60).toString().padStart(2,"0")}:${Math.floor((e||0)%60).toString().padStart(2,"0")}`,ke=(e,t)=>parent.postMessage({
    channel:"dog-music-player",type:e,value:t
  }
  ,location.origin),Q=(e,t)=>ke("command",{
    action:e,value:t
  }
  ),m={
    queue:[],index:-1,position:0,duration:0,paused:!0,volume:.65,repeat:"off",mvHash:""
  }
  ,modeIcons={all:["列表循环","repeat"],one:["单曲循环","repeat-one"],shuffle:["随机播放","shuffle"],off:["顺序播放","order"]}
  ,oe=[],O=-1,Ae=!0,re=!0,pt="",gt=null,bt=-2,yt="",Mt="",kt="",vt,be=[],Te=[],ze=!1,wt="",qe=r("#seek"),St=r("#elapsed"),xt=r("#duration"),Vt=at(qe),$e=ht({
    canvas:r("#music-visuals"),artwork:r(".artwork"),coverCanvas:r("#pixel-cover"),requestSpectrum:e=>ke("spectrum-request",e),lyricMotion:ft(()=>be[O])
  }
  );
  function Oe(){
    let e=Math.max(0,Math.min(m.duration||0,m.position||0));
    ze||Vt.paint(e,m.duration||0);
    let t=Ee(e),n=Ee(m.duration);
    St.textContent!==t&&(St.textContent=t),xt.textContent!==n&&(xt.textContent=n),ve()
  }
  function Tt(e){
    r("#toast").textContent=e,r("#toast").classList.add("show"),clearTimeout(vt),vt=setTimeout(()=>r("#toast").classList.remove("show"),4500)
  }
  function ve(){
    let e=Qe(oe,m.position,m.duration);
    if(e.index!==O&&(O=e.index,be.forEach((t,n)=>{
      t.classList.toggle("active",n===O),t.classList.toggle("past",n<O),t.setAttribute("aria-current",n===O?"true":"false")
    }
    ),Ae&&O>=0&&re)){
      let t=be[O];
      r("#lyrics-window").scrollTo({
        top:t.offsetTop-r("#lyrics-window").offsetTop-r("#lyrics-window").clientHeight/2+t.offsetHeight/2,behavior:"smooth"
      }
      )
    }
    for(let t of Te[O]||[]){
      let n=tt(t,e,m.position);
      n!==t.fill&&(t.fill=n,t.el.style.setProperty("--lyric-fill",`${n*100}%`))
    }
    
  }
  function Nt(){
    r("#queue-title span").textContent="/ "+m.queue.length,r("#queue .count").textContent=m.queue.length,r(".queue-sub").textContent=m.name||"暂无播放队列",!(r("#queue-panel").hidden||gt===m.queue&&bt===m.index&&yt===m.name)&&(gt=m.queue,bt=m.index,yt=m.name,r("#queue-list").innerHTML=m.queue.map((e,t)=>`<button class="queue-song ${m.index===t?"current":""}" data-song="${t}" aria-current="${m.index===t?"true":"false"}"><span class="index">${t+1}</span><span class="grow">${Ce(e.title)}<small>${Ce(e.artist)}</small></span><span>${m.index===t?"当前歌曲":Ee(e.duration)}</span></button>`).join(""))
  }
  function ce(){
    let e=m.track,t=JSON.stringify([e?.id,e?.hash]);
    t!==wt&&(wt=t,$e.reset());
    let n=JSON.stringify([e,m.cover,m.quality,m.source,m.saved]);
    if(n!==Mt){
      if(Mt=n,r("#song-title").textContent=e?.title||"尚未播放",r("#song-meta").textContent=e?[e.artist,e.album].filter(Boolean).join(" \xB7 "):"返回歌单，选择歌曲开始播放",r(".cover-title").textContent=e?.title.slice(0,8)||"音乐",r(".artwork").setAttribute("aria-label",e?`${e.title}的封面`:"歌曲封面"),r(".song-art")?.remove(),m.cover){
        let i=document.createElement("img");
        i.className="song-art",i.alt="",i.referrerPolicy="no-referrer",i.src=m.cover,i.onerror=()=>i.remove(),r(".artwork").append(i)
      }
      let l=r("#cover-backdrop");
      if(l.replaceChildren(),m.cover){
        let i=document.createElement("img");
        i.alt="",i.referrerPolicy="no-referrer",i.src=m.cover,i.onerror=()=>i.remove(),l.append(i)
      }
      r("#quality").textContent=m.quality||"—",r("#source").textContent=m.source||"请选择歌曲",r("#download").disabled=!e||m.saved,r("#download").setAttribute("aria-label",m.saved?"已下载":"下载歌曲"),r("#download").title=m.saved?"已下载到本地曲库":"下载当前歌曲",r("#download").innerHTML=pe(m.saved?"check":"download")
    }
    let a=m.next;
    r(".next-copy strong").textContent=a?`${a.title} / ${a.artist}`:"暂无下一首";
    let c=JSON.stringify([a?.id,a?.title,a?.cover]);
    if(c!==kt){
      kt=c;
      let l=r(".mini-art"),i=a?.title.slice(0,1)||"♫";
      if(l.textContent=i,l.classList.remove("has-cover"),a?.cover){
        let w=document.createElement("img");
        w.alt=a.title+"的封面",w.referrerPolicy="no-referrer",w.src=a.cover,w.onerror=()=>{
          l.contains(w)&&(l.textContent=i,l.classList.remove("has-cover"))
        }
        ,l.replaceChildren(w),l.classList.add("has-cover")
      }
      
    }
    r(".next-cache").textContent=m.nextStatus||"",r("#up-next").disabled=!a,r("#play").innerHTML=pe(m.paused?"play":"pause"),r("#play").setAttribute("aria-label",m.paused?"播放":"暂停"),r("#play").disabled=!e,r("#previous").disabled=!e,r("#next").disabled=!e,r("#seek").disabled=!m.duration,r("#shell").classList.toggle("is-playing",!m.paused),r("#volume").value=Math.round(m.volume*100),r("#mute").innerHTML=pe(m.muted?"muted":"volume"),r("#mute").setAttribute("aria-label",m.muted?"取消静音":"静音");
    let o=r("#quick-favorite");
    o&&(o.hidden=!m.recommend,o.innerHTML=pe(m.favLiked?"heart":"fav-add"),o.classList.toggle("liked",!!m.favLiked),o.setAttribute("aria-label",m.favLiked?"移出我喜欢":"加入我喜欢"),o.title=m.favLiked?"移出「我喜欢」歌单":"加入「我喜欢」歌单",o.setAttribute("aria-pressed",String(!!m.favLiked))),    (()=>{
      let l=m.shuffle?"shuffle":m.repeat==="one"?"one":m.repeat==="all"?"all":"off",u=modeIcons[l],d=r("#repeat");
      d.innerHTML=pe(u[1]),d.setAttribute("aria-pressed",String(l!=="off")),d.setAttribute("aria-label",u[0]),d.title=u[0];
      let p=r("#mv");
      p&&(p.hidden=!m.mvHash,m.mvHash&&p.setAttribute("aria-label",`播放 ${m.mvTitle} 的 MV`))
    }
    )();
    let d=JSON.stringify([e?.id,m.lyrics,m.wordLyrics,m.lyricsStatus]);
    d!==pt&&(pt=d,oe=Ze(m.lyrics,m.wordLyrics),O=-1,Te=oe.map(et),r("#lyrics-window").innerHTML=oe.length?oe.map((l,i)=>`<button class="lyric-line" data-line="${i}" title="跳转到 ${Ee(l.time)}">${Te[i].map(w=>`<span class="lyric-char">${Ce(w.text)}</span>`).join("")}</button>`).join(""):`<p class="lyrics-empty">${Ce(m.lyricsStatus||"暂无歌词")}</p>`,be=[...document.querySelectorAll(".lyric-line")],Te.forEach((l,i)=>{
      let w=be[i].children;
      l.forEach((y,P)=>y.el=w[P])
    }
    ),r("#lyrics-window").dataset.timing=oe.some(l=>l.words)?"word":"line",r(".lyrics-caption>span").textContent=oe.length?`点击歌词跳转 \xB7 ${oe.some(l=>l.words)?"逐字同步":"按句渐进"}`:"酷狗概念版 \xB7 享受音乐"),Oe(),Nt(),de()
  }
  function Fe(){
    r("#queue-panel").hidden=!0,r("#queue-backdrop").hidden=!0,r("#queue").focus()
  }
  r("#play").onclick=()=>Q("toggle");
  r("#previous").onclick=()=>Q("previous");
  r("#next").onclick=r("#up-next").onclick=()=>Q("next");
  r("#seek").oninput=e=>Q("seek",Number(e.target.value));
  r("#volume").oninput=e=>Q("volume",Number(e.target.value)/100);
  r("#mute").onclick=()=>Q("mute");
  r("#quick-favorite")&&(r("#quick-favorite").onclick=()=>Q("favorite"));
  r("#repeat").onclick=()=>Q("play-mode");
  r("#mv")&&(r("#mv").onclick=()=>Q("mv"));
  r("#download").onclick=()=>Q("download");
  qe.addEventListener("pointerdown",()=>{
    ze=!0
  }
  );
  qe.addEventListener("keydown",e=>{
    ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)&&(e.preventDefault(),Q("seek",Math.max(0,Math.min(m.duration,Number(qe.value)+(["ArrowLeft","ArrowDown"].includes(e.key)?-1:1)*(e.shiftKey?10:1)))))
  }
  );
  for(let e of["pointerup","pointercancel","blur"])window.addEventListener(e,()=>{
    ze=!1,Oe()
  }
  );
  r("#song-more").onclick=()=>Tt([m.track?.album,m.quality,m.source].filter(Boolean).join(" \xB7 ")||"请先选择歌曲");
  r("#lyrics-window").onclick=e=>{
    let t=e.target.closest("[data-line]");
    t&&Q("seek",oe[Number(t.dataset.line)].time)
  }
  ;
  r("#follow").onclick=e=>{
    Ae=!Ae,e.currentTarget.setAttribute("aria-pressed",String(Ae)),O=-1,ve()
  }
  ;
  r("#font-size").onclick=e=>{
    let t=r(".lyrics-side").classList.toggle("large-lyrics");
    e.currentTarget.setAttribute("aria-pressed",String(t)),e.currentTarget.setAttribute("aria-label",t?"缩小歌词":"放大歌词"),O=-1,ve()
  }
  ;
  r("#atmosphere").onclick=()=>{
    let e=document.body.classList.toggle("warm");
    r("#atmosphere span").textContent=e?"琥珀暮色":"松石夜色"
  }
  ;
  r("#queue").onclick=()=>{
    r("#queue-panel").hidden=!1,r("#queue-backdrop").hidden=!1,Nt(),r("#queue-close").focus()
  }
  ;
  r("#queue-close").onclick=Fe;
  r("#queue-backdrop").onclick=Fe;
  r("#queue-list").onclick=e=>{
    let t=e.target.closest("[data-song]");
    t&&(Q("select",Number(t.dataset.song)),Fe())
  }
  ;
  r(".back-link").onclick=e=>{
    e.preventDefault(),ke("close")
  }
  ;
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      if(r("#background-dialog").open)return;
      if(!r("#queue-panel").hidden){
        Fe(),e.preventDefault();
        return
      }
      ke("close")
    }
    if(nt(e,{
      enabled:re&&!!m.track,blocked:r("#background-dialog").open||!r("#queue-panel").hidden,toggle:()=>Q("toggle")
    }
    ),!r("#queue-panel").hidden&&e.key==="Tab"){
      let t=[...r("#queue-panel").querySelectorAll("button")];
      e.shiftKey&&document.activeElement===t[0]?(t.at(-1).focus(),e.preventDefault()):!e.shiftKey&&document.activeElement===t.at(-1)&&(t[0].focus(),e.preventDefault())
    }
    
  }
  );
  window.addEventListener("message",e=>{
    if(!(e.source!==parent||e.origin!==location.origin||e.data?.channel!=="dog-music-player"))if(e.data.type==="state")m={
      ...m,...e.data.value
    }
    ,ce();
    else if(e.data.type==="clock"){
      let t=m.paused;
      m={
        ...m,...e.data.value
      }
      ,re&&!document.hidden&&Oe(),t!==m.paused&&de()
    }
    else if(e.data.type==="spectrum"){
      $e.spectrum(e.data.value);
      let t=e.data.value?"实时频谱 \xB7 跟随当前音频":"当前音源暂不支持频谱，保留背景与歌词动效";
      r("#rhythm-status").textContent!==t&&(r("#rhythm-status").textContent=t)
    }
    else e.data.type==="visible"?(re=!!e.data.value,Se(),X.wake(),O=-1,ve()):e.data.type==="error"&&Tt(e.data.value)
  }
  );
  var Pt={
    reactor:"阵列共振：709 个金属方格按半径映射不同频段，随真实频谱平滑起伏；外圈刻度与等距透视保持参考项目的节奏",night:"大封面与双栏歌词",paper:"留白与轻量控制",vinyl:"旋转唱片与暖金歌词",stage:"居中封面与流光背景",orbit:"环形频谱围绕封面，星轨缓缓转动",neon:"青紫霓虹、悬浮封面与实时频谱",cinema:"静态封面背景，左上角显示封面、歌名与歌手，微光粒子跟随音频能量",focus:"大字歌词轻轻起伏，底部声浪与光点跟随实时音频变化",nova:"粒子从封面向四周迸发，能量光环层层扩散",tunnel:"穿行青紫多边形隧道，封面周围频谱跃动",gold:"金色频谱声浪交织，火花随音乐浮起",bounce:"整句歌词跟随音乐强弱和重拍弹起，封面光环同步呼吸",wave:"逐字歌词随旋律频率和强弱起伏，高低变化牵动字浪",party:"每个字跟随不同频段错落弹跳，旋律与重拍牵动文字",pixelcity:"三层环形方块音城，柱高跟随频段，低音推动旋转",pixelrain:"纵向像素瀑布，音频决定亮度与尾迹，随能量流动",pixelribbon:"三股立体像素光带交织，频谱牵动振幅，随能量穿梭",pixelwave:"整片立体方块随音频起伏，低音驱动波浪推进；完整封面保持静止",pixel:"立体像素向外穿梭，地面光栅与方块频谱跟随音乐，重拍推动封面解构；暂停时封面复原"
  }
  ,Lt=document.querySelector('.template-switch button[data-template="reactor"]');
  Lt&&(Lt.innerHTML="<small>20</small>阵列共振");
  var we=document.createElement("label");
  we.className="reactor-setting rhythm-setting";
  we.hidden=!0;
  we.innerHTML='<span>运动平滑度</span><input id="reactor-smoothing" type="range" min="0" max="95" value="75" aria-label="阵列共振运动平滑度">';
  document.querySelector("#visual-strength")?.closest(".rhythm-setting")?.after(we);
  var Ie=document.querySelector("#reactor-smoothing");
  function Xe(e){
    if(Pt[e]){
      document.body.dataset.template=e,document.querySelectorAll(".template-switch button").forEach(t=>t.setAttribute("aria-pressed",t.dataset.template===e)),r("#template-description").textContent=Pt[e],r("#atmosphere").hidden=e!=="night",we.hidden=e!=="reactor";
      try{
        history.replaceState(null,"","#"+e)
      }
      catch{
        
      }
      O=-1,ce(),requestAnimationFrame(()=>{
        O=-1,ce()
      }
      );
      try{
        localStorage.setItem("dog-music-player-template",e)
      }
      catch{
        
      }
      
    }
    
  }
  r(".template-switch").addEventListener("click",e=>{
    let t=e.target.closest("button[data-template]");
    t&&Xe(t.dataset.template)
  }
  );
  var At={
    none:"静态背景",aurora:"极光漫游",nebula:"星云呼吸",ripple:"月下涟漪",firefly:"林间萤火",meteor:"流星夜空"
  }
  ,ne=!1,ge=matchMedia("(prefers-reduced-motion: reduce)"),ue=!0,ye=.65,Me=.75,Ct=(e,t,n,a)=>{
    try{
      let c=localStorage.getItem(e);
      if(c===null)return t;
      let o=Number(c);
      return Number.isFinite(o)?Math.max(n,Math.min(a,o)):t
    }
    catch{
      return t
    }
    
  }
  ;
  try{
    ue=localStorage.getItem("dog-music-player-rhythm")!=="false"
  }
  catch{
    
  }
  ye=Ct("dog-music-player-visual-strength",.65,.3,1);
  Me=Ct("dog-music-player-reactor-smoothing",.75,0,.95);
  r("#rhythm-enabled").checked=ue;
  r("#visual-strength").value=Math.round(ye*100);
  Ie&&(Ie.value=Math.round(Me*100));
  function de(){
    let e=!ne&&re&&!document.hidden&&!ge.matches;
    document.body.classList.toggle("visual-motion",e&&!m.paused&&ue),$e.configure({
      template:document.body.dataset.template,enabled:e&&!m.paused&&ue,strength:ye,reactorSmoothing:Me
    }
    )
  }
  r("#rhythm-enabled").onchange=e=>{
    ue=e.target.checked,de();
    try{
      localStorage.setItem("dog-music-player-rhythm",String(ue))
    }
    catch{
      
    }
    
  }
  ;
  r("#visual-strength").oninput=e=>{
    ye=Number(e.target.value)/100,de();
    try{
      localStorage.setItem("dog-music-player-visual-strength",String(ye))
    }
    catch{
      
    }
    
  }
  ;
  Ie&&(Ie.oninput=e=>{
    Me=Number(e.target.value)/100,de();
    try{
      localStorage.setItem("dog-music-player-reactor-smoothing",String(Me))
    }
    catch{
      
    }
    
  }
  );
  function Se(){
    document.body.classList.toggle("background-paused",ne||!re||document.hidden||ge.matches),r("#background-pause").textContent=ne?"继续动态":"暂停动态",r("#background-pause").setAttribute("aria-pressed",ne),r("#background-pause").disabled=ge.matches,r("#background-hint").textContent=ge.matches?"已跟随系统设置，减少动态效果":"切换自动保存 \xB7 离开页面时暂停动画",de()
  }
  function Et(e){
    Object.hasOwn(At,e)||(e="aurora"),document.body.dataset.background=e,r("#background-name").textContent=At[e],document.querySelectorAll(".background-choice").forEach(t=>t.setAttribute("aria-pressed",t.dataset.background===e)),Se();
    try{
      localStorage.setItem("dog-music-player-background",e)
    }
    catch{
      
    }
    
  }
  r("#background-open").onclick=()=>r("#background-dialog").showModal();
  r("#background-close").onclick=r("#appearance-done").onclick=()=>r("#background-dialog").close();
  r(".background-options").onclick=e=>{
    let t=e.target.closest("[data-background]");
    t&&Et(t.dataset.background)
  }
  ;
  r("#background-dialog").addEventListener("click",e=>{
    if(e.target!==e.currentTarget)return;
    let t=e.currentTarget.getBoundingClientRect();
    (e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&e.currentTarget.close()
  }
  );
  r("#background-pause").onclick=()=>{
    ne=!ne,Se();
    try{
      localStorage.setItem("dog-music-player-motion-paused",String(ne))
    }
    catch{
      
    }
    
  }
  ;
  r("#background-dialog").addEventListener("close",()=>r("#background-open").focus());
  document.addEventListener("visibilitychange",Se);
  document.fonts?.addEventListener("loadingdone",()=>{
    O=-1,ve()
  }
  );
  ge.addEventListener("change",Se);
  var qt="aurora";
  try{
    qt=localStorage.getItem("dog-music-player-background")||"aurora",ne=localStorage.getItem("dog-music-player-motion-paused")==="true"
  }
  catch{
    
  }
  Et(qt);
  window.addEventListener("hashchange",()=>Xe(location.hash.slice(1)));
  var It="night";
  try{
    It=location.hash.slice(1)||localStorage.getItem("dog-music-player-template")||"night"
  }
  catch{
    
  }
  Xe(It);
  ce();
  ke("ready");
  window.addEventListener("load",()=>{
    O=-1,ce()
  }
  );
  window.addEventListener("resize",()=>{
    O=-1,ce()
  }
  );
  var Ke=[...document.querySelectorAll(".topbar,.eyebrow,.meta-badges,.song-actions,.lyrics-header,.lyrics-caption,.transport-row,.footer-note")];
  Ke.forEach(e=>e.classList.add("idle-control"));
  var Ne=r(".progress"),me=!1,Re=!1,ae=!0,se=!1;
  try{
    ae=localStorage.getItem("dog-music-player-auto-hide")!=="false",se=localStorage.getItem("dog-music-player-hide-idle-progress")==="true"
  }
  catch{
    
  }
  function We(){
    document.body.classList.toggle("hide-idle-progress",se),Ne.inert=se&&document.body.classList.contains("player-idle"),r("#hide-idle-progress").checked=se,r("#hide-idle-progress").disabled=!ae
  }
  var X=ot({
    enabled:ae,isVisible:()=>re&&!document.hidden,isBlocked:()=>me||r("#background-dialog").open||!r("#queue-panel").hidden||Re&&[...Ke,Ne].some(e=>e.contains(document.activeElement)),setIdle:e=>{
      e&&Ne.style.setProperty("--progress-home-offset",`${Ne.getBoundingClientRect().top-(window.innerHeight-24)}px`),document.body.classList.toggle("player-idle",e),We(),Ke.forEach(t=>{
        t.inert=e
      }
      )
    }
    
  }
  );
  We();
  r("#auto-hide-controls").checked=ae;
  r("#auto-hide-controls").onchange=e=>{
    ae=e.target.checked,X.setEnabled(ae),We();
    try{
      localStorage.setItem("dog-music-player-auto-hide",String(ae))
    }
    catch{
      
    }
    
  }
  ;
  r("#hide-idle-progress").onchange=e=>{
    se=e.target.checked,X.wake(),We();
    try{
      localStorage.setItem("dog-music-player-hide-idle-progress",String(se))
    }
    catch{
      
    }
    
  }
  ;
  document.addEventListener("pointermove",()=>{
    Re=!1,X.wake()
  }
  ,{
    passive:!0
  }
  );
  document.addEventListener("pointerdown",()=>{
    me=!0,Re=!1,X.wake()
  }
  ,{
    capture:!0,passive:!0
  }
  );
  window.addEventListener("pointerup",()=>{
    me=!1,X.wake()
  }
  ,{
    passive:!0
  }
  );
  window.addEventListener("pointercancel",()=>{
    me=!1,X.wake()
  }
  ,{
    passive:!0
  }
  );
  document.addEventListener("keydown",()=>{
    Re=!0,X.wake()
  }
  ,!0);
  document.addEventListener("focusin",()=>X.wake());
  document.addEventListener("focusout",()=>X.wake());
  document.addEventListener("wheel",()=>X.wake(),{
    passive:!0
  }
  );
  document.addEventListener("visibilitychange",()=>{
    me=!1,X.wake()
  }
  );
  window.addEventListener("blur",()=>{
    me=!1,X.wake()
  }
  );
  window.addEventListener("resize",()=>X.wake());
  window.addEventListener("pagehide",()=>X.suspend());
  window.addEventListener("resize",()=>$e.resize());
  window.addEventListener("pageshow",()=>X.wake());
  r("#background-dialog").addEventListener("close",()=>X.wake());
  X.wake();
  
}
)();

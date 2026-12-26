"use strict";
(()=>{
  var Zn=Object.create;
  var di=Object.defineProperty;
  var ea=Object.getOwnPropertyDescriptor;
  var ta=Object.getOwnPropertyNames;
  var ra=Object.getPrototypeOf,ia=Object.prototype.hasOwnProperty;
  var na=(e,t)=>()=>(t||e((t={
    exports:{
      
    }
    
  }
  ).exports,t),t.exports);
  var aa=(e,t,r,i)=>{
    if(t&&typeof t=="object"||typeof t=="function")for(let n of ta(t))!ia.call(e,n)&&n!==r&&di(e,n,{
      get:()=>t[n],enumerable:!(i=ea(t,n))||i.enumerable
    }
    );
    return e
  }
  ;
  var oa=(e,t,r)=>(r=e!=null?Zn(ra(e)):{
    
  }
  ,aa(t||!e||!e.__esModule?di(r,"default",{
    value:e,enumerable:!0
  }
  ):r,e));
  var nn=na((Do,rn)=>{
    "use strict";
    var Re=e=>String(e||"").normalize("NFKC").toLocaleLowerCase().replace(/[\s·•]/g,""),Zi=e=>`${Re(e.title)}
${Re(e.artist)}`;
    function en(e){
      let t=new Map;
      for(let i of e){
        if(!i.hash)continue;
        let n=String(i.hash).toUpperCase();
        t.has(n)||t.set(n,[]),t.get(n).push(i)
      }
      let r=new Map;
      for(let i of e){
        let n=Zi(i);
        r.has(n)||r.set(n,[]),r.get(n).push(i)
      }
      return(i,n=()=>!0)=>{
        let a=i.hash&&t.get(String(i.hash).toUpperCase())?.find(n);
        return a||(!Re(i.title)||!Re(i.artist)||i.artist==="未知歌手"?null:(r.get(Zi(i))||[]).find(s=>!n(s)||s.album&&i.album&&Re(s.album)!==Re(i.album)?!1:s.duration&&i.duration?Math.abs(s.duration-i.duration)<=3:!!s.album&&!!i.album&&Re(s.album)===Re(i.album))||null)
      }
      
    }
    function tn(e){
      let t=en(e);
      return r=>!!t(r)
    }
    function La(e,t){
      let r=tn(t);
      return e.filter(r).length
    }
    rn.exports={
      libraryFinder:en,libraryMatcher:tn,savedPlaylistCount:La
    }
    
  }
  );
  function ui({
    api:e,base:t,esc:r
  }
  ){
    let i=document.querySelector("#logs-dialog"),n=i.querySelector("#logs-body"),a=i.querySelector("#logs-date"),s=i.querySelector("#logs-category"),o=i.querySelector("#logs-status"),l=i.querySelector("#logs-more"),u=i.querySelector("#logs-export"),p=0,h=null,g,v,b,T={
      info:"正常",warn:"错误",error:"报错"
    }
    ;
    async function q(J=!1){
      b?.abort(),b=new AbortController;
      let _=++p;
      l.disabled=!0,o.textContent="正在读取日志…",J||(h=null,n.replaceChildren()),u.href=`${t}/api/logs/export?date=${encodeURIComponent(a.value)}`,u.download=`fnOS-${v.version}-${v.architecture}-${a.value}.log`;
      try{
        let Q=await e(`/logs?date=${encodeURIComponent(a.value)}&category=${s.value}${J&&h!==null?`&cursor=${h}`:""}`,void 0,b.signal);
        if(_!==p||!i.open)return;
        let Y=new Intl.DateTimeFormat("zh-CN",{
          timeZone:g,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:!1
        }
        );
        for(let Ee of Q.entries){
          let{
            time:z,level:G,category:oe,event:Ke,actor:D,pid:M,...j
          }
          =Ee,X=document.createElement("article");
          X.className=`log-entry log-${G}`,X.innerHTML=`<div class="log-entry-head"><time>${r(Y.format(new Date(z)))}</time><span class="log-level">${r(T[G])}</span><strong>${r(Ke)}</strong></div><details><summary>查看详情</summary><pre>${r(JSON.stringify(j,null,2))}</pre></details>`,n.append(X)
        }
        h=Q.nextCursor,l.hidden=h===null,o.textContent=n.children.length?`已显示 ${n.children.length} 条 \xB7 时间从新到旧`:"当天暂无此分类日志"
      }
      catch(Q){
        _===p&&Q.name!=="AbortError"&&(o.textContent=`读取失败：${Q.message}`)
      }
      finally{
        _===p&&(l.disabled=!1)
      }
      
    }
    a.addEventListener("change",()=>q()),s.addEventListener("change",()=>q()),l.addEventListener("click",()=>q(!0)),i.querySelector("#logs-refresh").addEventListener("click",()=>V()),i.addEventListener("close",()=>{
      p++,b?.abort()
    }
    );
    async function V(){
      i.open||i.showModal(),b?.abort(),b=new AbortController;
      let J=++p;
      o.textContent="正在读取日志日期…",l.hidden=!0;
      try{
        let _=await e("/logs/dates",void 0,b.signal);
        if(J!==p||!i.open)return;
        g=_.timezone,v=_.system;
        let Q=a.value;
        a.innerHTML=_.dates.map(Y=>`<option value="${r(Y)}">${r(Y)}</option>`).join(""),_.dates.includes(Q)&&(a.value=Q),i.querySelector("#logs-timezone").textContent=`按 NAS 时区 ${g} 每天 00:00 切割，保留今天及前 6 天。导出文件：fnOS-${_.system.version==="unknown-version"?"未知版本":_.system.version}-${_.system.architecture}-日期.log。`,await q()
      }
      catch(_){
        J===p&&_.name!=="AbortError"&&(o.textContent=`读取失败：${_.message}`)
      }
      
    }
    return{
      open:V
    }
    
  }
  function Mt(e){
    return Mt=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(t){
      return typeof t
    }
    :function(t){
      return t&&typeof Symbol=="function"&&t.constructor===Symbol&&t!==Symbol.prototype?"symbol":typeof t
    }
    ,Mt(e)
  }
  function sa(e){
    var t=(function(r,i){
      if(Mt(r)!="object"||!r)return r;
      var n=r[Symbol.toPrimitive];
      if(n!==void 0){
        var a=n.call(r,i||"default");
        if(Mt(a)!="object")return a;
        throw new TypeError("@@toPrimitive must return a primitive value.")
      }
      return(i==="string"?String:Number)(r)
    }
    )(e,"string");
    return Mt(t)=="symbol"?t:t+""
  }
  function xe(e,t,r){
    return(t=sa(t))in e?Object.defineProperty(e,t,{
      value:r,enumerable:!0,configurable:!0,writable:!0
    }
    ):e[t]=r,e
  }
  var L=new class{
    constructor(){
      xe(this,"debug",!1)
    }
    setDebug(e){
      this.debug=e
    }
    isDebug(){
      return this.debug
    }
    log(){
      if(this.debug){
        for(var e=arguments.length,t=new Array(e),r=0;
        r<e;
        r++)t[r]=arguments[r];
        console.log("[Trim App]",...t)
      }
      
    }
    warn(){
      if(this.debug){
        for(var e=arguments.length,t=new Array(e),r=0;
        r<e;
        r++)t[r]=arguments[r];
        console.warn("[Trim App]",...t)
      }
      
    }
    error(){
      if(this.debug){
        for(var e=arguments.length,t=new Array(e),r=0;
        r<e;
        r++)t[r]=arguments[r];
        console.error("[Trim App]",...t)
      }
      
    }
    info(){
      if(this.debug){
        for(var e=arguments.length,t=new Array(e),r=0;
        r<e;
        r++)t[r]=arguments[r];
        console.info("[Trim App]",...t)
      }
      
    }
    
  }
  ,zt=()=>(function(e){
    let t=/FNOS\/([\d.]+)|FNAppType\/(\w+)|FNAppVer\/([\d.]+)/g,r={
      
    }
    ,i;
    for(;
    (i=t.exec(e))!==null;
    )i[1]&&(r.fnOSVersion=i[1]),i[2]&&(r.fnAppType=i[2]),i[3]&&(r.fnAppVersion=i[3]);
    return r
  }
  )(navigator.userAgent).fnAppVersion;
  function pi(e,t,r,i,n,a,s){
    try{
      var o=e[a](s),l=o.value
    }
    catch(u){
      return void r(u)
    }
    o.done?t(l):Promise.resolve(l).then(i,n)
  }
  function P(e){
    return function(){
      var t=this,r=arguments;
      return new Promise(function(i,n){
        var a=e.apply(t,r);
        function s(l){
          pi(a,i,n,s,o,"next",l)
        }
        function o(l){
          pi(a,i,n,s,o,"throw",l)
        }
        s(void 0)
      }
      )
    }
    
  }
  function fi(e,t){
    var r=Object.keys(e);
    if(Object.getOwnPropertySymbols){
      var i=Object.getOwnPropertySymbols(e);
      t&&(i=i.filter(function(n){
        return Object.getOwnPropertyDescriptor(e,n).enumerable
      }
      )),r.push.apply(r,i)
    }
    return r
  }
  function Ht(e){
    for(var t=1;
    t<arguments.length;
    t++){
      var r=arguments[t]!=null?arguments[t]:{
        
      }
      ;
      t%2?fi(Object(r),!0).forEach(function(i){
        xe(e,i,r[i])
      }
      ):Object.getOwnPropertyDescriptors?Object.defineProperties(e,Object.getOwnPropertyDescriptors(r)):fi(Object(r)).forEach(function(i){
        Object.defineProperty(e,i,Object.getOwnPropertyDescriptor(r,i))
      }
      )
    }
    return e
  }
  var Li=!1;
  window.addEventListener("flutterInAppWebViewPlatformReady",()=>{
    Li=!0
  }
  );
  var la=/(iPad|iPhone|iPod|Macintosh|Mac OS X)/i.test(navigator.userAgent),mi=(function(){
    var e=P(function*(t,r){
      for(var i=arguments.length,n=new Array(i>2?i-2:0),a=2;
      a<i;
      a++)n[a-2]=arguments[a];
      L.log(`callHandler: ${r}, params: ${n.map(o=>String(o)).join(", ")}`);
      let s=yield t.callHandler(r,...n);
      if(s)try{
        let o=JSON.parse(s);
        L.log(`messageData: ${JSON.stringify(o)}`);
        let l=JSON.parse(o.result);
        return L.log(`appMessage: ${JSON.stringify(l)}`),l
      }
      catch(o){
        return L.error(`error: ${o}`),null
      }
      return null
    }
    );
    return function(t,r){
      return e.apply(this,arguments)
    }
    
  }
  )(),Mr=new Map,ca=class{
    constructor(e){
      xe(this,"subscribeFn",void 0),this.subscribeFn=e
    }
    subscribe(e,t,r){
      var i;
      let n=typeof e=="function"?{
        next:e,error:t,complete:r
      }
      :e??{
        
      }
      ,a=!1,s=(i=this.subscribeFn({
        next:o=>{
          var l;
          a||(l=n.next)===null||l===void 0||l.call(n,o)
        }
        ,error:o=>{
          var l;
          a||(a=!0,(l=n.error)===null||l===void 0||l.call(n,o))
        }
        ,complete:()=>{
          var o;
          a||(a=!0,(o=n.complete)===null||o===void 0||o.call(n))
        }
        
      }
      ))!==null&&i!==void 0?i:()=>{
        
      }
      ;
      return{
        unsubscribe:()=>{
          a||(a=!0,s())
        }
        
      }
      
    }
    
  }
  ,Et=new Map;
  function Ni(){
    window._flutter_onAppObservableQueryResult=e=>{
      L.log("_flutter_onAppObservableQueryResult",e);
      let t=(function(i){
        var n,a;
        let s=typeof i=="string"?JSON.parse(i):i,o=(n=s.reqid)!==null&&n!==void 0?n:s.reqId;
        return Ht(Ht({
          
        }
        ,s),{
          
        }
        ,{
          reqId:(a=s.reqId)!==null&&a!==void 0?a:o,reqid:o
        }
        )
      }
      )(e),r=Et.get(t.reqId);
      if(r)if(t.result&&t.result!=="doing"){
        if(t.result==="succ")return r.next(t),r.complete(),void Et.delete(t.reqId);
        r.error(t),Et.delete(t.reqId)
      }
      else r.next(t);
      else L.log("_flutter_onAppObservableQueryResult observer not found",t)
    }
    
  }
  function Oi(){
    return(Oi=P(function*(e,t){
      return new Promise((r,i)=>{
        e?.callHandler("openFolder",JSON.stringify(t)).then(n=>{
          if(L.log("pickFilePromise callback registered",{
            reqId:n,params:t
          }
          ),n){
            let a=function(s){
              r(s.result)
            }
            ;
            Mr.set(n,a)
          }
          else i(new Error("openFolder failed"))
        }
        )
      }
      )
    }
    )).apply(this,arguments)
  }
  zt()&&(window.fnAppMessage=e=>{
    L.log("app-message",e);
    let t=JSON.parse(e),r=Mr.get(t.reqId);
    r&&(r(t),Mr.delete(t.reqId))
  }
  ),zt()&&Ni();
  var _e=(function(e){
    return e.Call="call",e.Reply="reply",e.Syn="syn",e.SynAck="synAck",e.Ack="ack",e
  }
  )({
    
  }
  ),At=(function(e){
    return e.Fulfilled="fulfilled",e.Rejected="rejected",e
  }
  )({
    
  }
  ),Ii=(function(e){
    return e.ConnectionDestroyed="ConnectionDestroyed",e.ConnectionTimeout="ConnectionTimeout",e.NoIframeSrc="NoIframeSrc",e
  }
  )({
    
  }
  ),da=(function(e){
    return e.DataCloneError="DataCloneError",e
  }
  )({
    
  }
  ),Ge=(function(e){
    return e.Message="message",e
  }
  )({
    
  }
  ),hi=({
    name:e,message:t,stack:r
  }
  )=>({
    name:e,message:t,stack:r
  }
  ),ua=(e,t,r)=>{
    let{
      localName:i,local:n,remote:a,originForSending:s,originForReceiving:o
    }
    =e,l=!1,u=p=>{
      if(p.source!==a||p.data.penpal!==_e.Call)return;
      if(o!=="*"&&p.origin!==o)return void r(`${i} received message from origin ${p.origin} which did not match expected origin ${o}`);
      let{
        methodName:h,args:g,id:v
      }
      =p.data;
      r(`${i}: Received ${h}() call`);
      let b=T=>q=>{
        if(r(`${i}: Sending ${h}() reply`),l)return void r(`${i}: Unable to send ${h}() reply due to destroyed connection`);
        let V={
          penpal:_e.Reply,id:v,resolution:T,returnValue:q
        }
        ;
        T===At.Rejected&&q instanceof Error&&(V.returnValue=hi(q),V.returnValueIsError=!0);
        try{
          a.postMessage(V,s)
        }
        catch(J){
          let _=J instanceof Error?J:Error(String(J));
          if(_.name===da.DataCloneError){
            let Q={
              penpal:_e.Reply,id:v,resolution:At.Rejected,returnValue:hi(_),returnValueIsError:!0
            }
            ;
            a.postMessage(Q,s)
          }
          throw J
        }
        
      }
      ;
      new Promise(T=>T(t[h].apply(t,g))).then(b(At.Fulfilled),b(At.Rejected))
    }
    ;
    return n.addEventListener(Ge.Message,u),()=>{
      l=!0,n.removeEventListener(Ge.Message,u)
    }
    
  }
  ,pa=0,fa=()=>++pa,Fi=e=>e?e.split("."):[],ma=(e,t,r)=>{
    let i=Fi(t);
    return i.reduce((n,a,s)=>(n[a]===void 0&&(n[a]={
      
    }
    ),s===i.length-1&&(n[a]=r),n[a]),e),e
  }
  ,_i=(e,t)=>{
    let r={
      
    }
    ;
    return Object.keys(e).forEach(i=>{
      let n=e[i],a=((s,o)=>{
        let l=Fi(o||"");
        return l.push(s),(u=>u.join("."))(l)
      }
      )(i,t);
      typeof n=="object"&&Object.assign(r,_i(n,a)),typeof n=="function"&&(r[a]=n)
    }
    ),r
  }
  ,ha=(e,t,r,i,n)=>{
    let{
      localName:a,local:s,remote:o,originForSending:l,originForReceiving:u
    }
    =t,p=!1;
    n(`${a}: Connecting call sender`);
    let h=v=>(...b)=>{
      let T;
      n(`${a}: Sending ${v}() call`);
      try{
        o.closed&&(T=!0)
      }
      catch{
        T=!0
      }
      if(T&&i(),p){
        let q=Error(`Unable to send ${v}() call due to destroyed connection`);
        throw q.code=Ii.ConnectionDestroyed,q
      }
      return new Promise((q,V)=>{
        let J=fa(),_=Y=>{
          if(Y.source!==o||Y.data.penpal!==_e.Reply||Y.data.id!==J)return;
          if(u!=="*"&&Y.origin!==u)return void n(`${a} received message from origin ${Y.origin} which did not match expected origin ${u}`);
          let Ee=Y.data;
          n(`${a}: Received ${v}() reply`),s.removeEventListener(Ge.Message,_);
          let z=Ee.returnValue;
          Ee.returnValueIsError&&(z=(G=>{
            let oe=Error();
            return Object.assign(oe,G),oe
          }
          )(z)),(Ee.resolution===At.Fulfilled?q:V)(z)
        }
        ;
        s.addEventListener(Ge.Message,_);
        let Q={
          penpal:_e.Call,id:J,methodName:v,args:b
        }
        ;
        o.postMessage(Q,l)
      }
      )
    }
    ,g=r.reduce((v,b)=>(v[b]=h(b),v),{
      
    }
    );
    return Object.assign(e,(v=>{
      let b={
        
      }
      ;
      for(let T in v)ma(b,T,v[T]);
      return b
    }
    )(g)),()=>{
      p=!0
    }
    
  }
  ,ga=(e,t)=>{
    let r;
    return e!==void 0&&(r=window.setTimeout(()=>{
      let i=Error(`Connection timed out after ${e}ms`);
      i.code=Ii.ConnectionTimeout,t(i)
    }
    ,e)),()=>{
      clearTimeout(r)
    }
    
  }
  ;
  function Ct(e){
    return Ct=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(t){
      return typeof t
    }
    :function(t){
      return t&&typeof Symbol=="function"&&t.constructor===Symbol&&t!==Symbol.prototype?"symbol":typeof t
    }
    ,Ct(e)
  }
  function ya(e){
    var t=(function(r,i){
      if(Ct(r)!="object"||!r)return r;
      var n=r[Symbol.toPrimitive];
      if(n!==void 0){
        var a=n.call(r,i||"default");
        if(Ct(a)!="object")return a;
        throw TypeError("@@toPrimitive must return a primitive value.")
      }
      return(i==="string"?String:Number)(r)
    }
    )(e,"string");
    return Ct(t)=="symbol"?t:t+""
  }
  function ba(e,t,r){
    return(t=ya(t))in e?Object.defineProperty(e,t,{
      value:r,enumerable:!0,configurable:!0,writable:!0
    }
    ):e[t]=r,e
  }
  function gi(e,t){
    var r=Object.keys(e);
    if(Object.getOwnPropertySymbols){
      var i=Object.getOwnPropertySymbols(e);
      t&&(i=i.filter(function(n){
        return Object.getOwnPropertyDescriptor(e,n).enumerable
      }
      )),r.push.apply(r,i)
    }
    return r
  }
  function Se(e){
    for(var t=1;
    t<arguments.length;
    t++){
      var r=arguments[t]==null?{
        
      }
      :arguments[t];
      t%2?gi(Object(r),!0).forEach(function(i){
        ba(e,i,r[i])
      }
      ):Object.getOwnPropertyDescriptors?Object.defineProperties(e,Object.getOwnPropertyDescriptors(r)):gi(Object(r)).forEach(function(i){
        Object.defineProperty(e,i,Object.getOwnPropertyDescriptor(r,i))
      }
      )
    }
    return e
  }
  var va=(e,t,r,i,n)=>{
    let{
      destroy:a,onDestroy:s
    }
    =i;
    return o=>{
      if(!(e instanceof RegExp?e.test(o.origin):e==="*"||e===o.origin))return void n(`Child: Handshake - Received SYN-ACK from origin ${o.origin} which did not match expected origin ${e}`);
      n("Child: Handshake - Received SYN-ACK, responding with ACK");
      let l=o.origin==="null"?"*":o.origin,u={
        penpal:_e.Ack,methodNames:Object.keys(t),config:r
      }
      ;
      window.parent.postMessage(u,l);
      let p={
        localName:"Child",local:window,remote:window.parent,originForSending:l,originForReceiving:o.origin
      }
      ,h=ua(p,t,n);
      s(h);
      let g={
        
      }
      ,v=ha(g,p,o.data.methodNames,a,n);
      return s(v),g
    }
    
  }
  ;
  function yi(e,t){
    var r;
    (r=console)==null||r.warn(`[fnApp warn]: ${e}`,t)
  }
  function bi(e,t){
    var r;
    (r=console)==null||r.error(`[fnApp error]: ${e}`,t)
  }
  var St="_fn_all_event",vi="事件订阅数量为空";
  function Pt(e){
    return Pt=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(t){
      return typeof t
    }
    :function(t){
      return t&&typeof Symbol=="function"&&t.constructor===Symbol&&t!==Symbol.prototype?"symbol":typeof t
    }
    ,Pt(e)
  }
  function wa(e){
    var t=(function(r,i){
      if(Pt(r)!="object"||!r)return r;
      var n=r[Symbol.toPrimitive];
      if(n!==void 0){
        var a=n.call(r,i||"default");
        if(Pt(a)!="object")return a;
        throw TypeError("@@toPrimitive must return a primitive value.")
      }
      return(i==="string"?String:Number)(r)
    }
    )(e,"string");
    return Pt(t)=="symbol"?t:t+""
  }
  function Wt(e,t,r){
    return(t=wa(t))in e?Object.defineProperty(e,t,{
      value:r,enumerable:!0,configurable:!0,writable:!0
    }
    ):e[t]=r,e
  }
  var xt=window.__POWERED_BY_FNAPP__?window.__FNAPP.inject.appEventObjMap:new Map,wi=class{
    constructor(e,t){
      Wt(this,"id",void 0),Wt(this,"appName",void 0),Wt(this,"eventObj",void 0),Wt(this,"getEventCallBackLength",r=>{
        var i;
        return((i=this.eventObj[r])==null?void 0:i.length)||0
      }
      ),this.id=e,this.appName=t,this.$clear(),xt.get(this.id)||xt.set(this.id,{
        
      }
      ),this.eventObj=xt.get(this.id)
    }
    $on(e,t){
      let r=this.eventObj[e];
      return r?(r.includes(t)||r.push(t),this):(this.eventObj[e]=[t],this)
    }
    $onAll(e){
      return this.$on(St,e)
    }
    $once(e,t){
      t.$__once=!0,this.$on(e,t)
    }
    $off(e,t){
      let r=this.eventObj[e];
      if(!e||!r||!r.length)return yi(`${e} ${vi}`),this;
      let i,n=r.length;
      for(;
      n--;
      )if(i=r[n],i===t){
        r.splice(n,1);
        break
      }
      return this
    }
    $offAll(e){
      return this.$off(St,e)
    }
    $emit(e,...t){
      return e=`${this.appName}/${e}`,this.$pureEmit(e,...t)
    }
    $pureEmit(e,...t){
      let r=0;
      return xt.forEach(i=>{
        if(i[e])for(let n=i[e].length-1;
        n>=0;
        n--){
          r++;
          let a=i[e][n];
          a.$__once&&i[e].splice(n,1);
          try{
            a(...t)
          }
          catch(s){
            bi(s)
          }
          
        }
        if(i._fn_all_event)for(let n=i[St].length-1;
        n>=0;
        n--){
          r++;
          let a=i[St][n];
          a.$__once&&i[St].splice(n,1);
          try{
            a(...t)
          }
          catch(s){
            bi(s)
          }
          
        }
        
      }
      ),(!e||r===0)&&yi(`${e} ${vi}`),this
    }
    $clear(){
      var e;
      let t=(e=xt.get(this.id))==null?{
        
      }
      :e;
      return Object.keys(t).forEach(r=>delete t[r]),this
    }
    
  }
  ,Er=function(e,t){
    return Er=Object.setPrototypeOf||{
      __proto__:[]
    }
    instanceof Array&&function(r,i){
      r.__proto__=i
    }
    ||function(r,i){
      for(var n in i)Object.prototype.hasOwnProperty.call(i,n)&&(r[n]=i[n])
    }
    ,Er(e,t)
  }
  ;
  function Ri(e,t){
    if(typeof t!="function"&&t!==null)throw TypeError("Class extends value "+String(t)+" is not a constructor or null");
    function r(){
      this.constructor=e
    }
    Er(e,t),e.prototype=t===null?Object.create(t):(r.prototype=t.prototype,new r)
  }
  function $i(e){
    var t=typeof Symbol=="function"&&Symbol.iterator,r=t&&e[t],i=0;
    if(r)return r.call(e);
    if(e&&typeof e.length=="number")return{
      next:function(){
        return e&&i>=e.length&&(e=void 0),{
          value:e&&e[i++],done:!e
        }
        
      }
      
    }
    ;
    throw TypeError(t?"Object is not iterable.":"Symbol.iterator is not defined.")
  }
  function Bt(e,t){
    var r=typeof Symbol=="function"&&e[Symbol.iterator];
    if(!r)return e;
    var i,n,a=r.call(e),s=[];
    try{
      for(;
      (t===void 0||t-- >0)&&!(i=a.next()).done;
      )s.push(i.value)
    }
    catch(o){
      n={
        error:o
      }
      
    }
    finally{
      try{
        i&&!i.done&&(r=a.return)&&r.call(a)
      }
      finally{
        if(n)throw n.error
      }
      
    }
    return s
  }
  function Jt(e,t,r){
    if(r||arguments.length===2)for(var i,n=0,a=t.length;
    n<a;
    n++)(i||!(n in t))&&(i||(i=Array.prototype.slice.call(t,0,n)),i[n]=t[n]);
    return e.concat(i||Array.prototype.slice.call(t))
  }
  function Pe(e){
    return typeof e=="function"
  }
  var Sr=(function(e){
    var t=e(function(r){
      Error.call(r),r.stack=Error().stack
    }
    );
    return t.prototype=Object.create(Error.prototype),t.prototype.constructor=t,t
  }
  )(function(e){
    return function(t){
      e(this),this.message=t?t.length+` errors occurred during unsubscription:
`+t.map(function(r,i){
        return i+1+") "+r.toString()
      }
      ).join(`
  `):"",this.name="UnsubscriptionError",this.errors=t
    }
    
  }
  );
  function ki(e,t){
    if(e){
      var r=e.indexOf(t);
      0<=r&&e.splice(r,1)
    }
    
  }
  var Lr=(function(){
    function e(t){
      this.initialTeardown=t,this.closed=!1,this._parentage=null,this._finalizers=null
    }
    return e.prototype.unsubscribe=function(){
      var t,r,i,n,a;
      if(!this.closed){
        this.closed=!0;
        var s=this._parentage;
        if(s)if(this._parentage=null,Array.isArray(s))try{
          for(var o=$i(s),l=o.next();
          !l.done;
          l=o.next())l.value.remove(this)
        }
        catch(b){
          t={
            error:b
          }
          
        }
        finally{
          try{
            l&&!l.done&&(r=o.return)&&r.call(o)
          }
          finally{
            if(t)throw t.error
          }
          
        }
        else s.remove(this);
        var u=this.initialTeardown;
        if(Pe(u))try{
          u()
        }
        catch(b){
          a=b instanceof Sr?b.errors:[b]
        }
        var p=this._finalizers;
        if(p){
          this._finalizers=null;
          try{
            for(var h=$i(p),g=h.next();
            !g.done;
            g=h.next()){
              var v=g.value;
              try{
                Si(v)
              }
              catch(b){
                a=a??[],b instanceof Sr?a=Jt(Jt([],Bt(a)),Bt(b.errors)):a.push(b)
              }
              
            }
            
          }
          catch(b){
            i={
              error:b
            }
            
          }
          finally{
            try{
              g&&!g.done&&(n=h.return)&&n.call(h)
            }
            finally{
              if(i)throw i.error
            }
            
          }
          
        }
        if(a)throw new Sr(a)
      }
      
    }
    ,e.prototype.add=function(t){
      var r;
      if(t&&t!==this)if(this.closed)Si(t);
      else{
        if(t instanceof e){
          if(t.closed||t._hasParent(this))return;
          t._addParent(this)
        }
        (this._finalizers=(r=this._finalizers)==null?[]:r).push(t)
      }
      
    }
    ,e.prototype._hasParent=function(t){
      var r=this._parentage;
      return r===t||Array.isArray(r)&&r.includes(t)
    }
    ,e.prototype._addParent=function(t){
      var r=this._parentage;
      this._parentage=Array.isArray(r)?(r.push(t),r):r?[r,t]:t
    }
    ,e.prototype._removeParent=function(t){
      var r=this._parentage;
      r===t?this._parentage=null:Array.isArray(r)&&ki(r,t)
    }
    ,e.prototype.remove=function(t){
      var r=this._finalizers;
      r&&ki(r,t),t instanceof e&&t._removeParent(this)
    }
    ,e.EMPTY=(function(){
      var t=new e;
      return t.closed=!0,t
    }
    )(),e
  }
  )();
  function Di(e){
    return e instanceof Lr||e&&"closed"in e&&Pe(e.remove)&&Pe(e.add)&&Pe(e.unsubscribe)
  }
  function Si(e){
    Pe(e)?e():e.unsubscribe()
  }
  Lr.EMPTY;
  var xi=null,$a=null,ka=void 0,Cr=!1,Sa=!1,Kt={
    setTimeout:function(e,t){
      var r=[...arguments].slice(2),i=Kt.delegate;
      return i!=null&&i.setTimeout?i.setTimeout.apply(i,Jt([e,t],Bt(r))):setTimeout.apply(void 0,Jt([e,t],Bt(r)))
    }
    ,clearTimeout:function(e){
      var t=Kt.delegate;
      return(t?.clearTimeout||clearTimeout)(e)
    }
    ,delegate:void 0
  }
  ;
  function Ai(){
    
  }
  var xa=Pr("C",void 0,void 0);
  function Pr(e,t,r){
    return{
      kind:e,value:t,error:r
    }
    
  }
  var Xe=null,Ui=(function(e){
    function t(r){
      var i=e.call(this)||this;
      return i.isStopped=!1,r?(i.destination=r,Di(r)&&r.add(i)):i.destination=Ea,i
    }
    return Ri(t,e),t.create=function(r,i,n){
      return new qr(r,i,n)
    }
    ,t.prototype.next=function(r){
      this.isStopped?Ar((function(i){
        return Pr("N",i,void 0)
      }
      )(r),this):this._next(r)
    }
    ,t.prototype.error=function(r){
      this.isStopped?Ar((function(i){
        return Pr("E",void 0,i)
      }
      )(r),this):(this.isStopped=!0,this._error(r))
    }
    ,t.prototype.complete=function(){
      this.isStopped?Ar(xa,this):(this.isStopped=!0,this._complete())
    }
    ,t.prototype.unsubscribe=function(){
      this.closed||(this.isStopped=!0,e.prototype.unsubscribe.call(this),this.destination=null)
    }
    ,t.prototype._next=function(r){
      this.destination.next(r)
    }
    ,t.prototype._error=function(r){
      try{
        this.destination.error(r)
      }
      finally{
        this.unsubscribe()
      }
      
    }
    ,t.prototype._complete=function(){
      try{
        this.destination.complete()
      }
      finally{
        this.unsubscribe()
      }
      
    }
    ,t
  }
  )(Lr),Aa=Function.prototype.bind;
  function xr(e,t){
    return Aa.call(e,t)
  }
  var Ma=(function(){
    function e(t){
      this.partialObserver=t
    }
    return e.prototype.next=function(t){
      var r=this.partialObserver;
      if(r.next)try{
        r.next(t)
      }
      catch(i){
        Vt(i)
      }
      
    }
    ,e.prototype.error=function(t){
      var r=this.partialObserver;
      if(r.error)try{
        r.error(t)
      }
      catch(i){
        Vt(i)
      }
      else Vt(t)
    }
    ,e.prototype.complete=function(){
      var t=this.partialObserver;
      if(t.complete)try{
        t.complete()
      }
      catch(r){
        Vt(r)
      }
      
    }
    ,e
  }
  )(),qr=(function(e){
    function t(r,i,n){
      var a,s,o=e.call(this)||this;
      return Pe(r)||!r?a={
        next:r??void 0,error:i??void 0,complete:n??void 0
      }
      :o&&Sa?((s=Object.create(r)).unsubscribe=function(){
        return o.unsubscribe()
      }
      ,a={
        next:r.next&&xr(r.next,s),error:r.error&&xr(r.error,s),complete:r.complete&&xr(r.complete,s)
      }
      ):a=r,o.destination=new Ma(a),o
    }
    return Ri(t,e),t
  }
  )(Ui);
  function Vt(e){
    Cr?(function(t){
      Cr&&Xe&&(Xe.errorThrown=!0,Xe.error=t)
    }
    )(e):(function(t){
      Kt.setTimeout(function(){
        if(!xi)throw t;
        xi(t)
      }
      )
    }
    )(e)
  }
  function Ar(e,t){
    var r=$a;
    r&&Kt.setTimeout(function(){
      return r(e,t)
    }
    )
  }
  var Ea={
    closed:!0,next:Ai,error:function(e){
      throw e
    }
    ,complete:Ai
  }
  ,Ca=typeof Symbol=="function"&&Symbol.observable||"@@observable";
  function Pa(e){
    return e
  }
  var qa=(function(){
    function e(t){
      t&&(this._subscribe=t)
    }
    return e.prototype.lift=function(t){
      var r=new e;
      return r.source=this,r.operator=t,r
    }
    ,e.prototype.subscribe=function(t,r,i){
      var n=this,a=(function(s){
        return s&&s instanceof Ui||(function(o){
          return o&&Pe(o.next)&&Pe(o.error)&&Pe(o.complete)
        }
        )(s)&&Di(s)
      }
      )(t)?t:new qr(t,r,i);
      return(function(s){
        if(Cr){
          var o=!Xe;
          if(o&&(Xe={
            errorThrown:!1,error:null
          }
          ),s(),o){
            var l=Xe,u=l.errorThrown,p=l.error;
            if(Xe=null,u)throw p
          }
          
        }
        else s()
      }
      )(function(){
        var s=n,o=s.operator,l=s.source;
        a.add(o?o.call(a,l):l?n._subscribe(a):n._trySubscribe(a))
      }
      ),a
    }
    ,e.prototype._trySubscribe=function(t){
      try{
        return this._subscribe(t)
      }
      catch(r){
        t.error(r)
      }
      
    }
    ,e.prototype.forEach=function(t,r){
      var i=this;
      return new(r=Mi(r))(function(n,a){
        var s=new qr({
          next:function(o){
            try{
              t(o)
            }
            catch(l){
              a(l),s.unsubscribe()
            }
            
          }
          ,error:a,complete:n
        }
        );
        i.subscribe(s)
      }
      )
    }
    ,e.prototype._subscribe=function(t){
      var r;
      return(r=this.source)==null?void 0:r.subscribe(t)
    }
    ,e.prototype[Ca]=function(){
      return this
    }
    ,e.prototype.pipe=function(){
      return(function(t){
        return t.length===0?Pa:t.length===1?t[0]:function(r){
          return t.reduce(function(i,n){
            return n(i)
          }
          ,r)
        }
        
      }
      )([...arguments])(this)
    }
    ,e.prototype.toPromise=function(t){
      var r=this;
      return new(t=Mi(t))(function(i,n){
        var a;
        r.subscribe(function(s){
          return a=s
        }
        ,function(s){
          return n(s)
        }
        ,function(){
          return i(a)
        }
        )
      }
      )
    }
    ,e.create=function(t){
      return new e(t)
    }
    ,e
  }
  )();
  function Mi(e){
    var t;
    return(t=e??ka)==null?Promise:t
  }
  function Ei(e,t,r,i,n,a,s){
    try{
      var o=e[a](s),l=o.value
    }
    catch(u){
      return void r(u)
    }
    o.done?t(l):Promise.resolve(l).then(i,n)
  }
  function Ci(e){
    return function(){
      var t=this,r=arguments;
      return new Promise(function(i,n){
        var a=e.apply(t,r);
        function s(l){
          Ei(a,i,n,s,o,"next",l)
        }
        function o(l){
          Ei(a,i,n,s,o,"throw",l)
        }
        s(void 0)
      }
      )
    }
    
  }
  var ji=(e={
    
  }
  )=>{
    let{
      parentOrigin:t="*",timeout:r,debug:i=!1,config:n={
        
      }
      
    }
    =e,a=(u=>(...p)=>{
      u&&console.log("[Penpal]",...p)
    }
    )(i),s=((u,p)=>{
      let h=[],g=!1;
      return{
        destroy(v){
          g||(g=!0,p(`${u}: Destroying connection`),h.forEach(b=>{
            b(v)
          }
          ))
        }
        ,onDestroy(v){
          g?v():h.push(v)
        }
        
      }
      
    }
    )("App",a),{
      destroy:o,onDestroy:l
    }
    =s;
    return{
      promise:new Promise((u,p)=>{
        let h=ga(r,o),g=v=>{
          if((()=>{
            try{
              clearTimeout(void 0)
            }
            catch{
              return!1
            }
            return!0
          }
          )()&&v.source===parent&&v.data&&v.data.penpal===_e.SynAck){
            let b=v.data,T=new wi(b.id,b.appName),q=new wi(b.id+"/api",b.appName),V=b.id,J={
              
            }
            ,_=D=>"api/"+D,Q={
              $emit:(D,...M)=>{
                T.getEventCallBackLength(D)>0?T.$pureEmit(D,...M):J?.$off(D,()=>{
                  
                }
                ,!0)
              }
              ,onQueryResult:D=>{
                q.$pureEmit(_(D.reqid),D)
              }
              ,onOsNotify:D=>{
                
              }
              
            }
            ,Y=D=>function(M){
              let j=_(D);
              q.$on(j,function X(te){
                M.next(te),te.reqid&&te.result==="succ"&&(M.complete(),q.$off(j,X))
              }
              )
            }
            ,Ee=_i(Q),z=va(t,Ee,Se(Se({
              
            }
            ,n),{
              
            }
            ,{
              postmateVersion:"0.1.3"
            }
            ),s,a)(v),G={
              
            }
            ,oe=z.bus;
            if(oe){
              let D=(M,j,X)=>{
                X?(j.$__once=!0,T.$once(M,j)):T.$on(M,j),G[M]?G[M].push(j):(G[M]=[j],oe.$on(M,V))
              }
              ;
              Object.assign(J,oe,{
                $on:D,$off:(M,j,X)=>{
                  var te;
                  if(G[M]){
                    let Qe=G[M].indexOf(j);
                    Qe>-1&&(G[M].splice(Qe,1),T.$off(M,j))
                  }
                  X&&delete G[M],(te=G[M])!=null&&te.length||(oe.$off(M,V),delete G[M])
                }
                ,$once:(M,j)=>{
                  D(M,j,!0)
                }
                
              }
              )
            }
            let Ke=Se(Se({
              
            }
            ,z),{
              
            }
            ,{
              bus:J,query:(function(){
                var D=Ci(function*(M,j){
                  let X=M?.reqid||(yield z.genReqId());
                  return new Promise((te,Qe)=>{
                    z.query(Se(Se({
                      
                    }
                    ,M),{
                      
                    }
                    ,{
                      reqid:X
                    }
                    ),j).then(Ce=>{
                      Ce?.result==="succ"?te(Ce):Qe(Ce)
                    }
                    )
                  }
                  )
                }
                );
                return function(M,j){
                  return D.apply(this,arguments)
                }
                
              }
              )(),createObservableQuery:(function(){
                var D=Ci(function*(M,j={
                  
                }
                ){
                  let X=M?.reqid||(yield z.genReqId()),te=new qa(Y(X));
                  return z.query(Se(Se({
                    
                  }
                  ,M),{
                    
                  }
                  ,{
                    reqid:X
                  }
                  ),Se(Se({
                    
                  }
                  ,j),{
                    
                  }
                  ,{
                    observable:!0
                  }
                  )),te
                }
                );
                return function(M){
                  return D.apply(this,arguments)
                }
                
              }
              )()
            }
            );
            z&&(window.removeEventListener(Ge.Message,g),h(),u({
              methods:Ke,config:v.data.config
            }
            ))
          }
          
        }
        ;
        window.addEventListener(Ge.Message,g),(()=>{
          a("Child: Handshake - Sending SYN");
          let v={
            penpal:_e.Syn
          }
          ,b=t instanceof RegExp?"*":t;
          window.parent.postMessage(v,b)
        }
        )(),l(v=>{
          window.removeEventListener(Ge.Message,g),v&&p(v)
        }
        )
      }
      ),destroy(){
        o()
      }
      
    }
    
  }
  ,Wi="trimjs-extension-host";
  function Vi(){
    return typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`web-ext-${Date.now()}-${Math.random().toString(16).slice(2)}`
  }
  function Pi(e){
    if(!e||typeof e!="object")return!1;
    let t=e;
    return t.source===Wi&&t.version===1&&typeof t.requestId=="string"&&(t.kind==="request"||t.kind==="response"||t.kind==="event")
  }
  function re(e){
    let t=new Error(`NotSupportedInExtensionHost: ${e}`);
    throw t.code="NotSupportedInExtensionHost",t
  }
  function zi(e){
    var t;
    let r=(t=e?.timeoutMs)!==null&&t!==void 0?t:1500,i=new Map,n=new Set,a=s=>{
      if(Pi(o=s.data)&&o.kind==="response"){
        let l=i.get(s.data.requestId);
        return l?(i.delete(s.data.requestId),clearTimeout(l.timeoutId),void l.resolve(s.data)):void 0
      }
      var o;
      (function(l){
        return Pi(l)&&l.kind==="event"
      }
      )(s.data)&&n.forEach(l=>{
        l(s.data)
      }
      )
    }
    ;
    return window.addEventListener("message",a),{
      request:(s,o,l)=>P(function*(){
        let u=(function(v,b){
          return{
            source:Wi,version:1,kind:"request",requestId:Vi(),payload:{
              method:v,params:b
            }
            
          }
          
        }
        )(s,o),p=yield new Promise((v,b)=>{
          let T,q=l&&"timeoutMs"in l?l.timeoutMs:r;
          typeof q=="number"&&q>=0&&(T=setTimeout(()=>{
            i.delete(u.requestId),b(new Error(`Extension host timeout while calling ${s}`))
          }
          ,q)),i.set(u.requestId,{
            resolve:v,reject:b,timeoutId:T
          }
          ),window.postMessage(u,"*")
        }
        );
        var h,g;
        if(!p.payload.ok)throw new Error((h=(g=p.payload.error)===null||g===void 0?void 0:g.message)!==null&&h!==void 0?h:`Extension host request failed: ${s}`);
        return p.payload.result
      }
      )(),onEvent:s=>(n.add(s),()=>{
        n.delete(s)
      }
      ),destroy(){
        window.removeEventListener("message",a),i.forEach(s=>{
          clearTimeout(s.timeoutId),s.reject(new Error("Extension bridge destroyed"))
        }
        ),i.clear(),n.clear()
      }
      
    }
    
  }
  function Hi(){
    return(Hi=P(function*(e){
      let t=zi();
      try{
        var r;
        let i=yield t.request("handshake",{
          debug:(r=e?.debug)!==null&&r!==void 0&&r
        }
        ,{
          timeoutMs:5e3
        }
        );
        return L.log("Extension host probe response:",i),i.available===!0
      }
      catch(i){
        return L.log("Extension host probe failed:",i),!1
      }
      finally{
        t.destroy()
      }
      
    }
    )).apply(this,arguments)
  }
  function Tr(){
    return Tr=P(function*(){
      let e=zi(),t=new Map;
      e.onEvent(o=>{
        let l=t.get(o.payload.event);
        l?.forEach(u=>{
          u(o.payload.data)
        }
        )
      }
      ),yield e.request("handshake",{
        
      }
      ,{
        timeoutMs:5e3
      }
      );
      let r=yield e.request("getPlatformConfig",{
        
      }
      ),i={
        bus:{
          $on(o,l){
            var u;
            let p=(u=t.get(o))!==null&&u!==void 0?u:new Set,h=p.size===0;
            p.add(l),t.set(o,p),h&&e.request("subscribe",{
              event:o
            }
            )
          }
          ,$off(o,l){
            let u=t.get(o);
            u&&(u.delete(l),u.size===0&&(t.delete(o),e.request("unsubscribe",{
              event:o
            }
            )))
          }
          ,$once(o,l){
            let u=function(){
              i.bus.$off(o,u),l(...arguments)
            }
            ;
            i.bus.$on(o,u)
          }
          ,$emit(){
            re("bus.$emit")
          }
          
        }
        ,genReqId:()=>Vi(),query:(o,l)=>e.request("query",{
          params:o,config:l
        }
        ),createObservableQuery:(a=P(function*(){
          return re("createObservableQuery")
        }
        ),function(){
          return a.apply(this,arguments)
        }
        ),openApp:()=>re("openApp"),openAppSetting:()=>re("openAppSetting"),openCustomApp:()=>re("openCustomApp"),setTitle:()=>re("setTitle"),pickFile:o=>e.request("pickFile",o,{
          timeoutMs:null
        }
        ),pickUserFile:()=>re("pickUserFile"),pickSharedFile:()=>re("pickSharedFile"),showFileDetails:(o,l)=>re("showFileDetails"),authorizeUserFile:o=>re("authorizeUserFile"),authorizeSharedFile:o=>re("authorizeSharedFile"),close:(n=P(function*(){
          e.destroy()
        }
        ),function(){
          return n.apply(this,arguments)
        }
        ),refreshToken:()=>e.request("refreshToken",{
          
        }
        ),setExitPageTips:()=>re("setExitPageTips"),openFileManagerApp:()=>re("openFileManagerApp"),openFileManager:()=>re("openFileManager"),openFile:()=>re("openFile"),getPlatformConfig:()=>Promise.resolve(r),getHostSnapshot:()=>e.request("getHostSnapshot",{
          
        }
        )
      }
      ;
      var n,a,s;
      return{
        methods:i,config:(s=r,{
          appName:"extension-host",os:{
            version:s.systemVersion,theme:s.theme,language:s.language,format:{
              date:{
                date:s.format.date,time:s.format.time
              }
              
            }
            
          }
          
        }
        )
      }
      
    }
    ),Tr.apply(this,arguments)
  }
  var qi=null;
  function Bi(){
    return(Bi=P(function*(e){
      let t=ji({
        debug:e?.debug,timeout:1500
      }
      );
      try{
        return yield t.promise
      }
      catch(r){
        return t.destroy(),L.log("Native OS connection probe failed:",r),null
      }
      
    }
    )).apply(this,arguments)
  }
  var Ta=e=>qi||(qi=P(function*(){
    if(typeof window<"u"&&window.parent!==window){
      let t=yield(function(r){
        return Bi.apply(this,arguments)
      }
      )(e);
      if(t)return t
    }
    return(yield(function(t){
      return Hi.apply(this,arguments)
    }
    )(e))?(function(){
      return Tr.apply(this,arguments)
    }
    )():ji({
      debug:e?.debug
    }
    ).promise
  }
  )()),Ti={
    pickFile:"pick-file",pickUserFile:"pick-user-file",pickSharedFile:"pick-shared-file",authorizeUserFile:"authorize-user-file",authorizeSharedFile:"authorize-shared-file"
  }
  ,Ji=class{
    constructor(){
      xe(this,"options",void 0),xe(this,"flutterInAppWebView",null),xe(this,"osConnector",null),xe(this,"initPromise",void 0),xe(this,"appApiVersion",void 0),xe(this,"isWeb",!0),xe(this,"isStandaloneWeb",!1);
      let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{
        
      }
      ;
      this.options=e,e.debug&&(L.setDebug(!0),L.log("Trim App initialized with debug mode")),L.log("Options:",e),this.initPromise=this.init()
    }
    init(){
      var e=this;
      return P(function*(){
        return L.log("Starting initialization..."),new Promise(t=>{
          if(zt())e.isWeb=!1,L.log("Initializing mobile platform..."),new Promise(i=>{
            var n;
            (la?window.flutter_inappwebview:Li||!((n=window.flutter_inappwebview)===null||n===void 0)&&n._platformReady)?(L.log("flutter_inappwebview is ready"),i(window.flutter_inappwebview)):window.addEventListener("flutterInAppWebViewPlatformReady",()=>{
              L.log("flutter_inappwebview is ready"),i(window.flutter_inappwebview)
            }
            )
          }
          ).then((r=P(function*(i){
            yield e.initMobileAppApi(i),L.log("Mobile platform initialized"),t()
          }
          ),function(i){
            return r.apply(this,arguments)
          }
          ));
          else{
            if(e.isWeb=!0,e.isStandaloneWeb=typeof window<"u"&&window.parent===window,e.isStandaloneWeb)return L.log("Standalone web platform detected; host bridge initialization skipped"),void t();
            L.log("Initializing web platform..."),Ta().then(i=>{
              e.osConnector=i,L.log("Web platform initialized"),t()
            }
            )
          }
          var r
        }
        )
      }
      )()
    }
    getWebMethods(){
      var e;
      let t=(e=this.osConnector)===null||e===void 0?void 0:e.methods;
      if(!t)throw new Error("Host bridge is not available outside iframe or app runtime");
      return t
    }
    loadAppMessage(){
      var e=this;
      return P(function*(){
        return e.callAppMethod("getAppMessage")
      }
      )()
    }
    initMobileAppApi(e){
      var t=this;
      return P(function*(){
        t.flutterInAppWebView=e;
        try{
          let r=yield t.loadAppMessage();
          t.appApiVersion=r?.appApi
        }
        catch(r){
          L.log("Failed to load mobile appApi version:",r),t.appApiVersion=void 0
        }
        
      }
      )()
    }
    assertMobileAppApi(e){
      let t=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"v1.0";
      if(!this.isAtLeastVersion(this.appApiVersion,t))throw new Error(`${e} requires appApi >= ${t}`)
    }
    isAtLeastVersion(e,t){
      if(!e)return!1;
      let r=this.parseVersion(e),i=this.parseVersion(t),n=Math.max(r.length,i.length);
      for(let o=0;
      o<n;
      o+=1){
        var a,s;
        let l=(a=r[o])!==null&&a!==void 0?a:0,u=(s=i[o])!==null&&s!==void 0?s:0;
        if(l>u)return!0;
        if(l<u)return!1
      }
      return!0
    }
    parseVersion(e){
      return e.replace(/^v/i,"").split(".").map(t=>Number.parseInt(t,10)||0)
    }
    callAppMethod(e){
      var t=arguments,r=this;
      return P(function*(){
        if(!r.flutterInAppWebView)return null;
        for(var i=t.length,n=new Array(i>1?i-1:0),a=1;
        a<i;
        a++)n[a-1]=t[a];
        return mi(r.flutterInAppWebView,e,...n)
      }
      )()
    }
    ready(){
      var e=this;
      return P(function*(){
        return e.initPromise
      }
      )()
    }
    getOptions(){
      return this.options
    }
    setOptions(e){
      this.options=Ht(Ht({
        
      }
      ,this.options),e),e.debug!==void 0&&L.setDebug(e.debug),L.log("Options updated:",this.options)
    }
    getPlatformConfig(){
      var e=this;
      return P(function*(){
        if(yield e.initPromise,e.isWeb){
          let r=yield e.getWebMethods().getPlatformConfig();
          if(!r)throw new Error("Failed to get platform config");
          return r
        }
        if(e.appApiVersion){
          let r=yield e.callAppMethod("getPlatformConfig");
          if(!r)throw new Error("Failed to get platform config");
          return r
        }
        let t=yield e.loadAppMessage();
        if(!t)throw new Error("Failed to get platform config");
        return e.appApiVersion=t.appApi,{
          theme:t.nightMode,language:t.language,appVersion:t.appVersion,systemVersion:t.systemVersion,format:{
            date:t.dateFormat,time:t.timeFormat
          }
          
        }
        
      }
      )()
    }
    getHostSnapshot(){
      var e=this;
      return P(function*(){
        if(yield e.initPromise,!e.isWeb)throw new Error("getHostSnapshot is not supported on mobile platform");
        let t=yield e.getWebMethods().getHostSnapshot();
        if(!t)throw new Error("Failed to get host snapshot");
        return t
      }
      )()
    }
    getAppAuthBaseUrl(){
      var e=this;
      return P(function*(){
        if(typeof window<"u"&&window.parent!==window){
          let t=document.referrer;
          if(t)try{
            return new URL(t).origin
          }
          catch(r){
            L.log("Failed to derive app auth base url from document.referrer:",r)
          }
          
        }
        if(typeof window<"u")return window.location.origin;
        if(yield e.initPromise,e.isWeb)try{
          let t=yield e.getHostSnapshot();
          if(t.host)return t.host
        }
        catch(t){
          L.log("Failed to derive app auth host snapshot:",t)
        }
        throw new Error("Failed to derive app auth base url")
      }
      )()
    }
    buildAppAuthUrl(e,t){
      var r=this;
      return P(function*(){
        return(function(i,n,a,s){
          var o,l;
          let u=new URL(i,(o=s??((l=globalThis.location)===null||l===void 0?void 0:l.origin))!==null&&o!==void 0?o:"http://localhost"),p=Ti[n];
          if(u.pathname=(function(g){
            return`/app-auth/${g}`
          }
          )(p),u.searchParams.set("appName",a.appName),a.redirectUri&&u.searchParams.set("redirectUri",a.redirectUri),a.state&&u.searchParams.set("state",a.state),n==="pickFile"||n==="pickUserFile"||n==="pickSharedFile"){
            var h;
            let g=a;
            n!=="pickSharedFile"&&g.directory&&u.searchParams.set("directory","true");
            let v=n!=="pickSharedFile"?g.accept:void 0;
            v?.length&&u.searchParams.set("accept",v.join(",")),!((h=g.sidebarGroup)===null||h===void 0)&&h.length&&u.searchParams.set("sidebarGroup",g.sidebarGroup.join(","))
          }
          else u.searchParams.set("path",a.path);
          return u.toString()
        }
        )(yield r.getAppAuthBaseUrl(),e,t,window.location.origin)
      }
      )()
    }
    openAppAuth(e,t,r){
      var i=this;
      return P(function*(){
        let n=yield i.buildAppAuthUrl(e,t);
        return r?.target==="_self"&&typeof window<"u"?(window.location.assign(n),n):(yield i.openURL(n,r?.target,r?.features),n)
      }
      )()
    }
    parseAppAuthCallback(e){
      return(function(t){
        var r,i,n,a;
        let s=t instanceof URLSearchParams?t:t instanceof URL?t.searchParams:typeof t=="string"?new URL(t,(r=(i=globalThis.location)===null||i===void 0?void 0:i.origin)!==null&&r!==void 0?r:"http://localhost").searchParams:new URLSearchParams((n=(a=globalThis.location)===null||a===void 0?void 0:a.search)!==null&&n!==void 0?n:""),o=s.get("method"),l=o&&Object.prototype.hasOwnProperty.call(Ti,o)?o:void 0,u=s.get("path"),p;
        if(u)try{
          let h=JSON.parse(u);
          Array.isArray(h)&&h.every(g=>typeof g=="string")&&(p=h)
        }
        catch{
          p=void 0
        }
        return{
          status:s.get("status")||void 0,error:s.get("error")||void 0,method:l,appName:s.get("appName")||void 0,state:s.get("state")||void 0,path:p
        }
        
      }
      )(e)
    }
    setTitle(e){
      var t=this;
      return P(function*(){
        if(yield t.initPromise,L.log("Setting title:",e),document.title=e,t.isWeb)return t.getWebMethods().setTitle(e)
      }
      )()
    }
    setExitPageTips(e){
      var t=this;
      return P(function*(){
        return yield t.initPromise,t.isWeb?t.getWebMethods().setExitPageTips(e):t.callAppMethod("setExitPageTips",e?JSON.stringify(e):"")
      }
      )()
    }
    openFile(e){
      var t=this;
      return P(function*(){
        return yield t.initPromise,L.log("Opening file:",e),t.isWeb?t.getWebMethods().openFile(e):t.callAppMethod("openFile",e)
      }
      )()
    }
    openFileManager(e){
      var t=this;
      return P(function*(){
        if(yield t.initPromise,L.log("Opening file manager:",e),t.isWeb){
          let r=t.getWebMethods();
          return(r.openFileManager||r.openFileManagerApp)(e)
        }
        return t.assertMobileAppApi("openFileManager"),t.callAppMethod("openFileManager",e)
      }
      )()
    }
    showFileDetails(e,t){
      var r=this;
      return P(function*(){
        return yield r.initPromise,r.isWeb?r.getWebMethods().showFileDetails(e,t):(r.assertMobileAppApi("showFileDetails"),r.callAppMethod("showFileDetails",JSON.stringify({
          paths:e,options:t
        }
        )))
      }
      )()
    }
    authorizeUserFile(e){
      var t=this;
      return P(function*(){
        var r;
        return yield t.initPromise,t.isWeb?t.getWebMethods().authorizeUserFile(e):(t.assertMobileAppApi("authorizeUserFile"),(r=yield t.callAppMethod("authorizeUserFile",JSON.stringify({
          path:e
        }
        )))!==null&&r!==void 0?r:void 0)
      }
      )()
    }
    authorizeSharedFile(e){
      var t=this;
      return P(function*(){
        var r;
        return yield t.initPromise,t.isWeb?t.getWebMethods().authorizeSharedFile(e):(t.assertMobileAppApi("authorizeSharedFile"),(r=yield t.callAppMethod("authorizeSharedFile",JSON.stringify({
          path:e
        }
        )))!==null&&r!==void 0?r:void 0)
      }
      )()
    }
    openAppSetting(){
      var e=this;
      return P(function*(){
        return yield e.initPromise,L.log("Opening app setting"),e.isWeb?e.getWebMethods().openAppSetting():(e.assertMobileAppApi("openAppSetting"),e.callAppMethod("openAppSetting"))
      }
      )()
    }
    openApp(e){
      var t=this;
      return P(function*(){
        return yield t.initPromise,L.log("Opening app:",e),t.isWeb?t.getWebMethods().openApp(e):!!zt()&&t.callAppMethod("openAppPage",e)
      }
      )()
    }
    openCustomApp(e,t){
      var r=this;
      return P(function*(){
        if(yield r.initPromise,L.log("Opening custom app:",e,t),r.isWeb)return r.getWebMethods().openCustomApp(e,t);
        throw new Error("openCustomApp is not supported on mobile platform")
      }
      )()
    }
    openURL(e,t,r){
      var i=this;
      return P(function*(){
        if(yield i.initPromise,L.log("Opening URL:",e,t,r),!i.isWeb)return i.callAppMethod("openSystemBrowser",e);
        if(t==="_self")return void window.location.assign(e);
        if(!r)return void window.open(e,t,r);
        let n=window.open("",t,r);
        n&&(n.location.href=e)
      }
      )()
    }
    close(){
      var e=this;
      return P(function*(){
        return yield e.initPromise,e.isWeb?e.getWebMethods().close():e.callAppMethod("exitPage")
      }
      )()
    }
    query(e,t){
      var r=this;
      return P(function*(){
        if(yield r.initPromise,r.isWeb){
          if(t?.observable)return r.getWebMethods().createObservableQuery(e,t);
          let n=yield r.getWebMethods().query(e,t);
          if(!n)throw new Error("Failed to query");
          return n
        }
        if(r.assertMobileAppApi("query"),t?.observable){
          if(!r.flutterInAppWebView)throw new Error("Failed to start observable query");
          return(function(n,a,s){
            return Ni(),new ca(o=>{
              let l,u=!1;
              return mi(n,"wsQuery",a?.req,JSON.stringify(a),s===void 0?void 0:JSON.stringify(s)).then(p=>{
                p?.reqId?(l=p.reqId,u||Et.set(l,o)):o.error(new Error("Failed to start observable query"))
              }
              ,p=>{
                o.error(p)
              }
              ),()=>{
                u=!0,l&&Et.delete(l)
              }
              
            }
            )
          }
          )(r.flutterInAppWebView,e,t)
        }
        let i=yield r.callAppMethod("wsQuery",e?.req,JSON.stringify(e),t===void 0?void 0:JSON.stringify(t));
        if(!i)throw new Error("Failed to query");
        if(i.result!=="succ")throw i;
        return i
      }
      )()
    }
    refreshToken(){
      var e=this;
      return P(function*(){
        if(yield e.initPromise,!e.isWeb)throw new Error("refreshToken is not supported on mobile platform");
        return e.getWebMethods().refreshToken()
      }
      )()
    }
    $on(e,t){
      var r=this;
      return P(function*(){
        if(yield r.initPromise,!r.isWeb)throw new Error("$on is not supported on mobile platform");
        let i=r.getWebMethods().bus;
        if(!i)throw new Error("bus is not available");
        i.$on(e,t)
      }
      )()
    }
    $off(e,t){
      var r=this;
      return P(function*(){
        if(yield r.initPromise,!r.isWeb)throw new Error("$off is not supported on mobile platform");
        let i=r.getWebMethods().bus;
        if(!i)throw new Error("bus is not available");
        i.$off(e,t)
      }
      )()
    }
    $once(e,t){
      var r=this;
      return P(function*(){
        if(yield r.initPromise,!r.isWeb)throw new Error("$once is not supported on mobile platform");
        let i=r.getWebMethods().bus;
        if(!i)throw new Error("bus is not available");
        i.$once(e,t)
      }
      )()
    }
    pickFile(e){
      var t=this;
      return P(function*(){
        var r,i;
        return yield t.initPromise,t.isWeb?(r=t.osConnector)===null||r===void 0?void 0:r.methods.pickFile(e):t.isAtLeastVersion(t.appApiVersion,"v1.0")?(i=yield t.callAppMethod("pickFile",JSON.stringify(e)))!==null&&i!==void 0?i:void 0:t.flutterInAppWebView?(function(n,a){
          return Oi.apply(this,arguments)
        }
        )(t.flutterInAppWebView,e):void 0
      }
      )()
    }
    pickUserFile(){
      var e=arguments,t=this;
      return P(function*(){
        var r;
        let i=e.length>0&&e[0]!==void 0?e[0]:{
          
        }
        ;
        return yield t.initPromise,t.isWeb?t.getWebMethods().pickUserFile(i):(t.assertMobileAppApi("pickUserFile"),(r=yield t.callAppMethod("pickUserFile",JSON.stringify(i)))!==null&&r!==void 0?r:void 0)
      }
      )()
    }
    pickSharedFile(){
      var e=arguments,t=this;
      return P(function*(){
        var r;
        let i=e.length>0&&e[0]!==void 0?e[0]:{
          
        }
        ;
        return yield t.initPromise,t.isWeb?t.getWebMethods().pickSharedFile(i):(t.assertMobileAppApi("pickSharedFile"),(r=yield t.callAppMethod("pickSharedFile",JSON.stringify(i)))!==null&&r!==void 0?r:void 0)
      }
      )()
    }
    
  }
  ;
  var Qt=class{
    items=[];
    index=-1;
    name="";
    source=null;
    repeat="off";
    shuffle=!1;
    upcoming=[];
    planMode="";
    invalidateUpcoming(){
      this.upcoming=[],this.planMode=`${this.index}:${this.shuffle}:${this.repeat}`
    }
    peekNext(t=2,r=Math.random){
      if(`${this.index}:${this.shuffle}:${this.repeat}`!==this.planMode&&this.invalidateUpcoming(),!this.current||this.repeat==="one")return[];
      let n=Math.min(t,this.items.length-1);
      for(;
      this.upcoming.length<n;
      ){
        let s=(this.upcoming.at(-1)??this.index)+1;
        if(this.shuffle){
          let o=this.items.map((l,u)=>u).filter(l=>l!==this.index&&!this.upcoming.includes(l));
          s=o[Math.min(o.length-1,Math.floor(r()*o.length))]
        }
        else if(s>=this.items.length){
          if(this.repeat!=="all")break;
          s=0
        }
        if(s===this.index||this.upcoming.includes(s))break;
        this.upcoming.push(s)
      }
      return this.upcoming.slice(0,t).map(a=>this.items[a])
    }
    replace(t,{
      local:r=!1,name:i="",start:n=0,source:a=null
    }
    ={
      
    }
    ){
      return this.items=t.map(s=>({
        ...s,local:r
      }
      )),this.index=this.items.length?Math.max(0,Math.min(n,this.items.length-1)):-1,this.name=i,this.source=a,this.invalidateUpcoming(),this.current
    }
    get current(){
      return this.items[this.index]||null
    }
    select(t){
      return!Number.isInteger(t)||!this.items[t]?null:(this.index=t,this.invalidateUpcoming(),this.current)
    }
    append(t=[]){
      return t.length?(this.items.push(...t),this.invalidateUpcoming(),this.items.length):this.items.length
    }
    insert(t,r){
      if(!r)return-1;
      let i=Math.max(0,Math.min(Number.isInteger(t)?t:this.items.length,this.items.length));
      return this.items.splice(i,0,r),this.index>=i&&(this.index+=1),this.invalidateUpcoming(),i
    }
    remove(t){
      if(!Number.isInteger(t)||t<0||t>=this.items.length)return null;
      let[r]=this.items.splice(t,1),i=t===this.index;
      return this.items.length?(t<this.index?this.index-=1:i&&(this.index=Math.min(this.index,this.items.length-1)),this.invalidateUpcoming(),{
        removed:r,removedCurrent:i,empty:!1,current:this.current
      }
      ):(this.index=-1,this.invalidateUpcoming(),{
        removed:r,removedCurrent:i,empty:!0,current:null
      }
      )
    }
    move(t=1,{
      ended:r=!1,random:i=Math.random
    }
    ={
      
    }
    ){
      if(!this.current)return null;
      if(this.planMode!==`${this.index}:${this.shuffle}:${this.repeat}`&&this.invalidateUpcoming(),r&&this.repeat==="one")return this.current;
      if(this.shuffle&&this.items.length>1){
        t===1&&this.repeat!=="one"&&this.peekNext(1,i);
        let n=t===1?this.upcoming.shift():void 0,a=1+Math.floor(i()*(this.items.length-1));
        this.index=n??(this.index+a)%this.items.length,n===void 0&&this.invalidateUpcoming(),this.planMode=`${this.index}:${this.shuffle}:${this.repeat}`
      }
      else{
        let n=this.index+t;
        if(n<0||n>=this.items.length){
          if(this.repeat!=="all")return null;
          n=(n+this.items.length)%this.items.length
        }
        this.index=n,this.invalidateUpcoming()
      }
      return this.current
    }
    clear(){
      this.items=[],this.index=-1,this.name="",this.source=null,this.invalidateUpcoming()
    }
    
  }
  ;
  var Ae=(e,t=500)=>typeof e=="string"?e.slice(0,t):"",qt=(e,t,r=0)=>typeof e=="number"&&Number.isFinite(e)?Math.max(0,Math.min(t,e)):r,Nr=e=>e?`${e.local?"local":"online"}:${e.id}`:"";
  function Yi(e){
    if(!e?.playbackScope||!["lite","standard"].includes(e.settings?.platform))return"";
    let t=e.settings.platform;
    return`${e.playbackScope}:${t}:${e.accounts?.[t]?.userid||"guest"}`
  }
  function Ki(e){
    return!e||typeof e.id!="string"||!e.id||e.id.length>256?null:{
      id:e.id,title:Ae(e.title),artist:Ae(e.artist),album:Ae(e.album),hash:/^[a-f0-9]{32}$/i.test(e.hash||"")?e.hash:"",local:e.local===!0,duration:qt(e.duration,86400),format:Ae(e.format,16),quality:Ae(e.quality,32)
    }
    
  }
  function Qi(e){
    return!e||!["playlist","rank","library","search"].includes(e.kind)?null:{
      kind:e.kind,id:Ae(e.id,256),name:Ae(e.name),query:Ae(e.query)
    }
    
  }
  var Yt=class{
    constructor(t,r,i=()=>{
      
    }
    ){
      this.storage=t,this.key=`dog-music-playback-v1:${r}`,this.enabled=!!r,this.failed=i,this.lastQueue=""
    }
    safely(t){
      if(this.enabled)try{
        return t()
      }
      catch{
        this.warned||(this.warned=!0,this.failed())
      }
      
    }
    saveQueue(t){
      return this.safely(()=>{
        let r=JSON.stringify({
          version:1,items:t.items.map(Ki).filter(Boolean),name:Ae(t.name),source:Qi(t.source),shuffle:!!t.shuffle,repeat:["off","all","one"].includes(t.repeat)?t.repeat:"off"
        }
        );
        if(r.length>4*1024**2||t.items.length>1e4)throw new Error("Playback queue exceeds browser storage limit");
        r!==this.lastQueue&&(this.storage.setItem(this.key,r),this.lastQueue=r)
      }
      )
    }
    saveState(t,r){
      return this.safely(()=>this.storage.setItem(this.key+":position",JSON.stringify({
        current:Nr(t.current),index:t.index,position:qt(r.position,86400),volume:qt(r.volume,1,.65),muted:r.muted===!0
      }
      )))
    }
    read(t=[]){
      return this.safely(()=>{
        let r=this.storage.getItem(this.key);
        if(!r||r.length>4*1024**2)return null;
        let i=JSON.parse(r);
        if(i?.version!==1||!Array.isArray(i.items)||i.items.length>1e4)return null;
        let n={
          
        }
        ;
        try{
          n=JSON.parse(this.storage.getItem(this.key+":position"))||{
            
          }
          
        }
        catch{
          
        }
        let a=new Map(t.map(u=>[u.id,u])),s=i.items.map(Ki).filter(Boolean).map(u=>u.local?a.has(u.id)?{
          ...a.get(u.id),local:!0
        }
        :null:u).filter(Boolean);
        if(!s.length)return null;
        let o=Number.isInteger(n.index)&&Nr(s[n.index])===n.current?n.index:s.findIndex(u=>Nr(u)===n.current),l=o>=0?o:Math.min(Number.isInteger(n.index)?Math.max(0,n.index):0,s.length-1);
        return{
          items:s,index:l,name:Ae(i.name),source:Qi(i.source),shuffle:i.shuffle===!0,repeat:["off","all","one"].includes(i.repeat)?i.repeat:"off",position:o>=0?qt(n.position,s[l].duration||86400):0,volume:qt(n.volume,1,.65),muted:n.muted===!0
        }
        
      }
      )
    }
    
  }
  ;
  var Xi="dog-music-data-v2:";
  var Xt=class{
    constructor(t,r,i=Date.now){
      this.storage=t,this.prefix=Xi+r+":",this.now=i,this.entries=new Map,this.pending=new Map,this.generation=0
    }
    read(t){
      let r=this.entries.get(t);
      if(!r)try{
        let n=this.storage?.getItem(this.prefix+t);
        n&&n.length<=3145728&&(r=JSON.parse(n))
      }
      catch{
        
      }
      let i=this.now()-r?.time;
      return!r||!Number.isFinite(r.time)||i<0||i>=36e5||!("value"in r)?null:(this.entries.set(t,r),r)
    }
    async get(t,r,i=!1){
      let n=!i&&this.read(t);
      if(n)return structuredClone(n.value);
      if(this.pending.has(t))return structuredClone(await this.pending.get(t));
      let a=this.generation,s=(async()=>{
        let o=await r();
        if(a!==this.generation)return o;
        let l={
          time:this.now(),value:structuredClone(o)
        }
        ;
        for(this.entries.delete(t),this.entries.set(t,l);
        this.entries.size>80;
        )this.entries.delete(this.entries.keys().next().value);
        try{
          let u=JSON.stringify(l);
          this.prune(u.length),u.length<=3145728&&this.storage?.setItem(this.prefix+t,u)
        }
        catch{
          
        }
        return o
      }
      )();
      this.pending.set(t,s);
      try{
        return structuredClone(await s)
      }
      finally{
        this.pending.get(t)===s&&this.pending.delete(t)
      }
      
    }
    prune(t=0){
      if(!this.storage)return;
      let r=[],i=t;
      for(let n=0;
      n<this.storage.length;
      n++){
        let a=this.storage.key(n);
        if(!a?.startsWith(Xi))continue;
        let s=this.storage.getItem(a)||"",o=0;
        try{
          o=JSON.parse(s).time||0
        }
        catch{
          
        }
        r.push({
          key:a,time:o,bytes:s.length
        }
        ),i+=s.length
      }
      for(r.sort((n,a)=>n.time-a.time);
      r.length&&(r.length>=80||i>3145728||this.now()-r[0].time>=36e5);
      ){
        let n=r.shift();
        this.storage.removeItem(n.key),i-=n.bytes
      }
      
    }
    clear(){
      this.generation++,this.pending.clear(),this.entries.clear();
      try{
        for(let t=this.storage.length-1;
        t>=0;
        t--){
          let r=this.storage.key(t);
          r?.startsWith(this.prefix)&&this.storage.removeItem(r)
        }
        
      }
      catch{
        
      }
      
    }
    
  }
  ;
  var Gt=class{
    constructor(t,r,i){
      Object.assign(this,{
        apply:t,save:r,failed:i,current:"light",confirmed:"light",revision:0,pending:!1,desired:null
      }
      )
    }
    sync(t,r=this.revision){
      return!this.pending&&r===this.revision&&(this.current=this.confirmed=t==="dark"?"dark":"light",this.apply(this.current)),this.current
    }
    toggle(){
      this.revision++,this.current=this.desired=this.current==="dark"?"light":"dark",this.apply(this.current),this.pending||this.flush()
    }
    async flush(){
      this.pending=!0;
      try{
        for(;
        this.desired!==null;
        ){
          let t=this.desired;
          if(this.desired=null,t!==this.confirmed)try{
            await this.save(t),this.confirmed=t
          }
          catch(r){
            this.desired===null&&(this.current=this.confirmed,this.apply(this.current)),this.failed(r)
          }
          
        }
        
      }
      finally{
        this.pending=!1
      }
      
    }
    
  }
  ;
  function Gi(e,t,r){
    let i=r&&new Set(r),n=e.filter(a=>(!i||i.has(a.id))&&(t==="all"||["done","failed","cancelled"].includes(a.state)));
    return{
      body:{
        scope:t,ids:n.map(a=>a.id),confirm:!0
      }
      ,count:n.length,title:t==="all"?"清空下载任务":"清除任务记录",message:t==="all"?`确定清除这 ${n.length} 条任务？其中正在下载、等待中和暂停的任务会停止。`:`确定清除这 ${n.length} 条已结束的任务记录？清除后无法在应用内恢复。`
    }
    
  }
  var Zt=class{
    constructor(t,r=()=>{
      
    }
    ,i=()=>{
      
    }
    ){
      this.prepare=t,this.dispose=r,this.changed=i,this.targets=new Map,this.ready=new Map,this.failed=new Set,this.active=null,this.revision=0
    }
    setTargets(t,{
      start:r=!0
    }
    ={
      
    }
    ){
      this.suspended=!r,this.targets=new Map(t.slice(0,2).map(i=>[i.key,i]));
      for(let[i,n]of this.ready)this.targets.has(i)||(this.dispose(n),this.ready.delete(i));
      for(let i of this.failed)this.targets.has(i)||this.failed.delete(i);
      this.changed(),this.run()
    }
    clear(){
      this.revision++,this.setTargets([])
    }
    status(t){
      return this.targets.has(t)?this.ready.has(t)?"已预缓存":this.failed.has(t)?"预缓存失败":this.active===t?"预缓存中":"等待预缓存":""
    }
    take(t){
      let r=this.ready.get(t);
      return this.ready.delete(t),r
    }
    async run(){
      if(this.active!==null||this.suspended)return;
      let t=[...this.targets.values()].find(i=>!this.ready.has(i.key)&&!this.failed.has(i.key));
      if(!t)return;
      this.active=t.key;
      let r=this.revision;
      this.changed();
      try{
        let i=await this.prepare(t);
        r===this.revision&&this.targets.has(t.key)?this.ready.set(t.key,i):this.dispose(i)
      }
      catch{
        r===this.revision&&this.targets.has(t.key)&&this.failed.add(t.key)
      }
      finally{
        this.active=null,this.changed(),this.run()
      }
      
    }
    
  }
  ;
  var an=oa(nn(),1),{
    libraryFinder:on,libraryMatcher:Uo,savedPlaylistCount:sn
  }
  =an.default;
  function ln({
    snapshot:e,command:t,error:r,spectrumRequested:i=()=>{
      
    }
    
  }
  ){
    let n=document.querySelector("#immersive-player-dialog"),a=document.querySelector("#immersive-player-frame"),s=!1,o=null;
    function l(g,v){
      s&&a.contentWindow.postMessage({
        channel:"dog-music-player",type:g,value:v
      }
      ,location.origin)
    }
    function u(){
      if(!n.open||!s)return;
      let g=e();
      g.queue===o?delete g.queue:o=g.queue,l("state",g)
    }
    function p(){
      if(a.getAttribute("src"))return;
      let g=document.querySelector('script[src*="app.js"]')?.dataset.version||"0";
      a.src=`player.html?v=${g}`
    }
    function h(){
      n.close()
    }
    return n.addEventListener("close",()=>{
      i(!1),l("visible",!1),document.querySelector("#open-player").focus()
    }
    ),window.addEventListener("message",async g=>{
      if(g.origin!==location.origin||g.source!==a.contentWindow||g.data?.channel!=="dog-music-player")return;
      let{
        type:v,value:b
      }
      =g.data;
      if(v==="ready"){
        s=!0,o=null,l("visible",n.open),u();
        return
      }
      if(n.open){
        if(v==="spectrum-request"){
          i(b===!0?!0:b?.enabled===!0?b:!1);
          return
        }
        if(v==="close"){
          h();
          return
        }
        if(v==="command")try{
          await t(b),u()
        }
        catch(T){
          l("error",T.message),r(T.message)
        }
        
      }
      
    }
    ),{
      sync:u,clock(g){
        n.open&&l("clock",g)
      }
      ,spectrum(g){
        n.open&&l("spectrum",g)
      }
      ,notify(g){
        n.open&&l("error",g)
      }
      ,prepare:p,isOpen:()=>n.open,open(){
        p(),n.open||n.showModal(),l("visible",!0),u(),a.focus()
      }
      
    }
    
  }
  function cn(e){
    let t=er(e);
    if(t.length)return t.map(({
      time:n,text:a
    }
    )=>({
      time:n,text:a
    }
    ));
    let r=[],i=Number(String(e).match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1e3;
    for(let n of String(e||"").split(/\r?\n/)){
      let a=n.replace(/\[[^\]]*\]/g,"").trim();
      if(a)for(let s of n.matchAll(/\[(\d+):(\d{1,2}(?:\.\d+)?)\]/g)){
        let o=Number(s[2]);
        o<60&&r.push({
          time:Math.max(0,Number(s[1])*60+o+i),text:a
        }
        )
      }
      
    }
    return r.sort((n,a)=>n.time-a.time)
  }
  function er(e){
    let t=[],r=String(e||""),i=Number(r.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1e3,n=(a,s)=>Number(a)*60+Number(s);
    for(let a of r.split(/\r?\n/)){
      let s=a.match(/^\[(\d+),(\d+)\](.*)$/);
      if(s){
        let p=Math.max(0,Number(s[1])/1e3+i),h=Number(s[2])/1e3,g=[...s[3].matchAll(/<(\d+),(\d+),\d+>([^<]*)/g)].map(v=>({
          time:p+Number(v[1])/1e3,duration:Number(v[2])/1e3,text:v[3]
        }
        )).filter(v=>v.text);
        g.length&&t.push({
          time:p,end:p+h,text:g.map(v=>v.text).join(""),words:g
        }
        );
        continue
      }
      let o=a.match(/^\[(\d+):(\d{1,2}(?:\.\d+)?)\](.*)$/);
      if(!o||Number(o[2])>=60)continue;
      let l=[...o[3].matchAll(/<(\d+):(\d{1,2}(?:\.\d+)?)>([^<]*)/g)].filter(p=>Number(p[2])<60),u=l.map((p,h)=>({
        time:Math.max(0,n(p[1],p[2])+i),duration:Math.max(0,l[h+1]?n(l[h+1][1],l[h+1][2])-n(p[1],p[2]):.5),text:p[3]
      }
      )).filter(p=>p.text);
      u.length&&t.push({
        time:Math.max(0,n(o[1],o[2])+i),text:u.map(p=>p.text).join(""),words:u
      }
      )
    }
    return t.sort((a,s)=>a.time-s.time)
  }
  var Na=Object.freeze({
    enabled:!1,layout:"double",locked:!1,x:.5,y:.88,fontSize:28,opacity:0,karaoke:!0,activeColor:null,inactiveColor:null
  }
  ),Or=(e,t,r)=>Math.max(t,Math.min(r,e));
  function tr(e={
    
  }
  ){
    let t={
      ...Na
    }
    ;
    if(!e||typeof e!="object")return t;
    for(let r of["enabled","locked","karaoke"])typeof e[r]=="boolean"&&(t[r]=e[r]);
    ["double","horizontal","vertical-single","vertical-double"].includes(e.layout)&&(t.layout=e.layout),e.layout==="vertical"&&(t.layout="vertical-double");
    for(let r of["activeColor","inactiveColor"])typeof e[r]=="string"&&/^#[0-9a-f]{6}$/i.test(e[r])&&(t[r]=e[r].toUpperCase());
    for(let[r,i,n]of[["x",0,1],["y",0,1],["fontSize",16,64],["opacity",0,1]])typeof e[r]=="number"&&Number.isFinite(e[r])&&(t[r]=Or(e[r],i,n));
    return t
  }
  function rr(e,t,r){
    let n=Math.max(0,t.width-r.width-16),a=Math.max(0,t.height-r.height-16);
    return{
      left:8+n*e.x,top:8+a*e.y,roomX:n,roomY:a
    }
    
  }
  function dn(e,t=""){
    let r=er(t),i=er(e);
    return r.length?r:i.length?i:cn(e)
  }
  function un(e,t,r=0){
    let i=e.findLastIndex(l=>l.time<=t),n=i>=0?e[i]:null,a=e[i+1]||null;
    if(!n)return{
      index:i,current:null,next:a,progress:0
    }
    ;
    let s=n.end??a?.time??(r>n.time?r:n.time+5),o=Or((t-n.time)/Math.max(.001,s-n.time),0,1);
    return{
      index:i,current:n,next:a,progress:o
    }
    
  }
  function Ir(e,t){
    return Or((t-e.time)/Math.max(.001,e.duration),0,1)
  }
  function pn(e,t){
    if(t<0)return{
      top:e[0]||null,bottom:e[1]||null,activeSlot:-1
    }
    ;
    let r=t%2,i=e[t+1]||e[t-1]||null;
    return{
      top:r===0?e[t]:i,bottom:r===1?e[t]:i,activeSlot:r
    }
    
  }
  var fn="dog-music-floating-lyrics-v1",Fr=e=>Math.max(0,Math.min(1,e));
  function mn({
    snapshot:e,changed:t=()=>{
      
    }
    
  }
  ){
    let r;
    try{
      r=tr(JSON.parse(localStorage.getItem(fn)))
    }
    catch{
      r=tr()
    }
    let i=document.createElement("section");
    i.id="floating-lyrics",i.tabIndex=0,i.dataset.controlsVisible="false",i.setAttribute("aria-label","悬浮歌词"),i.setAttribute("popover","manual");
    let n=typeof i.showPopover=="function",a=()=>n&&i.matches(":popover-open");
    i.innerHTML='<div class="fl-bar"><div class="fl-actions"><button type="button" data-fl="lock" aria-label="锁定歌词位置"></button><button type="button" data-fl="settings" aria-label="歌词外观设置" aria-expanded="false">⚙</button><button type="button" data-fl="close" aria-label="关闭悬浮歌词">\xD7</button></div></div><div class="fl-copy"><div class="fl-line fl-current"></div><div class="fl-line fl-next"></div></div><div class="fl-settings" hidden><div class="fl-settings-head"><strong>歌词外观</strong><button type="button" data-fl="settings" aria-label="收起歌词设置">\xD7</button></div><label>显示方式<select aria-label="悬浮歌词显示方式"><option value="horizontal">横向单行</option><option value="double">横向双行</option><option value="vertical-single">竖向单行</option><option value="vertical-double">竖向双行</option></select></label><label>字号 <output data-output="fontSize"></output><input type="range" data-pref="fontSize" aria-label="悬浮歌词字号" min="16" max="64" step="1"></label><label>文字透明度 <output data-output="opacity"></output><input type="range" data-pref="opacity" aria-label="悬浮歌词文字透明度" min="0" max="100" step="1"></label><label class="fl-check"><input type="checkbox" data-pref="karaoke" aria-label="歌词逐字变色">逐字变色</label><p class="fl-timing"></p><button type="button" data-fl="reset">恢复默认位置</button></div>',document.body.append(i);
    let s=document.createElement("div");
    s.className="fl-colors",s.innerHTML='<label>已唱歌词颜色<span class="fl-color-fields"><input type="color" data-pref="activeColor" aria-label="已唱歌词取色盘"><input type="text" data-color-code="activeColor" aria-label="已唱歌词色号" maxlength="7" spellcheck="false" placeholder="#2478EF"></span></label><label>未唱歌词颜色<span class="fl-color-fields"><input type="color" data-pref="inactiveColor" aria-label="未唱歌词取色盘"><input type="text" data-color-code="inactiveColor" aria-label="未唱歌词色号" maxlength="7" spellcheck="false" placeholder="#637089"></span></label><button type="button" data-fl="reset-colors">恢复默认颜色</button>',i.querySelector(".fl-check").before(s);
    let o=i.querySelector(".fl-current"),l=i.querySelector(".fl-next"),u=document.querySelector("#floating-lyrics-toggle"),p=i.querySelector(".fl-settings"),h={
      
    }
    ,g=[],v="",b="",T=[],q=null,V=0,J=0,_;
    function Q(y=!1){
      clearTimeout(_),!(!y&&(!p.hidden||q||i.querySelector(".fl-bar :focus-visible")))&&(i.dataset.controlsVisible="false")
    }
    function Y(){
      !r.enabled||z()||(clearTimeout(_),i.dataset.controlsVisible="true",_=setTimeout(()=>Q(),5e3))
    }
    function Ee(y){
      if(!r.enabled||z()||i.hidden)return!1;
      let S=i.getBoundingClientRect();
      return y.clientX>=S.left&&y.clientX<=S.right&&y.clientY>=S.top&&y.clientY<=S.bottom
    }
    document.addEventListener("pointermove",y=>{
      y.pointerType!=="touch"&&(Ee(y)?Y():Q())
    }
    ,{
      capture:!0,passive:!0
    }
    ),document.addEventListener("pointerout",y=>{
      y.relatedTarget||Q()
    }
    ,{
      passive:!0
    }
    ),i.addEventListener("focusin",Y),i.addEventListener("focusout",()=>setTimeout(()=>{
      i.contains(document.activeElement)||Q()
    }
    ,0));
    let z=()=>!!document.querySelector("#immersive-player-dialog[open]");
    function G(){
      try{
        localStorage.setItem(fn,JSON.stringify(r))
      }
      catch{
        
      }
      
    }
    function oe(){
      if(!r.enabled||z())return;
      let y=i.getBoundingClientRect(),S=rr(r,{
        width:innerWidth,height:innerHeight
      }
      ,{
        width:y.width,height:y.height
      }
      );
      i.style.left=`${S.left}px`,i.style.top=`${S.top}px`
    }
    function Ke(){
      if(!r.enabled||z()){
        Q(!0),a()&&i.hidePopover(),i.hidden=!0,cancelAnimationFrame(V),V=0;
        return
      }
      let y=[...document.querySelectorAll("dialog[open]")],S=y.findLast(E=>E.contains(document.activeElement)&&!i.contains(document.activeElement))||y.at(-1)||document.body;
      i.parentElement!==S&&(a()&&i.hidePopover(),S.append(i)),i.hidden=!1,n&&!a()&&i.showPopover(),oe(),h.track&&Ce()
    }
    function D(){
      i.dataset.layout=r.layout,i.dataset.locked=String(r.locked),i.style.setProperty("--fl-font",`${r.fontSize}px`),i.style.setProperty("--fl-opacity",String(1-r.opacity));
      let y=document.documentElement.dataset.theme==="dark";
      for(let[E,Ye,he]of[["activeColor","--fl-played",y?"#8BE9FF":"#2478EF"],["inactiveColor","--fl-pending",y?"#F1F5FF":"#637089"]])r[E]?i.style.setProperty(Ye,r[E]):i.style.removeProperty(Ye),i.querySelector(`[data-pref="${E}"]`).value=r[E]||he,i.querySelector(`[data-color-code="${E}"]`).value=r[E]||he;
      let S=i.querySelector('[data-fl="lock"]');
      S.textContent=r.locked?"\u{1F512}":"\u{1F513}",S.setAttribute("aria-label",r.locked?"解锁歌词位置":"锁定歌词位置"),S.setAttribute("aria-pressed",String(r.locked)),i.setAttribute("aria-description",r.locked?"歌词位置已锁定，鼠标移入显示操作按钮。":"可拖动歌词，方向键微调位置，鼠标移入显示操作按钮。"),i.querySelector("select").value=r.layout;
      for(let E of["fontSize","opacity"])i.querySelector(`[data-pref="${E}"]`).value=E==="opacity"?Math.round(r[E]*100):r[E],i.querySelector(`[data-output="${E}"]`).textContent=E==="opacity"?`${Math.round(r[E]*100)}%`:`${r[E]} px`;
      i.querySelector('[data-pref="karaoke"]').checked=r.karaoke,u?.setAttribute("aria-pressed",String(r.enabled)),u?.setAttribute("aria-label",r.enabled?"关闭悬浮歌词":"开启悬浮歌词")
    }
    function M(y){
      r=tr({
        ...r,...y
      }
      ),G(),D(),b="",Ke(),te(),r.enabled?Ce():(cancelAnimationFrame(V),V=0),t()
    }
    function j(){
      D(),p.hidden=!p.hidden,i.querySelector('[data-fl="settings"]').setAttribute("aria-expanded",String(!p.hidden)),Y(),oe()
    }
    function X(y,S,E){
      if(S.replaceChildren(),S.scrollTop=0,S.scrollLeft=0,S.classList.toggle("fl-active",E),S.classList.toggle("fl-inactive",!E),!y)return;
      let Ye=y.words||[{
        text:y.text
      }
      ];
      for(let he of Ye){
        let H=typeof Intl.Segmenter=="function"?[...new Intl.Segmenter("zh",{
          granularity:"grapheme"
        }
        ).segment(he.text)].map(ge=>ge.segment):[...he.text];
        H.forEach((ge,Gn)=>{
          let jt=document.createElement("span");
          jt.textContent=ge,E&&(jt.className="fl-char",T.push({
            span:jt,word:y.words?he:null,index:Gn,count:H.length
          }
          )),S.append(jt)
        }
        )
      }
      
    }
    function te(){
      if(!r.enabled||z())return;
      let y=!h.paused&&!document.hidden?Math.max(0,(performance.now()-J)/1e3):0,S=Math.min(h.duration||1/0,(h.position||0)+y),E=un(g,S,h.duration),Ye=`${v}:${E.index}:${r.karaoke}:${r.layout}`;
      if(b!==Ye){
        b=Ye,T=[];
        let H=h.track?g.length?"前奏 \xB7 即将开始":h.lyricsStatus||"暂无歌词":"选择歌曲开始播放";
        if(["double","vertical-double"].includes(r.layout)&&g.length){
          let ge=pn(g,E.index);
          X(ge.top,o,ge.activeSlot===0),X(ge.bottom,l,ge.activeSlot===1),i.dataset.activeSlot=String(ge.activeSlot)
        }
        else X(E.current||{
          text:H
        }
        ,o,!!E.current),X(r.layout==="vertical-single"?null:E.next||(!g.length&&h.track?{
          text:`${h.track.title} \xB7 ${h.track.artist||""}`
        }
        :null),l,!1),i.dataset.activeSlot="0";
        i.dataset.timing=E.current?.words?"word":"line"
      }
      for(let H of T){
        let ge=r.karaoke?Fr((H.word?Ir(H.word,S):E.progress)*H.count-H.index):1;
        H.span.style.setProperty("--fl-fill",`${ge*100}%`)
      }
      let he=T.find(H=>(H.word?Ir(H.word,S):E.progress)*H.count-H.index<1)||T.at(-1);
      if(r.layout.startsWith("vertical-")){
        let H=i.querySelector(".fl-line.fl-active");
        H&&H.scrollHeight>H.clientHeight&&he&&(H.scrollTop=Math.max(0,he.span.offsetTop-H.offsetTop-H.clientHeight/2))
      }
      r.layout==="horizontal"&&o.scrollWidth>o.clientWidth&&he&&(o.scrollLeft=Math.max(0,he.span.offsetLeft-o.offsetLeft-o.clientWidth/2))
    }
    function Qe(){
      V=0,te(),r.enabled&&!z()&&!h.paused&&!document.hidden&&(V=requestAnimationFrame(Qe))
    }
    function Ce(){
      h=e(),J=performance.now();
      let y=JSON.stringify([h.track?.id,h.lyrics,h.wordLyrics,h.lyricsStatus]);
      y!==v&&(v=y,g=dn(h.lyrics,h.wordLyrics),b=""),i.querySelector(".fl-timing").textContent=g.some(S=>S.words)?"当前歌曲支持字级时间同步。":"当前歌曲仅有行级时间，变色按整句时长渐进。",te(),!V&&r.enabled&&!z()&&!h.paused&&!document.hidden&&(V=requestAnimationFrame(Qe)),(h.paused||!r.enabled||z())&&(cancelAnimationFrame(V),V=0)
    }
    i.addEventListener("click",y=>{
      y.stopPropagation();
      let S=y.target.closest("[data-fl]")?.dataset.fl;
      S==="lock"&&M({
        locked:!r.locked
      }
      ),S==="close"&&M({
        enabled:!1
      }
      ),S==="settings"&&j(),S==="reset"&&M({
        x:.5,y:.88
      }
      ),S==="reset-colors"&&M({
        activeColor:null,inactiveColor:null
      }
      )
    }
    ),i.addEventListener("input",y=>{
      y.stopPropagation();
      let S=y.target.dataset.pref;
      S&&M({
        [S]:S.endsWith("Color")?y.target.value:S==="karaoke"?y.target.checked:Number(y.target.value)/(S==="opacity"?100:1)
      }
      );
      let E=y.target.dataset.colorCode;
      E&&/^#[0-9a-f]{6}$/i.test(y.target.value.trim())&&M({
        [E]:y.target.value.trim()
      }
      )
    }
    ),i.addEventListener("change",y=>{
      let S=y.target.dataset.colorCode;
      if(!S)return;
      y.stopPropagation();
      let E=y.target.value.trim();
      /^#[0-9a-f]{6}$/i.test(E)?M({
        [S]:E
      }
      ):D()
    }
    ),i.querySelector("select").addEventListener("change",y=>{
      y.stopPropagation(),M({
        layout:y.target.value
      }
      )
    }
    ),i.addEventListener("keydown",y=>{
      if(y.key==="Escape"&&!p.hidden){
        y.preventDefault(),y.stopPropagation(),j();
        return
      }
      if(y.target!==i||r.locked||!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(y.key))return;
      y.preventDefault(),y.stopPropagation();
      let S=rr(r,{
        width:innerWidth,height:innerHeight
      }
      ,i.getBoundingClientRect()),E=y.shiftKey?20:5;
      M({
        x:r.x+(y.key==="ArrowLeft"?-E:y.key==="ArrowRight"?E:0)/(S.roomX||1),y:r.y+(y.key==="ArrowUp"?-E:y.key==="ArrowDown"?E:0)/(S.roomY||1)
      }
      )
    }
    ),i.addEventListener("pointerdown",y=>{
      if(Y(),r.locked||y.button!==0||y.target.closest("button,input,select")||!p.hidden&&y.target.closest(".fl-settings"))return;
      y.preventDefault();
      let S=i.getBoundingClientRect();
      q={
        id:y.pointerId,dx:y.clientX-S.left,dy:y.clientY-S.top
      }
      ,i.setPointerCapture(y.pointerId),i.classList.add("fl-dragging")
    }
    ),i.addEventListener("pointermove",y=>{
      if(!q||q.id!==y.pointerId)return;
      let S=i.getBoundingClientRect(),E=rr(r,{
        width:innerWidth,height:innerHeight
      }
      ,S);
      r.x=Fr((y.clientX-q.dx-8)/(E.roomX||1)),r.y=Fr((y.clientY-q.dy-8)/(E.roomY||1)),oe()
    }
    );
    function kr(){
      q&&(q=null,i.classList.remove("fl-dragging"),G(),Y())
    }
    return i.addEventListener("pointerup",kr),i.addEventListener("pointercancel",kr),i.addEventListener("lostpointercapture",kr),window.addEventListener("resize",()=>{
      oe(),te()
    }
    ),new ResizeObserver(()=>{
      oe(),te()
    }
    ).observe(i),new MutationObserver(Ke).observe(document.body,{
      attributes:!0,subtree:!0,attributeFilter:["open"]
    }
    ),document.addEventListener("visibilitychange",Ce),u?.addEventListener("click",()=>M({
      enabled:!r.enabled
    }
    )),D(),Ke(),{
      sync:Ce,toggle(){
        M({
          enabled:!r.enabled
        }
        )
      }
      ,get enabled(){
        return r.enabled
      }
      
    }
    
  }
  var Oa='input, textarea, select, button, a[href], [role="button"], [role="checkbox"], [role="slider"], [role="textbox"], [contenteditable]:not([contenteditable="false"])';
  function hn(e,{
    toggle:t,enabled:r=!0,blocked:i=!1
  }
  ){
    return!r||i||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.code!=="Space"&&e.key!==" "||e.target?.isContentEditable||e.target?.closest?.(Oa)?!1:(e.preventDefault(),e.repeat||t(),!0)
  }
  function gn({
    read:e,paint:t,visible:r=()=>!document.hidden,schedule:i=requestAnimationFrame,cancel:n=cancelAnimationFrame
  }
  ){
    let a=0,s=!1;
    function o(){
      if(s)return;
      let l=e();
      r()&&t(l),l.paused||!r()?(a&&n(a),a=0):a||(a=i(()=>{
        a=0,o()
      }
      ))
    }
    return{
      sync:o,dispose(){
        s=!0,a&&n(a),a=0
      }
      
    }
    
  }
  function Ia(e,t){
    return!Number.isFinite(e)||!Number.isFinite(t)||t<=0?0:Math.max(0,Math.min(1,e/t))
  }
  function yn(e){
    let t=document.createElement("div");
    t.className="smooth-seek";
    let r=document.createElement("i"),i=document.createElement("i");
    r.className="seek-fill",i.className="seek-thumb",r.setAttribute("aria-hidden","true"),i.setAttribute("aria-hidden","true"),e.before(t),t.append(r,i,e);
    let n=-1;
    function a(s,o){
      let l=Ia(s,o);
      l!==n&&(n=l,r.style.transform=`scaleX(${l})`,i.style.transform=`translate3d(${l*100}%, 0, 0)`)
    }
    return e.addEventListener("input",()=>a(Number(e.value),Number(e.max))),{
      paint(s,o){
        e.max=Number.isFinite(o)?Math.max(0,o):0,e.value=Number.isFinite(s)?s:0,a(Number(e.value),Number(e.max))
      }
      
    }
    
  }
  function Fa(e,t=48,r=48e3){
    let i=r/2/e.length,n=40,a=Math.min(16e3,r*.475);
    return Array.from({
      length:t
    }
    ,(s,o)=>{
      let l=n*Math.pow(a/n,o/t),u=n*Math.pow(a/n,(o+1)/t),p=Math.min(e.length-1,Math.max(1,Math.floor(l/i))),h=Math.min(e.length,Math.max(p+1,Math.ceil(u/i))),g=0;
      for(let v=p;
      v<h;
      v++)g+=e[v]||0;
      return g/(h-p)/255
    }
    )
  }
  function bn({
    contextFactory:e=()=>new AudioContext,origin:t=location.origin
  }
  ={
    
  }
  ){
    let r,i,n,a,s,o="",l="",u=new WeakMap,p=null;
    async function h(){
      if(p)return p;
      p=(async()=>{
        try{
          return r||=e(),r.state==="suspended"&&await r.resume(),r.state==="running"
        }
        catch{
          return!1
        }
        
      }
      )();
      try{
        return await p
      }
      finally{
        p=null
      }
      
    }
    function g(){
      s&&i&&s.disconnect(i),a=s=null,o=""
    }
    function v(b=""){
      l=b==="reactor"?"reactor":"",i&&(i.smoothingTimeConstant=l==="reactor"?.75:.18)
    }
    return{
      resume:h,sample(b){
        if(!r||r.state!=="running"||!b||b.paused||!b.currentSrc||new URL(b.currentSrc,t).origin!==t)return null;
        try{
          i||(i=r.createAnalyser(),i.fftSize=2048,i.minDecibels=-90,i.maxDecibels=-10,i.smoothingTimeConstant=l==="reactor"?.75:.18,n=new Uint8Array(i.frequencyBinCount)),a!==b&&(g(),s=u.get(b),s||(s=r.createMediaElementSource(b),s.connect(r.destination),u.set(b,s)),s.connect(i),a=b);
          let T=o!==b.currentSrc;
          T&&(i.smoothingTimeConstant=0),i.getByteFrequencyData(n),T&&(i.smoothingTimeConstant=l==="reactor"?.75:.18),o=b.currentSrc;
          let q=Fa(n,48,r.sampleRate||48e3);
          return l==="reactor"&&(q.raw=n.slice(),q.sampleRate=r.sampleRate||48e3),q
        }
        catch{
          return null
        }
        
      }
      ,setTemplate:v,stop:g,release(b){
        a===b&&g(),u.get(b)?.disconnect(),u.delete(b)
      }
      
    }
    
  }
  var _a=Object.freeze({
    128:"标准音质",320:"高品质",flac:"无损 FLAC",high:"Hi-Res",super:"DSD",viper_tape:"蝰蛇母带",viper_clear:"蝰蛇超清",viper_atmos:"蝰蛇全景声",multitrack:"多轨音质"
  }
  );
  function vn(e){
    let t=Array.isArray(e?.vip_qualities)?[...new Set(e.vip_qualities.map(String))]:[];
    if(!t.length)return"";
    let r=t.map(n=>_a[n]||n).join("、");
    return`${Array.isArray(e?.free_qualities)&&e.free_qualities.length>0?"部分音质需要 VIP":"当前没有免费可用音质"}：${r}`
  }
  var ir=new Ji,$t="/app/kugou-music",c=e=>document.querySelector(e),f=e=>String(e??"").replace(/[&<>"']/g,t=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }
  )[t]),w=e=>`<svg aria-hidden="true"><use href="#i-${e}"/></svg>`,ye={
    recommend:"推荐",playlists:"我的歌单",webradio:"网络电台",ranks:"热榜发现",newsongs:"新歌速递",search:"搜索音乐",downloads:"下载中心",library:"本地曲库",settings:"应用设置",mypod:"我的播客"
  }
  ,wn={
    running:"正在下载",waiting:"等待中",paused:"已暂停",done:"已完成",failed:"下载失败",cancelled:"已取消"
  }
  ,Rt={
    highest:"最高可用音质",super:"DSD",high:"Hi-Res",flac:"无损 FLAC",320:"320K",128:"128K"
  }
  ,d,O=ye[location.hash.slice(1)]?location.hash.slice(1):"recommend",de=[],kt=[],x=[],je=null,nt=[],B="daily",Nt=0,Le=0,ht=!1,nr=!1,pt=1,ar="",gt="",qn=new Set,N=null,yt=!1,fr="",Ne="",K=1,ie=0,W=new Set,Lt="all",Z=null,tt=null,mr=null,Ue="kugou",ft=0,se=0,hr="grid",Oe="",Me="created",mt="desc",F=null,_r;
  try{
    let e=localStorage.getItem("kugou-library-sort"),t=localStorage.getItem("kugou-library-sort-order");
    ["created","title","artist"].includes(e)&&(Me=e),["asc","desc"].includes(t)&&(mt=t)
  }
  catch{
    
  }
  var Ot=!1,Rr=!1,or,sr=new Set,pe=new Set,Tn=!1,$n="";
  async function Ra(){
    try{
      let e=await C("/favorites/ids"),t=new Set(e.ids.map(String)),r=t.size!==pe.size||[...t].some(i=>!pe.has(i));
      pe=t,Tn=!0,r&&(ae(),I())
    }
    catch{
      
    }
    
  }
  var fe,Ve="",Tt="v=2";
  function le(e,t=!1){
    return fe.get(e,()=>C(e+(e.includes("?")?"&":"?")+"refresh=1"),t)
  }
  function bt(e,t=d.settings.platform){
    return`/playlists/${encodeURIComponent(e)}/tracks?platform=${t}`
  }
  var It=!1,rt,lt=()=>null,k=new Audio,m=new Qt,Ft=null,Kr="",Dt=!1,kn=0,we=null,at=e=>e?`${e.local?"local":"online"}:${e.id}`:"";
  function Qr(){
    return F&&at(F)===at(m.current)?Number.isFinite(k.currentTime)?k.currentTime:0:we?.key===at(m.current)?we.position:0
  }
  function Je(e=!1,t=!1){
    !Ft||Dt||(t&&Ft.saveQueue(m),(e||performance.now()-kn>2e3)&&(Ft.saveState(m,{
      position:Qr(),volume:k.volume,muted:k.muted
    }
    ),kn=performance.now()))
  }
  function Da(e){
    Dt=!0,Kr=e;
    try{
      let t;
      try{
        t=localStorage
      }
      catch{
        
      }
      Ft=new Yt(t,e,()=>$("浏览器无法保存播放记录，请检查存储权限或可用空间。"));
      let r=Ft.read(d.library);
      r&&(m.items=r.items,m.index=r.index,m.name=r.name,m.source=r.source,m.shuffle=r.shuffle,m.repeat=r.repeat,m.invalidateUpcoming(),we={
        key:at(m.current),position:r.position
      }
      ,k.volume=r.volume,k.muted=r.muted,c("#volume").value=Math.round(r.volume*100),c("#player-title").textContent=m.current.title,c("#player-artist").textContent=m.current.artist),me(),ae(),vr(),mvSync()
    }
    finally{
      Dt=!1
    }
    Je(!0,!0)
  }
  var ve=0,_t=[],Dr=!1,Ur=!1,Yr=null,ce=new Map,Ut=0;
  k.volume=.65;
  var Sn;
  function $(e){
    c("#toast").textContent=e,c("#toast").classList.add("show"),clearTimeout(Sn),Sn=setTimeout(()=>c("#toast").classList.remove("show"),4500)
  }
  async function C(e,t,r){
    let i=await fetch($t+"/api"+e,{
      signal:r,method:t===void 0?"GET":"POST",headers:t===void 0?{
        
      }
      :{
        "Content-Type":"application/json","X-CSRF-Token":d?.csrf||""
      }
      ,body:t===void 0?void 0:JSON.stringify(t)
    }
    ),n;
    try{
      n=await i.json()
    }
    catch{
      throw new Error("服务暂不可用，请检查应用是否已启动")
    }
    if(!i.ok)throw new Error(n.error?.message||"请求失败");
    return n
  }
  var Ua=ui({
    api:C,base:$t,esc:f
  }
  ),ze=()=>d.settings.platform==="lite"?"酷狗音乐概念版":"酷狗音乐",Ie=e=>e>=1024**3?(e/1024**3).toFixed(2)+" GB":(e/1024**2).toFixed(1)+" MB",gr=e=>`${Math.floor((e||0)/60).toString().padStart(2,"0")}:${Math.floor((e||0)%60).toString().padStart(2,"0")}`,A=(e,t,r="",i="")=>`<button class="btn ${r}" type="button" data-action="${t}" ${i}>${e}</button>`,$e=(e,t,r="")=>`<div class="page-head"><div><h1>${f(e)}</h1><p>${f(t)}</p></div><div class="head-actions">${r}</div></div>`,ee=e=>`<div class="empty-note">${w("info")} ${f(e)}</div>`;
  function Ln(){
    return`<select data-setting="platform" aria-label="使用接口"><option value="standard" ${d.settings.platform==="standard"?"selected":""}>酷狗音乐</option><option value="lite" ${d.settings.platform==="lite"?"selected":""}>酷狗音乐概念版</option></select>`
  }
  function coverSrc(e){
    if(!e)return"";
    if(/^\/\//.test(e))e="http:"+e;
    if(!/^https?:/i.test(e))return e;
    return /(^|\.)kugou\.com/i.test(e)?`${$t}/api/image?u=${encodeURIComponent(e)}`:e
  }
  function ja(e,t="art"){
    let r=e.cover?coverSrc(e.cover):"";
    return`<div class="${t}" style="background:linear-gradient(135deg,#516c9b,#a7b5ce);overflow:hidden"><span class="art-word">${f(e.name?.slice(0,6)||"MUSIC")}</span>${w("music")}${r?`<img src="${f(r)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('has-cover')" onerror="this.style.display='none'" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1">`:""}</div>`
  }
  function Xr(){
    return`<div class="toolbar"><span class="muted">${ie||x.length} 首歌曲</span><div class="row">${A(w("download")+"下载选中","download-selected","primary")}</div></div>`
  }
  function Nn(e){
    let t=!!lt(e);
    return`<button class="btn small ${t?"downloaded":"soft"}" data-download="${f(e.id)}" aria-label="${t?"已下载":"下载"}${f(e.title)}" title="${t?"已保存在本地曲库，播放优先使用本地文件":"下载歌曲"}" ${t?"disabled":""}>${w(t?"check":"download")}${t?"已下载":"下载"}</button>`
  }
  function Wa(){
    let e=new Map(x.map(t=>[t.id,t]));
    document.querySelectorAll("[data-download]").forEach(t=>{
      let r=e.get(t.dataset.download);
      r&&t.disabled!==!!lt(r)&&(t.outerHTML=Nn(r))
    }
    )
  }
  function Va(){
    if(!fe||!Ve||!d)return;
    let e=[...document.querySelectorAll(".song-title[data-vip-track]")];
    if(!e.length)return;
    let t=d.settings.platform,r=Ve,i=[...new Set(e.map(n=>n.dataset.vipTrack).filter(Boolean))];
    for(let n=0;
    n<i.length;
    n+=40){
      let a=i.slice(n,n+40).sort(),s=`track-vip:v1:${t}:${a.join(",")}`;
      fe.get(s,()=>C("/track-privileges",{
        platform:t,ids:a
      }
      )).then(o=>{
        if(Ve!==r||d?.settings.platform!==t)return;
        let l=new Map((o.privileges||[]).map(u=>[String(u.id),u]));
        for(let u of document.querySelectorAll(".song-title[data-vip-track]")){
          let p=l.get(u.dataset.vipTrack),h=u.querySelector(".vip-badge");
          if(!p||!h)continue;
          let g=vn(p);
          g&&(h.hidden=!1,h.title=g,h.setAttribute("aria-label",g))
        }
        
      }
      ).catch(()=>{
        
      }
      )
    }
    
  }
  function yr(e,t=!1,n=!1){
    return`<div class="panel"><div class="table-scroll"><table><thead><tr><th style="width:38px">${n?"":`<input id="select-all" type="checkbox" aria-label="选择全部歌曲" ${e.length&&e.every(r=>W.has(r.id))?"checked":""}>`}</th><th>#</th><th>歌曲 / 歌手</th><th>专辑</th><th>${t?"格式":"音质"}</th><th>时长</th><th style="text-align:right">操作</th></tr></thead><tbody>${e.map((r,i)=>`<tr><td><input type="checkbox" data-select="${f(r.id)}" aria-label="选择${f(r.title)}" ${W.has(r.id)?"checked":""}></td><td class="muted number">${(K-1)*50+i+1}</td><td><div class="song-cell"><button class="song-cover" data-play="${f(r.id)}" aria-label="播放${f(r.title)}">${w("play")}</button><div><div class="song-title" ${t?"":`data-vip-track="${f(r.id)}"`}><span class="song-name">${f(r.title)}</span>${t?"":'<span class="vip-badge" hidden>VIP</span>'}${r.mvHash?`<button class="mv-tag" data-mv="${f(r.mvHash)}" data-mv-title="${f(r.title)}" data-mv-artist="${f(r.artist)}" aria-label="播放${f(r.title)}的 MV" title="播放 MV">${w("mv")}MV</button>`:""}</div><div class="song-artist">${f(r.artist)}</div></div></div></td><td class="muted">${f(r.album||"—")}</td><td><span class="quality">${t?f((r.format||"未知").toUpperCase()):"自动选择"}</span></td><td class="muted number">${gr(r.duration)}</td><td><div class="table-actions"><button class="icon-btn fav-toggle ${t?"":pe.has(String(r.id))?"liked":""}" ${t?"disabled":`data-fav-toggle="${f(r.id)}"`} aria-label="${t?"本地歌曲不支持收藏":pe.has(String(r.id))?"移出我喜欢":"加入到我喜欢"}" title="${t?"本地歌曲不支持收藏":pe.has(String(r.id))?"移出「我喜欢」歌单":"加入到「我喜欢」歌单"}">${w(t||pe.has(String(r.id))?"heart":"fav-add")}</button><button class="icon-btn" data-queue-add="${f(r.id)}" aria-label="把${f(r.title)}加入播放列表" title="加入到播放列表（排在当前歌曲之后）">${w("queue-add")}</button><button class="icon-btn" data-play="${f(r.id)}" aria-label="播放${f(r.title)}">${w("play")}</button>${t?`<a class="btn small soft" href="${$t}/api/library/${encodeURIComponent(r.id)}/file">${w("download")}下载</a><button class="btn small danger" data-delete-song="${f(r.id)}" aria-label="删除${f(r.title)}">${w("close")}删除</button>`:Nn(r)}${!t&&r.playlistId?`<button class="icon-btn" data-remove-from="${f(r.playlistId)}" data-remove-track="${f(r.id)}" aria-label="把${f(r.title)}移出歌单" title="移出歌单">${w("fav-remove")}</button>`:""}</div></td></tr>`).join("")||'<tr><td colspan="7" style="text-align:center;padding:45px">暂无歌曲</td></tr>'}</tbody></table></div><div class="table-footer"><span ${n?"":'id="selection-count"'}>已选择 ${W.size} 首 \xB7 本页 ${e.length} 首</span><span class="muted">${t?"文件保存在 NAS":"按账号权限获取完整音频"}</span></div></div>`
  }
  function Gr(){
    let e=N?.kind==="newsongs"?30:50;
    return ie>e?`<div class="toolbar">${A("上一页","prev-page","",K<=1?"disabled":"")}<span>第 ${K} 页 / ${Math.ceil(ie/e)} 页</span>${A("下一页","next-page","",K*e>=ie?"disabled":"")}</div>`:""
  }
  function nsDateLabel(e){
    let t=new Date,r=n=>`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`;
    if(!e)return"未知日期";
    let n=e===r(t)?" · 今天":e===r(new Date(t.getTime()-864e5))?" · 昨天":"";
    return`${Number(e.slice(5,7))}月${Number(e.slice(8,10))}日${n}`
  }
  function nsGroups(e){
    let t=[];
    for(let r of e){
      let n=t.find(a=>a.date===r.publishDate);
      n?n.tracks.push(r):t.push({date:r.publishDate,tracks:[r]})
    }
    return t.sort((r,n)=>n.date.localeCompare(r.date)).map((r,n)=>`<section class="newsong-group"><h3 class="newsong-date">${f(nsDateLabel(r.date))}</h3>${yr(r.tracks,!1,n>0)}</section>`).join("")
  }
  let mvWasPlaying=!1;
  function openMv(e,t,r){
    let n=c("#mv-dialog"),a=c("#mv-video");
    if(!n||!a)return;
    c("#mv-title").textContent=t||"MV",c("#mv-artist").textContent=r||"";
    mvWasPlaying=!k.paused&&!!m.current,k.pause();
    n.onclose=()=>{a.pause(),a.removeAttribute("src"),a.load(),mvWasPlaying&&k.play().catch(()=>{}),mvWasPlaying=!1};
    a.onerror=()=>{$("MV 加载失败，这首歌可能没有可播放的 MV"),closeMv()};
    a.src=`${$t}/api/mv/${e}`,n.open||n.showModal(),a.play().catch(()=>{});
  }
  function closeMv(){
    let e=c("#mv-dialog");
    e&&(e.open?e.close():e.onclose&&e.onclose());
  }
  function Wr(e){
    let t=ce.get(e.id);
    return t?.tracks?`${sn(t.tracks,d.library)} 首已保存`:e.count===0?"0 首已保存":t?.error?"同步失败 \xB7 点击刷新":"正在同步本地歌曲…"
  }
  function Zr(){
    document.querySelectorAll("[data-saved-list]").forEach(e=>{
      let t=de.find(r=>r.id===e.dataset.savedList);
      t&&(e.textContent=Wr(t))
    }
    )
  }
  async function za(e=!1){
    let t=++Ut,r=d.settings.platform,i=d.accounts[r]?.userid;
    for(let o of de){
      if(!o.count){
        ce.set(o.id,{
          tracks:[],time:Date.now()
        }
        );
        continue
      }
      let l=!e&&fe.read(bt(o.id,r));
      l&&ce.set(o.id,{
        tracks:l.value.tracks,time:l.time
      }
      )
    }
    let n=de.filter(o=>o.count&&(e||!ce.get(o.id)?.time||Date.now()-ce.get(o.id).time>=36e5)),a=()=>t===Ut&&d.settings.platform===r&&d.accounts[r]?.userid===i;
    async function s(){
      for(;
      n.length&&a();
      ){
        let o=n.shift();
        try{
          let l=bt(o.id,r),u=await le(l,e);
          if(!a())return;
          ce.set(o.id,{
            tracks:u.tracks,time:fe.read(l)?.time||Date.now()
          }
          )
        }
        catch{
          if(!a())return;
          ce.set(o.id,{
            ...ce.get(o.id),error:!0
          }
          )
        }
        Zr()
      }
      
    }
    await Promise.all([s(),s()])
  }
  function Ha(e=new Date){
    return["星期日","星期一","星期二","星期三","星期四","星期五","星期六"][e.getDay()]
  }
  function Ba(e){
    return/^\d{4}-\d{2}-\d{2}$/.test(e||"")?`${e.slice(0,4)} 年 ${Number(e.slice(5,7))} 月 ${Number(e.slice(8,10))} 日`:"今天"
  }
  function On(e=B){
    return nt.find(t=>`${t.kind}:${t.id}`===String(e))||null
  }
  function In(){
    return B==="daily"?{
      title:`${Ha()}的推荐`,eyebrow:"TODAY'S PICKS",note:`${Ba(je?.date)} \xB7 每日更新`
    }
    :B==="red"?{
      title:"红心 Radio",eyebrow:"RED RADIO",note:"根据你红心过和反复播放的歌曲持续推荐 \xB7 播到末尾自动续拉"
    }
    :{
      title:On()?.name||"电台",eyebrow:"KUGOU RADIO",note:"酷狗电台分类 \xB7 播到末尾自动续拉下一批"
    }
    
  }
  function Ja(){
    let t=`<div class="radio-row" role="tablist" aria-label="推荐来源">${[{id:"daily",name:"每日推荐"},{id:"red",name:"红心 Radio"},...nt.filter(r=>!qn.has(`${r.kind}:${r.id}`)).map(r=>({id:`${r.kind}:${r.id}`,name:r.name}))].map(r=>`<button class="radio-chip ${String(B)===r.id?"active":""}" type="button" role="tab" aria-selected="${String(B)===r.id}" data-radio="${f(r.id)}">${f(r.name)}</button>`).join("")}</div>`;
    return nt.length||!ar?t:t+`<p class="radio-note" title="${f(ar)}">电台分类暂时不可用：${f(ar)}</p>`
  }
  /* ============ 网络电台：酷狗电台（拟物收音机 + 收藏频道 + 公共目录） ============ */
  var rgTab="radio",rgScope="hot",rgQuery="",rgStations=[],rgResults=[],rgBusy=!1,rgNotice="",rgNow=null,rgState="idle",rgTimer=0,rgTuneTimer=0,rgLoaded=!1,rgError="",
      rgVol=(()=>{
        try{
          let v=localStorage.getItem("kugou-radio-vol");
          if(v===null||v==="")return .8;
          let e=Number(v);
          return isFinite(e)?Math.min(1,Math.max(0,e)):.8
        }
        catch{
          return .8
        }
        
      }
      )(),
      rgAudio=new Audio();
  rgAudio.preload="none",rgAudio.volume=rgVol;
  var rgSpec=null,rgSpecRaf=0,rgBarVal=new Array(24).fill(0),rgBarEls=[],rgBarsEls=[],playerChromeRadio=!1;
  function rgBarsStop(){
    rgSpecRaf&&cancelAnimationFrame(rgSpecRaf),rgSpecRaf=0,rgBarVal.fill(0),rgBarEls=[],rgBarsEls=[],
    document.querySelectorAll(".rx-bars i").forEach(e=>{
      e.style.transform="",e.style.opacity=""
    }
    ),document.querySelectorAll(".rx-bars").forEach(e=>e.classList.remove("live"))
  }
  function rgBarsTick(){
    rgSpecRaf=0;
    if(rgState!=="playing"){
      rgBarsStop();
      return
    }
    rgBarEls[0]&&rgBarEls[0].isConnected||(rgBarEls=[...document.querySelectorAll(".rx-bars i")],rgBarsEls=[...document.querySelectorAll(".rx-bars")]);
    let e=rgBarEls,
        t=e.length&&rgSpec?rgSpec.sample(rgAudio):null;
    e.length&&(e.forEach((r,i)=>{
      let n=Math.round(Math.pow(i/(e.length-1),1.3)*40),a=0;
      t&&(a=Math.max(t[n]||0,(t[n+1]||0)*.72,(t[n-1]||0)*.5));
      let s=rgBarVal[i]=Math.max(a,(rgBarVal[i]||0)*.78);
      r.style.transform="scaleY("+((16+Math.min(1,s*1.2)*84)/100).toFixed(3)+")",
      r.style.opacity=(.3+Math.min(1,s*1.5)*.7).toFixed(2)
    }
    ),rgBarsEls.forEach(r=>r.classList.add("live"))),
    rgSpecRaf=requestAnimationFrame(rgBarsTick)
  }
  function rgBarsStart(){
    if(!rgNow)return;
    try{
      rgSpec||(rgSpec=bn({
        
      }
      )),rgSpec.resume().catch(()=>{
        
      }
      ),document.querySelectorAll(".rx-bars").forEach(e=>e.classList.add("live")),
      rgSpecRaf||(rgSpecRaf=requestAnimationFrame(rgBarsTick))
    }
    catch{
      
    }
    
  }

  rgAudio.addEventListener("playing",()=>{
    clearTimeout(rgTimer);
    let e=rgState==="playing";
    rgState="playing",rgRender(e),rgBarsStart()
  }
  ),rgAudio.addEventListener("pause",()=>{
    rgBarsStop(),rgState==="playing"&&(rgState="paused",rgRender())
  }
  ),rgAudio.addEventListener("error",()=>{
    rgState==="loading"&&rgFail()
  }
  );
  document.addEventListener("input",e=>{
    let t=e.target;
    if(t.id==="rg-volume"){
      rgAudio.volume=Math.max(0,Math.min(1,Number(t.value)/100));
      try{
        localStorage.setItem("kugou-radio-vol",String(rgAudio.volume))
      }
      catch{
        
      }
      let r=t.parentElement&&t.parentElement.querySelector(".rx-slider-val");
      r&&(r.textContent=Math.round(rgAudio.volume*100)+"%");
      return
    }
    if(t.dataset&&t.dataset.rgTune!==void 0){
      let r=Number(t.value);
      clearTimeout(rgTuneTimer),rgTuneTimer=setTimeout(()=>{
        rgStations[r]&&rgPlay(rgStations[r])
      }
      ,160)
    }
  }
  );

  function rgOwnsPlayer(){
    return!!rgNow&&rgState!=="idle"
  }
  function restorePlayerChrome(){
    if(!playerChromeRadio)return;
    playerChromeRadio=!1;
    let e=c("#player-seek");
    e&&(e.disabled=!1),c(".player-progress")?.classList.remove("is-live"),
    [["previous-song","上一首"],["next-song","下一首"]].forEach(e=>{
      let t=c(`[data-action="${e[0]}"]`);
      t&&(t.setAttribute("aria-label",e[1]),t.title=e[1])
    }
    ),["play-mode","player-queue","floating-lyrics"].forEach(e=>{
      let t=e==="floating-lyrics"?c("#floating-lyrics-toggle"):c(`[data-action="${e}"]`);
      t&&(t.style.visibility="")
    }
    )
  }
  function rgSyncPlayer(){
    if(!rgOwnsPlayer())return;
    let e=c("#player-title"),t=c("#player-artist"),r=c("#player-play"),i=c("#player-time"),n=c("#player-duration"),a=c("#player-seek"),s=c(".player-note"),o=c(".player-tools .quality"),l=c("#player-heart"),u=c("#open-player"),d=rgState==="playing"?"网络电台 · 直播中":rgState==="paused"?"网络电台 · 已暂停":"网络电台 · 连接中";
    e&&(e.textContent=rgNow.name),t&&(t.textContent=d),
    r&&(r.innerHTML=w(rgState==="playing"?"pause":"play"),r.setAttribute("aria-label",rgState==="playing"?"暂停":"播放")),
    i&&(i.textContent="LIVE"),n&&(n.textContent=""),a&&(a.disabled=!0,a.value="0"),
    playerChromeRadio=!0,
    (()=>{
      try{
        ho.paint(0,1)
      }
      catch{
        
      }
      let e=c(".player-progress");
      e&&e.classList.add("is-live")
    }
    )(),
    s&&(s.textContent="网络电台 · 直播流"),o&&(o.textContent="STREAM"),
    l&&(l.hidden=!0),
    u&&(u.dataset.cover="",u.innerHTML=w("radio"),u.setAttribute("aria-label","打开网络电台"),u.title="打开网络电台"),
    [["previous-song","上一台"],["next-song","下一台"]].forEach(e=>{
      let t=c(`[data-action="${e[0]}"]`);
      t&&(t.setAttribute("aria-label",e[1]),t.title=e[1])
    }
    ),["play-mode","player-queue","floating-lyrics"].forEach(e=>{
      let t=e==="floating-lyrics"?c("#floating-lyrics-toggle"):c(`[data-action="${e}"]`);
      t&&(t.style.visibility="hidden")
    }
    )
  }
  var rgView="";
  function rgViewKey(){
    return rgState+"|"+(rgNow&&rgNow.id)+"|"+rgTab+"|"+rgStations.length+"|"+rgResults.length+"|"+rgBusy+"|"+rgNotice+"|"+rgError+"|"+rgCat.length+"|"+rgCatBusy+"|"+rgCatGroup+"|"+rgCatOffset+"|"+rgCatTotal
  }
  function rgRender(e){
    e&&rgView===rgViewKey()||(rgView=rgViewKey(),O==="webradio"&&I()),rgState==="playing"&&!rgSpecRaf&&(rgSpecRaf=requestAnimationFrame(rgBarsTick)),rgSyncPlayer()
  }
  function rgClock(){
    let e=new Date();
    return String(e.getHours()).padStart(2,"0")+":"+String(e.getMinutes()).padStart(2,"0")
  }
  setInterval(()=>{
    let e=document.querySelector(".rx-clock");
    if(e){
      let t=rgClock();
      e.textContent!==t&&(e.textContent=t)
    }
  }
  ,10000);
  function rgProxy(e){
    return $t+"/api/radio/stream?url="+encodeURIComponent(e)
  }
  /* HLS（m3u8）电台：央广、各省台大多是这种流。hls.js 只认同源地址，
     所以播放列表和分片都走本应用的 /api/radio/hls/* 代理（参考 RadioDroid / musicpod 的做法） */
  var rgHls=null,rgCat=[],rgCatBusy=!1,rgCatDirty=null,rgCatGroup="全部",rgCatQuery="",rgCatOffset=0,rgCatTotal=0,rgCatGroups=[],rgCatPage=60,rgCatCheck={},rgCatChecking=!1,rgCatOnlyOk=!1;
  // 检测结果记在浏览器本地，下次打开还是干净的列表
  try{
    rgCatCheck=JSON.parse(localStorage.getItem("kgm.radio.check")||"{}")||{}
  }
  catch{
    rgCatCheck={}
  }
  try{
    rgCatOnlyOk=localStorage.getItem("kgm.radio.onlyok")==="1"
  }
  catch{
    rgCatOnlyOk=!1
  }
  function rgIsHls(e){
    return /\.m3u8(\?|#|$)/i.test(e)||/\/hls\//i.test(e)
  }
  function rgHlsKill(){
    if(!rgHls)return;
    try{
      rgHls.destroy()
    }
    catch(e){
      
    }
    rgHls=null
  }
  function rgLoadHls(){
    return new Promise((e,t)=>{
      if(window.Hls)return e();
      let r=document.createElement("script");
      r.src=$t+"/hls.min.js",r.async=!0,r.onload=()=>e(),r.onerror=()=>t(new Error("HLS 组件加载失败"));
      document.head.appendChild(r)
    }
    )
  }
  async function rgPlayHls(e){
    await rgLoadHls();
    let t=$t+"/api/radio/hls/playlist?url="+encodeURIComponent(e);
    if(window.Hls&&window.Hls.isSupported()){
      rgHlsKill(),rgHls=new window.Hls({
        enableWorker:!1,lowLatencyMode:!1,backBufferLength:30,maxBufferLength:20
      }
      ),rgHls.on(window.Hls.Events.ERROR,(e,r)=>{
        if(!r||!r.fatal)return;
        rgHlsKill(),rgState="idle",$("电台信号中断，换一个台试试"),rgRender()
      }
      ),rgHls.loadSource(t),rgHls.attachMedia(rgAudio),rgAudio.play().catch(()=>{
        
      }
      );
      return
    }
    if(rgAudio.canPlayType("application/vnd.apple.mpegurl")){
      rgAudio.src=t,rgAudio.load(),rgAudio.play().catch(()=>{
        
      }
      );
      return
    }
    throw new Error("当前浏览器不支持 HLS 电台，请更换浏览器")
  }
  async function rgLoadCat(offset){
    // 请求进行中又点了新条件：记下来，等这次回来立刻按新条件再拉一次，避免点击被吞掉
    if(rgCatBusy){rgCatDirty=Math.max(0,Number(offset)||0);return}
    rgCatBusy=!0,rgCatOffset=Math.max(0,Number(offset)||0),rgRender();
    try{
      let e=await C("/radio/catalog?group="+encodeURIComponent(rgCatGroup)+"&q="+encodeURIComponent(rgCatQuery)+"&offset="+rgCatOffset+"&limit="+rgCatPage);
      rgCat=Array.isArray(e.stations)?e.stations:[],rgCatTotal=Number(e.total)||0,rgCatGroups=Array.isArray(e.groups)?e.groups:[]
    }
    catch(e){
      rgCat=[],rgCatTotal=0
    }
    rgCatBusy=!1,rgRender();
    if(rgCatDirty!==null){let d=rgCatDirty;rgCatDirty=null,rgLoadCat(d)}
  }
  function rgFind(e){
    return rgStations.concat(rgResults,rgCat).find(t=>t.id===e)||null
  }
  // 逐个探测当前页电台在 NAS 所在网络能不能出声；结果只留在本次会话
  async function rgCheckAll(){
    if(rgCatChecking||!rgCat.length)return;
    let list=rgCat.slice(),done=0;
    rgCatChecking=!0,rgRender();
    let run=async s=>{
      try{
        let r=await C("/radio/check?url="+encodeURIComponent(s.url));
        rgCatCheck[s.id]=r&&r.ok?"ok":"bad"
      }
      catch(e){
        rgCatCheck[s.id]="bad"
      }
      done++,rgRender()
    };
    for(let i=0;i<list.length;i+=4){
      let batch=list.slice(i,i+4);
      await Promise.all(batch.map(run));
      if(i+4<list.length)await new Promise(r=>setTimeout(r,120))
    }
    rgCatChecking=!1;
    try{
      localStorage.setItem("kgm.radio.check",JSON.stringify(rgCatCheck))
    }
    catch{
      /* 隐私模式下写不进去，本次会话内仍然有效 */
    }
    rgRender()
  }
  function rgFav(s){
    return !!s&&rgStations.some(e=>e.url===s.url)
  }
  async function rgLoadStations(){
    try{
      let e=await C("/radio/stations");
      rgStations=Array.isArray(e.stations)?e.stations:[],rgError=""
    }
    catch(e){
      rgError=e.message||"收藏读取失败"
    }
    rgRender()
  }
  function rgArm(){
    clearTimeout(rgTimer),rgTimer=setTimeout(()=>{
      rgState==="loading"&&rgFail()
    }
    ,12e3)
  }
  function rgFail(){
    if(!rgNow){
      rgState="idle";
      return
    }
    $("这个电台暂时连不上："+rgNow.name),rgState="idle",clearTimeout(rgTimer),rgRender(),me(),ur()
  }
  async function rgPlay(e){
    let t=typeof e=="string"?rgFind(e):e;
    if(!t)return;
    try{
      k.pause()
    }
    catch{
      
    }
    podHalt();
    rgNow=t,rgState="loading",rgRender(),rgArm(),rgBarsStart();
    let r=t.url;
    if(/\.(m3u|pls)(\?|$)/i.test(r)||/\.m3u8(\?|$)/i.test(r))try{
      let i=await C("/radio/resolve",{
        url:r
      }
      );
      r=i.streamUrl
    }
    catch(i){
      rgState="idle",$(i.message||"这个电台连不上："+t.name),rgRender();
      return
    }
    rgNow={
      ...t,url:r
    }
    ;
    if(rgIsHls(r)){
      try{
        await rgPlayHls(r)
      }
      catch(i){
        rgState="idle",$(i.message||"这个电台播不了："+t.name),rgRender();
        return
      }
      rgRender(!0);
      return
    }
    try{
      rgAudio.src=rgProxy(r),rgAudio.load()
    }
    catch{
      
    }
    let i=rgAudio.play();
    i&&i.catch(()=>{
      
    }
    ),rgRender(!0)
  }
  function rgToggle(){
    if(!rgNow){
      rgStations.length&&rgPlay(rgStations[0]);
      return
    }
    rgState==="playing"?(rgAudio.pause(),rgState="paused"):(rgState="loading",rgArm(),rgBarsStart(),rgAudio.play().then(()=>{
      rgState="playing"
    }
    ).catch(()=>{
      rgFail()
    }
    )),rgRender()
  }
  function rgStep(e){
    if(!rgStations.length)return;
    let t=rgNow?rgStations.findIndex(i=>i.id===rgNow.id):-1;
    t=(t<0?0:t+e+rgStations.length)%rgStations.length,rgPlay(rgStations[t])
  }
  async function rgFavAdd(e){
    // 公共目录、国内电台两个列表都要能收藏，所以统一走 rgFind
    let t=rgFind(e);
    if(!t)return;
    try{
      let i=await C("/radio/stations",{
        name:t.name,url:t.url,country:t.country,tags:t.tags,bitrate:t.bitrate,codec:t.codec,favicon:t.favicon,source:t.source||"radio-browser"
      }
      );
      rgStations=i.stations||rgStations,$("已收藏，机身预置键已更新")
    }
    catch(i){
      $(i.message||"收藏失败")
    }
    rgRender()
  }
  async function rgRemove(e){
    try{
      let t=await C("/radio/stations/"+e+"/delete",{
        
      }
      );
      rgStations=t.stations||[],rgNow&&rgNow.id===e&&(rgAudio.pause(),rgNow=null,rgState="idle"),$("已从收藏移除")
    }
    catch(t){
      $(t.message||"删除失败")
    }
    rgRender()
  }
  async function rgAdd(e){
    let t=Object.fromEntries(new FormData(e));
    if(!String(t.url||"").trim())return $("请填写流地址");
    try{
      let r=await C("/radio/stations",{
        name:t.name,url:t.url,favicon:t.favicon
      }
      );
      rgStations=r.stations||rgStations,e.reset(),$("已添加电台")
    }
    catch(r){
      $(r.message||"添加失败")
    }
    rgRender()
  }
  async function rgLoadCatalog(e){
    if(rgBusy)return;
    rgBusy=!0,rgNotice="",rgRender();
    let t=Math.floor(Math.random()*400),r="";
    try{
      let i;
      if(rgQuery)i=await C("/radio/search?q="+encodeURIComponent(rgQuery)+"&limit=36&offset="+(e==="more"?t:0));
      else i=await C("/radio/hot?scope="+rgScope+"&limit=36"+(e==="more"?"&offset="+t:""));
      rgResults=Array.isArray(i.stations)?i.stations:[],rgNotice=i.notice||""
    }
    catch(i){
      rgResults=[],rgNotice=i.message||"目录加载失败"
    }
    finally{
      rgBusy=!1,rgRender()
    }
    
  }
  function rgResultRow(e){
    let t=rgFav(e),r=e.favicon?`<img src="${f(e.favicon)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:w("radio"),
        ck=rgCatCheck[e.id],
        badge=ck?`<span class="rx-ck ${ck}" title="${ck==="ok"?"本机检测可播":"本机检测不通"}">${ck==="ok"?"\u2713":"\u2715"}</span>`:"";
    return`<div class="rx-result ${ck==="bad"?"is-bad":""}"><span class="rr-ico">${r}</span><div class="rr-main"><div class="rr-name">${f(e.name)}${badge}</div><div class="rr-meta">${f([e.country,e.bitrate?e.bitrate+" kbps":"",(e.tags||[]).slice(0,3).join(" / ")].filter(Boolean).join(" \xB7 "))||"网络电台"}</div></div><button class="btn small" data-rg-audition="${f(e.id)}">${w("play")}试听</button><button class="btn small ${t?"":"soft"}" data-rg-fav="${f(e.id)}" ${t?"disabled":""}>${t?"已收藏":"收藏"}</button></div>`
  }
  function wradioPage(){
    rgLoaded||(rgLoaded=!0,rgLoadStations());
    let e=rgState==="playing",t=rgState==="loading",r=rgStations.length,
        i=rgNow?Math.max(0,rgStations.findIndex(n=>n.id===rgNow.id)):0,
        n=rgNow&&r&&rgStations[i]&&rgStations[i].id===rgNow.id?String(i+1).padStart(2,"0"):"--",
        a=rgNow?rgNow.name:"未选择电台",
        s=rgNow?[rgNow.country,rgNow.bitrate?rgNow.bitrate+" kbps":"",rgNow.codec].filter(Boolean).join(" \xB7 ")||"网络直播流":"从右侧收藏频道里挑一台",
        l=Array.from({
          length:24
        }
        ,()=>"<i></i>").join("");
    let u=`<div class="rx-toolbar"><div class="rx-brand"><span class="rx-mark">${w("radio")}</span><div><p class="rx-brand-cn">酷狗电台</p><p class="rx-brand-en">Kugou Radio \xB7 Live</p></div></div><nav class="rx-tabs"><button class="rx-pill ${rgTab==="radio"?"active":""}" data-rg-tab="radio">电台</button><button class="rx-pill ${rgTab==="lib"?"active":""}" data-rg-tab="lib">电台库</button><button class="rx-pill ${rgTab==="mine"?"active":""}" data-rg-tab="mine">我的电台</button><button class="rx-pill ${rgTab==="catalog"?"active":""}" data-rg-tab="catalog">公共目录</button></nav><div class="rx-meta"><span class="rx-dot ${e?"live":t?"buf":"green"}"></span><span>${t?"Tuning":e?"On air":"Standby"}</span><span class="rx-clock">${rgClock()}</span></div></div>`;
    let d=`<div class="rx-stage"><div class="rx-device-wrap"><div class="rx-device-shadow"></div><div class="rx-chassis"><div class="rx-foot left"></div><div class="rx-foot right"></div><div class="rx-face"><div class="rx-grain"></div><div class="rx-top"><div class="rx-brandlet"><span class="rx-mini-knob">${w("radio")}</span><div><p class="rx-brand-en">Kugou Radio</p><p class="rx-model">MODEL R-01 / HI-FI</p></div></div><div class="rx-air ${e?"live":t?"buffering":""}"><span class="rx-dot"></span>${t?"Tuning":e?"On air":"Standby"}</div></div><div class="rx-body"><div class="rx-speaker"><div class="rx-speaker-frame"><div class="rx-mesh"><span class="rx-badge">FM RADIO</span><div class="rx-speaker-foot"><p>KUGOU</p><span>High fidelity \xB7 6\u03A9</span></div></div><div class="rx-chip">酷狗电台 \xB7 CH ${n}</div></div></div><div class="rx-controls"><div class="rx-lcd ${rgNow||t?"on":""} ${t?"buffering":""}"><div class="rx-scan"></div><div class="rx-lcd-top"><span class="rx-lcd-ch">CH ${n}</span><span class="rx-mode ${e?"live":t?"buf":""}">${t?"TUNING":e?"LIVE":rgState==="paused"?"PAUSED":"READY"}</span></div><div class="rx-lcd-mid"><p class="rx-lcd-title">${f(a)}</p>${t?'<p class="rx-tune">调谐中<i></i><i></i><i></i></p>':""}</div><div class="rx-lcd-bottom"><span class="rx-freq">${f(s)}</span><div class="rx-bars ${e?"on":""}">${l}</div></div></div><div class="rx-slider-block"><div class="rx-slider-head"><span>选台</span><span class="rx-slider-val">${r?n+"/"+String(r).padStart(2,"0"):"--"}</span></div><input class="rx-slider" type="range" min="0" max="${Math.max(0,r-1)}" step="1" value="${i}" data-rg-tune ${r?"":"disabled"} aria-label="选择电台"></div><div class="rx-slider-block"><div class="rx-slider-head"><span>音量</span><span class="rx-slider-val">${Math.round(rgAudio.volume*100)}%</span></div><input class="rx-slider vol" type="range" min="0" max="100" step="1" value="${Math.round(rgAudio.volume*100)}" id="rg-volume" aria-label="电台音量"></div><div class="rx-keys"><button class="rx-key" data-rg-step="-1" aria-label="上一台" ${r?"":"disabled"}>${w("prev")}</button><button class="rx-key primary ${e?"active":""}" data-rg-toggle aria-label="${e?"暂停":"播放"}">${t?'<span class="rx-spin"></span>':w(e?"pause":"play")}</button><button class="rx-key" data-rg-step="1" aria-label="下一台" ${r?"":"disabled"}>${w("next")}</button><button class="rx-key" data-rg-tab="mine" aria-label="我的电台">${w("list")}</button></div></div></div><div class="rx-bottom"><span>Analog feel \xB7 Digital signal</span><span><i class="rx-dot green"></i>Stereo \xB7 44.1 kHz</span></div></div></div></div></div>`;
    let g=r?rgStations.map((m,o)=>`<button class="rx-fav ${rgNow&&rgNow.id===m.id?"active":""}" data-rg-play="${f(m.id)}"><span class="rx-no">${String(o+1).padStart(2,"0")}</span><span class="rx-st-main"><span class="rx-st-name">${f(m.name)}</span><span class="rx-st-meta">${f([m.country,m.bitrate?m.bitrate+" kbps":"",(m.tags||[]).slice(0,2).join(" / ")].filter(Boolean).join(" \xB7 "))||"直播流"}</span></span>${rgNow&&rgNow.id===m.id&&e?'<span class="rx-st-live"><i></i>LIVE</span>':""}</button>`).join(""):`<div class="rx-empty">${f(rgError||"还没有收藏的电台，去「我的电台」添加流地址。")}</div>`,
        y=`<section class="rx-collect"><div class="rx-collect-head"><h3>收藏频道</h3><span class="rx-count">${r}</span><button class="btn small soft" data-rg-tab="mine">管理</button></div><div class="rx-fav-grid">${g}</div></section>`;
    let p=y;
    if(rgTab==="mine"){
      let m=rgStations.length?rgStations.map((o,b)=>`<div class="rx-row"><span class="rx-no">${String(b+1).padStart(2,"0")}</span><div class="rx-st-main"><div class="rx-st-name">${f(o.name)}</div><div class="rx-st-meta">${f(o.url)}</div></div><div class="rx-row-actions"><button class="btn small" data-rg-play="${f(o.id)}">${w("play")}收听</button><button class="btn small soft" data-rg-del="${f(o.id)}">删除</button></div></div>`).join(""):`<div class="rx-empty">还没有收藏的电台，下面粘一个流地址即可添加。</div>`;
      p=`<div class="rx-panel rx-deck"><div class="rx-panel-head"><h2>我的电台</h2><p>收藏的频道会出现在机身预置键上；直播流不写入 NAS。</p></div><div class="rx-mine">${m}</div><form id="radio-add-form" class="rx-add"><input name="name" placeholder="电台名称（可选）" maxlength="60"><input name="url" placeholder="流地址，如 https://.../stream 或 .m3u / .pls" required><input name="favicon" placeholder="封面链接（可选）"><button class="btn primary" type="submit">添加电台</button></form></div>`
    }
    else if(rgTab==="lib"){
      let shown=rgCatOnlyOk?rgCat.filter(s=>rgCatCheck[s.id]!=="bad"):rgCat,
          from=rgCatTotal?rgCatOffset+1:0,to=Math.min(rgCatOffset+rgCat.length,rgCatTotal),
          checked=Object.keys(rgCatCheck).length,
          chips=rgCatGroups.map(g=>`<button class="rx-chip-btn ${rgCatGroup===g?"active":""}" data-rg-cat-group="${f(g)}">${f(g)}</button>`).join(""),
          m=rgCatBusy?`<div class="rx-empty">正在读取电台库…</div>`:shown.length?shown.map(rgResultRow).join(""):`<div class="rx-empty">${f(rgCatOnlyOk?"这一页检测下来都不通，翻页再看看，或者点「只看可用」切回全部。":rgCatQuery?`没有找到「${rgCatQuery}」相关的电台`:"这个分组暂时没有电台")}</div>`;
      p=`<div class="rx-panel rx-deck"><div class="rx-panel-head"><h2>电台库</h2><p>手工整理的直播流清单 \xB7 经 NAS 转发播放，不缓存内容。</p><span class="rx-panel-tools"><button class="btn small soft" data-rg-cat-check="" ${rgCatChecking||!rgCat.length?"disabled":""}>${rgCatChecking?"检测中…":checked?"重新检测":"检测可用性"}</button><button class="btn small soft ${rgCatOnlyOk?"active":""}" data-rg-cat-only="">只看可用${checked?`（${rgCat.filter(s=>rgCatCheck[s.id]==="ok").length}）`:""}</button></span></div><form id="radio-lib-form" class="rx-search"><label>${w("search")}<input id="rg-cat-query" value="${f(rgCatQuery)}" placeholder="搜电台名，如 音乐、交通、BBC"></label><button class="btn primary" type="submit">搜索</button>${rgCatQuery?'<button class="btn soft" type="button" data-rg-cat-clear="">清除</button>':""}</form><div class="rx-filters">${chips}</div><div class="rx-results">${m}</div><div class="rx-pager"><span>${rgCatTotal?`第 ${from}\u2013${to} 条 \xB7 共 ${rgCatTotal} 个`:""}</span><span><button class="btn small soft" data-rg-cat-page="-1" ${rgCatOffset?"":"disabled"}>上一页</button><button class="btn small soft" data-rg-cat-page="1" ${rgCatOffset+rgCatPage<rgCatTotal?"":"disabled"}>下一页</button></span></div></div>`
    }
    else if(rgTab==="catalog"){
      let m=rgBusy?`<div class="rx-empty">正在搜索公共目录…</div>`:rgResults.length?rgResults.map(rgResultRow).join(""):`<div class="rx-empty">${f(rgNotice||"点「热门」或「国内」浏览公共频道，也可以直接搜索。")}</div>`;
      p=`<div class="rx-panel rx-deck"><div class="rx-panel-head"><h2>公共目录</h2><p>Radio Browser 社区电台 \xB7 音频经 NAS 代理，不缓存内容。</p></div><form id="radio-search-form" class="rx-search"><label>${w("search")}<input id="rg-query" value="${f(rgQuery)}" placeholder="搜索电台名、国家或风格，如 jazz、新闻"></label><button class="btn primary" type="submit">搜索</button></form><div class="rx-filters"><button class="rx-chip-btn ${!rgQuery&&rgScope==="hot"?"active":""}" data-rg-scope="hot">热门</button><button class="rx-chip-btn ${!rgQuery&&rgScope==="cn"?"active":""}" data-rg-scope="cn">国内</button><button class="rx-chip-btn" data-rg-more="">换一批</button>${rgQuery?`<button class="rx-chip-btn" data-rg-clear="">清除「${f(rgQuery)}」</button>`:""}</div><div class="rx-results">${m}</div></div>`
    }
    return `<div class="rx">${u}<div class="rx-wrap">${d}${p}</div></div>`
  }

  /* ============ 播客：精选 / 搜索 / 单集播放（与音乐、电台互斥） ============ */
  var podShows=[],podLib=[],podLibLoaded=!1,podBusy=!1,podNotice="",podView="list",podQuery="",podShow=null,podEpisodes=[],podNow=null,podState="idle",podLoaded=!1,playerMedia="music",podDragging=!1,podSeekTarget=0,podSeekHold=null,podSeekHoldAt=0,podUserSeekAt=0,
      podAudio=new Audio();
  podAudio.preload="none",podAudio.volume=.9;
  podAudio.addEventListener("playing",()=>{
    podState="playing",podSyncPlayer()
  }
  ),podAudio.addEventListener("pause",()=>{
    podState==="playing"&&(podState="paused",podSyncPlayer())
  }
  ),podAudio.addEventListener("seeked",()=>{
    podSeekHold=null,podSyncPlayer(!0)
  }
  ),podAudio.addEventListener("timeupdate",()=>podSyncPlayer(!0)),podAudio.addEventListener("ended",()=>{
    podState="idle",podSyncPlayer()
  }
  ),podAudio.addEventListener("error",()=>{
    podState==="loading"&&(podState="idle",podSyncPlayer(),$("这一集暂时放不出来，换一集试试"))
  }
  );
  // 音乐一开始播，电台与播客自动让位
  try{
    k.addEventListener("play",()=>{
      rgHalt(),podHalt()
    }
    )
  }
  catch{
    
  }
  function podRender(){
    (O==="webradio"||O==="mypod")&&I()
  }
  function podFmt(e){
    let t=Math.max(0,Math.round(Number(e)||0)),r=Math.floor(t/3600),i=Math.floor(t%3600/60),n=t%60;
    return r?r+":"+String(i).padStart(2,"0")+":"+String(n).padStart(2,"0"):i+":"+String(n).padStart(2,"0")
  }
  function rgHalt(){
    if(!rgAudio)return;
    rgHlsKill();
    try{
      (rgAudio.paused&&!rgAudio.src)||(rgAudio.pause(),rgAudio.removeAttribute("src"),rgAudio.load())
    }
    catch{
      
    }
    rgBarsStop(),(rgNow||rgState!=="idle")&&(rgNow=null,rgState="idle",rgRender()),me(),ur()
  }
  function podHalt(){
    let e=playerMedia==="podcast";
    try{
      (podAudio.paused&&!podAudio.src)||(podAudio.pause(),podAudio.removeAttribute("src"),podAudio.load())
    }
    catch{
      
    }
    podNow=null,podState="idle",playerMedia="music",podCloseFull();
    try{
      let n=c("#open-player");
      n&&(n.dataset.cover="",n.innerHTML=w("disc"),n.setAttribute("aria-label","打开音乐播放页面"),n.title="打开音乐播放页面"),ur()
    }
    catch{
      
    }
    try{
      oi&&oi.sync()
    }
    catch{
      
    }
    if(e){
      let t=c("#player-title"),r=c("#player-artist");
      F?wt():(t&&(t.textContent="尚未播放"),r&&(r.textContent="选择歌曲开始播放")),me()
    }
  }
  function podCoverUrl(){
    return podShow&&podShow.artwork||""
  }
  function podPaintCover(){
    let e=c("#open-player");
    if(!e||!podNow)return;
    let t=podCoverUrl(),r="pod:"+(t||"none");
    e.setAttribute("aria-label","打开播客播放页面"),e.title="打开播客播放页面";
    if(e.dataset.cover===r)return;
    e.dataset.cover=r;
    if(t){
      let i=document.createElement("img");
      i.src=t,i.alt="",i.referrerPolicy="no-referrer",i.onerror=()=>{
        e.contains(i)&&(e.innerHTML=w("radio"))
      }
      ,e.replaceChildren(i)
    }else e.innerHTML=w("radio")
  }
  function podFrame(){
    return document.getElementById("pod-player-frame")
  }
  var podFrameAt=0;
  function podPushFrame(){
    let e=c("#pod-player-dialog"),i=podFrame();
    if(!e||!e.open||!i||!i.contentWindow||!podNow)return;
    try{
      i.contentWindow.postMessage({
        type:"pod-state",title:podNow.title,show:podShow?podShow.name:"",date:podNow.date||"",cover:podCoverUrl(),position:podAudio.currentTime||0,duration:podAudio.duration||podNow.duration||0,playing:podState==="playing"
      }
      ,"*")
    }
    catch{
      
    }
  }
  function podSeekTo(e){
    if(!podOwnsPlayer()||!Number.isFinite(e))return;
    let t=Math.max(0,Math.min(e,podAudio.duration||podNow.duration||e));
    try{
      podAudio.currentTime=t
    }
    catch{
      
    }
    podSeekHold=t,podSeekHoldAt=Date.now()+1e4,podUserSeekAt=Date.now(),podSyncPlayer(),podPushFrame()
  }
  function podOpenFull(){
    let e=c("#pod-player-dialog"),i=podFrame(),t=document.getElementById("immersive-player-dialog");
    t&&t.open&&t.close();
    if(!e||!i)return;
    i.getAttribute("src")||(i.src="/app/kugou-music/pod-player2.html?t="+Date.now());
    e.open||e.showModal(),setTimeout(podPushFrame,120),setTimeout(podPushFrame,420)
  }
  function podCloseFull(){
    let e=c("#pod-player-dialog");
    e&&e.open&&e.close()
  }
  window.addEventListener("message",e=>{
    if(e.origin!==location.origin)return;
    let t=e.data||{};
    if(t.type==="pod-hello"){
      podPushFrame();
      return
    }
    if(t.type!=="pod-cmd")return;
    if(t.cmd==="toggle")podToggle();
    else if(t.cmd==="prev")podStep(-1);
    else if(t.cmd==="next")podStep(1);
    else if(t.cmd==="seek")podSeekTo(Number(t.value));
    else if(t.cmd==="volume"){
      try{
        podAudio.volume=Math.max(0,Math.min(1,Number(t.value)||0))
      }
      catch{
        
      }
      return
    }
    else if(t.cmd==="close")podCloseFull()
  }
  );
  function podOwnsPlayer(){
    return playerMedia==="podcast"&&!!podNow
  }
  function podSyncPlayer(e){
    if(!podOwnsPlayer())return;
    restorePlayerChrome();
    if(podDragging||Date.now()-podUserSeekAt<1500)return;
    let t=podAudio.currentTime||0;
    if(podSeekHold!=null){
      if(Math.abs(t-podSeekHold)<1.5||Date.now()>podSeekHoldAt)podSeekHold=null;
      else t=podSeekHold
    }
    let r=podAudio.duration||podNow.duration||0;
    ho.paint(Math.max(0,t),Math.max(1,r));
    let n=c("#player-time"),a=c("#player-duration");
    n&&(n.textContent=podFmt(t)),a&&(a.textContent=podFmt(r));
    if(e){
      let now=Date.now();
      now-podFrameAt>140&&(podFrameAt=now,podPushFrame());
      return
    }
    let s=c("#player-title"),o=c("#player-artist"),l=c(".player-note"),u=c(".player-tools .quality"),d=c("#player-play");
    s&&(s.textContent=podNow.title),o&&(o.textContent=[podShow?podShow.name:"播客",podNow.date].filter(Boolean).join(" · ")),l&&(l.textContent=podState==="loading"?"播客 · 缓冲中…":"播客 · 经 NAS 代理播放"),u&&(u.textContent="PODCAST"),d&&(d.innerHTML=w(podState==="playing"?"pause":"play"),d.setAttribute("aria-label",podState==="playing"?"暂停":"播放"));
    podPaintCover(),podPushFrame()
  }
  document.addEventListener("click",e=>{
    let t=e.target.closest("[data-pod-remove],[data-pod-add],[data-pod-addmode],[data-pod-open]");
    if(!t)return;
    if(t.dataset.podRemove){
      e.preventDefault(),e.stopPropagation(),podRemove(t.dataset.podRemove);
      return
    }
    if(t.dataset.podAdd){
      e.preventDefault(),e.stopPropagation(),podAdd(t.dataset.podAdd);
      return
    }
    if(t.dataset.podAddmode!==void 0){
      e.stopPropagation(),podView=podView==="add"?"list":"add",podRender();
      return
    }
    if(t.dataset.podOpen){
      e.stopPropagation(),podOpen(t.dataset.podOpen);
      return
    }
  }
  ,!0);
  async function podLoadLib(){
    try{
      let e=await C("/podcast/library");
      podLib=Array.isArray(e.shows)?e.shows:[]
    }
    catch{
      podLib=[]
    }
    podRender()
  }
  async function podAdd(e){
    let t=String(e||"").trim();
    if(!t)return $("请先填写播客地址");
    try{
      let r=await C("/podcast/library/add",{feed:t});
      podLib=Array.isArray(r.shows)?r.shows:[],podView="list",$("已加入我的播客")
    }
    catch(r){
      $(r.message||"添加失败")
    }
    podRender()
  }
  async function podRemove(e){
    if(!e)return;
    try{
      let t=await C("/podcast/library/remove",{feed:e});
      podLib=Array.isArray(t.shows)?t.shows:[],$("已移除")
    }
    catch(t){
      $(t.message||"删除失败")
    }
    podRender()
  }
  async function podLoadFeatured(){
    if(podBusy)return;
    podBusy=!0,podRender();
    try{
      let e=await C("/podcast/featured");
      podShows=Array.isArray(e.shows)?e.shows:[],podNotice=e.notice||""
    }
    catch(e){
      podShows=[],podNotice=e.message||"精选播客加载失败"
    }
    finally{
      podBusy=!1,podRender()
    }
    
  }
  async function podDoSearch(e){
    if(!e){
      podView="list",podShows=[],podNotice="输入播客名再搜索。",podRender();
      return
    }
    podBusy=!0,podView="list",podShow=null,podEpisodes=[],podRender();
    try{
      let t=await C("/podcast/search?q="+encodeURIComponent(e));
      podShows=Array.isArray(t.shows)?t.shows:[],podNotice=t.notice||""
    }
    catch(t){
      podShows=[],podNotice=t.message||"搜索失败"
    }
    finally{
      podBusy=!1,podRender()
    }
    
  }
  async function podOpen(e){
    podView="detail",podShow=null,podEpisodes=[],podBusy=!0,podNotice="",podRender();
    try{
      let t=await C("/podcast/show?feed="+encodeURIComponent(e));
      podShow=t,podEpisodes=Array.isArray(t.episodes)?t.episodes:[]
    }
    catch(t){
      podNotice=t.message||"读取节目失败"
    }
    finally{
      podBusy=!1,podRender()
    }
    
  }
  function podPlay(e){
    if(!e)return;
    rgHalt();
    try{
      k.pause()
    }
    catch{
      
    }
    podNow=e,podState="loading",playerMedia="podcast",podAudio.volume=k.volume,podAudio.muted=k.muted,podSyncPlayer(),podRender();
    try{
      podAudio.src=$t+"/api/podcast/stream?url="+encodeURIComponent(e.audio)+"&_t="+Date.now(),podAudio.load();
    try{
      podAudio.currentTime=0
    }
    catch{
      
    }
    }
    catch{
      
    }
    let t=podAudio.play();
    t&&t.catch(()=>{
      podState="idle",$("这一集暂时放不出来，换一集试试"),podRender()
    }
    )
  }
  function podStep(e){
    let t=podEpisodes||[],r=t.findIndex(e=>podNow&&e.title===podNow.title);
    if(r<0)return;
    let i=t[r+e];
    i&&podPlay(i)
  }
  function podToggle(){
    if(!podNow)return;
    playerMedia="podcast";
    if(podState==="playing"){
      podAudio.pause(),podState="paused",podSyncPlayer(),podRender();
      return
    }
    rgHalt();
    try{
      k.pause()
    }
    catch{
      
    }
    podState="loading",podSyncPlayer(),podRender(),podAudio.play().then(()=>{
      podState="playing",podSyncPlayer()
    }
    ).catch(()=>{
      podState="idle",podSyncPlayer(),$("这一集暂时放不出来，换一集试试")
    }
    )
  }
  function podBar(){
    if(!podNow)return "";
    let e=podShow&&podShow.artwork?podShow.artwork:podNow.artwork;
    return`<div class="pod-bar" id="pod-bar"><span class="pod-bar-art">${e?`<img src="${f(e)}" alt="" referrerpolicy="no-referrer">`:"🎙"}</span><div class="pod-bar-main"><div class="pod-bar-title">${f(podNow.title)}</div><div class="pod-bar-sub">${f([podShow?podShow.name:"播客",podNow.date].filter(Boolean).join(" \xB7 "))}</div><div class="pod-bar-track" data-pod-track><i style="width:0%"></i></div></div><span class="pod-bar-time" data-pod-time>0:00</span><button class="pod-bar-btn" data-pod-seek="-15" aria-label="后退 15 秒">-15s</button><button class="pod-bar-btn primary" data-pod-toggle aria-label="${podState==="playing"?"暂停":"播放"}">${podState==="playing"?w("pause"):w("play")}</button><button class="pod-bar-btn ghost" data-pod-close aria-label="关闭播客">✕</button></div>`
  }
  function podArt(e){
    return e.artwork?`<img src="${f(e.artwork)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:w("radio")
  }
  function podList(){
    let e="";
    if(!podLib.length)e=`<div class="pod-empty">${podBusy?"正在读取订阅…":"还没有订阅播客，点上方「添加播客」搜索或粘贴 RSS 地址。"}</div>`;
    else e=podLib.map(t=>`<span class="pod-card pod-lib" data-pod-open="${f(t.feed)}"><span class="pod-art">${podArt(t)}</span><span class="pod-info"><b>${f(t.name)}</b><small>${f([t.author,t.tag].filter(Boolean).join(" · ")||"播客")}</small></span>${podView==="add"?`<span class="pod-remove" data-pod-remove="${f(t.feed)}" role="button" tabindex="0" aria-label="移除">✕</span>`:""}</span>`).join("");
    let t=podShows.filter(i=>!podLib.some(n=>n.feed===i.feed)),
      r=t.length?`<div class="pod-sub-title">${podQuery?"搜索结果":"发现更多"}</div><div class="pod-grid">${t.map(i=>`<span class="pod-card" data-pod-open="${f(i.feed)}"><span class="pod-art">${podArt(i)}</span><span class="pod-info"><b>${f(i.name)}</b><small>${f([i.author,i.tag].filter(Boolean).join(" · ")||"播客")}</small></span><span class="pod-add" data-pod-add="${f(i.feed)}" role="button" tabindex="0" aria-label="添加">＋</span></span>`).join("")}</div>`:"",
      n=podNotice?`<div class="pod-empty">${f(podNotice)}</div>`:"";
    return`<div class="pod-sub-title">我的订阅 · ${podLib.length}</div><div class="pod-grid">${e}</div>${r}${n}`
  }
  function podDetail(){
    let e=podShow||{},t=`<div class="pod-detail-head"><button class="btn small soft" data-pod-back>返回</button>${e.artwork?`<img class="pod-cover" src="${f(e.artwork)}" alt="" referrerpolicy="no-referrer">`:""}<div class="pod-detail-copy"><h3>${f(e.name||"播客")}</h3><p>${f([e.author,podEpisodes.length?podEpisodes.length+" 集":""].filter(Boolean).join(" \xB7 "))}</p>${e.desc?`<p class="pod-desc">${f(e.desc)}</p>`:""}</div></div>`;
    if(podBusy&&!podEpisodes.length)return t+'<div class="pod-empty">正在读取节目列表…</div>';
    if(!podEpisodes.length)return t+`<div class="pod-empty">${f(podNotice||"这个节目暂时没有可播放的单集。")}</div>`;
    let r=podEpisodes.map((i,n)=>`<button class="pod-ep ${podNow&&podNow.id===i.id?"active":""}" data-pod-play="${f(i.id)}"><span class="pod-ep-no">${String(n+1).padStart(2,"0")}</span><span class="pod-ep-main"><b>${f(i.title)}</b><small>${f([i.date,i.duration?podFmt(i.duration):""].filter(Boolean).join(" \xB7 "))}</small></span><span class="pod-ep-act">${podNow&&podNow.id===i.id&&podState==="playing"?'<i class="pod-eq"><b></b><b></b><b></b></i>':w("play")}</span></button>`).join("");
    return t+`<div class="pod-eps">${r}</div>`
  }
  function podPage(){
    return`<div class="pod-page">${$e("我的播客","订阅你常听的播客，可随时添加或移除；点节目看单集，点单集直接播放，和音乐、电台同一时间只响一个。")}${podBlock()}</div>`
  }
  function podBlock(){
    podLoaded||(podLoaded=!0,podLoadFeatured()),podLibLoaded||(podLibLoaded=!0,podLoadLib());
    let head=podView==="detail"?`<div class="pod-head"><div class="pod-hint">节目单集 · ${podEpisodes.length} 集</div></div>`:`<div class="pod-head"><div class="pod-hint">订阅节目，可添加、可移除</div><button type="button" class="btn small primary" data-pod-addmode="1">＋ 添加播客</button><form class="pod-search" id="pod-search-form"><label>${w("search")}<input id="pod-query" value="${f(podQuery)}" placeholder="搜索播客，如 故事FM、忽左忽右"></label><button class="btn" type="submit">搜索</button></form></div>`;
    let adder=podView==="add"?`<form class="pod-rss" id="pod-rss-form"><label>粘贴播客 RSS 地址</label><div class="pod-rss-row"><input id="pod-rss" placeholder="https://feeds.storyfm.cn/storyfm.xml"><button class="btn primary" type="submit">添加</button></div><p class="pod-hint">支持 Apple Podcasts / 小宇宙 / 喜马拉雅等公开 RSS；也可以在下面搜索结果里点「＋」直接添加。</p></form>`:"";
    return`<section class="pod-block">${head}${adder}${podView==="detail"?podDetail():podList()}</section>`
  }


  function Ka(){
    if(!d.accounts[d.settings.platform].loggedIn)return $e("推荐","每天为你挑选一份新的歌单，全部保存在自己的 NAS。")+`<section class="liked-banner"><div class="liked-art">${w("spark")}</div><div class="liked-content"><div class="liked-eyebrow">TODAY'S PICKS</div><h2>登录后查看推荐</h2><p>用${ze()}账号登录，每天更新一份属于你的推荐歌曲。</p><div class="liked-actions">${A(w("qr")+"登录账号","account","primary")}</div></div></section>`;
    let t=x.filter(i=>lt(i)).length,r=In();
    return $e("推荐","每日推荐、红心 Radio 与电台分类都在这里，点任意一首即可播放。",A(w("refresh")+"换一批","refresh"))+`<section class="recommend-hero"><div class="recommend-copy"><div class="recommend-eyebrow">${f(r.eyebrow)}</div><h2>${f(r.title)}</h2><p>${f(r.note)}</p><div class="recommend-actions"><button class="btn primary" type="button" data-action="play-recommend" ${x.length?"":"disabled"}>${w("play")}播放全部</button><button class="btn" type="button" data-action="download-recommend" ${x.length?"":"disabled"}>${w("download")}下载全部</button></div></div><div class="recommend-stats"><div><b>${x.length}</b><span>本单曲目</span></div><div><b>${t}</b><span>已存 NAS</span></div><div><b>${Math.max(0,x.length-t)}</b><span>待下载</span></div></div></section>`+Ja()+(gt?`<section class="source-fail"><div class="source-fail-copy">${w("info")}<div><b>${f(r.title)}暂时取不到歌曲</b><p>${f(gt)}</p></div></div><div class="row">${["daily","red"].includes(String(B))?"":A("隐藏该分类","radio-hide")}${A("重试","refresh","primary")}</div></section>`:x.length?Xr()+yr(x):ee("这个来源还没有内容，点右上角换一批试试。"))
  }
  function Qa(){
    let e=d.accounts[d.settings.platform],t=$e("我的歌单","把喜欢的音乐，留在自己的 NAS。",A(w("refresh")+"刷新歌单","refresh")+A(w("download")+"下载全部歌单","download-all","primary"));
    if(!e.loggedIn)return t+`<section class="liked-banner"><div class="liked-art">${w("heart")}</div><div class="liked-content"><div class="liked-eyebrow">YOUR PERSONAL COLLECTION</div><h2>连接你的音乐收藏</h2><p>登录${ze()}，同步我喜欢和全部歌单。</p><div class="liked-actions">${A(w("qr")+"登录账号","account","primary")}</div></div></section>`;
    let r=de.find(i=>/我喜欢/.test(i.name));
    return r&&(t+=`<section class="liked-banner"><button class="card-open" data-list="${f(r.id)}" aria-label="打开我喜欢"></button><div class="liked-art">${w("heart")}</div><div class="liked-content"><div class="liked-eyebrow">YOUR PERSONAL COLLECTION</div><h2>${f(r.name)}</h2><p>那些反复听过的旋律，值得好好收藏。</p><div class="liked-tags"><span>${r.count} 首歌曲</span><span data-saved-list="${f(r.id)}">${Wr(r)}</span><span>最高可用音质</span></div><div class="liked-actions"><button class="btn primary" data-list="${f(r.id)}">${w("list")}查看歌曲</button><button class="btn" data-play-list="${f(r.id)}">${w("play")}播放全部</button><button class="btn" data-download-list="${f(r.id)}">${w("download")}下载新增歌曲</button></div></div></section>`),t+=`<div class="toolbar"><span>全部歌单 \xB7 ${de.length}</span><div class="row"><label class="filter-input">${w("search")}<input id="playlist-filter" placeholder="筛选歌单" value="${f(Oe)}" aria-label="筛选歌单"></label>${A(w(hr==="grid"?"rows":"grid"),"layout")}</div></div><div class="playlist-grid ${hr==="list"?"list-mode":""}">${de.filter(i=>i!==r&&i.name.includes(Oe)).map(i=>{let n=Wr(i);return`<article class="playlist-card"><button class="card-open" data-list="${f(i.id)}" aria-label="打开${f(i.name)}"></button>${ja(i)}<div class="card-body"><div class="card-title">${f(i.name)}</div><div class="card-sub">${i.count} 首歌曲</div><div class="card-foot"><span class="card-state" data-saved-list="${f(i.id)}">${n}</span><div class="row playlist-actions"><button class="icon-btn" data-play-list="${f(i.id)}" aria-label="播放${f(i.name)}歌单">${w("play")}</button><button class="icon-btn" data-download-list="${f(i.id)}" aria-label="下载${f(i.name)}">${w("download")}</button></div></div></div></article>`}).join("")}</div>`,t+(de.length?"":ee("暂无歌单，请刷新或检查账号登录状态。"))
  }
  function Ya(){
    return $e("热榜发现","查看最新音乐榜单，整榜或单曲保存到 NAS。",A(w("refresh")+"刷新榜单","refresh"))+`<div class="rank-cards">${kt.map((e,t)=>`<article class="rank-card" style="background:${e.kind==="newsongs"?"linear-gradient(130deg,#7f6fb3,#3b3a63)":["linear-gradient(130deg,#5275a5,#334f76)","linear-gradient(130deg,#b17d70,#8c5c59)","linear-gradient(130deg,#688c84,#416a60)","linear-gradient(130deg,#897ba1,#5a4e7b)"][t%4]}"><button class="card-open" data-rank="${f(e.id)}" aria-label="打开${f(e.name)}"></button><div class="rank-eyebrow">${e.kind==="newsongs"?"NEW RELEASES":"KUGOU CHART"}</div><h2>${f(e.name)}</h2><p>${f(e.update)}</p></article>`).join("")}</div>`
  }
  function Xa(){
    return $e("搜索音乐","搜索歌曲、歌手或专辑，按账号可用音质下载。",Ne?A(w("refresh")+"刷新结果","refresh"):"")+`<form class="search-main" id="search-form">${w("search")}<input id="search-query" placeholder="搜索歌曲、歌手、专辑" aria-label="搜索关键词" value="${f(Ne)}" required><button class="btn primary" type="submit">搜索</button></form>${Ne?Xr()+yr(x)+Gr():ee("输入关键词开始搜索。")}`
  }
  function Ga(){
    let e=d.queue.some(r=>["done","failed","cancelled"].includes(r.state)),t=d.queue.filter(r=>Lt==="all"||(Lt==="active"?["waiting","running","paused"].includes(r.state):r.state===Lt)).slice().reverse();
    return $e("下载中心","下载在 NAS 后台进行，关闭页面也不影响任务。",A(w("refresh")+"刷新任务","refresh")+A(w("folder")+"保存目录","directory")+A("暂停全部","pause-all")+A("继续全部","resume-all")+A("清除已结束","clear-finished","",e?"":"disabled")+A("清空全部任务","clear-all","danger",d.queue.length?"":"disabled"))+`<div class="stats-inline">${["running","waiting","done","failed"].map(r=>`<div><b class="number">${d.queue.filter(i=>i.state===r).length}</b><span>${wn[r]}</span></div>`).join("")}</div><div class="toolbar"><div class="tabs">${[["all","全部任务"],["active","进行中"],["done","已完成"],["failed","失败任务"]].map(([r,i])=>`<button class="tab ${Lt===r?"active":""}" data-queue-tab="${r}">${i}</button>`).join("")}</div><span class="muted">并发 ${d.settings.concurrency}</span></div><div class="queue-list">${t.slice(0,300).map(r=>`<article class="queue-item"><div class="queue-art">${w("music")}</div><div class="grow"><div class="row between"><div class="queue-title">${f(r.name)}</div><span class="pill ${r.state==="failed"?"orange":r.state==="done"?"green":"blue"}">${wn[r.state]}</span></div><div class="queue-info">${f(r.group)} \xB7 ${Rt[r.quality]||r.quality}</div><div class="progress-track"><i class="progress-fill" style="width:${r.state==="done"?100:r.total?Math.min(99,r.bytes/r.total*100):0}%"></i></div><div class="queue-bottom"><span class="muted">${r.error?f(r.error):r.note?f(r.note):Ie(r.bytes)+(r.total?" / "+Ie(r.total):"")}</span><div class="queue-controls">${["waiting","running","paused"].includes(r.state)?`<button class="btn small" data-job="${r.id}" data-job-action="${r.state==="paused"?"resume":"pause"}">${r.state==="paused"?"继续":"暂停"}</button><button class="btn small" data-job="${r.id}" data-job-action="cancel">取消</button>`:r.state==="failed"||r.state==="cancelled"?`<button class="btn small soft" data-job="${r.id}" data-job-action="retry">重试</button>`:""}${["done","failed","cancelled"].includes(r.state)?`<button class="btn small" data-clear-job="${f(r.id)}">清除</button>`:""}</div></div></div></article>`).join("")||ee("暂无下载任务。")}</div>${t.length>300?ee("显示最近 300 条任务，完整记录保存在 NAS。"):""}`
  }
  function jr(e,t){
    let r=Gi(d.queue,e,t);
    if(!r.count)return $("没有可清除的任务。");
    Yr=r.body,c("#clear-downloads-title").textContent=r.title,c("#clear-downloads-message").textContent=r.message,c('[data-action="confirm-clear-downloads"]').textContent=e==="all"?"确认清空":"确认清除",c("#clear-downloads-dialog").showModal()
  }
  c("#clear-downloads-dialog").addEventListener("close",()=>{
    Yr=null
  }
  );
  async function Za(e){
    if(!e||Ur)return;
    Ur=!0;
    let t=c('[data-action="confirm-clear-downloads"]');
    t.disabled=!0;
    try{
      let r=await C("/downloads/clear",e);
      c("#clear-downloads-dialog").close(),await U(),I(),$(`已清除 ${r.cleared} 条任务，已保存的歌曲保留。`)
    }
    finally{
      Ur=!1,t.disabled=!1
    }
    
  }
  function eo(){
    return`<div class="toolbar library-batch-actions"><span class="muted">勾选歌曲后批量操作</span><div class="row">${A(w("play")+"播放选中","play-selected","primary",W.size?"":"disabled")}${A("删除选中","delete-selected","danger",W.size?"":"disabled")}</div></div>`
  }
  function to(){
    document.querySelectorAll('[data-action="play-selected"],[data-action="delete-selected"]').forEach(e=>e.disabled=!W.size)
  }
  function xn(e){
    _t=[...new Set(e)];
    let t=_t.map(r=>d.library.find(i=>i.id===r)).filter(Boolean);
    if(!t.length)throw new Error("请先选择歌曲");
    c("#delete-library-summary").textContent=`确定删除这 ${t.length} 首歌曲？`,c("#delete-library-songs").innerHTML=t.slice(0,10).map(r=>`<li>${f(r.artist)} — ${f(r.title)}</li>`).join("")+(t.length>10?`<li>以及另外 ${t.length-10} 首歌曲</li>`:""),c("#delete-library-dialog").showModal()
  }
  async function ro(){
    if(Dr||!_t.length)return;
    Dr=!0;
    let e=c('[data-action="confirm-delete-library"]');
    e.disabled=!0;
    try{
      let t=await C("/library/delete",{
        ids:_t,confirm:!0
      }
      ),r=new Set(t.deletedIds);
      m.current?.local&&r.has(m.current.id)&&(ve++,k.pause(),k.removeAttribute("src"),k.load(),F=null,we=null,c("#player-title").textContent="尚未播放",c("#player-artist").textContent="选择歌曲开始播放",me());
      let i=m.current;
      m.items=m.items.filter(a=>!a.local||!r.has(a.id)),m.index=m.items.length?Math.max(0,m.items.indexOf(i)):-1,m.invalidateUpcoming(),F||(c("#player-title").textContent=m.current?.title||"尚未播放",c("#player-artist").textContent=m.current?.artist||"选择歌曲开始播放",me(),vr()),wt(),ae(),r.forEach(a=>W.delete(a)),_t=[],c("#delete-library-dialog").close(),await U();
      let n=d.library.filter(a=>!Oe||`${a.title} ${a.artist}`.includes(Oe)).length;
      K=Math.min(K,Math.max(1,Math.ceil(n/50))),I(),$(`已删除 ${t.deleted} 首歌曲${t.sidecars?`，同时清理 ${t.sidecars} 个歌词/封面文件`:""}${t.failed.length?`，${t.failed.length} 首失败，请重试`:""}`)
    }
    finally{
      Dr=!1,e.disabled=!1
    }
    
  }
  function io(){
    let e='<p class="section-note">本地曲库汇总所有已同步歌单和扫描导入的歌曲，数量可能大于单个歌单。</p>',t=d.libraryAccess&&d.libraryAccess.state!=="ready"?'<p class="section-note" role="alert">'+f(d.libraryAccess.message)+"（记录 "+d.libraryAccess.savedRecords+" 首，可见 "+d.libraryAccess.visibleRecords+" 首）</p>":"",r=d.library.filter(n=>!Oe||`${n.title} ${n.artist}`.includes(Oe)),i=n=>{
      if(Me==="created"){
        let a=n.added??n.created,s=Number(a);
        return Number.isFinite(s)&&s>0?s:typeof a=="string"&&Date.parse(a)||0
      }
      return String(Me==="artist"?n.artist||"":n.title||"").trim()
    }
    ;
    return r.sort((n,a)=>{
      let s=i(n),o=i(a);
      if(Me==="created"&&s===0&&o!==0)return 1;
      if(Me==="created"&&o===0&&s!==0)return-1;
      let l=typeof s=="number"&&typeof o=="number"?s-o:String(s).localeCompare(String(o),"zh-CN",{
        numeric:!0,sensitivity:"base"
      }
      );
      return(mt==="desc"?-l:l)||String(n.id).localeCompare(String(a.id))
    }
    ),x=r.slice((K-1)*50,K*50),ie=r.length,$e("本地曲库","播放、下载和导出已保存的音乐。",A(w("refresh")+"刷新曲库","refresh")+A(w("folder")+"扫描音乐目录","scan-library")+A(w("list")+(It?"正在生成…":"导出 M3U8"),"export-library","primary",It?"disabled":""))+e+t+`<div class="stats-inline"><div><b>${d.library.length}</b><span>已保存歌曲</span></div><div><b>${Ie(d.library.reduce((n,a)=>n+a.bytes,0))}</b><span>音乐占用空间</span></div></div><div class="toolbar library-toolbar"><label class="filter-input">${w("search")}<input id="library-filter" aria-label="筛选本地曲库" placeholder="筛选歌曲 / 歌手" value="${f(Oe)}"></label><div class="library-sort-controls"><label>排序 <select id="library-sort" aria-label="本地曲库排序方式"><option value="created" ${Me==="created"?"selected":""}>创建时间</option><option value="title" ${Me==="title"?"selected":""}>字母顺序</option><option value="artist" ${Me==="artist"?"selected":""}>歌手名字</option></select></label><label>顺序 <select id="library-sort-order" aria-label="本地曲库排序方向"><option value="desc" ${mt==="desc"?"selected":""}>倒序</option><option value="asc" ${mt==="asc"?"selected":""}>顺序</option></select></label></div><span class="muted library-sort-note">下载文件已验证完整音频；导入文件按元数据收录。</span></div>${eo()}${yr(x,!0)}${Gr()}`
  }
  async function no(){
    try{
      await C("/sync",{
        
      }
      ),$("已开始同步歌单，完成后会自动下载新增歌曲");
      for(let e=0;
      e<20&&(await new Promise(t=>setTimeout(t,1500)),await U(),O==="settings"&&I(),d.lastSync?.state==="running");
      e++);
      if(d.lastSync?.state==="done"){
        let e=[];
        d.lastSync.skippedVip&&e.push(`${d.lastSync.skippedVip} 首 VIP 歌曲未加入下载列表`),d.lastSync.skippedUnverified&&e.push(`${d.lastSync.skippedUnverified} 首歌曲权益无法确认，未加入下载列表`),$([`同步完成：新增 ${d.lastSync.added??0} 首`,...e].join("；"))
      }
      else d.lastSync?.state==="failed"&&$(`同步失败：${d.lastSync.error||"未知原因"}`)
    }
    catch(e){
      $(e.message)
    }
    
  }
  async function ao(){
    if(!It){
      It=!0,I(),$("正在生成全部曲库，请稍候…");
      try{
        let e=await C("/library/export?format=json",void 0,AbortSignal.timeout(6e4));
        rt&&URL.revokeObjectURL(rt),rt=URL.createObjectURL(new Blob([e.content],{
          type:"application/octet-stream"
        }
        )),c("#export-library-body").innerHTML=`<p role="status">已生成 ${e.count} / ${e.total} 首歌曲${e.skipped?`，跳过 ${e.skipped} 首无权读取、缺失或路径无效的记录`:"，全部歌曲已包含"}。</p><p>导出整个本地曲库，不受筛选或分页影响。点击下载后，如弹出保存窗口，请选择位置并点击“保存”。</p><a class="btn primary" href="${f(rt)}" download="${f(e.filename)}">${w("download")}下载 M3U8 文件</a><details><summary>查看 M3U8 内容与校验值</summary><p class="export-hash">SHA-256：${f(e.sha256)}</p><textarea aria-label="M3U8 内容" readonly>${f(e.content)}</textarea></details>`,c("#export-library-dialog").showModal(),$(`曲库清单已生成，共 ${e.count} 首，请保存下载文件`)
      }
      catch(e){
        $(e.name==="TimeoutError"?"导出请求超时，请稍后重试":e.message)
      }
      finally{
        It=!1,O==="library"&&I()
      }
      
    }
    
  }
  c("#export-library-dialog").addEventListener("close",()=>{
    rt&&URL.revokeObjectURL(rt),rt=null
  }
  );
  var R=(e,t,r)=>`<div class="setting-row"><div><div class="setting-label">${e}</div><div class="setting-help">${t}</div></div>${r}</div>`,qe=(e,t)=>`<label class="toggle"><input type="checkbox" data-setting="${e}" aria-label="${t}" ${d.settings[e]?"checked":""}><i></i></label>`;
  function oo(){
    let e=d.settings,t=d.accounts[e.platform],r=d.accounts.lite,i=r.membership,n=d.lastVipClaim,a=n?.date===d.today&&["done","member"].includes(n.state),s={
      done:"领取成功",member:"已有会员，已跳过",failed:"领取失败或状态未知",running:"正在核验 / 领取",skipped:"未执行"
    }
    ,o=n?`${n.date} \xB7 ${s[n.state]||"状态未知"}${n.message?` \xB7 ${n.message}`:""}`:"尚无执行记录",l=r.loggedIn?!i?.available||i.active===null?"尚未取得可确认的会员状态":i.active?`${i.type||"概念版会员"}有效`:"当前无有效概念版会员":"概念版账号未登录",u=r.loggedIn&&i?.available===!0&&i.active===!1&&!a&&n?.state!=="running"?R("手动领取今日会员","点击后会先重新核验概念版会员；已是会员或状态无法确认时不会调用领取接口。",A("手动签到","concept-vip-claim","small")):"";
    return $e("应用设置","设置自动保存到 NAS，按飞牛用户分别管理。",A(w("refresh")+"刷新状态","refresh"))+`<div class="setting-grid"><section class="setting-panel"><h2>${w("download")} 下载偏好</h2>${R("默认音质","最高音质逐级回退，指定音质不自动降低。",`<select data-setting="quality" aria-label="默认音质">${Object.entries(Rt).map(([p,h])=>`<option value="${p}" ${e.quality===p?"selected":""}>${h}</option>`).join("")}</select>`)}${R("下载文件名","为新下载的歌曲选择名称格式。",`<select data-setting="downloadFilename" aria-label="下载歌曲文件名"><option value="title" ${e.downloadFilename==="title"?"selected":""}>仅歌名</option><option value="artist-title" ${e.downloadFilename==="artist-title"?"selected":""}>歌手-歌名</option><option value="title-artist" ${e.downloadFilename==="title-artist"?"selected":""}>歌名-歌手</option></select>`)}${R("按歌手目录分类","下载后按歌手建立目录",qe("downloadArtistFolder","按歌手目录分类"))}${R("同时下载任务","后台并发上限为 4。",`<select data-setting="concurrency" aria-label="同时下载任务">${[1,2,3,4].map(p=>`<option ${e.concurrency===p?"selected":""}>${p}</option>`).join("")}</select>`)}${R("额外生成 MP3 副本","保留原始音频，另存 320K MP3。",qe("mp3","额外生成 MP3 副本"))}<div class="notice-line">${w("info")} 保留真实音频格式；加密文件和试听片段不会标记为下载成功。</div></section><section class="setting-panel"><h2>${w("folder")} 存储与文件</h2><div class="path-box">${w("folder")}<span>${f(e.directory)}</span>${A("更改","directory","small")}</div>${R("同步歌词","歌曲同名 LRC。",qe("lyrics","同步歌词"))}${R("保存专辑封面","保存封面图片。",qe("cover","保存专辑封面"))}${R("整理歌曲信息","写入歌名、歌手和专辑标签。",qe("tags","整理歌曲信息"))}</section><section class="setting-panel"><h2>${w("refresh")} 歌单同步</h2>${R("自动下载新增歌曲","每天检查当前版本的全部歌单。",qe("schedule","自动下载新增歌曲"))}${R("同步时间","按 NAS 本地时区执行；也可以随时点「立即同步」。",`<span style="display:flex;align-items:center;gap:8px"><input type="time" data-setting="syncTime" value="${e.syncTime}" aria-label="歌单同步时间">${A("立即同步","sync-now","small")}</span>`)}<div class="notice-line">${w("info")} ${d.lastSync?f(new Date(d.lastSync.time).toLocaleString()+" \xB7 "+(d.lastSync.error||d.lastSync.state)):"尚无同步记录"}</div></section><section class="setting-panel"><h2>${w("shield")} 账号与应用</h2>${R("使用接口","两个版本分别保存登录状态。",Ln())}${R(ze(),t.loggedIn?f(t.nickname)+" \xB7 ID "+f(t.userid):"尚未登录",A(t.loggedIn?"管理登录":"登录账号","account","small"))}${R("会员状态","以当前版本接口实际返回的信息为准。",A("查询会员","membership","small"))}${Z?`<div class="notice-line">${f(Z.message)}</div>${R("会员类型",f(Z.source||""),`<span class="pill ${Z.active?"green":""}">${f(Z.type||"未知")}</span>`)}${R("到期时间","当前主要会员权益",`<span>${f(Z.expires||"—")}</span>`)}${(Z.products||[]).filter(p=>p.active&&p.type!==Z.type).map(p=>R(f(p.type),p.paid?"付费权益":"附加权益",`<span>${f(p.expires||"—")}</span>`)).join("")}`:ee("未查询；查询失败时显示未知。")}${t.loggedIn?A("退出当前版本账号","logout","small"):""}${R("概念版每日领取","播放歌曲前检查概念版会员状态，非会员时自动签到并把结果提示出来；签到失败不会阻塞播放。",qe("conceptVipClaim","概念版每日领取"))}${R("兜底时间范围","当天没有播放时，在该范围内随机补一次签到；按 NAS 本地时间。",`<div class="time-range"><input type="time" data-setting="conceptVipClaimStart" value="${e.conceptVipClaimStart}" aria-label="概念版领取开始时间"><span>至</span><input type="time" data-setting="conceptVipClaimEnd" value="${e.conceptVipClaimEnd}" aria-label="概念版领取结束时间"></div>`)}${R("概念版会员状态",l,r.loggedIn?A("刷新会员状态","concept-membership","small"):'<span class="pill">请先登录概念版</span>')}${u}<div class="notice-line">${w("info")} 概念版账号：${r.loggedIn?"已登录":"未登录"} \xB7 ${f(o)}</div></section><section class="setting-panel cache-panel"><h2>${w("disc")} 播放缓存</h2><div class="cache-usage"><div><strong class="number">${Ie(d.cache.bytes)}</strong><span>${d.cache.files} 个临时播放文件</span></div>${A("手动清理缓存","clear-cache")}</div><div class="cache-options">${R("预缓存下两曲","播放时提前准备后两首，切歌后自动补齐。",qe("playbackPrefetch","预缓存下两曲"))}${R("自动清理缓存","达到容量上限或过期后清理。",qe("cacheAutoClean","自动清理播放缓存"))}${R("缓存容量上限","优先清理最久未播放的文件。",`<select data-setting="cacheMaxMB" aria-label="播放缓存容量上限">${[512,1024,2048,5120].map(p=>`<option value="${p}" ${e.cacheMaxMB===p?"selected":""}>${Ie(p*1024**2)}</option>`).join("")}</select>`)}${R("缓存保留时间","按最后播放时间计算。",`<select data-setting="cacheMaxAge" aria-label="播放缓存保留时间">${[1,3,7,30].map(p=>`<option value="${p}" ${e.cacheMaxAge===p?"selected":""}>${p} 天</option>`).join("")}</select>`)}</div><div class="notice-line">${w("info")} 当前播放与预缓存的文件暂时保留，音乐目录里的下载文件保留。</div></section><section class="setting-panel cache-panel"><h2>${w("info")} 应用日志</h2><div class="cache-usage"><div><strong style="font-size:17px">正常 \xB7 错误 \xB7 报错</strong><span>每天凌晨 0 点切割，保留最近 7 天。支持按日期查看、分类筛选和导出。</span></div>${A("查看日志","logs")}</div><div class="notice-line">仅展示当前用户的操作日志与服务运行日志，账号凭证自动脱敏。</div></section></div><div class="settings-foot"><span>酷狗概念版 ${d.version} \xB7 发布者 LiuWei \xB7 fnOS ≥ 1.2.0401</span><span>KuGouMusicApi / MIT</span></div>`
  }
  function lr(){
    if(!d)return;
    let e=d.accounts[d.settings.platform],t=Z||e.membership,r=c("#membership-status");
    r.textContent=(d.settings.platform==="lite"?"概念版 \xB7 ":"标准版 \xB7 ")+(e.loggedIn?Ot?"查询中…":t?.active?t.type:t?.active===!1?"普通用户":"会员未知":"未登录"),r.classList.toggle("member-active",!!t?.active)
  }
  function cr(){
    let e=d.accounts[d.settings.platform],t=Z||e.membership;
    return e.loggedIn?Ot?ee("正在查询"+ze()+"会员状态…"):t?`<div class="member-summary"><b>${f(ze())}</b><br>${f(t.message)}<br>会员类型：${f(t.type||"未知")}<br>到期时间：${f(t.expires||"—")}</div><div class="member-products">${(t.products||[]).filter(r=>r.active).map(r=>R(f(r.type),r.paid?"付费权益":"附加权益",`<span>${f(r.expires||"—")}</span>`)).join("")}</div>`:ee("会员状态尚未查询。"):ee("请先登录"+ze()+"后查询会员状态。")+A("登录账号","account","primary")
  }
  async function He(e=!1){
    if(Ot)return;
    let t=d.settings.platform;
    if(!d.accounts[t].loggedIn)return;
    let r=d.accounts[t],i=Ve,n=Date.now()-r.membershipTime;
    if(!e&&r.membership&&n>=0&&n<36e5){
      Z=r.membership,lr(),c("#membership-dialog").open&&(c("#membership-body").innerHTML=cr());
      return
    }
    Ot=!0,lr(),c("#membership-dialog").open&&(c("#membership-body").innerHTML=cr());
    try{
      let a=await C("/membership?platform="+t+(e?"&refresh=1":""));
      Ve===i&&(Z=a),await U()
    }
    catch(a){
      Ve===i&&(Z={
        message:"会员状态未知："+a.message,available:!1,active:null,products:[]
      }
      )
    }
    finally{
      Ot=!1,lr(),c("#membership-dialog").open&&(c("#membership-body").innerHTML=cr()),O==="settings"&&!yt&&I(),d.settings.platform!==t&&He()
    }
    
  }
  function fitSidebar(){
    let e=c(".sidebar");
    if(!e)return;
    let t=c(".app");
    if(getComputedStyle(e).display==="none"||t&&t.classList.contains("nav-collapsed")){
      e.removeAttribute("style"),e.classList.remove("nav-tight");
      return
    }
    let l=e.style,
        n=[[10,2,19,9,13,12],[9,2,17,8,12,11],[8,1,15,7,11,10],[7,1,13,6,10,9],[6,0,11,5,9,8],[5,0,9,4,8,7],[4,0,8,3,7,6]];
    for(let [a,b,S,y,h,v] of n){
      l.setProperty("--nav-pad",a+"px"),l.setProperty("--nav-gap",b+"px"),l.setProperty("--brand-pad",S+"px"),l.setProperty("--label-pad",y+"px"),l.setProperty("--storage-pad",h+"px"),l.setProperty("--note-gap",v+"px");
      if(e.scrollHeight<=e.clientHeight+1)break
    }
    e.classList.toggle("nav-tight",e.scrollHeight>e.clientHeight+1)
  }

  function I(){
    if(c("#open-new-tab").href=location.href,lr(),!d)return;
    document.body.dataset.page=O,mvSync(),document.documentElement.dataset.theme=d.settings.theme,document.querySelectorAll("[data-nav]").forEach(n=>{
      n.classList.toggle("active",n.dataset.nav===O),n.setAttribute("aria-current",n.dataset.nav===O?"page":"false")
    }
    ),c("#breadcrumb-current").textContent=N?N.name:ye[O];
    let e=c('[data-action="breadcrumb-back"]'),t=N?ye[O]:ye.recommend;
    e.setAttribute("aria-label","返回"+t),e.title="返回"+t,c("#side-path").textContent=d.settings.directory,c("#side-path").title=d.settings.directory,c("#queue-badge").textContent=d.queue.filter(n=>["waiting","running","paused"].includes(n.state)).length;
    let r=d.accounts[d.settings.platform];
    c(".account-text").innerHTML=`${f(r.loggedIn?r.nickname:"我的账号")}<small>${d.settings.platform==="lite"?"概念版":"标准版"} \xB7 ${r.loggedIn?"已登录":"未登录"}</small>`,c(".avatar").textContent=r.loggedIn?(r.nickname||"K").slice(0,1):"K";
    let i=c(".storage .row.between");
    i&&(i.innerHTML=`<span>${Ie(d.library.reduce((n,a)=>n+a.bytes,0))}</span><span class="muted">可用 ${d.storage?Ie(d.storage.free):"未知"}</span>`),c("#content").innerHTML=yt?$e(N?.name||ye[O],"正在获取真实数据…")+ee("加载中，请稍候。"):fr?$e(ye[O],"")+ee(fr)+A("重试","refresh","primary"):N?$e(N.name,`${x.length} 首歌曲`,A(w("back")+"返回","back")+A(w("refresh")+"刷新歌曲","refresh")+A(w("play")+"播放全部","play-all","primary",x.length?"":"disabled")+A(w("download")+"下载全部","download-detail"))+Xr()+(N.kind==="newsongs"?nsGroups(x):yr(x))+(N.kind==="rank"||N.kind==="newsongs"?Gr():""):{
      recommend:Ka,playlists:Qa,webradio:wradioPage,ranks:Ya,search:Xa,downloads:Ga,library:io,settings:oo,mypod:podPage
    }
    [O](),Va()
  }
  async function U(){
    let e=zr.revision,t=await C("/state");
    t.settings.theme=zr.sync(t.settings.theme,e);
    let r=!d,i=Yi(t),n=!!d&&Kr!==i;
    d&&(n||d.settings.platform!==t.settings.platform||d.accounts[t.settings.platform]?.userid!==t.accounts[t.settings.platform]?.userid)&&(se++,yt=!1,de=[],kt=[],x=[],je=null,nt=[],B="daily",Nt=0,Le=0,ht=!1,N=null,Z=null,Je(!0,!0),Dt=!0,ve++,k.pause(),k.removeAttribute("src"),k.load(),F=null,we=null,Ze="",be=null,ct.clear(),dt="",ut="",et.clear(),m.clear(),Fe.clear(),ce.clear(),Ut++,c("#player-title").textContent="尚未播放",c("#player-artist").textContent="选择歌曲开始播放",me(),ae());
    let a=d&&d.settings.playbackPrefetch!==t.settings.playbackPrefetch,s=d&&d.library.map(o=>`${o.id}:${o.hash}`).join("|")!==t.library.map(o=>`${o.id}:${o.hash}`).join("|");
    if(!fe||Ve!==i){
      let o;
      try{
        o=localStorage
      }
      catch{
        
      }
      fe=new Xt(o,i),Ve=i
    }
    d=t,lt=on(d.library),(r||n)&&Da(i),Dt=!1,Wa(),(a||s)&&wt(),Zr(),Be()
  }
  async function ne(e=!1){
    let t=++se;
    yt=!0,fr="",I();
    let r=$n!==(d?.settings?.platform||"");
    (!Tn||e||r)&&($n=d?.settings?.platform||"",Ra());
    try{
      let i;
      if(N){
        if(i=N.kind==="newsongs"?await le(`/new-songs?page=${K}`,e):N.kind==="rank"?await le(`/ranks/${N.id}/tracks?page=${K}`,e):await le(bt(N.id),e),t!==se)return;
        x=i.tracks,N.kind!=="rank"&&N.kind!=="newsongs"&&ce.set(N.id,{
          tracks:x,time:fe.read(bt(N.id))?.time||Date.now()
        }
        ),ie=i.total||x.length
      }
      else if(O==="recommend")if(!d.accounts[d.settings.platform].loggedIn)x=[],ie=0,je=null,nt=[];
      else{
        if(await le(`/radio/classes?${Tt}`,e).then(o=>{
          let l=Array.isArray(o)?o:Array.isArray(o?.classes)?o.classes:[];
          l.length&&(nt=l.map(u=>({
            ...u,kind:u.kind||"fm"
          }
          ))),ar=typeof o?.diagnostic=="string"?o.diagnostic:""
        }
        ).catch(()=>{
          
        }
        ),t!==se)return;
        !["daily","red"].includes(String(B))&&!nt.some(o=>`${o.kind}:${o.id}`===String(B))&&(B="daily");
        let[a,s]=String(B).split(":");
        ht=!1,gt="";
        try{
          if(B==="daily"){
            if(i=await le(`/recommend?${Tt}`,e),t!==se)return;
            x=i.tracks,ie=i.total||x.length,je={
              date:i.date||"",source:i.source||""
            }
            ,Le=0
          }
          else if(B==="red"){
            if(i=await le(`/radio/red?${Tt}`,e),t!==se)return;
            x=i.tracks,ie=i.total||x.length,je={
              date:"",source:"personal_fm"
            }
            ,Le=0
          }
          else if(a==="scene"){
            if(i=await le(`/scene/${encodeURIComponent(s)}/tracks?page=${pt}&${Tt}`,e),t!==se)return;
            x=i.tracks,ie=i.total||x.length,je={
              date:"",source:"scene_music"
            }
            ,Le=0
          }
          else{
            let o=On()?.fmtype||2;
            if(i=await le(`/radio/${encodeURIComponent(s||a)}/tracks?offset=${Nt}&fmtype=${o}&${Tt}`,e),t!==se)return;
            x=i.tracks,ie=i.total||x.length,je={
              date:"",source:"fm_songs"
            }
            ,Le=(Number(i.offset)||0)+20
          }
          
        }
        catch(o){
          if(t!==se)return;
          x=[],ie=0,gt=o.message
        }
        
      }
      else if(O==="playlists"&&d.accounts[d.settings.platform].loggedIn){
        if(i=await le("/playlists",e),t!==se)return;
        de=i,za(e)
      }
      else if(O==="ranks"){
        if(i=await le("/ranks",e),t!==se)return;
        kt=i
      }
      else if(O==="search"&&Ne){
        if(i=await le(`/search?keyword=${encodeURIComponent(Ne)}&page=${K}`,e),t!==se)return;
        x=i.tracks,ie=i.total
      }
      
    }
    catch(i){
      t===se&&(fr=i.message)
    }
    finally{
      t===se&&(yt=!1,I())
    }
    
  }
  function dr(e){
    O=e,N=null,W.clear(),Oe="",K=1,ie=0,x=[],je=null,history.replaceState(null,"","#"+e),e==="downloads"?U().then(()=>ne()).catch(t=>$(t.message)):ne(),window.scrollTo({
      top:0
    }
    )
  }
  async function De(e){
    $("正在检查歌曲会员权限…");
    let t=await C("/downloads",e),r=[];
    t.preflightNotice?r.push(t.preflightNotice):(t.skippedVip&&r.push(`${t.skippedVip} 首 VIP 歌曲未加入下载列表`),t.skippedUnverified&&r.push(`${t.skippedUnverified} 首歌曲权益无法确认，未加入下载列表`)),$([`新增 ${t.added} 首下载，跳过 ${t.skipped} 首重复任务或已保存歌曲。`,...r].join("；")),await U(),O==="downloads"&&I()
  }
  const playModes=[["all","列表循环","repeat"],["one","单曲循环","repeat-one"],["shuffle","随机播放","shuffle"],["off","顺序播放","order"]];
  function playMode(){
    return m.shuffle?"shuffle":m.repeat==="one"?"one":m.repeat==="all"?"all":"off"
  }
  function setPlayMode(e){
    e==="shuffle"?(m.shuffle=!0,m.repeat="all"):(m.shuffle=!1,m.repeat=e)
  }
  function ae(){
    Fn=m.items.map(({
      title:r,artist:i,duration:n
    }
    )=>({
      title:r,artist:i,duration:n
    }
    )),Je(!0,!0),c("#playback-queue-count").textContent=m.items.length,c("#playback-queue-source").textContent=m.name||"选择歌单或歌曲开始播放",c("#playback-queue-dialog").open&&(c("#playback-queue-body").innerHTML=m.items.length?m.items.map((r,i)=>`<div class="queue-row ${i===m.index?"active":""}"><button class="playback-row ${i===m.index?"active":""}" data-play-index="${i}" aria-label="播放队列第${i+1}首 ${f(r.title)}" aria-current="${i===m.index?"true":"false"}"><span class="number">${i+1}</span><span class="grow"><strong>${f(r.title)}</strong><small>${f(r.artist)}</small></span><span>${i===m.index?"当前歌曲":Fe.status(vt(r))||gr(r.duration)}</span></button><button class="queue-remove" type="button" data-queue-remove="${i}" aria-label="从队列移除 ${f(r.title)}" title="从队列移除">${w("close")}</button></div>`).join(""):ee("播放队列为空"));
    let e=m.source?.kind==="recommend";
    e&&m.shuffle&&(m.shuffle=!1,wt());
    let t=c('[data-action="favorite"]');
    if(t){
      t.hidden=!e;
      let r=wr(),i=!!r&&pe.has(String(r.id));
      t.innerHTML=w(i?"heart":"fav-add"),t.classList.toggle("liked",i),t.setAttribute("aria-label",i?"移出我喜欢":"加入我喜欢"),t.title=i?"移出「我喜欢」歌单":"加入「我喜欢」歌单",t.setAttribute("aria-pressed",String(i))
    }
    let pm=playMode(),pmInfo=playModes.find(a=>a[0]===pm),pmBtn=c('[data-action="play-mode"]');
    pmBtn.innerHTML=w(pmInfo[2]),pmBtn.setAttribute("aria-label",`播放模式：${pmInfo[1]}`),pmBtn.title=`${pmInfo[1]}（点击切换）`,pmBtn.setAttribute("aria-pressed",String(pm!=="off")),Be()
  }
  async function so(e){
    let t=m.remove(e);
    if(t){
      if(ae(),t.empty){
        me(),$("播放队列已清空");
        return
      }
      t.removedCurrent&&await ue(),$(`已从队列移除：${t.removed?.title||"这首歌曲"}`)
    }
    
  }
  var Ze="",be=null,Fn=[],ct=new Map,dt="",ut="",et=new Map,ot=bn(),br=!1,Vr="",An=0,ke=ln({
    snapshot:Dn,command:lo,error:$,spectrumRequested(e){
      let t=e===!0||e?.enabled===!0;
      br=t,Vr=t&&e?.template==="reactor"?"reactor":"",ot.setTemplate?.(Vr),t?ot.resume():ot.stop()
    }
    
  }
  ),ei=mn({
    snapshot:Dn,changed:()=>ke.sync()
  }
  ),zr=new Gt(e=>{
    d&&(d.settings.theme=e),document.documentElement.dataset.theme=e,c("#theme-toggle").setAttribute("aria-label",e==="dark"?"切换浅色模式":"切换深色模式"),ei.sync()
  }
  ,e=>C("/settings",{
    theme:e
  }
  ),e=>$("主题保存失败："+e.message));
  function Be(){
    Rn(),ke.sync(),ei.sync()
  }
  function _n(e){
    return e?`${Kr}:${vt(e)}`:""
  }
  async function Rn(){
    if(!d||!ke.isOpen())return;
    let e=m.peekNext(1)[0],t=_n(e);
    if(dt===t||(dt=t,ut=e?.cover||"",!e))return;
    if(et.has(t)){
      ut=et.get(t);
      return
    }
    let r=d.settings.platform;
    try{
      let i=await C(`/player/${encodeURIComponent(e.id)}/details?local=${e.local?"1":"0"}&platform=${r}&coverOnly=1`);
      if(dt!==t)return;
      ut=i.cover||e.cover||""
    }
    catch{
      if(dt!==t)return
    }
    et.set(t,ut),et.size>40&&et.delete(et.keys().next().value),Be()
  }
  function Dn(){
    let e=F||m.current,t=d?m.peekNext(1)[0]:null;
    return{
      track:e&&{
        id:e.id,title:e.title,artist:e.artist,album:e.album
      }
      ,queue:Fn,name:m.name,index:m.index,position:Qr(),duration:Number.isFinite(k.duration)&&F?k.duration:e?.duration||0,paused:k.paused,volume:k.volume,muted:k.muted,shuffle:m.shuffle,repeat:m.repeat,recommend:m.source?.kind==="recommend",favLiked:!!(F||m.current)&&pe.has(String((F||m.current).id)),mvHash:(F||m.current)?.mvHash||"",mvTitle:(F||m.current)?.title||"",mvArtist:(F||m.current)?.artist||"",cover:be?.cover||e?.cover||"",wordLyrics:be?.wordLyrics||"",lyrics:be?.lyrics||"",lyricsStatus:be?.lyricsStatus||(e?"正在加载歌词…":"选择歌曲开始播放"),quality:F?c(".player-tools .quality").textContent:"",source:F?c(".player-note").textContent:e?"已暂停 \xB7 点击播放继续":"",saved:!!(e?.local||e&&lt(e)),next:t&&{
        ...t,cover:dt===_n(t)?ut:t.cover||""
      }
      ,nextStatus:t?Fe.status(vt(t))||(d.settings.playbackPrefetch?"等待预缓存":""):""
    }
    
  }
  function mvSync(){
    let e=c("#mv-toggle");
    e&&(e.hidden=!(m.current&&m.current.mvHash)||rgOwnsPlayer()||podOwnsPlayer(),e.onclick=()=>{
      let t=m.current;
      t&&t.mvHash&&openMv(t.mvHash,t.title,t.artist)
    }
    )
  }
  function ur(){
    if(playerMedia==="podcast"&&podNow||rgOwnsPlayer())return;
    let e=F||m.current,t=be?.cover||e?.cover,r=c("#open-player");
    if(r.dataset.cover!==(t||""))if(r.dataset.cover=t||"",r.replaceChildren(),t){
      let i=document.createElement("img");
      i.src=t,i.alt="",i.referrerPolicy="no-referrer",i.onerror=()=>{
        r.contains(i)&&(r.innerHTML=w("disc"))
      }
      ,r.append(i)
    }
    else r.innerHTML=w("disc")
  }
  async function vr(){
    let e=F||m.current;
    if(!e||!d){
      Ze="",be=null,ur(),Be();
      return
    }
    let t=d.settings.platform,r=`${t}:${d.accounts[t]?.userid||""}:${e.local?"local":"online"}:${e.id}`;
    if(r!==Ze&&(Ze=r,be=ct.get(r)||null,ur(),Be(),!be)){
      try{
        let i=await C(`/player/${encodeURIComponent(e.id)}/details?local=${e.local?"1":"0"}&platform=${t}&words=1`);
        if(Ze!==r)return;
        be=i,ct.set(r,i),ct.size>40&&ct.delete(ct.keys().next().value)
      }
      catch{
        Ze===r&&(be={
          lyricsStatus:"歌词暂不可用"
        }
        )
      }
      Ze===r&&(ur(),Be())
    }
    
  }
  async function lo({
    action:e,value:t
  }
  ={
    
  }
  ){
    if(e==="toggle")c("#player-play").click();
    else if(e==="previous"||e==="next")await ri(e==="next"?1:-1);
    else if(e==="select"&&m.select(t))await ue();
    else if(e==="seek"&&Number.isFinite(t))ni(t);
    else if(e==="volume"&&Number.isFinite(t))k.volume=Math.max(0,Math.min(1,t));
    else if(e==="mute")k.muted=!k.muted;
    else if(e==="play-mode")c('[data-action="play-mode"]').click();
    else if(e==="mv"){
      let r=F||m.current;
      r?.mvHash&&openMv(r.mvHash,r.title,r.artist)
    }
    else if(e==="favorite"){
      ke.notify("正在更新「我喜欢」…");
      let r=await Jr();
      ke.notify(r)
    }
    else if(e==="download"){
      let r=F||m.current;
      r&&!r.local&&!lt(r)&&(await De({
        ids:[r.id]
      }
      ),Be())
    }
    else e==="navigate"&&ye[t]&&(c("#immersive-player-dialog").close(),dr(t));
    me()
  }
  c("#open-player").onclick=()=>{
    rgOwnsPlayer()?(location.hash="#webradio"):podOwnsPlayer()?(podOpenFull(),Rn()):(ke.open(),Rn(),vr())
  }
  ;
  function vt(e){
    let t=d.settings.platform;
    return`${t}:${d.accounts[t]?.userid||""}:${e.local?"local":"online"}:${e.id}:${e.local?e.id:lt(e)?.id||""}`
  }
  function Hr(e){
    let t=e.audio||e;
    ot.release(t),t.pause(),t.removeAttribute("src"),t.load()
  }
  async function Un(e,t){
    if(e.local)return{
      url:$t+"/api/library/"+encodeURIComponent(e.id)+"/audio",quality:Rt[e.quality]||e.format.toUpperCase(),source:"local"
    }
    ;
    let r=await C("/playback",{
      id:e.id,platform:t
    }
    );
    return{
      url:r.url,quality:Rt[r.quality]||r.quality,source:r.source,vipNotice:r.vipNotice||""
    }
    
  }
  var Fe=new Zt(async({
    track:e,platform:t
  }
  )=>{
    let r=await Un(e,t),i=new Audio;
    return i.preload="auto",i.src=r.url,i.load(),{
      ...r,audio:i
    }
    
  }
  ,Hr,()=>ae());
  function wt(){
    Fe.setTargets(d.settings.playbackPrefetch&&F?m.peekNext(2).map(e=>({
      key:vt(e),track:e,platform:d.settings.platform
    }
    )):[])
  }
  var Mn="";
  function co(){
    let e=new Date;
    return`${e.getFullYear()}-${String(e.getMonth()+1).padStart(2,"0")}-${String(e.getDate()).padStart(2,"0")}`
  }
  async function uo(){
    if(!d?.settings.conceptVipClaim||d.settings.platform!=="lite"||!d.accounts?.lite?.loggedIn)return null;
    let e=co();
    if(Mn===e)return null;
    Mn=e;
    try{
      let t=typeof AbortSignal?.timeout=="function"?AbortSignal.timeout(8e3):void 0,r=await C("/vip-claim/ensure",{
        
      }
      ,t);
      if(!r?.cached&&r?.state&&r.state!=="ignored"){
        let i={
          done:"概念版签到成功："+(r.message||"今日权益已领取"),member:"已是概念版会员，无需签到",failed:"概念版签到失败："+(r.message||"可在设置中手动重试"),skipped:"概念版签到跳过："+(r.message||"账号未登录")
        }
        [r.state];
        i&&$(i)
      }
      return r
    }
    catch{
      return null
    }
    
  }
  async function ue(){
    let e=m.current;
    if(!e)return;
    let t=++ve,r=uo();
    k.pause(),we?.key!==at(e)&&(we=null),F=null,me();
    let i=vt(e),n=Fe.take(i);
    Fe.setTargets(d.settings.playbackPrefetch?m.peekNext(2).map(a=>({
      key:vt(a),track:a,platform:d.settings.platform
    }
    )):[],{
      start:!1
    }
    ),ae(),c("#player-title").textContent=e.title,c("#player-artist").textContent=e.artist,vr(),mvSync(),n||$("正在准备音频…");
    try{
      if(n||=await Un(e,d.settings.platform),t!==ve){
        n.audio&&Hr(n);
        return
      }
      if(n.vipNotice&&$(n.vipNotice),n.audio){
        let a=k;
        bo(a),k=n.audio,k.volume=a.volume,k.muted=a.muted,Hr(a),Kn(k)
      }
      else k.src=n.url;
      F=e,Vn(),si(),c(".player-tools .quality").textContent=n.quality,c(".player-note").textContent=n.source==="local"?"NAS 本地音乐":"临时播放缓存",await r,rgHalt(),podHalt(),await k.play(),br&&ot.resume(),t===ve&&(wt(),Br())
    }
    catch(a){
      if(t===ve)throw a
    }
    
  }
  async function jn(e){
    let t=O==="library",r=t?d.library:x,i=r.findIndex(n=>n.id===e);
    i<0||(m.replace(r,{
      local:t,start:i,name:N?.name||ye[O],source:ii()
    }
    ),await ue())
  }
  async function po(e){
    let t=O==="library",r=(t?d.library:x).find(n=>String(n.id)===String(e));
    if(!r)return;
    let i={
      ...r,local:t
    }
    ;
    if(!m.items.length){
      m.replace([i],{
        local:t,start:0,name:N?.name||ye[O],source:ii()
      }
      ),ae(),await ue(),$("播放队列为空，已直接播放这首");
      return
    }
    m.insert(m.index+1,i),ae(),$(`已加入播放列表：${r.title}`)
  }
  async function fo(e){
    let t=++ve;
    $("正在读取歌单…");
    let r=d.settings.platform,i=d.accounts[r]?.userid,n=de.find(s=>s.id===e),a=await le(bt(e));
    if(!(t!==ve||d.settings.platform!==r||d.accounts[r]?.userid!==i)){
      if(!a.tracks.length)throw new Error("这个歌单还没有歌曲");
      ce.set(e,{
        tracks:a.tracks,time:fe.read(bt(e))?.time||Date.now()
      }
      ),Zr(),m.replace(a.tracks,{
        name:n?.name||"歌单",source:{
          kind:"playlist",id:e,name:n?.name||"歌单"
        }
        
      }
      ),await ue()
    }
    
  }
  async function mo(e){
    let t=++ve,r=d.settings.platform,i=d.accounts[r]?.userid,n=kt.find(s=>s.id===e)?.name||"榜单";
    $("正在读取榜单…");
    let a=await le(`/ranks/${encodeURIComponent(e)}/tracks?all=1`);
    if(!(t!==ve||d.settings.platform!==r||d.accounts[r]?.userid!==i)){
      if(!a.tracks.length)throw new Error("这个榜单还没有歌曲");
      m.replace(a.tracks,{
        name:n,source:{
          kind:"rank",id:String(e),name:n
        }
        
      }
      ),await ue()
    }
    
  }
  function ti(){
    return O==="recommend"&&B!=="daily"
  }
  async function Wn(){
    if(!ti()||ht||nr)return!1;
    nr=!0;
    let e=d.settings.platform,t=d.accounts[e]?.userid,r=B,[i,n=""]=String(r).split(":");
    try{
      let a;
      if(r==="red"){
        let l=m.current||F,u=new URLSearchParams({
          remain:String(Math.max(0,m.items.length-m.index-1))
        }
        );
        l?.hash&&u.set("hash",l.hash),l?.album_audio_id&&u.set("songid",String(l.album_audio_id)),Number.isFinite(k.currentTime)&&k.currentTime>0&&u.set("playtime",String(Math.round(k.currentTime))),a=await C(`/radio/red?${u.toString()}`)
      }
      else i==="scene"?a=await C(`/scene/${encodeURIComponent(n)}/tracks?page=${pt+1}`):a=await C(`/radio/${encodeURIComponent(n||i)}/tracks?offset=${Le}&size=20`);
      if(O!=="recommend"||B!==r||d.settings.platform!==e||d.accounts[e]?.userid!==t)return!1;
      let s=new Set(m.items.map(l=>l.id)),o=(a.tracks||[]).filter(l=>!s.has(l.id)).map(l=>({
        ...l,local:!1
      }
      ));
      return o.length?(i==="scene"?pt+=1:r!=="red"&&(Le+=20),m.append(o),x=x.concat(o),x.length>240&&(x=x.slice(-240)),ie=x.length,I(),!0):(ht=!0,!1)
    }
    catch{
      return!1
    }
    finally{
      nr=!1
    }
    
  }
  function Br(){
    !ti()||ht||nr||m.items.length-m.index>3||Wn().catch(()=>{
      
    }
    )
  }
  async function ri(e,t=!1){
    if(m.move(e,{
      ended:t
    }
    )){
      await ue(),Br();
      return
    }
    if(t&&await Wn()&&m.move(1,{
      ended:!0
    }
    )){
      await ue(),Br();
      return
    }
    t&&(me(),$(ti()?"这个电台暂时没有更多歌曲了":"歌单已播放完毕"))
  }
  function ii(){
    return N?{
      kind:N.kind==="rank"?"rank":"playlist",id:String(N.id),name:N.name
    }
    :O==="recommend"?{
      kind:"recommend",id:String(B),name:In().title
    }
    :{
      kind:O==="library"?"library":"search",name:ye[O],query:Ne
    }
    
  }
  function ni(e){
    let t=F&&Number.isFinite(k.duration)?k.duration:m.current?.duration||0;
    if(!t)return;
    let r=Math.max(0,Math.min(t,e));
    F&&Number.isFinite(k.duration)?k.currentTime=r:we={
      key:at(m.current),position:r
    }
    ,Je(!0),me()
  }
  function Vn(){
    if(k.readyState>=1&&we?.key===at(F)&&Number.isFinite(k.duration)){
      let e=Math.min(k.duration,we.position);
      we=null,k.currentTime=e
    }
    
  }
  var ai=!1,zn=c("#player-seek"),En=c("#player-time"),Cn=c("#player-duration"),ho=yn(zn),oi=gn({
    read:()=>({
      position:Qr(),duration:F&&Number.isFinite(k.duration)?k.duration:m.current?.duration||0,paused:k.paused
    }
    ),paint:e=>{
      if(playerMedia==="podcast"||rgOwnsPlayer())return;
      ai||ho.paint(e.position,e.duration);
      let t=gr(e.position),r=gr(e.duration);
      En.textContent!==t&&(En.textContent=t),Cn.textContent!==r&&(Cn.textContent=r),ke.clock(e);
      let i=Vr==="reactor"?1e3/60:1e3/30;
      br&&ke.isOpen()&&!e.paused&&performance.now()-An>=i&&(An=performance.now(),ke.spectrum(ot.sample(k)))
    }
    
  }
  );
  zn.addEventListener("pointerdown",()=>{
    ai=!0
  }
  );
  for(let e of["pointerup","pointercancel","blur"])window.addEventListener(e,()=>{
    ai=!1,oi.sync()
  }
  );
  document.addEventListener("visibilitychange",()=>oi.sync());
  async function go(e,t){
    $("正在移出歌单…");
    try{
      let r=await C("/playlists/tracks/remove",{
        playlist:e,id:t
      }
      );
      $(`已从「${r.playlist}」移出：${r.title}`),await U(),await ne(!0)
    }
    catch(r){
      $(r.message)
    }
    
  }
  async function Jr(e){
    let t=e?null:wr(),r=String(e??t?.id??"");
    if(!r)throw new Error("先播放一首在线歌曲");
    if(pe.has(r)){
      let n=await C("/favorites/remove",{
        id:r
      }
      );
      return pe.delete(r),`已从「${n.playlist}」移出：${n.title||t?.title||""}`
    }
    let i=await C("/favorites",{
      id:r
    }
    );
    return pe.add(r),`已加入「${i.playlist||"我喜欢"}」：${i.title||t?.title||""}`
  }
  function wr(){
    return F&&!F.local?F:m.current&&!m.current.local?m.current:null
  }
  function si(){
    let e=c("#player-heart");
    if(!e)return;
    if(rgOwnsPlayer()){
      e.hidden=!0;
      return
    }
    let t=wr();
    e.hidden=!t;
    let r=!!t&&sr.has(t.id);
    e.classList.toggle("active",r),e.setAttribute("aria-pressed",String(r)),e.setAttribute("aria-label",r?"取消红心":"红心"),e.title=r?"取消红心":"红心，之后的推荐会更贴近这首歌"
  }
  async function yo(){
    let e=wr();
    if(!e)throw new Error("请先播放一首在线歌曲");
    let t=!sr.has(e.id);
    await C("/radio/feedback",{
      action:t?"click_red":"cancel_red",hash:e.hash,songid:e.album_audio_id||void 0,cur_mark:e.cur_mark
    }
    ),t?sr.add(e.id):sr.delete(e.id),si(),$(t?"已红心，之后的推荐会更贴近这首歌":"已取消红心")
  }
  function me(e){
    if(playerMedia==="podcast")return;
    if(rgOwnsPlayer()){
      rgSyncPlayer();
      return
    }
    restorePlayerChrome();
    if(e?.type==="loadedmetadata"&&Vn(),oi.sync(),e?.type==="timeupdate"){
      ei.sync(),Je(!1);
      return
    }
    F||(c(".player-note").textContent=m.current?"已暂停 \xB7 点击播放继续":"请选择歌曲",c(".player-tools .quality").textContent=m.current?.local?Rt[m.current.quality]||m.current.format?.toUpperCase()||"本地音乐":"HI-RES"),c("#player-play").innerHTML=w(k.paused?"play":"pause"),c("#player-play").setAttribute("aria-label",k.paused?"播放":"暂停"),c("#volume-toggle").setAttribute("aria-label",k.muted?"取消静音":"静音"),c("#volume-toggle").setAttribute("aria-pressed",String(k.muted)),ur(),Be(),si(),Je(e?.type!=="timeupdate")
  }
  var Hn=["timeupdate","play","pause","loadedmetadata","durationchange","volumechange","seeked","waiting","playing","ratechange"],Bn=()=>$("音频播放失败，请检查格式或账号权限。"),Jn=()=>ri(1,!0).catch(e=>$(e.message));
  function Kn(e){
    Hn.forEach(t=>e.addEventListener(t,me)),e.addEventListener("error",Bn),e.addEventListener("ended",Jn)
  }
  function bo(e){
    Hn.forEach(t=>e.removeEventListener(t,me)),e.removeEventListener("error",Bn),e.removeEventListener("ended",Jn)
  }
  Kn(k);
  window.addEventListener("pagehide",()=>{
    Je(!0,!0),ve++,k.pause(),Fe.clear()
  }
  );
  window.addEventListener("pageshow",e=>{
    e.persisted&&(k.pause(),me())
  }
  );
  document.addEventListener("visibilitychange",()=>{
    document.hidden&&Je(!0,!0)
  }
  );
  setInterval(()=>{
    if(F)for(let e of[k,...[...Fe.ready.values()].map(t=>t.audio)])e.src.startsWith(location.origin+$t)&&fetch(e.src,{
      method:"HEAD"
    }
    ).catch(()=>{
      
    }
    )
  }
  ,45e3);
  var st="";
  function We(e,t=""){
    let r=c("#directory-verify-status");
    r&&(r.textContent=e,r.className="directory-status"+(t?" "+t:""))
  }
  function vo(){
    st="";
    let e=c("#manual-directory-path");
    e&&(e.value=""),We("");
    let t=c("#directory-confirm-button");
    t&&(t.disabled=!0)
  }
  function wo(){
    vo();
    let e=c("#directory-manual-dialog");
    e&&!e.open&&e.showModal(),c("#manual-directory-path")?.focus()
  }
  async function $o(){
    let e=(c("#manual-directory-path")?.value||"").trim();
    if(st="",c("#directory-confirm-button").disabled=!0,!e){
      We("请先填写目录完整路径","error");
      return
    }
    let t=c("#directory-verify-button");
    t.disabled=!0,We("正在验证…");
    try{
      let r=await C("/directories/verify",{
        path:e
      }
      );
      st=r.path,We(r.same?"验证通过：该目录与当前保存位置一致":`验证通过：可以更换到此目录${r.storage?"，剩余 "+Ie(r.storage.free):""}`,"ok"),c("#directory-confirm-button").disabled=!1
    }
    catch(r){
      We(r.message,"error")
    }
    finally{
      t.disabled=!1
    }
    
  }
  async function ko(){
    if(!st){
      We("请先验证目录，通过后再确认更换","error");
      return
    }
    c("#directory-confirm-button").disabled=!0;
    try{
      await $r(st)
    }
    catch(e){
      We(e.message,"error")
    }
    finally{
      c("#directory-confirm-button").disabled=!st
    }
    
  }
  async function So(){
    await C("/directories?refresh=1"),await U(),c("#directory-body").innerHTML=`<p>仅使用一个音乐存储位置，选择新目录会替换当前位置。</p><div class="directory-current"><small>当前保存位置</small>${f(d.settings.directory)}</div>${d.native?`<div class="directory-actions">${A(w("folder")+"选择新目录并替换","authorize-directory","primary")}${A("手动填写目录并更换","manual-directory")}</div><p class="directory-help">「选择新目录」通过飞牛目录授权器完成授权；「手动填写」需要在弹窗内输入已存在且当前飞牛用户有读写权限的完整路径，并验证通过后才能更换。</p>`:ee("本地运行通过 DOWNLOAD_ROOT 配置音乐目录。")}<p style="margin-top:14px">旧目录中的音乐文件保留；尚未完成的下载改用新位置。正在下载时请先暂停任务。</p>`,c("#directory-dialog").open||c("#directory-dialog").showModal()
  }
  async function $r(e){
    let t=Array.isArray(e)?e:[e];
    if(t.length!==1||typeof t[0]!="string")throw new Error("请选择一个音乐存储目录");
    let r=t[0].trim();
    if(!r)throw new Error("请填写音乐存储目录的完整路径");
    await C("/settings",{
      directory:r
    }
    ),await U(),c("#directory-manual-dialog")?.close(),c("#directory-dialog").close(),I(),$("音乐存储位置已替换")
  }
  async function xo(){
    if(await ir.ready(),ir.isStandaloneWeb){
      let e=Array.from(crypto.getRandomValues(new Uint8Array(32)),t=>t.toString(16).padStart(2,"0")).join("");
      sessionStorage.setItem("directory-auth",e),await ir.openAppAuth("pickUserFile",{
        appName:"kugou-music",directory:!0,sidebarGroup:["myFiles","otherShare","favorites"],redirectUri:$t+"/callback.html",state:e
      }
      ,{
        target:"_blank",features:"width=750,height=630"
      }
      ),$("请选择一个目录，确认后自动替换当前保存位置。")
    }
    else{
      let e=await ir.pickUserFile({
        directory:!0,multiple:!1,title:"选择音乐保存目录（替换当前位置）",okText:"确认授权",sidebarGroup:["myFiles","otherShare","favorites"]
      }
      );
      if(e?.code===0&&e.data?.[0])await $r(e.data);
      else if(e?.msg)throw new Error(e.msg)
    }
    
  }
  window.addEventListener("message",e=>{
    e.origin!==location.origin||e.data?.type!=="kugou-directory-auth"||e.data.state!==sessionStorage.getItem("directory-auth")||(sessionStorage.removeItem("directory-auth"),e.data.status==="success"?$r(e.data.paths).catch(t=>$(t.message)):e.data.status==="error"&&$("目录授权失败，当前存储位置保持不变"))
  }
  );
  var Ao=[["kugou","酷狗扫码"],["qq","QQ 扫码"],["wechat","微信扫码"],["sms","手机验证码"],["password","账号密码"],["wechatCode","微信授权码"],["qqToken","QQ 授权参数"],["token","Token 刷新"]];
  function Te(e,t,r="text"){
    return`<label class="login-field">${e}<input name="${t}" type="${r}" autocomplete="${r==="password"?"off":"on"}" required></label>`
  }
  async function it(){
    let e=++ft;
    clearTimeout(mr),tt=null,c("#login-platform").innerHTML=Ln();
    let t=d.accounts[d.settings.platform],r=!!t.loggedIn;
    if(c("#account-title").textContent=r?"账号与登录":"连接你的酷狗账号",c("#login-methods").hidden=r,c("#account-dialog .login-demo-note").hidden=r,c("#login-submit").innerHTML=r?A("退出当前版本账号","logout","danger"):"",r){
      c("#login-methods").innerHTML="",c("#login-panel").innerHTML=`<section class="login-account" aria-label="已登录账号"><span class="avatar">${f(t.nickname?.slice(0,1)||"M")}</span><h3>${f(t.nickname||"酷狗账号")}</h3><span class="pill success">已登录</span><p>${f(ze())}</p><p>账号 ID：${f(t.userid)}</p></section>`;
      return
    }
    if(c("#login-methods").innerHTML=Ao.map(([n,a])=>`<button class="btn ${Ue===n?"primary":""}" data-login-method="${n}">${a}</button>`).join(""),["kugou","qq","wechat"].includes(Ue)){
      c("#login-panel").innerHTML='<div class="login-center"><p>正在获取二维码…</p></div>';
      try{
        let n=await C("/auth/qr",{
          method:Ue
        }
        );
        if(e!==ft||!c("#account-dialog").open)return;
        tt=n.id,c("#login-panel").innerHTML=`<div class="login-center"><img src="${f(n.image)}" alt="登录二维码" width="180" height="180"><p id="qr-status">请使用${Ue==="kugou"?ze():Ue==="qq"?"QQ":"微信"}扫描二维码并确认登录。</p>${A("刷新二维码","refresh-qr","small")}</div>`,mr=setTimeout(Qn,2500)
      }
      catch(n){
        e===ft&&(c("#login-panel").innerHTML=ee(n.message)+A("重试","refresh-qr"))
      }
      return
    }
    let i={
      sms:Te("手机号","mobile","tel")+`<div class="row">${A("发送验证码","send-code","small")}</div>`+Te("短信验证码","code"),password:Te("账号","username")+Te("密码","password","password"),wechatCode:Te("微信授权 code","code"),qqToken:Te("OpenID","openid")+Te("Access Token","access_token","password"),token:Te("酷狗用户 ID","userid")+Te("Token","token","password")
    }
    ;
    c("#login-panel").innerHTML=`<form id="login-form">${i[Ue]}<button class="btn primary" type="submit">登录</button></form><p class="login-inline-help">上游要求安全验证时会显示错误，请按官方客户端提示处理后重试。</p>`
  }
  async function Qn(){
    let e=tt;
    if(!(!e||!c("#account-dialog").open)){
      try{
        let t=await C("/auth/check",{
          id:e
        }
        );
        if(tt!==e)return;
        if(c("#qr-status").textContent=t.message,t.state==="success"){
          await U(),fe.clear(),ce.clear(),Ut++,c("#account-dialog").open&&await it(),He(),$("登录成功"),ne();
          return
        }
        if(t.state==="expired")return
      }
      catch(t){
        tt===e&&c("#qr-status")&&(c("#qr-status").textContent=t.message)
      }
      tt===e&&(mr=setTimeout(Qn,3e3))
    }
    
  }
  c("#account-dialog").addEventListener("close",()=>{
    clearTimeout(mr),tt=null,ft++,c("#login-panel").innerHTML=""
  }
  );
  document.addEventListener("dblclick",e=>{
  let t=e.target.closest("[data-pod-play]");
  if(!t)return;
  let n=podEpisodes.find(i=>i.id===t.dataset.podPlay);
  if(!n)return;
  e.preventDefault();
  if(podNow&&podNow.id===n.id){
    podState!=="playing"&&podToggle();
    return
  }
  podPlay(n)
}
  ),
document.addEventListener("click",async e=>{
    let t=e.target.closest("button");
    if(t)try{
      if(t.dataset.nav){
        dr(t.dataset.nav);
        return
      }
      if(t.dataset.rgTab){
        rgTab=t.dataset.rgTab,rgTab==="catalog"&&!rgResults.length&&!rgBusy&&rgLoadCatalog(),rgTab==="lib"&&!rgCat.length&&!rgCatBusy&&rgLoadCat(0),rgRender();
        return
      }
      if(t.dataset.rgCatGroup){
        rgCatGroup=t.dataset.rgCatGroup,rgCatCheck={},rgLoadCat(0);
        return
      }
      if(t.dataset.rgCatCheck!==void 0){
        rgCheckAll();
        return
      }
      if(t.dataset.rgCatOnly!==void 0){
        rgCatOnlyOk=!rgCatOnlyOk;
        try{
          localStorage.setItem("kgm.radio.onlyok",rgCatOnlyOk?"1":"0")
        }
        catch{
          /* 忽略 */
        }
        rgRender();
        return
      }
      if(t.dataset.rgCatPage){
        rgLoadCat(rgCatOffset+Number(t.dataset.rgCatPage)*rgCatPage);
        return
      }
      if(t.dataset.rgCatClear!==void 0){
        rgCatQuery="",rgLoadCat(0);
        return
      }
      if(t.dataset.rgPlay){
        rgPlay(t.dataset.rgPlay);
        return
      }
      if(t.dataset.rgToggle!==void 0){
        rgToggle();
        return
      }
      if(t.dataset.rgStep){
        rgStep(Number(t.dataset.rgStep));
        return
      }
      if(t.dataset.rgFav){
        rgFavAdd(t.dataset.rgFav);
        return
      }
      if(t.dataset.rgDel){
        rgRemove(t.dataset.rgDel);
        return
      }
      if(t.dataset.rgAudition){
        rgPlay(t.dataset.rgAudition);
        return
      }
      if(t.dataset.podOpen){
        podOpen(t.dataset.podOpen);
        return
      }
      if(t.dataset.podBack!==void 0){
        podView="list",podShow=null,podEpisodes=[],podNotice="",podRender();
        return
      }
      if(t.dataset.podPlay){
        let n=podEpisodes.find(i=>i.id===t.dataset.podPlay);
        n&&(podNow&&podNow.id===n.id?podToggle():podPlay(n));
        return
      }
      if(t.dataset.podToggle!==void 0){
        podToggle();
        return
      }
      if(t.dataset.podSeek){
        podAudio.currentTime=Math.max(0,(podAudio.currentTime||0)+Number(t.dataset.podSeek)),podBarSync();
        return
      }
      if(t.dataset.podClose!==void 0){
        podHalt(),podRender();
        return
      }
      if(t.dataset.rgScope){
        rgQuery="",rgScope=t.dataset.rgScope,rgLoadCatalog();
        return
      }
      if(t.dataset.rgMore!==void 0){
        rgLoadCatalog("more");
        return
      }
      if(t.dataset.rgClear!==void 0){
        rgQuery="",rgResults=[],rgLoadCatalog();
        return
      }
      if(t.dataset.closeDialog){
        c("#"+t.dataset.closeDialog).close();
        return
      }
      if(t.dataset.list){
        N={
          ...de.find(n=>n.id===t.dataset.list),kind:"playlist"
        }
        ,K=1,W.clear(),await ne();
        return
      }
      if(t.dataset.mv){
        openMv(t.dataset.mv,t.dataset.mvTitle||"",t.dataset.mvArtist||"");
        return
      }
      if(t.dataset.rank){
        N={
          ...kt.find(n=>n.id===t.dataset.rank),kind:kt.find(n=>n.id===t.dataset.rank)?.kind==="newsongs"?"newsongs":"rank"
        }
        ,K=1,W.clear(),await ne();
        return
      }
      if(t.dataset.playList){
        await fo(t.dataset.playList);
        return
      }
      if(t.dataset.queueRemove!==void 0){
        await so(Number(t.dataset.queueRemove));
        return
      }
      if(t.dataset.playIndex!==void 0){
        m.select(Number(t.dataset.playIndex))&&await ue();
        return
      }
      if(t.dataset.downloadList){
        await De({
          playlistId:t.dataset.downloadList
        }
        );
        return
      }
      if(t.dataset.radio){
        if(String(B)===t.dataset.radio)return;
        B=t.dataset.radio,Nt=0,Le=0,ht=!1,pt=1,K=1,W.clear(),await ne();
        return
      }
      if(t.dataset.download){
        await De({
          ids:[t.dataset.download]
        }
        );
        return
      }
      if(t.dataset.deleteSong){
        xn([t.dataset.deleteSong]);
        return
      }
      if(t.dataset.favToggle){
        $("正在更新「我喜欢」…");
        try{
          $(await Jr(t.dataset.favToggle))
        }
        catch(i){
          $(i.message)
        }
        ae(),I();
        return
      }
      if(t.dataset.removeFrom){
        await go(t.dataset.removeFrom,t.dataset.removeTrack);
        return
      }
      if(t.dataset.queueAdd){
        await po(t.dataset.queueAdd);
        return
      }
      if(t.dataset.play){
        await jn(t.dataset.play);
        return
      }
      if(t.dataset.keyword){
        Ne=t.dataset.keyword,O="search",K=1,N=null,await ne();
        return
      }
      if(t.dataset.queueTab){
        Lt=t.dataset.queueTab,I();
        return
      }
      if(t.dataset.clearJob){
        jr("finished",[t.dataset.clearJob]);
        return
      }
      if(t.dataset.job){
        await C(`/downloads/${t.dataset.job}/${t.dataset.jobAction}`,{
          
        }
        ),await U(),I();
        return
      }
      if(t.dataset.directory){
        await $r(t.dataset.directory);
        return
      }
      if(t.dataset.loginMethod){
        Ue=t.dataset.loginMethod,await it();
        return
      }
      let r=t.dataset.action;
      if(r==="logs")await Ua.open();
      else if(r==="account"){
        if(c("#membership-dialog").open&&c("#membership-dialog").close(),c("#account-dialog").open||c("#account-dialog").showModal(),!d){
          let i=ft;
          c("#login-panel").innerHTML=ee("正在读取账号信息…");
          try{
            await(or||U())
          }
          catch(n){
            throw c("#login-panel").innerHTML=ee("账号信息暂时不可用，请关闭后重试。"),n
          }
          if(i!==ft||!c("#account-dialog").open)return
        }
        await it()
      }
      else if(r==="refresh"){
        if(O==="recommend"){
          let i=String(B);
          gt||(i.startsWith("scene:")?pt+=1:["daily","red"].includes(i)||(Nt+=20))
        }
        O==="library"&&await C("/directories?refresh=1"),await U(),await ne(!0)
      }
      else if(r==="breadcrumb-back"&&!N)dr("recommend");
      else if(r==="back"||r==="breadcrumb-back")N=null,W.clear(),K=1,await ne();
      else if(r==="layout")hr=hr==="grid"?"list":"grid",I();
      else if(r==="download-all")await De({
        allPlaylists:!0
      }
      );
      else if(r==="download-selected"){
        if(!W.size)throw new Error("请先勾选歌曲");
        await De({
          ids:[...W]
        }
        )
      }
      else if(r==="play-selected"){
        let i=d.library.filter(n=>W.has(n.id));
        if(!i.length)throw new Error("请先选择歌曲");
        m.replace(i,{
          local:!0,name:"本地曲库 \xB7 选中歌曲",source:{
            kind:"library",name:"本地曲库 \xB7 选中歌曲"
          }
          
        }
        ),await ue()
      }
      else if(r==="delete-selected")xn([...W]);
      else if(r==="confirm-delete-library")await ro();
      else if(r==="close-mv")closeMv();
      else if(r==="play-all"){
        if(!x.length)throw new Error("暂无可播放歌曲");
        m.replace(x,{
          name:N?.name||ye[O],source:ii()
        }
        ),await ue()
      }
      else if(r==="play-recommend"){
        if(!x.length)throw new Error("今天还没有推荐歌曲");
        m.replace(x,{
          name:"每日推荐",source:{
            kind:"recommend",name:"每日推荐"
          }
          
        }
        ),await ue()
      }
      else if(r==="download-recommend"){
        if(!x.length)throw new Error("今天还没有推荐歌曲");
        await De({
          ids:x.map(i=>i.id)
        }
        )
      }
      else if(r==="heart")await yo();
      else if(r==="download-detail")await De(N.kind==="newsongs"?{ids:x.map(n=>n.id)}:N.kind==="rank"?{
        rankId:N.id
      }
      :{
        playlistId:N.id
      }
      );
      else if(r==="pause-all"||r==="resume-all")await C("/downloads/all/"+(r==="pause-all"?"pause":"resume"),{
        
      }
      ),await U(),I();
      else if(r==="clear-finished")jr("finished");
      else if(r==="clear-all")jr("all");
      else if(r==="confirm-clear-downloads")await Za(Yr);
      else if(r==="membership")await He(!0);
      else if(r==="concept-membership"){
        t.disabled=!0;
        try{
          let i=await C("/membership?platform=lite&refresh=1");
          await U(),I(),$(i.message||"已刷新概念版会员状态")
        }
        finally{
          t.disabled=!1
        }
        
      }
      else if(r==="concept-vip-claim"){
        t.disabled=!0;
        try{
          let i=await C("/vip-claim",{
            platform:"lite"
          }
          );
          if(i.lastVipClaim?.state==="done")try{
            await C("/membership?platform=lite&refresh=1")
          }
          catch{
            
          }
          await U(),I(),$(i.lastVipClaim?.message||"已处理概念版每日领取")
        }
        finally{
          t.disabled=!1
        }
        
      }
      else if(r==="membership-detail")c("#membership-body").innerHTML=cr(),c("#membership-dialog").showModal(),Z||await He();
      else if(r==="membership-refresh")await He(!0);
      else if(r==="logout"){
        t.disabled=!0;
        try{
          await C("/auth/logout",{
            
          }
          ),fe.clear(),Z=null,de=[],await U(),c("#account-dialog").open&&await it(),I(),$("已退出当前版本账号")
        }
        finally{
          t.disabled=!1
        }
        
      }
      else if(r==="directory"||r==="refresh-directories")await So();
      else if(r==="authorize-directory")await xo();
      else if(r==="manual-directory")wo();
      else if(r==="verify-directory")await $o();
      else if(r==="confirm-directory")await ko();
      else if(r==="clear-cache"){
        Fe.clear();
        let i=await C("/cache/clear",{
          
        }
        );
        await U(),I(),$("已清理 "+Ie(i.removed)+"，近期播放文件暂时保留。")
      }
      else if(r==="export-library")await ao();
      else if(r==="sync-now")await no();
      else if(r==="scan-library")await C("/library/scan",{
        
      }
      ),$("已开始后台扫描音乐目录"),clearInterval(_r),_r=setInterval(async()=>{
        try{
          let i=await C("/library/scan");
          i.running||(clearInterval(_r),await U(),O==="library"&&I(),$(i.error||`扫描完成，新增 ${i.added||0} 首歌曲`))
        }
        catch{
          
        }
        
      }
      ,3e3);
      else if(r==="prev-page"||r==="next-page")K+=r==="prev-page"?-1:1,W.clear(),O==="library"?I():await ne();
      else if(r==="refresh-qr")await it();
      else if(r==="send-code"){
        let i=c('#login-form [name="mobile"]');
        if(!i.reportValidity())return;
        await C("/auth/sms",{
          mobile:i.value
        }
        ),$("验证码已发送，60 秒内请勿重复发送。")
      }
      else if(r==="previous-song"||r==="next-song")rgOwnsPlayer()?rgStep(r==="next-song"?1:-1):podOwnsPlayer()?podStep(r==="next-song"?1:-1):await ri(r==="next-song"?1:-1);
      else if(r==="radio-hide")qn.add(String(B)),B="daily",gt="",Nt=0,Le=0,pt=1,await ne(),$("已隐藏该分类，本次打开期间不再显示");
      else if(r==="favorite"){
        $("正在更新「我喜欢」…");
        try{
          $(await Jr())
        }
        catch(i){
          $(i.message)
        }
        ae(),I()
      }
      else if(r==="play-mode"||r==="shuffle"||r==="repeat"){
        let pmCur=playMode(),pmList=playModes.filter(a=>!(a[0]==="shuffle"&&m.source?.kind==="recommend")).map(a=>a[0]),pmNext=pmList[(pmList.indexOf(pmCur)+1)%pmList.length],pmInfo=playModes.find(a=>a[0]===pmNext);
        setPlayMode(pmNext),wt(),ae(),$(pmInfo[1])
      }
      else r==="player-queue"?(c("#playback-queue-dialog").showModal(),ae()):r==="notifications"&&dr("downloads")
    }
    catch(r){
      $(r.message)
    }
    
  }
  );
  document.addEventListener("change",async e=>{
    let t=e.target;
    try{
      if(t.id==="library-sort"){
        Me=["created","title","artist"].includes(t.value)?t.value:"created",K=1;
        try{
          localStorage.setItem("kugou-library-sort",Me)
        }
        catch{
          
        }
        I();
        return
      }
      if(t.id==="library-sort-order"){
        mt=t.value==="asc"?"asc":"desc",K=1;
        try{
          localStorage.setItem("kugou-library-sort-order",mt)
        }
        catch{
          
        }
        I();
        return
      }
      if(t.dataset.select){
        t.checked?W.add(t.dataset.select):W.delete(t.dataset.select),c("#selection-count").textContent=`已选择 ${W.size} 首`,to();
        return
      }
      if(t.id==="select-all"){
        x.forEach(r=>t.checked?W.add(r.id):W.delete(r.id)),I();
        return
      }
      if(t.dataset.setting){
        let r=t.dataset.setting,i=t.type==="checkbox"?t.checked:["concurrency","cacheMaxMB","cacheMaxAge"].includes(r)?Number(t.value):t.value,n=["conceptVipClaimStart","conceptVipClaimEnd"].includes(r)?Object.fromEntries(["conceptVipClaimStart","conceptVipClaimEnd"].map(a=>[a,c(`[data-setting="${a}"]`).value])):{
          [r]:i
        }
        ;
        await C("/settings",n),await U(),r==="platform"&&(de=[],kt=[],x=[],N=null,Z=null,k.pause(),He(),c("#account-dialog").open&&await it()),I(),$("设置已保存")
      }
      
    }
    catch(r){
      $(r.message),await U(),I()
    }
    
  }
  );
  var li=new Set(["playlist-filter","library-filter"]),ci=!1;
  function Yn(e){
    Oe=e.value;
    let t=e.selectionStart??e.value.length;
    e.id==="library-filter"&&(K=1),I();
    let r=c(`#${e.id}`);
    if(!r)return;
    r.focus();
    let i=Math.min(t,r.value.length);
    r.setSelectionRange(i,i)
  }
  document.addEventListener("compositionstart",e=>{
    li.has(e.target.id)&&(ci=!0)
  }
  );
  document.addEventListener("compositionend",e=>{
    li.has(e.target.id)&&setTimeout(()=>{
      ci=!1;
      let t=e.target.isConnected?e.target:c(`#${e.target.id}`);
      t&&Yn(t)
    }
    ,0)
  }
  );
  document.addEventListener("input",e=>{
    if(li.has(e.target.id)){
      if(e.isComposing||ci)return;
      Yn(e.target)
    }
    if(e.target.id==="manual-directory-path"){
      st="";
      let t=c("#directory-confirm-button");
      t&&(t.disabled=!0),We("")
    }
    
  }
  );
  document.addEventListener("submit",async e=>{
    if(e.target.id==="radio-search-form"){
      e.preventDefault();
      let t=c("#rg-query");
      rgQuery=t?t.value.trim():"",rgLoadCatalog();
      return
    }
    if(e.target.id==="radio-lib-form"){
      e.preventDefault();
      let t=c("#rg-cat-query");
      rgCatQuery=t?t.value.trim():"",rgLoadCat(0);
      return
    }
    if(e.target.id==="pod-rss-form"){
      e.preventDefault();
      let t=e.target.querySelector("#pod-rss");
      podAdd(t?t.value:"");
      return
    }
    if(e.target.id==="pod-search-form"){
      e.preventDefault();
      let t=c("#pod-query");
      podQuery=t?t.value.trim():"",podDoSearch(podQuery);
      return
    }
    if(e.target.id==="radio-add-form"){
      e.preventDefault(),await rgAdd(e.target);
      return
    }
    if(["search-form","global-search-form","login-form"].includes(e.target.id)){
      e.preventDefault();
      try{
        if(e.target.id==="login-form"){
          let t=Object.fromEntries(new FormData(e.target));
          await C("/auth/login",{
            method:Ue,...t
          }
          ),e.target.reset(),await U(),fe.clear(),ce.clear(),Ut++,c("#account-dialog").open&&await it(),He(),$("登录成功"),await ne()
        }
        else{
          if(Ne=c(e.target.id==="search-form"?"#search-query":"#global-search").value.trim(),!Ne)return;
          O="search",N=null,K=1,W.clear(),history.replaceState(null,"","#search"),await ne()
        }
        
      }
      catch(t){
        $(t.message)
      }
      
    }
    
  }
  );
  c("#theme-toggle").onclick=()=>{
    d&&zr.toggle()
  }
  ;
  c("#player-play").onclick=()=>{
    if(rgOwnsPlayer()){
      rgToggle();
      return
    }
    if(podOwnsPlayer()){
      podToggle();
      return
    }
    if(br&&ot.resume(),!F){
      m.current?ue().catch(e=>$(e.message)):x[0]&&jn(x[0].id).catch(e=>$(e.message));
      return
    }
    k.paused?(rgHalt(),podHalt(),k.play().catch(e=>$(e.message))):k.pause()
  }
  ;
  document.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&e.target?.id==="manual-directory-path"){
      e.preventDefault(),c("#directory-confirm-button")?.disabled===!1?c("#directory-confirm-button").click():c("#directory-verify-button")?.click();
      return
    }
    hn(e,{
      enabled:!!d&&!!(F||m.current||x[0]),blocked:!!c("dialog[open]"),toggle:()=>c("#player-play").click()
    }
    )
  }
  );
  function podCommitSeek(){
    if(podDragging=!1,!podOwnsPlayer())return;
    let e=podAudio.duration||podNow.duration||0;
    podSeekHold=podSeekTarget,podSeekHoldAt=Date.now()+1e4,podAudio.currentTime=Math.min(Math.max(0,podSeekTarget),e||0),podSyncPlayer(!0)
  }
  c("#player-seek").addEventListener("pointerdown",()=>{
    podDragging=!0
  }
  ),
  c("#player-seek").addEventListener("change",()=>{
    podOwnsPlayer()&&podCommitSeek()
  }
  ),
  window.addEventListener("pointerup",()=>{
    podDragging&&podCommitSeek()
  }
  ),
  c("#player-seek").oninput=e=>{
    if(podOwnsPlayer()){
      podSeekTarget=Number(e.target.value),podUserSeekAt=Date.now();
      let t=c("#player-time");
      t&&(t.textContent=podFmt(podSeekTarget));
      return
    }
    ni(Number(e.target.value))
  }
  ;
  c("#player-seek").addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
    if(e.preventDefault(),podOwnsPlayer()){
      let t=podAudio.duration||podNow.duration||0,r=Math.min(Math.max(0,Number(e.currentTarget.value)+(["ArrowLeft","ArrowDown"].includes(e.key)?-1:1)*(e.shiftKey?10:1)),t||0);
      podAudio.currentTime=r,podSyncPlayer(!0);
      return
    }
    ni(Number(e.currentTarget.value)+(["ArrowLeft","ArrowDown"].includes(e.key)?-1:1)*(e.shiftKey?10:1))
  }
  );
  c("#volume").oninput=e=>{
    let t=Number(e.target.value)/100;
    k.volume=t,podAudio.volume=t,rgAudio.volume=t
  }
  ;
  c("#volume-toggle").onclick=()=>{
    k.muted=!k.muted,podAudio.muted=k.muted,rgAudio.muted=k.muted,me()
  }
  ;
  function Xn(e){
    c(".app").classList.toggle("nav-collapsed",e);
    let t=c("#sidebar-toggle");
    t.setAttribute("aria-expanded",String(!e)),t.setAttribute("aria-label",e?"展开导航栏":"折叠导航栏"),t.title=e?"展开导航栏":"折叠导航栏",t.innerHTML=w(e?"chevron":"back")
  }
  var pr;
  try{
    pr=localStorage.getItem("kugou-navigation-collapsed")
  }
  catch{
    
  }
  Xn(pr==null?matchMedia("(max-width:1000px)").matches:pr==="true");
  fitSidebar(),window.addEventListener("resize",fitSidebar),document.fonts&&document.fonts.ready.then(fitSidebar);
  c(".sidebar").querySelectorAll("[data-nav]").forEach(e=>{
    e.title=e.getAttribute("aria-label")
  }
  );
  c("#sidebar-toggle").onclick=()=>{
    let e=!c(".app").classList.contains("nav-collapsed");
    Xn(e),fitSidebar();
    try{
      localStorage.setItem("kugou-navigation-collapsed",String(e))
    }
    catch{
      
    }
    
  }
  ;
  (async()=>{
    try{
      await(or=U()),or=null,"requestIdleCallback"in window?requestIdleCallback(()=>ke.prepare(),{
        timeout:2e3
      }
      ):setTimeout(()=>ke.prepare(),1e3),ae(),await ne(),He(),setInterval(async()=>{
        if(!(document.hidden||!d.queue.some(e=>["waiting","running"].includes(e.state)))&&!Rr){
          Rr=!0;
          try{
            await U(),["downloads","library"].includes(O)&&!yt&&!c("dialog[open]")&&!c("#content").contains(document.activeElement)?I():c("#queue-badge").textContent=d.queue.filter(e=>["waiting","running","paused"].includes(e.state)).length
          }
          catch{
            
          }
          finally{
            Rr=!1
          }
          
        }
        
      }
      ,3e3)
    }
    catch(e){
      or=null,c("#content").innerHTML=ee(e.message)
    }
    
  }
  )();
  
}
)();

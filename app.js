// ── KEYS
const YTK='AIzaSyDJX-u68MWf8cH7FKgBq8d7CXxnteMUme4';
const LFK='196f73e700628c03e1c2f4b9d8b26c25';
const GK='nanana_g',MK='nanana_m',YK='nanana_ytm_ids',PK='nanana_pending',DK='nanana_data_cache',VK='nanana_data_version';

const OAUTH_CLIENT_ID='662254971891-qufv4n7scqv3ak2u2d2caruhrg8vr54v.apps.googleusercontent.com';
const YTM_PLAYLIST_ID='PLcE--63tphgY';
const OAUTH_SCOPE='https://www.googleapis.com/auth/youtube';
const OAUTH_KEY='nanana_oauth';

// ── STATE
let data={},saved={},mc={};
let oauthToken=null;
let tab='hoy',q='';
let cola=[],idx=-1,paused=false;
let cur=0,dur=0,prog_iv=null;
let ytPlayer=null;
let now=null;

// ── HELPERS
const $=id=>document.getElementById(id);
const $$=s=>Array.from(document.querySelectorAll(s));
const getUrl=()=>'https://script.google.com/macros/s/AKfycbyQMKb4TVnk2Dpfp4YIucDNPYDmKl70CTXv3I80XDyuqGUrPsFeNOLR6CpHvianmQUg/exec';
const k=(a,t)=>a+'||'+t;
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const iso=d=>d.toISOString().split('T')[0];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MFS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

function amigable(s){
  const[y,m,d]=s.split('-').map(Number);
  if(s===iso(new Date()))return'Hoy';
  if(s===iso(new Date(Date.now()-864e5)))return'Ayer';
  return`${d} de ${MFS[m-1]} de ${y}`;
}
function amigableCorto(s){
  const[y,m,d]=s.split('-').map(Number);
  if(s===iso(new Date()))return'Hoy';
  if(s===iso(new Date(Date.now()-864e5)))return'Ayer';
  return`${d} de ${MFS[m-1]}`;
}

// ── CONFIG

// ── PERSIST
function loadSaved(){try{saved=JSON.parse(localStorage.getItem(GK)||'{}')}catch{saved={}}}
function saveSaved(){localStorage.setItem(GK,JSON.stringify(saved))}
function loadMC(){try{mc=JSON.parse(localStorage.getItem(MK)||'{}')}catch{mc={}}}
function saveMC(){localStorage.setItem(MK,JSON.stringify(mc))}
let ytmIds={};
function loadYtmIds(){try{ytmIds=JSON.parse(localStorage.getItem(YK)||'{}')}catch{ytmIds={}}}
function saveYtmIds(){localStorage.setItem(YK,JSON.stringify(ytmIds))}
// pending: { [ck_]: guardada } — guardados aún no confirmados por el servidor.
// Mientras una clave esté aquí, es la fuente de verdad (no la Sheet).
let pending={};
function loadPending(){try{pending=JSON.parse(localStorage.getItem(PK)||'{}')}catch{pending={}}}
function savePending(){localStorage.setItem(PK,JSON.stringify(pending))}
// Recuerda qué meses/días se han abierto o cerrado manualmente, para que un
// re-render (p.ej. por volver a la pestaña) no los vuelva a colapsar solos.
let mesOverride={},diaOverride={};

// ── SEARCH & TABS
$$('#buscar')[0].addEventListener('input',e=>{q=e.target.value.trim();render();});
function setTab(t,btn){tab=t;$$('.tab').forEach(x=>x.classList.remove('on'));btn.classList.add('on');render();}

// ── LOAD
function aplicarDatos(datos){
  data={};
  Object.keys(datos||{}).forEach(f=>{
    data[f]=(datos[f]||[]).map(c=>({a:c.a||c.artista||'',t:c.t||c.titulo||'',guardada:c.guardada||false}));
  });
  // Sincronizar guardadas desde la Sheet — la Sheet es la fuente de verdad,
  // EXCEPTO para claves con un guardado local aún sin confirmar (pending).
  Object.keys(data).forEach(f=>{
    data[f].forEach(c=>{
      const ck_=k(c.a,c.t);
      if(ck_ in pending) return; // el local manda hasta que se confirme
      saved[ck_]=c.guardada;
    });
  });
  saveSaved();
}

async function load(){
  const url=getUrl(),m=$('main');
  if(!url){m.innerHTML=ev('⚙️','Conecta tu script','Toca Ajustes y pega la URL de tu Google Apps Script.');return;}
  const huboCache=Object.keys(data).length>0;
  if(!huboCache) m.innerHTML='<div class="ev"><div class="spin"></div><p>Cargando…</p></div>';
  try{
    // 1. Check ligero: ¿ha cambiado algo desde la última vez? (barato: no lee todas las filas)
    const vR=await fetch(url+'?accion=version&ts='+Date.now());
    const vJ=await vR.json();
    const versionGuardada=localStorage.getItem(VK);

    if(vJ.ok && versionGuardada && String(vJ.v)===versionGuardada){
      // Nada ha cambiado en la Sheet: usar la copia local, sin descargar el histórico entero
      const cache=JSON.parse(localStorage.getItem(DK)||'null');
      if(cache){
        aplicarDatos(cache);
        reintentarPendientes();
        render();
        return;
      }
    }

    // 2. Ha cambiado (o no había caché): descarga completa
    const r=await fetch(url+'?ts='+Date.now());
    const j=await r.json();
    if(!j.ok)throw 0;
    aplicarDatos(j.datos);
    localStorage.setItem(DK,JSON.stringify(j.datos));
    if(vJ.ok) localStorage.setItem(VK,String(vJ.v));
    reintentarPendientes();
    render();
  }catch{
    if(!Object.keys(data).length)data=demo();
    render();
  }
}

function demo(){
  const h=iso(new Date()),ay=iso(new Date(Date.now()-864e5)),d2=iso(new Date(Date.now()-1728e5)),d3=iso(new Date(Date.now()-2592e5));
  return{
    [h]:[{a:'Sylvan Esso',t:'Coffee'},{a:'Portishead',t:'Chase the tear'},{a:'Alvvays',t:'Very Online Guy'},{a:'Lorde',t:'Royals'},{a:'New Order',t:'Krafty'},{a:'Charli xcx',t:'Von dutch'},{a:'Beach House',t:'Somewhere Tonight'},{a:'Caroline Polachek',t:'On The Beach'}],
    [ay]:[{a:'Mitski',t:'My Love Mine All Mine'},{a:'Phoebe Bridgers',t:'Lost Boys'},{a:'Dhéd',t:'Lucky'},{a:'Four Tet',t:'Into Dust'}],
    [d2]:[{a:'Gazella',t:'Sol menor'},{a:'Nabihah Iqbal',t:'This World'},{a:'Joy Division',t:'Transmission'}],
    [d3]:[{a:'Nu Genea',t:'Tienaté'},{a:'Turnstile',t:'LIGHT DESIGN'}],
  };
}

function render(){
  if(tab==='hoy')renderHoy();
  else if(tab==='programas')renderProgramas();
  else if(tab==='canciones')renderCanciones();
  else renderFav();
}

// ── COLLAGE HELPERS
function getImgs(fecha,max=4){return(data[fecha]||[]).map(c=>mc[k(c.a,c.t)]?.img||'').filter(Boolean).slice(0,max);}

function makeCollage(imgs){
  const f=imgs.filter(Boolean).slice(0,4),n=f.length;
  if(!n)return`<div class="cg n1"><div class="cc" style="font-size:80px">🎵</div></div>`;
  const cell=src=>`<div class="cc">${src?`<img src="${src}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}</div>`;
  let cells='';
  if(n===1)cells=cell(f[0]);
  else if(n===2)cells=f.map(cell).join('');
  else if(n===3)cells=`<div class="cc sp2">${f[0]?`<img src="${f[0]}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}</div>`+f.slice(1).map(cell).join('');
  else cells=f.map(cell).join('');
  return`<div class="cg n${Math.min(n,4)}">${cells}</div>`;
}

function makeRecCollage(imgs){
  const f=imgs.filter(Boolean).slice(0,4),n=f.length;
  if(!n)return`<div class="rc n1"><div class="rc-cell">🎵</div></div>`;
  const cell=src=>`<div class="rc-cell">${src?`<img src="${src}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}</div>`;
  return`<div class="rc n${Math.min(n,4)}">${f.map(cell).join('')}</div>`;
}

// ── HOY
function renderHoy(){
  const m=$('main');
  const fechas=Object.keys(data).sort((a,b)=>b.localeCompare(a));
  if(!fechas.length){m.innerHTML=ev('🎵','Sin datos','');return;}
  const hoy=fechas[0];
  const cans=filtQ(data[hoy]||[]);
  if(!cans.length){m.innerHTML=ev('🎵','Sin resultados','');return;}
  cola=cans.map(c=>({a:c.a,t:c.t}));
  const p=cans[0];
  const hoyImgs=getImgs(hoy);

  // Guardadas para scroll horizontal
  const guardadasList=[];
  const vis=new Set();
  Object.keys(data).sort((a,b)=>b.localeCompare(a)).forEach(f=>{
    (data[f]||[]).forEach(c=>{const ck_=k(c.a,c.t);if(saved[ck_]&&!vis.has(ck_)){vis.add(ck_);guardadasList.push({a:c.a,t:c.t});}});
  });

  m.innerHTML=`
    <div class="collage" onclick="irHoyEnProgramas()">
      ${makeCollage(hoyImgs)}
      <div class="c-ov"></div>
      <div class="c-top">
        <div class="c-chip">Emisión · ${amigableCorto(hoy)}</div>
        <div class="c-tracks">${cans.length} pistas</div>
      </div>
      <div class="c-bot">
        <div>
          <div class="c-lbl">Abriendo el programa</div>
          <div class="c-tit">${esc(p.t)}</div>
          <div class="c-art">${esc(p.a)}</div>
        </div>
        <button class="c-play" onclick="event.stopPropagation();play(0)">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg>
        </button>
      </div>
    </div>

    ${fechas.length>1?`
    <div class="sh"><div class="sl">Programas recientes</div><div class="sc">${fechas.length-1}</div></div>
    <div class="rscroll">
      ${fechas.slice(1,9).map(f=>{
        const imgs=getImgs(f),cnt=(data[f]||[]).length;
        return`<div class="ritem" onclick="irPrograma('${f}')">
          ${makeRecCollage(imgs)}
          <div class="r-fecha">${amigableCorto(f)}</div>
          <div class="r-cnt">${cnt} canciones</div>
        </div>`;
      }).join('')}
    </div>`:``}

    ${guardadasList.length?`
    <div class="sh" style="cursor:pointer" onclick="irGuardadas()"><div class="sl">Canciones guardadas</div><div class="sc">${guardadasList.length}</div></div>
    <div class="gscroll">
      ${guardadasList.slice(0,12).map((c,i)=>{
        const cm=mc[k(c.a,c.t)]||{};
        return`<div class="gitem" onclick="playGlobal('${esc(c.a).replace(/'/g,"\\'")}','${esc(c.t).replace(/'/g,"\\'")}')">
          <div class="gi-art">
            ${cm.img?`<img src="${cm.img}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}
            <div class="gi-heart"><svg width="12" height="12" viewBox="0 0 24 24" fill="var(--orange)"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
          </div>
          <div class="gi-tit">${esc(c.t)}</div>
          <div class="gi-art_">${esc(c.a)}</div>
        </div>`;
      }).join('')}
    </div>`:``}
  `;
  // Cargar meta en background
  cans.slice(0,16).forEach(c=>{if(!mc[k(c.a,c.t)])getMeta(c.a,c.t).then(()=>{if(tab==='hoy')renderHoy();});});
}

function irHoyEnProgramas(){
  const fechas=Object.keys(data).sort((a,b)=>b.localeCompare(a));
  if(!fechas.length) return;
  irPrograma(fechas[0]);
}

function irPrograma(f){
  setTab('programas',$$('.tab')[1]);
  setTimeout(()=>{
    const el=$('g-'+f);
    if(el){
      // abrir mes padre
      const mg=el.closest('.mg');
      if(mg){mg.classList.remove('col');const mb=mg.querySelector('.mbody');if(mb)mb.style.display='';}
      el.classList.remove('col');
      const db=el.querySelector('.dbody');if(db)db.style.display='';
      el.scrollIntoView({behavior:'smooth'});
    }
  },300);
}

function irGuardadas(){
  setTab('favoritos',$$('.tab')[3]);
}

function playGlobal(a,t){
  // Buscar en cola global o crear cola de favoritos
  const vis=new Set();let all=[];
  Object.keys(data).sort((a_,b)=>b.localeCompare(a_)).forEach(f=>{
    (data[f]||[]).forEach(c=>{const ck_=k(c.a,c.t);if(saved[ck_]&&!vis.has(ck_)){vis.add(ck_);all.push({a:c.a,t:c.t});}});
  });
  cola=all;
  const i=all.findIndex(c=>c.a===a&&c.t===t);
  play(i>=0?i:0);
}

// ── PROGRAMAS
function renderProgramas(){
  const m=$('main');
  const fechas=Object.keys(data).sort((a,b)=>b.localeCompare(a));
  if(!fechas.length){m.innerHTML=ev('🎵','Sin datos','');return;}
  cola=[];
  fechas.forEach(f=>(data[f]||[]).forEach(c=>cola.push({a:c.a,t:c.t})));

  const porMes={};
  fechas.forEach(f=>{const mk_=f.substring(0,7);if(!porMes[mk_])porMes[mk_]=[];porMes[mk_].push(f);});
  const mesActual=iso(new Date()).substring(0,7);
  const MESES_N=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const hoyF=iso(new Date());

  m.innerHTML=Object.keys(porMes).sort((a,b)=>b.localeCompare(a)).map(mk_=>{
    const[y,mm]=mk_.split('-');
    const esActual=mk_===mesActual;
    const col=mk_ in mesOverride?!mesOverride[mk_]:(!esActual&&!q);
    const dias=porMes[mk_];
    const totalC=dias.reduce((s,f)=>s+filtQ(data[f]||[]).length,0);
    if(q&&totalC===0)return'';
    return`<div class="mg${col?' col':''}" id="mg-${mk_}">
      <div class="mh" onclick="toggleMes('${mk_}')">
        <div>
          <div class="mt${esActual?' act':''}">${MESES_N[parseInt(mm)-1]} ${y}</div>
          <div class="ms">${dias.length} emisiones · ${totalC} canciones</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <svg class="mchev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
      </div>
      <div class="mbody" style="${col?'display:none':''}">
        ${dias.map(f=>{
          const cans=filtQ(data[f]||[]);
          if(!cans.length)return'';
          const colD=f in diaOverride?!diaOverride[f]:(f!==hoyF&&!q);
          return`<div class="dg${colD?' col':''}" id="g-${f}">
            <div class="dh" onclick="toggleDia('${f}')">
              <div>
                <div class="dt">${amigable(f)}</div>
                <div class="ds">${cans.length} canciones</div>
              </div>
              <svg class="dchev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
            </div>
            <div class="dbody" style="${colD?'display:none':''}">
              ${cans.map(c=>{const ci=cola.findIndex(x=>x.a===c.a&&x.t===c.t);return crow(c,ci);}).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }).join('');
}

function toggleMes(mk_){
  const el=$('mg-'+mk_);if(!el)return;
  const estaColapsado=el.classList.contains('col');
  mesOverride[mk_]=estaColapsado; // guardamos el nuevo estado deseado: true=abierto
  render();
}
function toggleDia(f){
  const el=$('g-'+f);if(!el)return;
  const estaColapsado=el.classList.contains('col');
  diaOverride[f]=estaColapsado; // true=abierto
  render();
}

// ── CANCIONES (carga progresiva)
function renderCanciones(){
  const m=$('main');
  const vis=new Set();let all=[];
  Object.keys(data).sort((a,b)=>b.localeCompare(a)).forEach(f=>{
    (data[f]||[]).forEach(c=>{const ck_=k(c.a,c.t);if(!vis.has(ck_)){vis.add(ck_);all.push({a:c.a,t:c.t,f});}});
  });
  if(q)all=all.filter(c=>{
    const cm=mc[k(c.a,c.t)]||{},lq=q.toLowerCase();
    return c.a.toLowerCase().includes(lq)||c.t.toLowerCase().includes(lq)||
      (cm.dateiso||'').includes(lq)||(cm.date||'').toLowerCase().includes(lq)||(cm.album||'').toLowerCase().includes(lq);
  });
  if(!all.length){m.innerHTML=ev('🎵','Sin resultados','');return;}
  cola=all.map(c=>({a:c.a,t:c.t}));
  // Render inmediato con lo que hay en cache
  renderCancionesConMeta(all,m);
  // Cargar meta que falta en background, actualizar progresivamente
  const sinM=all.filter(c=>!mc[k(c.a,c.t)]);
  let loaded=0;
  async function cargarLote(from){
    if(from>=sinM.length)return;
    await Promise.all(sinM.slice(from,from+6).map(c=>getMeta(c.a,c.t)));
    loaded+=6;
    if(tab==='canciones')renderCancionesConMeta(all,m);
    await sleep(150);
    cargarLote(from+6);
  }
  if(sinM.length)cargarLote(0);
}

function renderCancionesConMeta(all,m){
  // Ordenar con lo disponible
  const sorted=[...all].sort((a,b)=>{
    const da=mc[k(a.a,a.t)]?.dateiso||'0000',db=mc[k(b.a,b.t)]?.dateiso||'0000';
    return db.localeCompare(da);
  });
  const byY={};
  sorted.forEach(c=>{const y=mc[k(c.a,c.t)]?.dateiso?.substring(0,4)||'?';if(!byY[y])byY[y]=[];byY[y].push(c);});
  const curY=new Date().getFullYear().toString();
  const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  m.innerHTML=Object.keys(byY).sort((a,b)=>b.localeCompare(a)).map((y,gi)=>{
    const cans=byY[y],col=y!==curY&&gi>0&&!q;
    return`<div id="ny-${y}" style="margin-bottom:2px">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:15px 0 10px;border-top:1px solid var(--border);cursor:pointer" onclick="toggleNY('${y}')">
        <div style="font-size:16px;font-weight:700;letter-spacing:-.3px;color:${y===curY?'var(--orange)':'var(--text)'}">${y==='?'?'Fecha desconocida':y}</div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-family:var(--mono);font-size:11px;color:var(--muted);background:var(--card);padding:3px 10px;border-radius:12px">${cans.length}</span>
          <svg id="ny-ch-${y}" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" stroke-width="2.5" style="transition:transform .2s;transform:${col?'rotate(-90deg)':''}"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
      </div>
      <div id="ny-l-${y}" style="${col?'display:none':''}">
        ${cans.map(c=>{
          const ck_=k(c.a,c.t),cm=mc[ck_]||{},eG=saved[ck_];
          const ci=cola.findIndex(x=>x.a===c.a&&x.t===c.t);
          const ytU=`https://music.youtube.com/search?q=${encodeURIComponent(c.a+' '+c.t)}`;
          let dc='';
          if(cm.dateiso&&cm.dateiso!=='0000'){
            const p=cm.dateiso.split('-');
            if(p.length>=3&&p[1]&&p[1]!=='00'&&p[2]&&p[2]!=='00'){
              dc=`<div class="nday">${parseInt(p[2])}</div><div class="nmon">${MESES[parseInt(p[1])-1]}</div>`;
            }else{dc=`<div class="nday" style="font-size:14px">${p[0]}</div>`;}
          }else{dc=`<div class="nunk">?</div>`;}
          return`<div class="nrow">
            <div class="nchip" onclick="play(${ci})">${dc}</div>
            <div class="cart" onclick="play(${ci})">
              ${cm.img?`<img src="${cm.img}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}
              <div class="c-ov2"><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg></div>
            </div>
            <div class="ci" onclick="play(${ci})" style="flex:1;min-width:0;cursor:pointer">
              <div class="ctit">${esc(c.t)}</div>
              <div class="cart_">${esc(c.a)}</div>
              ${cm.album?`<div style="font-family:var(--mono);font-size:10px;color:var(--orange);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(cm.album)}</div>`:''}
            </div>
            <div class="cright">
              <button class="ib${eG?' on':''}" onclick="toggleSave('${esc(c.a).replace(/'/g,"\\'")}','${esc(c.t).replace(/'/g,"\\'")}')">
                <svg width="17" height="17" viewBox="0 0 24 24" class="hrt-svg" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              </button>
              <a class="ib yt" href="${ytU}" target="_blank" onclick="event.stopPropagation()">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="#A8A29E"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
              </a>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }).join('');
}

function toggleNY(y){
  const l=$('ny-l-'+y),ch=$('ny-ch-'+y);
  if(!l)return;
  const col=l.style.display==='none';
  l.style.display=col?'':'none';
  if(ch)ch.style.transform=col?'':'rotate(-90deg)';
}

// ── FAVORITOS
function renderFav(){
  const m=$('main'),vis=new Set();let all=[];
  Object.keys(data).sort((a,b)=>b.localeCompare(a)).forEach(f=>{
    (data[f]||[]).forEach(c=>{const ck_=k(c.a,c.t);if(saved[ck_]&&!vis.has(ck_)){vis.add(ck_);all.push({a:c.a,t:c.t,f});}});
  });
  if(q)all=all.filter(c=>c.a.toLowerCase().includes(q.toLowerCase())||c.t.toLowerCase().includes(q.toLowerCase()));
  if(!all.length){m.innerHTML=`<div class="ev"><span class="ee">♥</span><h2>Sin favoritos aún</h2><p>Dale al corazón en cualquier canción.</p></div>`;return;}
  cola=all.map(c=>({a:c.a,t:c.t}));
  m.innerHTML=all.map((c,i)=>crow({a:c.a,t:c.t},i)).join('');
}

// ── CROW
function crow(c,ci){
  const ck_=k(c.a,c.t),cm=mc[ck_]||{},eG=saved[ck_];
  const isP=idx===ci&&ci>=0&&!paused;
  const ytU=`https://music.youtube.com/search?q=${encodeURIComponent(c.a+' '+c.t)}`;
  return`<div class="crow${isP?' playing':''}" id="cr-${ci}">
    <div class="cart" onclick="play(${ci})">
      ${cm.img?`<img src="${cm.img}" loading="lazy" onerror="this.style.display='none'">`:'🎵'}
      <div class="c-ov2"><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg></div>
    </div>
    <div class="ci" onclick="play(${ci})" style="flex:1;min-width:0;cursor:pointer">
      <div class="ctit">${esc(c.t)}</div>
      <div class="cart_">${esc(c.a)}</div>
    </div>
    <div class="cright">
      <button class="ib${eG?' on':''}" onclick="toggleSave('${esc(c.a).replace(/'/g,"\\'")}','${esc(c.t).replace(/'/g,"\\'")}')">
        <svg width="17" height="17" viewBox="0 0 24 24" class="hrt-svg" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
      </button>
      <a class="ib yt" href="${ytU}" target="_blank" onclick="event.stopPropagation()">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="#A8A29E"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
      </a>
    </div>
  </div>`;
}

// ── META: MusicBrainz → Last.fm → Deezer → iTunes
async function getMeta(a,t){
  const ck_=k(a,t);
  if(mc[ck_])return mc[ck_];
  let r={album:'',date:'',dateiso:'',img:''};
  // 1. MusicBrainz
  try{
    const u=`https://musicbrainz.org/ws/2/recording/?query=recording:${encodeURIComponent('"'+t+'"')}+AND+artist:${encodeURIComponent('"'+a+'"')}&limit=3&fmt=json`;
    const res=await fetch(u,{headers:{'User-Agent':'NananaApp/2.0 (nanana@radio3.es)'}});
    if(res.ok){
      const j=await res.json();
      for(const rec of(j.recordings||[])){
        const rel=rec.releases?.[0],d=rel?.date||rec.date||'';
        if(d){r.album=rel?.title||'';r.dateiso=d;r.date=fmtD(d);break;}
      }
    }
  }catch{}
  // 1b. MusicBrainz fallback — query más amplia sin comillas si no encontramos fecha
  if(!r.dateiso){
    try{
      const u2=`https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(t+' '+a)}&limit=5&fmt=json`;
      const res2=await fetch(u2,{headers:{'User-Agent':'NananaApp/2.0 (nanana@radio3.es)'}});
      if(res2.ok){
        const j2=await res2.json();
        for(const rec of(j2.recordings||[])){
          const rel=rec.releases?.[0];
          const d=rel?.date||rec.date||'';
          if(d&&d.length>=4){r.album=r.album||rel?.title||'';r.dateiso=d;r.date=fmtD(d);break;}
        }
      }
    }catch{}
  }
  // 2. Last.fm
  try{
    const res=await fetch(`https://ws.audioscrobbler.com/2.0/?method=track.getInfo&api_key=${LFK}&artist=${encodeURIComponent(a)}&track=${encodeURIComponent(t)}&format=json`);
    if(res.ok){
      const j=await res.json(),tr=j.track;
      if(tr){
        if(!r.album&&tr.album?.title)r.album=tr.album.title;
        const imgs=tr.album?.image||[];
        const imgU=(imgs.find(i=>i.size==='extralarge')||imgs.find(i=>i.size==='large')||{})['#text']||'';
        if(imgU&&!imgU.includes('2a96cbd8b46e442fc41c2b86b821562f'))r.img=imgU;
        if(!r.dateiso&&tr.album?.mbid){
          try{const res2=await fetch(`https://musicbrainz.org/ws/2/release/${tr.album.mbid}?fmt=json`,{headers:{'User-Agent':'NananaApp/2.0'}});if(res2.ok){const j2=await res2.json();if(j2.date){r.dateiso=j2.date;r.date=fmtD(j2.date);}}}catch{}
        }
      }
    }
  }catch{}
  // 3. Deezer
  if(!r.img||!r.dateiso){
    try{
      const res=await fetch(`https://api.deezer.com/search/track?q=${encodeURIComponent(a+' '+t)}&limit=1&output=json`);
      if(res.ok){
        const j=await res.json(),tr=j.data?.[0];
        if(tr){
          if(!r.img&&tr.album?.cover_xl)r.img=tr.album.cover_xl;
          else if(!r.img&&tr.album?.cover_big)r.img=tr.album.cover_big;
          if(!r.album&&tr.album?.title)r.album=tr.album.title;
          if(!r.dateiso&&tr.album?.release_date){r.dateiso=tr.album.release_date;r.date=fmtD(r.dateiso);}
        }
      }
    }catch{}
  }
  // 4. iTunes
  if(!r.img||!r.dateiso){
    try{
      const res=await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(a+' '+t)}&media=music&limit=1`);
      if(res.ok){
        const j=await res.json(),item=j.results?.[0];
        if(item){
          if(!r.img)r.img=(item.artworkUrl100||'').replace('100x100bb','600x600bb');
          if(!r.album&&item.collectionName)r.album=item.collectionName;
          if(!r.dateiso&&item.releaseDate){r.dateiso=item.releaseDate.substring(0,10);r.date=fmtD(r.dateiso);}
        }
      }
    }catch{}
  }
  mc[ck_]=r;saveMC();return r;
}

function fmtD(iso_){
  if(!iso_)return'';
  const p=iso_.split('-'),M=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  if(p.length>=3&&p[1]&&p[1]!=='00'&&p[2]&&p[2]!=='00')return`${parseInt(p[2])} ${M[parseInt(p[1])-1]} ${p[0]}`;
  if(p.length>=2&&p[1]&&p[1]!=='00')return`${M[parseInt(p[1])-1]} ${p[0]}`;
  return p[0]||'';
}

// ── LETRAS: lrclib → lyrics.ovh
async function loadLyrics(a,t){
  const el=$('fp-lyr-txt');
  el.innerHTML='<span class="lyr-mut"><span class="lspin"></span> Buscando letra…</span>';
  try{
    const r=await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(a+' '+t)}&limit=1`);
    if(r.ok){const j=await r.json();if(j[0]?.plainLyrics){el.innerHTML=`<div class="lyr-txt">${esc(j[0].plainLyrics.trim())}</div>`;return;}}
  }catch{}
  try{
    const r=await fetch(`https://lrclib.net/api/get?artist_name=${encodeURIComponent(a)}&track_name=${encodeURIComponent(t)}`);
    if(r.ok){const j=await r.json();if(j?.plainLyrics){el.innerHTML=`<div class="lyr-txt">${esc(j.plainLyrics.trim())}</div>`;return;}}
  }catch{}
  try{
    const r=await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(a)}/${encodeURIComponent(t)}`);
    if(r.ok){const j=await r.json();if(j?.lyrics?.trim()){el.innerHTML=`<div class="lyr-txt">${esc(j.lyrics.trim())}</div>`;return;}}
  }catch{}
  el.innerHTML='<span class="lyr-mut">Letra no disponible</span>';
}

// ── PLAYER
async function play(i){
  if(i<0||i>=cola.length)return;
  idx=i;paused=false;now=cola[i];
  const ck_=k(now.a,now.t);
  if(!mc[ck_])await getMeta(now.a,now.t);
  updMP();updFP();
  $('mp').classList.add('on');
  setupMediaSession();
  try{
    const vid=await ytSearch(now.a,now.t);
    if(!vid)throw 0;
    loadVideo(vid);
  }catch{toast('No encontrado en YouTube');next();}
  render();
}

async function ytSearch(a,t){
  const qe=encodeURIComponent(a+' '+t+' official audio');
  const r=await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&q=${qe}&type=video&maxResults=3&key=${YTK}`);
  const j=await r.json(),items=j.items||[];
  const best=items.find(i=>{const tl=(i.snippet?.title||'').toLowerCase();return tl.includes('official')||tl.includes('audio')||tl.includes('lyric');});
  return(best||items[0])?.id?.videoId||null;
}

function updMP(){
  if(!now)return;
  $('mp-tit').textContent=now.t;
  $('mp-art_').textContent=now.a;
  const cm=mc[k(now.a,now.t)]||{};
  $('mp-art').innerHTML=cm.img?`<img src="${cm.img}" onerror="this.parentElement.innerHTML='🎵'" loading="lazy">`:'🎵';
  $('mp-ytl').href=`https://music.youtube.com/search?q=${encodeURIComponent(now.a+' '+now.t)}`;
  updHearts();
}

function updFP(){
  if(!now)return;
  const ck_=k(now.a,now.t),cm=mc[ck_]||{};
  $('fp-tit').textContent=now.t;
  $('fp-art_').textContent=now.a;
  $('fp-meta').textContent=cm.date||'';
  $('fp-chips').innerHTML=cm.album?`<span class="fp-chip">${esc(cm.album)}</span>`:'';
  $('fp-ytl').href=`https://music.youtube.com/search?q=${encodeURIComponent(now.a+' '+now.t)}`;
  $('fp-art').innerHTML=cm.img?`<img src="${cm.img}" onerror="this.parentElement.innerHTML='<span class=fp-art-ph>🎵</span>'" loading="lazy">`:'<span class="fp-art-ph">🎵</span>';
  updHearts();
  const nxt=cola.slice(idx+1,idx+8);
  $('fp-next-ey').textContent=`A continuación · ${cola.length-idx-1}`;
  $('fp-next-list').innerHTML=nxt.map((c,i)=>crow(c,idx+1+i)).join('');
  if($('fp').classList.contains('on'))loadLyrics(now.a,now.t);
}

function updHearts(){
  if(!now)return;
  const eG=saved[k(now.a,now.t)];
  $('mp-hrt').classList.toggle('on',!!eG);
  $('fp-hrt').classList.toggle('on',!!eG);
}

function togglePP(){
  if(!ytPlayer)return;
  paused=!paused;
  if(paused)ytPlayer.pauseVideo();else ytPlayer.playVideo();
  const P='<polygon points="5,3 19,12 5,21"/>',PA='<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
  $('mp-ico').innerHTML=paused?P:PA;$('fp-ico').innerHTML=paused?P:PA;
  render();
}

function prev(){if(idx>0)play(idx-1);}
function next(){if(idx<cola.length-1)play(idx+1);else toast('Fin de la lista');}

// ── MEDIA SESSION API — controles en pantalla de bloqueo y notificaciones
function setupMediaSession(){
  if(!('mediaSession' in navigator)) return;
  const actions = [
    ['play',          ()=>{ if(paused) togglePP(); }],
    ['pause',         ()=>{ if(!paused) togglePP(); }],
    ['stop',          ()=>closePlayer()],
    ['previoustrack', ()=>prev()],
    ['nexttrack',     ()=>next()],
    ['seekbackward',  (d)=>{ const s=d.seekOffset||10; if(ytPlayer?.seekTo) ytPlayer.seekTo(Math.max(0,cur-s),true); cur=Math.max(0,cur-s); updProg(); updPositionState(); }],
    ['seekforward',   (d)=>{ const s=d.seekOffset||10; if(ytPlayer?.seekTo) ytPlayer.seekTo(Math.min(dur,cur+s),true); cur=Math.min(dur,cur+s); updProg(); updPositionState(); }],
    ['seekto',        (d)=>{ if(ytPlayer?.seekTo) ytPlayer.seekTo(d.seekTime,true); cur=d.seekTime; updProg(); updPositionState(); }],
  ];
  for(const [action, handler] of actions){
    try{ navigator.mediaSession.setActionHandler(action, handler); }
    catch(e){ console.log(`Media session action "${action}" not supported`); }
  }
}

function updMediaSession(){
  if(!('mediaSession' in navigator)||!now) return;
  const cm=mc[k(now.a,now.t)]||{};
  // Artwork: múltiples tamaños como recomienda la spec, con fallback al icono de la app
  const artworkList = cm.img ? [
    {src: cm.img, sizes: '96x96',   type: 'image/jpeg'},
    {src: cm.img, sizes: '128x128', type: 'image/jpeg'},
    {src: cm.img, sizes: '192x192', type: 'image/jpeg'},
    {src: cm.img, sizes: '256x256', type: 'image/jpeg'},
    {src: cm.img, sizes: '384x384', type: 'image/jpeg'},
    {src: cm.img, sizes: '512x512', type: 'image/jpeg'},
  ] : [
    {src: '/nanana/icon-192.png', sizes: '192x192', type: 'image/png'},
    {src: '/nanana/icon-512.png', sizes: '512x512', type: 'image/png'},
  ];
  navigator.mediaSession.metadata = new MediaMetadata({
    title:  now.t,
    artist: now.a,
    album:  cm.album || 'nanana · Radio 3',
    artwork: artworkList
  });
  navigator.mediaSession.playbackState = paused ? 'paused' : 'playing';
  updPositionState();
}

function updPositionState(){
  if(!('mediaSession' in navigator)||!dur) return;
  try{
    navigator.mediaSession.setPositionState({
      duration:     dur,
      playbackRate: 1,
      position:     Math.min(cur, dur)
    });
  }catch(e){}
}

function closePlayer(){
  $('mp').classList.remove('on');$('fp').classList.remove('on');
  if(ytPlayer&&ytPlayer.stopVideo)ytPlayer.stopVideo();
  clearInterval(prog_iv);idx=-1;paused=false;now=null;cur=0;dur=0;updProg();render();
}
function openFP(){
  $('fp').classList.add('on');
  updFP();
  if(now)loadLyrics(now.a,now.t);
  initSwipeDown();
  initSwipeLateral();
}
function closeFP(){$('fp').classList.remove('on');}

// Swipe para cerrar fullscreen
function initSwipeDown(){
  const fp=$('fp');
  let startY=0,startScroll=0;
  const onStart=e=>{startY=e.touches[0].clientY;startScroll=fp.scrollTop;};
  const onMove=e=>{
    if(fp.scrollTop>10)return; // solo si está arriba del todo
    const dy=e.touches[0].clientY-startY;
    if(dy>80){closeFP();fp.removeEventListener('touchstart',onStart);fp.removeEventListener('touchmove',onMove);}
  };
  fp.addEventListener('touchstart',onStart,{passive:true});
  fp.addEventListener('touchmove',onMove,{passive:true});
}

// ── YOUTUBE IFRAME API — control real de play/pause/seek/duración
let ytApiReady=false;
let pendingVideoId=null;

function onYouTubeIframeAPIReady(){
  ytApiReady=true;
  ytPlayer=new YT.Player('ytf',{
    height:'1',width:'1',
    playerVars:{autoplay:1,controls:0,rel:0,playsinline:1},
    events:{
      onReady:()=>{ if(pendingVideoId){ ytPlayer.loadVideoById(pendingVideoId); pendingVideoId=null; } },
      onStateChange:onPlayerStateChange
    }
  });
}

function loadVideo(videoId){
  if(!ytApiReady||!ytPlayer||!ytPlayer.loadVideoById){
    pendingVideoId=videoId;
    return;
  }
  ytPlayer.loadVideoById(videoId);
}

function onPlayerStateChange(e){
  // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
  if(e.data===1){
    paused=false;
    dur=ytPlayer.getDuration()||0;
    startProg();
    const PA='<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
    $('mp-ico').innerHTML=PA;$('fp-ico').innerHTML=PA;
    updMediaSession();
    if('mediaSession' in navigator) navigator.mediaSession.playbackState='playing';
  }
  if(e.data===2){
    paused=true;
    const P='<polygon points="5,3 19,12 5,21"/>';
    $('mp-ico').innerHTML=P;$('fp-ico').innerHTML=P;
    if('mediaSession' in navigator) navigator.mediaSession.playbackState='paused';
  }
  if(e.data===0){ next(); }
}

// ── PROGRESO
function startProg(){
  clearInterval(prog_iv);
  prog_iv=setInterval(()=>{
    if(!paused&&ytPlayer&&ytPlayer.getCurrentTime){
      cur=ytPlayer.getCurrentTime()||0;
      dur=ytPlayer.getDuration()||dur;
      updProg();
    }
  },500);
}
function updProg(){
  const pct=dur>0?Math.min(100,cur/dur*100):0;
  $('mp-bf').style.width=pct+'%';$('fp-bf').style.width=pct+'%';
  const tc=ft(cur),tt=dur>0?ft(dur):'0:00';
  $('mp-tc').textContent=tc;$('mp-tt').textContent=tt;
  $('fp-tc').textContent=tc;$('fp-tt').textContent=tt;
}
function startSeek(e,barId){
  e.stopPropagation();
  const bar=$(barId);
  function doSeek(ev){
    const touch=ev.touches?ev.touches[0]:ev;
    const rect=bar.getBoundingClientRect();
    const pct=Math.max(0,Math.min(1,(touch.clientX-rect.left)/rect.width));
    if(dur>0){
      cur=pct*dur;
      updProg();
      if(ytPlayer&&ytPlayer.seekTo)ytPlayer.seekTo(cur,true);
    }
  }
  doSeek(e);
  const up=()=>{document.removeEventListener('mousemove',doSeek);document.removeEventListener('touchmove',doSeek);document.removeEventListener('mouseup',up);document.removeEventListener('touchend',up);};
  document.addEventListener('mousemove',doSeek,{passive:true});
  document.addEventListener('touchmove',doSeek,{passive:true});
  document.addEventListener('mouseup',up);document.addEventListener('touchend',up);
}
function ft(s){const m=Math.floor(s/60),sc=Math.floor(s%60);return`${m}:${sc.toString().padStart(2,'0')}`;}


// ── YOUTUBE MUSIC OAUTH & PLAYLIST ─────────────────────
function cargarOAuthToken(){
  try{
    const stored=localStorage.getItem(OAUTH_KEY);
    if(stored){
      const data=JSON.parse(stored);
      // Verificar que no ha expirado (tokens duran 1h)
      if(data.expiry>Date.now()){
        oauthToken=data.token;
        actualizarBtnYTM();
        return true;
      }
    }
  }catch{}
  return false;
}

function guardarOAuthToken(token){
  oauthToken=token;
  localStorage.setItem(OAUTH_KEY,JSON.stringify({
    token,
    expiry: Date.now() + 3500*1000 // 58 minutos
  }));
  actualizarBtnYTM();
}

function actualizarBtnYTM(){
  const label=$('menu-ytm-label');
  const check=$('menu-ytm-check');
  if(!label) return;
  if(oauthToken){
    label.textContent='YouTube Music conectada';
    if(check) check.style.display='inline-block';
  } else {
    label.textContent='Conectar YouTube Music';
    if(check) check.style.display='none';
  }
}

function toggleMenu(e){
  e.stopPropagation();
  $('menu-dropdown').classList.toggle('on');
}
document.addEventListener('click',(e)=>{
  const dd=$('menu-dropdown');
  if(dd&&dd.classList.contains('on')&&!dd.contains(e.target)&&!e.target.closest('#btn-menu')){
    dd.classList.remove('on');
  }
});

async function forzarScraping(){
  const btn=$('menu-refresh');
  if(btn){btn.style.opacity='.5';btn.disabled=true;}
  toast('Buscando canciones nuevas…');
  try{
    const r=await fetch(getUrl(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion:'forzarScraping'})});
    const j=await r.json();
    if(j.ok){
      if(j.nuevas>0){toast(`${j.nuevas} canciones nuevas`);await load();}
      else toast('Sin novedades por ahora');
    }else toast('No se pudo comprobar');
  }catch{toast('Error al conectar');}
  if(btn){btn.style.opacity='1';btn.disabled=false;}
  const dd=$('menu-dropdown');if(dd)dd.classList.remove('on');
}

function conectarYTM(){
  const params=new URLSearchParams({
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: 'https://celiapolocas.github.io/nanana/',
    response_type: 'token',
    scope: OAUTH_SCOPE,
    include_granted_scopes: 'true',
    state: 'ytm_auth'
  });
  window.location.href='https://accounts.google.com/o/oauth2/v2/auth?'+params.toString();
}

function checkOAuthCallback(){
  // Cuando Google redirige de vuelta, el token viene en el hash
  const hash=window.location.hash;
  if(!hash) return;
  const params=new URLSearchParams(hash.slice(1));
  const token=params.get('access_token');
  const state=params.get('state');
  if(token&&state==='ytm_auth'){
    guardarOAuthToken(token);
    // Limpiar el hash de la URL
    history.replaceState(null,null,window.location.pathname);
    toast('✓ Conectado a YouTube Music');
  }
}

// Busca una canción dentro de la playlist de YT Music por título (no por
// videoId), recorriendo sus páginas. Sirve para: evitar duplicados al añadir,
// y para encontrar el item a borrar aunque no tengamos su videoId guardado.
async function buscarEnPlaylist_(artista, titulo){
  const a_=artista.toLowerCase().trim(), t_=titulo.toLowerCase().trim();
  let pageToken='';
  for(let i=0;i<5;i++){ // hasta 250 canciones de margen
    const r=await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${YTM_PLAYLIST_ID}&maxResults=50${pageToken?'&pageToken='+pageToken:''}&key=${YTK}`,
      { headers:{ 'Authorization':'Bearer '+oauthToken } }
    );
    const j=await r.json();
    if(!j.items) break;
    const found=j.items.find(it=>{
      const tit=(it.snippet?.title||'').toLowerCase();
      return tit.includes(a_.slice(0,20)) && tit.includes(t_.slice(0,20));
    });
    if(found) return { itemId: found.id, videoId: found.snippet.resourceId.videoId };
    pageToken=j.nextPageToken;
    if(!pageToken) break;
  }
  return null;
}

async function addToYTMPlaylist(artista, titulo){
  if(!oauthToken){
    // Preguntar si quiere conectar
    if(confirm('Para añadir a YouTube Music necesitas conectar tu cuenta. ¿Conectar ahora?')){
      conectarYTM();
    }
    return false;
  }
  try{
    // 0. ¿Ya está en la playlist? — evita añadirla dos veces
    const existente=await buscarEnPlaylist_(artista,titulo);
    if(existente) return existente.videoId;

    // 1. Buscar el vídeo en YouTube
    const qe=encodeURIComponent(artista+' '+titulo);
    const searchR=await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${qe}&type=video&maxResults=1&key=${YTK}`
    );
    const searchJ=await searchR.json();
    const videoId=searchJ.items?.[0]?.id?.videoId;
    if(!videoId) throw new Error('Vídeo no encontrado');

    // 2. Añadir a la playlist
    const addR=await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet',{
      method:'POST',
      headers:{
        'Authorization':'Bearer '+oauthToken,
        'Content-Type':'application/json'
      },
      body: JSON.stringify({
        snippet:{
          playlistId: YTM_PLAYLIST_ID,
          resourceId:{
            kind:'youtube#video',
            videoId: videoId
          }
        }
      })
    });

    if(addR.status===401){
      // Token expirado
      oauthToken=null;
      localStorage.removeItem(OAUTH_KEY);
      actualizarBtnYTM();
      toast('Sesión expirada, reconecta YT Music');
      return false;
    }

    if(!addR.ok) throw new Error('Error '+addR.status);
    return videoId;

  }catch(e){
    console.error('YTM playlist error:',e);
    return null;
  }
}

async function removeFromYTMPlaylist(artista, titulo, ck_){
  if(!oauthToken) return false;
  try{
    let itemId=null;
    let videoId=ytmIds[ck_];

    if(videoId){
      const listR=await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=id&playlistId=${YTM_PLAYLIST_ID}&videoId=${videoId}&key=${YTK}`,
        { headers:{ 'Authorization':'Bearer '+oauthToken } }
      );
      const listJ=await listR.json();
      itemId=listJ.items?.[0]?.id;
    }

    // Si no lo teníamos guardado (o el videoId ya no coincide), buscamos por título
    if(!itemId){
      const encontrado=await buscarEnPlaylist_(artista,titulo);
      if(encontrado) itemId=encontrado.itemId;
    }
    if(!itemId) return false;

    const delR=await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?id=${itemId}`,
      { method:'DELETE', headers:{ 'Authorization':'Bearer '+oauthToken } }
    );

    if(delR.status===401){
      oauthToken=null;
      localStorage.removeItem(OAUTH_KEY);
      actualizarBtnYTM();
      toast('Sesión expirada, reconecta YT Music');
      return false;
    }

    return delR.ok || delR.status===204;

  }catch(e){
    console.error('YTM remove error:',e);
    return false;
  }
}

// ── GUARDAR
function toggleSave(a,t){
  const ck_=k(a,t);saved[ck_]=!saved[ck_];saveSaved();
  pending[ck_]=saved[ck_];savePending(); // pendiente hasta que el servidor confirme
  if(saved[ck_]){
    toast('♥ Guardada');
    // Añadir a playlist de YT Music en background
    addToYTMPlaylist(a,t).then(videoId=>{
      if(videoId){
        ytmIds[ck_]=videoId;saveYtmIds();
        toast('♥ Guardada y añadida a YT Music');
      }
    });
  } else {
    toast('Eliminada de favoritos');
    // Quitar de la playlist de YT Music en background
    removeFromYTMPlaylist(a,t,ck_).then(ok=>{
      if(ok){delete ytmIds[ck_];saveYtmIds();}
    });
  }
  sync(a,t,saved[ck_],ck_);updHearts();render();
}
function toggleSaveNow(){if(now)toggleSave(now.a,now.t);}
async function sync(a,t,g,ck_){
  const url=getUrl();if(!url)return;
  try{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion:'guardar',artista:a,titulo:t,guardada:g})});
    const j=await r.json();
    if(j.ok && ck_ && pending[ck_]===g){
      delete pending[ck_];savePending(); // confirmado por el servidor
    }
  }catch{} // si falla, se queda en pending y se reintenta en el próximo load()
}
// Reintenta enviar los guardados que quedaron sin confirmar (p.ej. por cierre
// de la app, conexión caída, o recarga antes de que respondiera el servidor)
async function reintentarPendientes(){
  for(const ck_ of Object.keys(pending)){
    const [a,t]=ck_.split('||');
    await sync(a,t,pending[ck_],ck_);
  }
}

// ── HELPERS
function filtQ(arr){if(!q)return arr;const lq=q.toLowerCase();return arr.filter(c=>c.a.toLowerCase().includes(lq)||c.t.toLowerCase().includes(lq));}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2400);}
function ev(e,h,p){return`<div class="ev"><span class="ee">${e}</span><h2>${h}</h2><p>${p}</p></div>`;}

// ── SERVICE WORKER
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/nanana/sw.js').catch(()=>{});
}



// ── SWIPE LATERAL EN FULLSCREEN (sig/ant canción)
function initSwipeLateral(){
  const fp=document.getElementById('fp');
  let sx=0,sy=0,moved=false;
  const ts=e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;moved=false;};
  const tm=e=>{if(Math.abs(e.touches[0].clientY-sy)>40)moved=true;};
  const te=e=>{
    if(moved)return;
    const dx=e.changedTouches[0].clientX-sx;
    const dy=Math.abs(e.changedTouches[0].clientY-sy);
    if(Math.abs(dx)>60&&dy<80){dx<0?next():prev();}
  };
  // Remover listeners previos para evitar duplicados
  fp.removeEventListener('touchstart',fp._ts||ts);
  fp.removeEventListener('touchmove',fp._tm||tm);
  fp.removeEventListener('touchend',fp._te||te);
  fp._ts=ts;fp._tm=tm;fp._te=te;
  fp.addEventListener('touchstart',ts,{passive:true});
  fp.addEventListener('touchmove',tm,{passive:true});
  fp.addEventListener('touchend',te,{passive:true});
}

// ── IR A GUARDADAS
function irGuardadas(){setTab('favoritos',$$('.tab')[3]);}

// ── INIT
checkOAuthCallback();
cargarOAuthToken();
loadSaved();loadMC();loadYtmIds();loadPending();load();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
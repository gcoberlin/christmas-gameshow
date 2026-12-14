/* Wer bietet mehr? Christmas Edition — static frontend + optional Supabase backend.
   No API secrets, fake fact-checking, or pre-baked scoring in the client. */
(()=>{'use strict';
const $=s=>document.querySelector(s), root=$('#app');
const conf=window.GAME_CONFIG||{};
const online=!!(conf.supabaseUrl&&conf.supabaseKey&&/^https:\/\//.test(conf.supabaseUrl));
const STORE='christmas-game-session-v1', PREFIX='christmas-game-room-', fmt=n=>Number(n||0).toLocaleString('de-DE',{maximumFractionDigits:2});
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rand=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
const clone=x=>JSON.parse(JSON.stringify(x));
const link=(code,team,token)=>location.origin+location.pathname+'?code='+encodeURIComponent(code)+'&team='+team+'&token='+encodeURIComponent(token);
const date=()=>new Date().toISOString();
const bc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('christmas-game'):null;
let session=null,room=null,screen='home',setup={selected:[0,8,13,3,25],teamNames:['Tannenbaum','Rentier'],names:[['Spieler 1','Spieler 2','Spieler 3'],['Spieler 1','Spieler 2','Spieler 3']]};
let reveal=false,player='1',entry='',busy=false,notice='',ticker=null;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function notify(msg){notice=msg;let el=$('#toast');if(el)el.remove();const t=document.createElement('div');t.className='toast';t.id='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),4500);}
function base(){root.innerHTML='<div class="snow"></div><header class="top"><div class="logo">🎄 WER BIETET MEHR? <span class="tiny">Christmas Edition</span></div><div class="tiny">'+(online?'LIVE-MODUS · SUPABASE':'VORSCHAU · LOKALES SPIEL')+'</div></header><main id="view"></main><footer class="footer">Weihnachtliche Gameshow · 2 Teams · 3 Spieler · 25 Duelle</footer>';}
function v(html){$('#view').innerHTML=html;}
function modalError(error){notify(typeof error==='string'?error:error?.message||'Ein Fehler ist aufgetreten.');}
async function rpc(name,args){let res=await fetch(conf.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{method:'POST',headers:{'apikey':conf.supabaseKey,'Authorization':'Bearer '+conf.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify(args)});let j=await res.json().catch(()=>null);if(!res.ok)throw new Error(j?.message||('Datenbankfehler '+res.status));return j;}
function storeLocal(r){localStorage.setItem(PREFIX+r.code,JSON.stringify(r));bc?.postMessage({code:r.code});}
function getLocal(code){let x=localStorage.getItem(PREFIX+code);return x?JSON.parse(x):null;}
async function createRoom(state){const code=roomCode(),host=rand(32),tokens=[rand(24),rand(24)];if(online){await rpc('game_create',{p_code:code,p_host_token:host,p_team_tokens:tokens,p_state:state});}else{storeLocal({code,hostToken:host,teamTokens:tokens,state,submissions:{}});}session={code,token:host,role:'host',teamTokens:tokens};saveSession();return readRoom();}
async function readRoom(){if(!session)return null;let result;if(online){result=await rpc('game_read',{p_code:session.code,p_token:session.token});}else{const db=getLocal(session.code);if(!db)throw Error('Raum nicht gefunden.');let team=db.teamTokens.indexOf(session.token);if(db.hostToken!==session.token&&team<0)throw Error('Ungültiger Zugangslink.');let sub=db.submissions,copy=clone(sub);if(team>=0){Object.keys(copy).forEach(k=>{if(!k.endsWith(':'+team))copy[k]=copy[k]?{submitted:true}:null;});}let state=clone(db.state);if(team>=0&&state.phase==='review')state.evaluation=null;result={code:db.code,state,submissions:copy,team:team>=0?team:null};}return result;}
async function submitAnswer(name){if(online)return rpc('game_submit',{p_code:session.code,p_token:session.token,p_player:Number(player),p_answer:name.trim()});const db=getLocal(session.code);const team=db.teamTokens.indexOf(session.token);if(team<0)throw Error('Kein Teamzugang.');if(db.state.phase!=='collect')throw Error('Die Runde nimmt keine Antworten an.');let k=db.state.current+':'+team;if(db.submissions[k]?.answer)throw Error('Antwort bereits eingereicht.');const used=db.state.history.filter(h=>h.main===Math.floor(db.state.current/5)).map(h=>h.teams[team].player);
const missing=[1,2,3].filter(x=>!used.includes(x));const remaining=5-(db.state.current%5);if(missing.length>=remaining&&!missing.includes(Number(player)))throw Error('Spielerrotation beachten!');db.submissions[k]={player:Number(player),answer:name.trim(),at:Date.now(),attempt:(db.state.attempts?.[team]||0)};storeLocal(db);}
async function updateState(next){if(online)return rpc('game_update',{p_code:session.code,p_token:session.token,p_state:next});const db=getLocal(session.code);if(db.hostToken!==session.token)throw Error('Nur Host darf ändern.');db.state=next;storeLocal(db);}
async function resetSubmission(team){if(online)return rpc('game_retry',{p_code:session.code,p_token:session.token,p_team:team});const db=getLocal(session.code);if(db.hostToken!==session.token)throw Error('Nur Host darf zurücksetzen.');delete db.submissions[db.state.current+':'+team];db.state.attempts=db.state.attempts||[0,0];db.state.attempts[team]=(db.state.attempts[team]||0)+1;storeLocal(db);}
function saveSession(){(session.role==='host'?localStorage:sessionStorage).setItem(STORE,JSON.stringify(session));}
function newState(){return {selected:[...setup.selected],teamNames:[...setup.teamNames],names:clone(setup.names),current:0,phase:'collect',history:[],attempts:[0,0],evaluation:null};}
function question(r) {
  const c = r.title;
  const questions = {
    instagram: `Nennt jemanden aus der Kategorie ${c} mit möglichst vielen Instagram-Followern!`,
    youtube: `Nennt einen YouTube-Kanal aus der Kategorie ${c} mit möglichst vielen Abonnenten!`,
    spotify: `Nennt einen Musik-Act aus der Kategorie ${c} mit möglichst vielen monatlichen Spotify-Hörern!`,
    kino: `Nennt einen Film aus der Kategorie ${c} mit möglichst hohem weltweiten Kino-Einspielergebnis!`,
    serien: `Nennt eine Serie aus der Kategorie ${c} mit möglichst vielen Folgen!`,
    erfindungen: `Nennt ein möglichst früh erfundenes oder eingeführtes Beispiel aus der Kategorie ${c}!`,
    filmlaufzeit: `Nennt einen Film aus der Kategorie ${c} mit möglichst langer Laufzeit!`,
    musikalben: `Nennt einen Musik-Act aus der Kategorie ${c} mit möglichst vielen Studioalben!`,
    lebensdauer: `Nennt ein Tier aus der Kategorie ${c}, das möglichst alt wird!`,
    gewicht: `Nennt ein Tier aus der Kategorie ${c}, das möglichst schwer ist!`,
    speedanimals: `Nennt ein Tier aus der Kategorie ${c}, das möglichst schnell ist!`,
    hoch: `Nennt ein Beispiel aus der Kategorie ${c} mit möglichst großer Höhe!`,
    traechtigkeit: `Nennt ein Tier aus der Kategorie ${c} mit möglichst langer Trächtigkeitsdauer!`,
    entfernung: `Nennt einen Ort aus der Kategorie ${c}, der möglichst weit von Berlin entfernt liegt!`,
    bevoelkerung: `Nennt einen Ort aus der Kategorie ${c} mit möglichst vielen Einwohnern!`,
    flaechen: `Nennt ein Beispiel aus der Kategorie ${c} mit möglichst großer Fläche!`,
    fluesse: `Nennt einen möglichst langen Fluss in ${c}!`,
    bauwerke: `Nennt ein Bauwerk aus der Kategorie ${c}, das möglichst hoch ist!`,
    nachbarn: `Nennt ein Land aus der Kategorie ${c} mit möglichst vielen direkten Nachbarstaaten!`,
    sporterfolge: [
      'Nennt einen Tennisspieler mit möglichst vielen Grand-Slam-Einzeltiteln!',
      'Nennt einen Fußballverein mit möglichst vielen nationalen Meistertiteln!',
      'Nennt einen Formel-1-Fahrer mit möglichst vielen Grand-Prix-Siegen!',
      'Nennt einen Boxer mit möglichst vielen Profisiegen!',
      'Nennt einen Olympiasportler mit möglichst vielen olympischen Goldmedaillen!'
    ][r.sub],
    stadien: `Nennt eine Sport- oder Veranstaltungsstätte aus der Kategorie ${c} mit möglichst vielen Zuschauerplätzen!`,
    aelter: `Nennt ein möglichst altes Beispiel aus der Kategorie ${c}!`,
    vollgas: `Nennt ein möglichst schnelles Beispiel aus der Kategorie ${c}!`,
    vitamine: `Nennt ein Lebensmittel aus der Kategorie ${c} mit möglichst viel Vitamin C pro 100 Gramm im rohen Zustand!`,
    groesse: `Nennt eine Person aus der Kategorie ${c}, die möglichst groß ist!`,
    kalorien: `Nennt ein Lebensmittel aus der Kategorie ${c} mit möglichst vielen Kalorien pro 100 Gramm!`,
    zucker: `Nennt ein Produkt aus der Kategorie ${c} mit möglichst viel Zucker pro ${r.sub === 0 ? '100 Milliliter' : '100 Gramm'}!`,
    wort: `Nennt einen deutschen Begriff aus der Kategorie ${c} mit möglichst vielen Buchstaben!`,
    weihnachten: `Nennt ein möglichst früh veröffentlichtes Beispiel aus der Kategorie ${c}!`,
    temperatur: `Nennt eine Stadt aus der Kategorie ${c} mit möglichst hoher durchschnittlicher Tageshöchsttemperatur im August!`
  };
  return questions[r.g.id] || c;
}function getRound(s){const main=Math.floor(s.current/5),sub=s.current%5,g=CATALOG[s.selected[main]];return {main,sub,g,title:g?.categories[sub]||'',unit:g?.unit||''};}
function progress(c){return '<div class="progress">'+Array.from({length:25},(_,i)=>'<i class="'+(i<c?'done':'')+'"></i>').join('')+'</div>';}
function header(s){return '<div class="panel" style="background:linear-gradient(130deg,#174b3a,#0d2f28)"><div class="center"><span class="eyebrow">✦ CHRISTMAS EDITION ✦</span><h2 style="color:var(--gold);margin-bottom:20px">WER BIETET MEHR?</h2></div><div class="grid force-two"><div class="score">🎄 <span>'+escape(s.teamNames[0])+'</span><div class="number">'+fmt(score(s)[0])+'</div><small>Hauptspiele</small></div><div class="score red">🦌 <span>'+escape(s.teamNames[1])+'</span><div class="number">'+fmt(score(s)[1])+'</div><small>Hauptspiele</small></div></div>'+progress(s.history.length)+'<div class="center tiny">'+Math.min(25,s.history.length)+' / 25 DUELLE ABGESCHLOSSEN</div></div>';}
function score(s){let sc=[0,0];for(let m=0;m<5;m++){let h=s.history.filter(x=>x.main===m);if(h.length!==5)continue;let totals=[0,1].map(t=>h.reduce((sum,r)=>sum+(r.teams[t].points||0),0));if(totals[0]>totals[1])sc[0]++;else if(totals[1]>totals[0])sc[1]++;else{sc[0]+=.5;sc[1]+=.5;}}return sc;}
function subtotal(s){const m=Math.floor(s.current/5);return [0,1].map(t=>s.history.filter(x=>x.main===m).reduce((a,r)=>a+(r.teams[t].points||0),0));}
function home(){v('<section class="hero"><div class="eyebrow">🎄 DIE WEIHNACHTS-GAMESHOW 🎄</div><h1>WER BIETET<br>MEHR?</h1><p>Zwei Teams. Drei Spieler pro Team. Fünf Hauptspiele. 25 Duelle. Wer nennt die größte Zahl – ohne selbst eine Zahl eingeben zu müssen?</p><div class="row" style="justify-content:center"><button class="btn" id="new">🎅 Spiel erstellen</button><button class="btn secondary" id="join">📱 Team beitreten</button></div></section><section class="grid three space"><div class="panel center"><div class="bigicon">🎯</div><h3>150 Kategorien</h3><p class="muted">30 Hauptspiele, jeweils fünf abwechslungsreiche Runden.</p></div><div class="panel center"><div class="bigicon">🔒</div><h3>Geheime Antworten</h3><p class="muted">Einmal abschicken, später gemeinsam enthüllen.</p></div><div class="panel center"><div class="bigicon">🏆</div><h3>Große Siegerehrung</h3><p class="muted">Spielstatistiken, Rekorde und das Gewinnerteam.</p></div></section><p class="note center">'+(online?'Online-Verbindung aktiv. Teams können über ihre eigenen Geräte teilnehmen.':'Vorschau-Modus: Mehrere Tabs desselben Browsers können gemeinsam spielen. Für verschiedene Handys müssen zunächst Supabase und die KI-Funktion eingerichtet werden.')+'</p>');$('#new').onclick=setupView;$('#join').onclick=joinView;}
function setupView(){screen='setup';renderSetup();}
function renderSetup(){let selected=setup.selected;let cards=CATALOG.map((g,i)=>'<div class="option '+(selected.includes(i)?'selected':'')+'" data-pick="'+i+'"><span style="font-size:27px">'+g.emoji+'</span><b>'+escape(g.name)+'</b><small>'+g.categories.map(escape).join(' · ')+'</small></div>').join('');v('<div class="panel"><div class="eyebrow">SPIELVORBEREITUNG</div><h2>Deinen Weihnachtsabend planen</h2><p class="muted">Genau 5 Hauptspiele wählen. Ihre Reihenfolge entspricht der Auswahlreihenfolge.</p><div class="row"><b>Ausgewählt: <span id="count">'+selected.length+'</span>/5</b><div class="row"><button id="preset" class="btn small secondary">🎄 Weihnachtsmix</button><button id="random" class="btn small secondary">🎲 Zufallsmix</button></div></div><div class="chips space">'+selected.map((id,i)=>'<span class="chip active">'+(i+1)+'. '+escape(CATALOG[id].name)+'</span>').join('')+'</div><div class="checks space">'+cards+'</div><hr class="divider"><h3>Teams & Spieler</h3><div class="grid">'+[0,1].map(t=>'<div><label>'+(t?'🦌 Team 2':'🎄 Team 1')+'</label><input class="input" data-teamname="'+t+'" value="'+escape(setup.teamNames[t])+'">'+[0,1,2].map(p=>'<label>Spieler '+(p+1)+'</label><input class="input" data-playername="'+t+'-'+p+'" value="'+escape(setup.names[t][p])+'">').join('')+'</div>').join('')+'</div><button class="btn full space" id="start" '+(selected.length!==5?'disabled':'')+'>🎮 Spielraum erstellen</button><p class="note">Live-Synchronisierung und automatische KI-Recherche erfordern die Backend-Einrichtung. Ohne Backend wird nur auf demselben Browser synchronisiert.</p></div>');
 document.querySelectorAll('[data-pick]').forEach(x=>x.onclick=()=>{let id=Number(x.dataset.pick);let i=setup.selected.indexOf(id);if(i>=0)setup.selected.splice(i,1);else if(setup.selected.length<5)setup.selected.push(id);else return notify('Bitte zuerst ein Hauptspiel abwählen.');renderSetup()});
 document.querySelectorAll('[data-teamname]').forEach(x=>x.oninput=()=>setup.teamNames[Number(x.dataset.teamname)]=x.value.slice(0,40));
 document.querySelectorAll('[data-playername]').forEach(x=>x.oninput=()=>{let [t,p]=x.dataset.playername.split('-').map(Number);setup.names[t][p]=x.value.slice(0,40)});
 $('#preset').onclick=()=>{setup.selected=[0,8,13,3,25];renderSetup()};$('#random').onclick=()=>{setup.selected=Array.from({length:CATALOG.length},(_,i)=>i).sort(()=>Math.random()-.5).slice(0,5);renderSetup()};
 $('#start').onclick=async()=>{if(setup.selected.length!==5)return;try{busy=true;$('#start').disabled=true;room=await createRoom(newState());screen='game';render();}catch(e){modalError(e);$('#start').disabled=false}finally{busy=false}};
}
function joinView(){screen='join';v('<section class="panel" style="max-width:570px;margin:auto"><div class="eyebrow">📱 TEAM-ZUGANG</div><h2>Dem Spiel beitreten</h2><p class="muted">Am einfachsten den Team-Link oder QR-Code auf dem Host-Bildschirm öffnen. Damit meldest du dich ohne Registrierung an.</p><label>Spielcode</label><input id="code" class="input" placeholder="ABCD"><label>Geheimer Team-Zugangsschlüssel</label><input id="token" class="input" placeholder="Aus dem Einladungslink"><button class="btn full space" id="go">Beitreten</button><button class="btn secondary full space" id="back">Zurück</button></section>');$('#go').onclick=async()=>{let code=$('#code').value.trim().toUpperCase(),token=$('#token').value.trim();if(!code||!token)return notify('Code und Zugangsschlüssel erforderlich.');await join(code,token)};$('#back').onclick=home;}
async function join(code,token){try{session={code,token,role:'team'};room=await readRoom();saveSession();screen='game';render()}catch(e){session=null;modalError(e);joinView()}}
function urlTools(){if(session?.role!=='host')return '';const l0=link(session.code,0,session.teamTokens[0]),l1=link(session.code,1,session.teamTokens[1]);return '<div class="panel"><div class="row"><h3>📱 Team-Links</h3><span class="pill">Raum '+escape(session.code)+'</span></div><p class="muted">Die beiden Links enthalten geheime Team-Schlüssel. Nur dem jeweiligen Team geben.</p><div class="grid">'+[l0,l1].map((l,t)=>'<div class="labelbox center"><b>'+(t?'🦌':'🎄')+' '+escape(room.state.teamNames[t])+'</b><div class="qr" data-qr="'+t+'" style="margin:12px auto;width:150px;min-height:150px;display:grid;place-items:center;background:#fff;border-radius:10px;padding:8px"></div><button class="btn small secondary" data-copy="'+t+'">📋 Link kopieren</button></div>').join('')+'</div></div>';}
function showQr(){if(session.role!=='host')return;for(let t=0;t<2;t++){let el=$('[data-qr="'+t+'"]');if(el){let l=link(session.code,t,session.teamTokens[t]);if(window.QRCode){try{new window.QRCode(el,{text:l,width:134,height:134,correctLevel:window.QRCode.CorrectLevel?.M});}catch(e){el.textContent='QR-Code nicht verfügbar'}}else el.innerHTML='<span style="color:#173e30;font-size:12px">QR-Code-Library offline. Link kopieren.</span>';}}document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{let t=Number(b.dataset.copy),url=link(session.code,t,session.teamTokens[t]);try{await navigator.clipboard.writeText(url);notify('Team-Link kopiert.')}catch{prompt('Team-Link kopieren:',url)}})}
function currentSub(t){return room.submissions?.[room.state.current+':'+t]||null;}
function gamePage(){let s=room.state;if(s.phase==='done'||s.current>=25)return endPage();let r=getRound(s),sum=subtotal(s);let screenhtml=header(s)+'<section class="category space"><div class="eyebrow">HAUPTSPIEL '+(r.main+1)+'/5 · DUELL '+(s.current+1)+'/25</div><div class="bigicon">'+r.g.emoji+'</div><h2>'+escape(r.g.name)+'</h2><h2 style="color:var(--gold)">'+escape(question(r))+'</h2><p>Wer bietet mehr? · <b>'+escape(r.unit)+'</b></p></section><section class="panel space"><div class="row"><b>Zwischenstand im Hauptspiel</b><span class="pill">'+(r.sub+1)+'/5</span></div><div class="grid force-two space"><div class="score">🎄 '+escape(s.teamNames[0])+'<div class="number">'+fmt(sum[0])+'</div><small>'+escape(r.unit)+'</small></div><div class="score red">🦌 '+escape(s.teamNames[1])+'<div class="number">'+fmt(sum[1])+'</div><small>'+escape(r.unit)+'</small></div></div></section>';
 if(session.role==='host'){v(screenhtml+hostControls(s,r)+urlTools());showQr();wireHost();}else{let t=room.team===undefined?Number(new URLSearchParams(location.search).get('team')||0):room.team; if(session.team!==undefined)t=session.team;v(screenhtml+teamControls(s,r,t));wireTeam(t)}
}
function hostControls(s,r){const sub=[currentSub(0),currentSub(1)],both=sub.every(x=>x&&x.answer);let attempts=s.attempts||[0,0];let joined='<div class="grid force-two">'+sub.map((x,t)=>'<div class="labelbox"><div><b>'+(t?'🦌':'🎄')+' '+escape(s.teamNames[t])+'</b></div><p class="'+(x?.answer?'good':'muted')+'">'+(x?.answer?'✓ Antwort eingereicht':'⌛ Noch keine Antwort')+'</p>'+(both?'<div class="answer">'+escape(x?.answer||'')+'</div><div class="note">'+escape(s.names[t][(x?.player||1)-1])+' · '+(x?.at?new Date(x.at).toLocaleTimeString('de-DE'):'')+'</div>':'<div class="hiddenAnswer">••••••</div>')+'</div>').join('')+'</div>';
 let content='<section class="panel space"><div class="row"><h3>🎤 Spielleitung</h3><span class="pill">'+escape(({collect:'Antworten werden gesammelt',review:'Ergebnisse werden geprüft',reveal:'Auflösung',done:'Spiel abgeschlossen'})[s.phase]||s.phase)+'</span></div><p class="muted">Antworten bleiben bis zur beidseitigen Abgabe verdeckt. Gleichstand entscheidet die serverseitige Abgabezeit; das schnellere Team erhält einen Bonuspunkt in der jeweiligen Einheit.</p>'+joined;
 if(s.phase==='collect'&&both)content+='<button class="btn full space" id="judge">🔎 KI-Recherche & Prüfung starten</button>';
 if(s.phase==='collect'&&!both)content+='<div class="note space">Warten, bis beide Teams ihre Antwort endgültig abgeschickt haben.</div>';
 if(s.phase==='review'){let ev=s.evaluation||{};content+='<hr class="divider"><h3>🔎 Recherche-Ergebnis</h3><div class="grid">'+[0,1].map(t=>{let x=ev.items?.[t]||{};return '<div class="labelbox"><b>'+(t?'🦌':'🎄')+' '+escape(s.teamNames[t])+'</b><div class="answer">'+(Number.isFinite(x.value)?fmt(x.value)+' '+escape(r.unit):escape(({ok:'Gültige Antwort',invalid:'Falsche Kategorie',unverified:'Nicht eindeutig belegbar'})[x.status]||'Ohne Wert'))+'</div><div>'+escape(x.canonical||'')+'</div><p class="note">'+escape(x.note||'')+'</p><div class="sources">'+(Array.isArray(x.sources)?x.sources.filter(v=>/^https:\/\//.test(v.url||'')).map(v=>'<p><a href="'+escape(v.url)+'" target="_blank" rel="noopener noreferrer">'+escape(v.title||v.url)+'</a></p>').join(''):'')+'</div>'+(x.status!=='ok'?'<button class="btn small secondary" data-retry="'+t+'" '+(attempts[t]>=1&&x.status==='invalid'?'disabled':'')+'>🔁 Korrektur / neue Antwort</button>':'')+'</div>'}).join('')+'</div>'+'<p class="warning space">KI-Antworten können Fehler enthalten. Quellen prüfen, bevor das Duell freigegeben wird. Unklare/unbelegte Werte werden nicht erfunden.</p>';
 const can=ev.items?.every((x,t)=>x.status==='ok'||(x.status==='invalid'&&attempts[t]>=1));content+='<button class="btn full space" id="approve" '+(!can?'disabled':'')+'>✅ Ergebnis bestätigen & Duell abschließen</button>';
 content+='<button class="btn secondary full space" id="research-again">🔎 Erneut recherchieren</button>';
 }
 content+='</section>';return content;}
function teamControls(s,r,t){let sub=currentSub(t),used=s.history.filter(h=>h.main===r.main).map(h=>h.teams[t].player),missing=[1,2,3].filter(n=>!used.includes(n)),remaining=5-r.sub,forced=missing.length>=remaining,options=[1,2,3].map(n=>'<label class="option '+(String(n)===player?'selected':'')+'" style="margin:0"><input type="radio" name="player" value="'+n+'" '+(String(n)===player?'checked':'')+' '+(forced&&!missing.includes(n)?'disabled':'')+'> '+escape(s.names[t][n-1])+'<div class="note">'+(used.filter(x=>x===n).length?'Bereits eingesetzt':'Noch nicht eingesetzt')+'</div></label>').join('');
 let z='<div class="panel space"><div class="eyebrow">'+(t?'🦌':'🎄')+' '+escape(s.teamNames[t])+'</div><h2>Deine Antwort</h2>';
 if(sub?.answer)z+='<div class="winner"><div class="bigicon">🔒</div><h3>Antwort verbindlich abgegeben!</h3><div class="answer">'+escape(sub.answer)+'</div><p>Der Host enthüllt das Ergebnis, sobald beide Teams abgegeben haben.</p></div>';
 else if(s.phase==='collect')z+='<p>Entscheidet gemeinsam, wer dieses Duell bestreitet. Der ausgewählte Spieler muss die Antwort ohne Hilfe seines Teams finden.</p>'+(forced?'<p class="warning">Spielerrotation: Setzt jetzt einen bisher ungenutzten Spieler ein.</p>':'')+'<div class="grid three" id="players">'+options+'</div><label>Begriff oder Name (keine Zahl)</label><input class="input" id="entry" type="password" autocomplete="off" placeholder="Eure Antwort" maxlength="120" value="'+escape(entry)+'"><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="reveal"> Antwort anzeigen</label><button class="btn full space" id="submit">🔒 Verbindlich abschicken</button><p class="note">Bei gleichen Zahlen gewinnt die frühere Abgabe; danach ist keine Änderung mehr möglich.</p>';
 else z+='<div class="winner"><h3>🎤 Die Spielleitung wertet aus</h3><p>Bitte wartet auf die nächste Runde.</p></div>';
 return z+'</div>';}
function wireTeam(t){document.querySelectorAll('input[name=player]').forEach(el=>el.onchange=()=>{player=el.value;document.querySelectorAll('#players .option').forEach(x=>x.classList.toggle('selected',x.querySelector('input').checked))});let i=$('#entry');if(i){const r=getRound(room.state),used=room.state.history.filter(h=>h.main===r.main).map(h=>h.teams[t].player),missing=[1,2,3].filter(n=>!used.includes(n));if(missing.length>=5-r.sub&&!missing.includes(Number(player)))player=String(missing[0]);document.querySelectorAll('input[name=player]').forEach(el=>{el.checked=el.value===player;el.closest('.option').classList.toggle('selected',el.checked)});i.oninput=()=>entry=i.value;$('#reveal').onchange=e=>i.type=e.target.checked?'text':'password';$('#submit').onclick=async()=>{if(busy)return;let val=i.value.trim();if(val.length<2)return notify('Bitte eine gültige Antwort eingeben.');if(/^[-+]?\d+(?:[.,]\d+)?$/.test(val))return notify('Keine Zahl eingeben – nur einen Begriff!');if(!confirm('Antwort „'+val+'“ verbindlich für '+room.state.names[t][Number(player)-1]+' abgeben?'))return;try{busy=true;$('#submit').disabled=true;await submitAnswer(val);entry='';await refresh(true);}catch(e){modalError(e);$('#submit').disabled=false}finally{busy=false}}}}
function wireHost(){const judge=$('#judge');if(judge)judge.onclick=judgeRound;const approve=$('#approve');if(approve)approve.onclick=approveRound;const again=$('#research-again');if(again)again.onclick=judgeRound;document.querySelectorAll('[data-retry]').forEach(el=>el.onclick=async()=>{const t=Number(el.dataset.retry);let attempts=room.state.attempts||[0,0];if(attempts[t]>=1&&room.state.evaluation?.items?.[t]?.status==='invalid')return notify('Korrekturversuch bereits verbraucht.');try{let ns=clone(room.state);ns.phase='collect';ns.evaluation=null;await updateState(ns);await resetSubmission(t);await refresh(true);notify('Team kann erneut antworten.');}catch(e){modalError(e)}});const next=$('#next');if(next)next.onclick=nextRound;}
async function judgeRound(){if(!online)return notify('Supabase-Backend fehlt.');if(busy)return;const accessCode=judgePassword||prompt('Spielleiter-Passwort eingeben:');if(!accessCode)return;try{busy=true;setResearch(true);notify('KI recherchiert jetzt online …');let url=conf.supabaseUrl.replace(/\/$/,'')+'/functions/v1/judge';let resp=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','apikey':conf.supabaseKey,'Authorization':'Bearer '+conf.supabaseKey},body:JSON.stringify({code:session.code,hostToken:session.token,accessCode})});let data=await resp.json();if(!resp.ok){if(resp.status===403)judgePassword='';throw new Error(data.error||'KI-Funktion konnte nicht antworten');}judgePassword=accessCode;if(!data.items||data.items.length!==2)throw new Error('Unvollständige KI-Auswertung.');let state=clone(room.state);state.phase='review';state.evaluation=data;await updateState(state);await refresh(true);}catch(e){modalError(e)}finally{setResearch(false);busy=false}}async function approveRound(){if(busy)return;try{busy=true;let s=clone(room.state),evals=s.evaluation?.items||[],r=getRound(s),subs=[currentSub(0),currentSub(1)];if(evals.length!==2||subs.some(x=>!x?.answer))throw Error('Recherche oder Abgabe fehlt.');let attempts=s.attempts||[0,0];if(evals.some((x,t)=>x.status!=='ok'&&!(x.status==='invalid'&&attempts[t]>=1)))throw Error('Unklare Antwort: Team muss nachbessern.');let vals=evals.map(x=>x.status==='ok'?Number(x.value):0);if(vals.some(x=>!Number.isFinite(x)||x<0))throw Error('Ungültiger Zahlenwert.');let tie=vals[0]===vals[1],win=tie?(subs[0].at<subs[1].at?0:subs[1].at<subs[0].at?1:-1):(vals[0]>vals[1]?0:1);let teams=[0,1].map(t=>({player:subs[t].player,answer:subs[t].answer,canonical:evals[t].canonical||subs[t].answer,value:vals[t],points:vals[t]+(tie&&win===t?1:0),sources:evals[t].sources||[],at:subs[t].at}));let h={index:s.current,main:r.main,sub:r.sub,category:r.title,game:r.g.name,unit:r.unit,teams,winner:win,draw:win===-1,wasTie:tie};s.history.push(h);s.phase='reveal';s.evaluation=null;await updateState(s);await refresh(true);}catch(e){modalError(e)}finally{busy=false}}
async function nextRound(){try{const s=clone(room.state);if(s.phase!=='reveal')throw Error('Runde noch nicht abgeschlossen.');s.current++;s.phase=s.current===25?'done':'collect';s.attempts=[0,0];s.evaluation=null;await updateState(s);await refresh(true);}catch(e){modalError(e)}}
function revealPage(){let s=room.state,r=getRound(s),h=s.history.find(x=>x.index===s.current);if(!h)return gamePage();let sums=subtotal(s),g=header(s)+'<section class="category space"><div class="eyebrow">DUELL '+(s.current+1)+' · AUFLÖSUNG</div><div class="bigicon">'+r.g.emoji+'</div><h2>'+escape(r.title)+'</h2></section><section class="panel space"><div class="grid">'+h.teams.map((x,t)=>'<div class="labelbox center"><h3>'+(t?'🦌':'🎄')+' '+escape(s.teamNames[t])+'</h3><p>'+escape(s.names[t][x.player-1])+'</p><div class="answer">'+escape(x.canonical)+'</div><div class="value">'+fmt(x.value)+'</div><p>'+escape(h.unit)+'</p>'+(h.wasTie&&h.winner===t?'<span class="tag">⚡ Schnellere Abgabe: +1</span>':'')+'<div class="sources">'+(x.sources||[]).filter(y=>/^https:\/\//.test(y.url||'')).map(y=>'<p><a target="_blank" rel="noopener noreferrer" href="'+escape(y.url)+'">'+escape(y.title||y.url)+'</a></p>').join('')+'</div></div>').join('')+'</div><div class="winner space"><div class="bigicon">'+(h.winner===-1?'🤝':'🏆')+'</div><h2>'+(h.winner===-1?'Unentschieden':escape(s.teamNames[h.winner])+' gewinnt!')+'</h2>'+(h.wasTie?'<p>Gleicher Messwert – die frühere serverseitige Abgabe zählt. +1 Bonus in der Maßeinheit.</p>':'')+'</div><div class="grid force-two space"><div class="score">🎄<div class="number">'+fmt(sums[0])+'</div>'+escape(r.unit)+'</div><div class="score red">🦌<div class="number">'+fmt(sums[1])+'</div>'+escape(r.unit)+'</div></div>'+(r.sub===4?'<p class="center">Das Hauptspiel ist abgeschlossen. Wer hat die höhere Gesamtsumme?</p>':'')+(session.role==='host'?'<button class="btn full space" id="next">'+(s.current===24?'🏆 Siegerehrung anzeigen':'➡️ Nächstes Duell')+'</button>':'<p class="center muted">Bitte warten, bis die Spielleitung weiterschaltet.</p>')+'</section>';v(g+(session.role==='host'?urlTools():''));if(session.role==='host'){showQr();wireHost()}}
function endPage(){const s=room.state,sc=score(s),isdraw=sc[0]===sc[1],winner=sc[0]>sc[1]?0:1;let totals=Array.from({length:5},(_,m)=>{let rs=s.history.filter(h=>h.main===m);return [0,1].map(t=>rs.reduce((sum,h)=>sum+h.teams[t].points,0))});let wins=[0,1].map(t=>s.history.filter(h=>h.winner===t).length);let ties=s.history.filter(h=>h.winner===-1).length;let board=s.selected.map((id,m)=>{let g=CATALOG[id];return '<div class="cardline"><div class="row"><b>'+g.emoji+' '+escape(g.name)+'</b><span class="pill">'+(totals[m][0]===totals[m][1]?'🤝':totals[m][0]>totals[m][1]?'🎄':'🦌')+'</span></div><p class="note">🎄 '+fmt(totals[m][0])+' : '+fmt(totals[m][1])+' 🦌 · '+escape(g.unit)+'</p></div>'}).join('');
 let stats=[0,1].map(t=>[1,2,3].map(p=>{let rr=s.history.filter(h=>h.teams[t].player===p);return {p,used:rr.length,won:rr.filter(h=>h.winner===t).length,draw:rr.filter(h=>h.winner===-1).length}}));
 let playerHtml=stats.map((team,t)=>'<h3>'+(t?'🦌':'🎄')+' '+escape(s.teamNames[t])+'</h3>'+team.map(z=>'<div class="row cardline"><span>'+escape(s.names[t][z.p-1])+'</span><span class="note">'+z.used+' Einsätze · '+z.won+' Siege · '+z.draw+' Remis</span></div>').join('')).join('<hr class="divider">');
 v('<section class="hero"><div class="confetti">🎊 🎄 🎉</div><div class="eyebrow">CHRISTMAS CHAMPION</div><div class="bigicon">🏆</div><h1 style="font-size:clamp(35px,8vw,66px)">'+(isdraw?'UNENTSCHIEDEN!':escape(s.teamNames[winner]).toUpperCase())+'</h1><p>'+(isdraw?'Beide Teams teilen sich den Weihnachtspokal!':(winner?'🦌':'🎄')+' Team '+escape(s.teamNames[winner])+' gewinnt die Christmas Edition!')+'</p><div class="grid force-two"><div class="score">🎄 '+escape(s.teamNames[0])+'<div class="number">'+fmt(sc[0])+'</div></div><div class="score red">🦌 '+escape(s.teamNames[1])+'<div class="number">'+fmt(sc[1])+'</div></div></div><p>Alle 25 Duelle abgeschlossen · '+wins[0]+' 🎄 Einzelsiege · '+ties+' Unentschieden · '+wins[1]+' 🦌 Einzelsiege</p></section><section class="grid space"><div class="panel"><h2>Die fünf Hauptspiele</h2>'+board+'</div><div class="panel"><h2>Spielerstatistik</h2>'+playerHtml+'</div></section><section class="panel space center"><h2>🎅 Frohe Weihnachten!</h2><p>Danke fürs Mitspielen – bis zur nächsten Gameshow!</p><button class="btn secondary" id="home">Zur Startseite</button></section>');$('#home').onclick=()=>{session=null;localStorage.removeItem(STORE);sessionStorage.removeItem(STORE);history.replaceState(null,'',location.pathname);home()};}
async function refresh(force=false){if(!session||busy&&!force||screen!=='game')return;try{let result=await readRoom();let changed=JSON.stringify(result)!==JSON.stringify(room);if(changed||force){room=result;render()}}catch(e){if(force)modalError(e)}}
function render(){base();if(screen==='setup')return renderSetup();if(screen==='join')return joinView();if(screen!=='game'||!room)return home();let s=room.state;if(s.phase==='done'||s.current>=25)return endPage();if(s.phase==='reveal')return revealPage();return gamePage();}
async function init(){base();let p=new URLSearchParams(location.search);let code=p.get('code'),token=p.get('token'),team=p.get('team');if(code&&token){session={code,token,role:'team',team:team==='1'?1:0};saveSession();try{room=await readRoom();screen='game';render()}catch(e){session=null;home();modalError(e)}}else{try{session=JSON.parse(sessionStorage.getItem(STORE)||localStorage.getItem(STORE)||'null');if(session){room=await readRoom();screen='game';render()}else home()}catch(e){session=null;home()}}
 if(bc)bc.onmessage=e=>{if(e.data?.code===session?.code)refresh()};addEventListener('storage',e=>{if(e.key===PREFIX+session?.code)refresh()});ticker=setInterval(()=>refresh(),2200);
}
// TV-Modus
const tvMode = new URLSearchParams(location.search).get('tv') === '1';
const originalRender = render;

render = function() {
  if (!tvMode) {
    originalRender();

    if (session?.role === 'host' && screen === 'game') {
      const button = document.createElement('button');
      button.className = 'btn small secondary';
      button.textContent = '📺 TV-Modus öffnen';
      button.onclick = () => {
        window.open(location.pathname + '?tv=1', 'GameshowTV');
      };
      $('.top')?.appendChild(button);
    }
    return;
  }

  base();
  document.body.classList.add('tv-mode');

  if (!room || session?.role !== 'host') {
    v('<div class="hero"><h2>Bitte zuerst ein Spiel erstellen.</h2></div>');
    return;
  }

  const s = room.state;

  if (s.phase === 'done' || s.current >= 25) {
    endPage();
    $('#home')?.remove();
    return;
  }

  if (s.phase === 'reveal') {
    revealPage();
    $('#next')?.remove();
    document.querySelectorAll('.qr').forEach(el => {
      el.closest('.panel')?.remove();
    });
    document.querySelectorAll('.sources').forEach(el => el.remove());
    return;
  }

  const r = getRound(s);
  const sum = subtotal(s);

  v(header(s) + `
    <section class="category space">
      <div class="eyebrow">
        HAUPTSPIEL ${r.main + 1}/5 · DUELL ${s.current + 1}/25
      </div>
      <div class="bigicon">${r.g.emoji}</div>
      <h2>${escape(r.g.name)}</h2>
      <h2 class="tv-question">${escape(question(r))}</h2>
    </section>

    <section class="grid force-two space">
      ${[0, 1].map(t => `
        <div class="score ${t ? 'red' : ''}">
          ${t ? '🦌' : '🎄'} ${escape(s.teamNames[t])}
          <div class="number">${fmt(sum[t])}</div>
          <p>${escape(r.unit)}</p>
          <div class="tag">
            ${currentSub(t)?.answer
              ? '✓ Antwort eingereicht'
              : '⏳ Team überlegt'}
          </div>
        </div>
      `).join('')}
    </section>

    <div class="center space">
      ${s.phase === 'review'
        ? '🔎 Die Spielleitung prüft das Ergebnis …'
        : '🎄 Wer bietet mehr?'}
    </div>
  `);
};

if (tvMode) {
  sessionStorage.removeItem(STORE);
}

// TV SHOW – Animationen und Sound
const tvRender = render;
let lastShowRound = '';
let tvAudio = null;
let tvSound = false;

function showTone(freq, duration, delay = 0) {
  if (!tvSound || !tvAudio) return;
  const osc = tvAudio.createOscillator();
  const gain = tvAudio.createGain();
  const start = tvAudio.currentTime + delay;

  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(
    0.001, start + duration
  );

  osc.connect(gain);
  gain.connect(tvAudio.destination);
  osc.start(start);
  osc.stop(start + duration);
}

function showConfetti() {
  const colors = [
    '#f6d58c', '#ffffff', '#e85454', '#55c98b'
  ];

  for (let i = 0; i < 100; i++) {
    const piece = document.createElement('div');

    Object.assign(piece.style, {
      position: 'fixed',
      top: '-20px',
      left: Math.random() * 100 + 'vw',
      width: '10px',
      height: '16px',
      background: colors[i % colors.length],
      zIndex: '9999',
      pointerEvents: 'none'
    });

    document.body.appendChild(piece);

    const animation = piece.animate([
      { transform: 'translateY(0) rotate(0deg)' },
      { transform: 'translateY(110vh) rotate(720deg)' }
    ], {
      duration: 2000 + Math.random() * 2500,
      delay: Math.random() * 700
    });

    animation.onfinish = () => piece.remove();
    animation.oncancel = () => piece.remove();
  }
}

function countUp(el, value) {
  const start = performance.now();

  function frame(now) {
    if (!el.isConnected) return;

    const p = Math.min((now - start) / 1800, 1);
    el.textContent = fmt(
      p === 1 ? value : value * (1 - Math.pow(1-p, 3))
    );

    if (p < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function soundButton() {
  const button = document.createElement('button');
  button.className = 'btn small secondary';
  button.textContent = tvSound ? '🔊' : '🔇 Ton aktivieren';

  Object.assign(button.style, {
    position: 'fixed',
    bottom: '12px',
    right: '12px',
    zIndex: '10000',
    opacity: '0.75'
  });

  button.onclick = async () => {
    try {
      if (!tvAudio) {
        tvAudio = new AudioContext();
      }

      await tvAudio.resume();
      tvSound = !tvSound;
      button.textContent = tvSound
        ? '🔊'
        : '🔇 Ton aktivieren';

      if (tvSound) showTone(660, 0.2);
    } catch (e) {
      notify('Ton konnte nicht aktiviert werden.');
    }
  };

  root.appendChild(button);
}

render = function() {
  tvRender();

  if (!tvMode || !room || session?.role !== 'host') {
    return;
  }

  soundButton();

  const s = room.state;

  if (s.phase !== 'reveal') return;

  const h = s.history.find(x => x.index === s.current);
  if (!h) return;

  const key = session.code + ':' + s.current;

  if (lastShowRound === key) return;
  lastShowRound = key;

  const cards = [...document.querySelectorAll('.labelbox')];
  const winner = $('.winner');
  const resultPanel = winner?.closest('.panel');

  if (!resultPanel || cards.length < 2) return;

  const overlay = document.createElement('div');

  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    background: '#082a23',
    color: '#f6d58c',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '9998',
    fontFamily: 'Outfit, sans-serif',
    fontWeight: '900'
  });

  overlay.innerHTML = `
    <div style="font-size:4vw">🥁 DIE AUFLÖSUNG</div>
    <div id="show-countdown" style="font-size:18vw">3</div>
  `;

  root.appendChild(overlay);
  resultPanel.style.visibility = 'hidden';

  cards.forEach(card => {
    card.style.visibility = 'hidden';
  });

  winner.style.visibility = 'hidden';
  const delayedScores = [...resultPanel.querySelectorAll('.score'), ...document.querySelectorAll('#view > .panel:first-child .score')];
  delayedScores.forEach(el => el.style.visibility='hidden');

  for (let i = 0; i < 18; i++) {
    showTone(85 + i * 5, 0.09, i * 0.16);
  }

  setTimeout(() => {
    if (overlay.isConnected) {
      overlay.querySelector('#show-countdown').textContent = '2';
    }
  }, 1000);

  setTimeout(() => {
    if (overlay.isConnected) {
      overlay.querySelector('#show-countdown').textContent = '1';
    }
  }, 2000);

  setTimeout(() => {
    if (!overlay.isConnected) return;

    overlay.remove();
    resultPanel.style.visibility = 'visible';
    cards[0].style.visibility = 'visible';

    const value = cards[0].querySelector('.value');
    if (value) countUp(value, h.teams[0].value);

    showTone(440, 0.3);
  }, 3000);

  setTimeout(() => {
    if (!cards[1].isConnected) return;

    cards[1].style.visibility = 'visible';

    const value = cards[1].querySelector('.value');
    if (value) countUp(value, h.teams[1].value);

    showTone(550, 0.3);
  }, 5000);

  setTimeout(() => {
    if (!winner.isConnected) return;

    winner.style.visibility = 'visible';
    delayedScores.forEach(el => el.style.visibility='visible');

    if (h.winner >= 0) {
      cards[h.winner].style.border = '3px solid #f6d58c';
      cards[h.winner].style.boxShadow = '0 0 35px #f6d58c88';

      showConfetti();

      [523, 659, 784, 1047].forEach((f, i) => {
        showTone(f, 0.5, i * 0.15);
      });
    }
  }, 7500);
};

// TV SHOW – Siegerehrungen
const animatedRender = render;
let lastCeremony = '';

function mainCeremony(s) {
  const r = getRound(s);
  const sums = subtotal(s);
  const sc = score(s);
  const draw = sums[0] === sums[1];
  const win = sums[0] > sums[1] ? 0 : 1;

  v(`
    <section class="hero">
      <div class="eyebrow">
        HAUPTSPIEL ${r.main + 1} VON 5 ABGESCHLOSSEN
      </div>

      <div style="font-size:8vh;margin:12px">
        🎉 🏆 🎉
      </div>

      <h2 style="font-size:3vw;color:var(--gold)">
        ${escape(r.g.name)}
      </h2>

      <h1 style="font-size:clamp(35px,5vw,85px)">
        ${draw
          ? 'UNENTSCHIEDEN!'
          : escape(s.teamNames[win]).toUpperCase()
            + ' GEWINNT!'}
      </h1>

      <div class="grid force-two space">
        ${[0,1].map(t => `
          <div class="score ${t ? 'red' : ''}"
            style="border:3px solid ${
              draw || t === win
                ? '#f6d58c'
                : 'transparent'
            }">

            ${t ? '🦌' : '🎄'}
            ${escape(s.teamNames[t])}

            <div class="number">${fmt(sums[t])}</div>

            <div>${escape(r.unit)}</div>

            <div class="tag space">
              ${draw
                ? '+0,5 Hauptspielpunkte'
                : t === win
                  ? '+1 Hauptspielpunkt'
                  : '0 Hauptspielpunkte'}
            </div>
          </div>
        `).join('')}
      </div>

      <div class="eyebrow space">
        NEUER GESAMTSPIELSTAND
      </div>

      <div style="font-size:6vw;color:var(--gold);
        font-weight:900">
        ${fmt(sc[0])} : ${fmt(sc[1])}
      </div>

      <p>
        Noch ${4-r.main} Hauptspiele ·
        ${25-s.history.length} Duelle
      </p>
    </section>
  `);

  showConfetti();

  [392, 523, 659, 784, 1047].forEach((f,i) => {
    showTone(f, 0.7, i * 0.22);
  });
}

render = function() {
  animatedRender();

  if (!tvMode || !room || session?.role !== 'host') {
    return;
  }

  const s = room.state;
  const key = session.code + ':' + s.current;

  if (s.phase === 'done') {
    if (lastCeremony === key + ':final') return;
    lastCeremony = key + ':final';

    showConfetti();

    [392, 523, 659, 784, 1047, 1319].forEach((f,i) => {
      showTone(f, 0.9, i * 0.25);
    });

    return;
  }

  if (s.phase !== 'reveal') return;
  if (s.current % 5 !== 4) return;

  if (lastCeremony === key) return;
  lastCeremony = key;

  setTimeout(() => {
    if (!room || session?.code + ':' +
        room.state.current !== key) return;

    if (room.state.phase !== 'reveal') return;

    mainCeremony(room.state);
    window.scrollTo(0, 0);
  }, 12000);
};
// TV SHOW – Spielregeln
const rulesRender = render;
const RULES_KEY = 'christmas-game-rules-';

function rulesVisible() {
  return !!session &&
    localStorage.getItem(RULES_KEY + session.code) === '1';
}

function showRulesScreen() {
  document.getElementById('tv-rules')?.remove();

  if (!tvMode || session?.role !== 'host' ||
      !rulesVisible()) return;

  const overlay = document.createElement('div');
  overlay.id = 'tv-rules';

  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '20000',
    background: 'linear-gradient(135deg,#174b3a,#082a23)',
    color: '#ffffff',
    padding: '3vh 5vw',
    overflowY: 'auto',
    fontFamily: 'Outfit, sans-serif'
  });

  const rules = [
    ['👥', 'Zwei Teams',
      'Jeweils drei Spieler treten gegeneinander an.'],

    ['🏆', '25 Duelle',
      'Fünf Hauptspiele mit jeweils fünf Duellen.'],

    ['🔄', 'Jeder spielt',
      'Jeder Spieler muss pro Hauptspiel mindestens einmal antreten.'],

    ['🤫', 'Keine Hilfe',
      'Gemeinsam den Spieler auswählen, aber nicht die Antwort beraten.'],

    ['🧠', 'Wissen statt Zahlen',
      'Nennt einen passenden Begriff. Die KI recherchiert den Zahlenwert.'],

    ['⚡', 'Gleicher Zahlenwert',
      'Das schnellere Team erhält +1 in der jeweiligen Maßeinheit.'],

    ['🎯', 'Zweite Chance',
      'Bei einer falschen Antwort gibt es einen weiteren Versuch. Danach zählt null.'],

    ['🔎', 'Faire Bewertung',
      'Tippfehler und allgemeine Tiernamen sind erlaubt. Nicht belegbare Antworten dürfen ersetzt werden.'],

    ['📊', 'Das Hauptspiel',
      'Alle fünf Werte werden addiert. Die höhere Summe bringt einen Spielpunkt. Bei Gleichstand je einen halben Punkt.'],

    ['🥇', 'Der Gesamtsieg',
      'Das Team mit den meisten Hauptspielpunkten gewinnt.']
  ];

  overlay.innerHTML = `
    <div style="text-align:center">
      <div style="color:#f6d58c;font-size:1.5vw;
        letter-spacing:4px">
        🎄 CHRISTMAS EDITION 🎄
      </div>

      <h1 style="font-size:4vw;color:#f6d58c;
        margin:1vh 0">
        WER BIETET MEHR?
      </h1>

      <h2 style="font-size:2.5vw;margin:1vh 0 3vh">
        DIE SPIELREGELN
      </h2>
    </div>

    <div style="display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:1.5vh 2vw">

      ${rules.map(r => `
        <div style="background:#ffffff0b;
          border:1px solid #ffffff22;
          border-radius:14px;padding:1.4vh 1.5vw">

          <div style="font-size:1.65vw;
            font-weight:800;color:#f6d58c">
            ${r[0]} ${r[1]}
          </div>

          <div style="font-size:1.25vw;
            line-height:1.35;margin-top:5px">
            ${r[2]}
          </div>
        </div>
      `).join('')}

    </div>

    <div style="text-align:center;
      color:#f6d58c;font-size:2vw;
      font-weight:800;margin-top:3vh">
      Möge das bessere Team gewinnen!
    </div>
  `;

  document.body.appendChild(overlay);
}

function rulesButton() {
  if (tvMode || session?.role !== 'host' ||
      screen !== 'game') return;

  const button = document.createElement('button');
  button.className = 'btn small secondary';

  button.textContent = rulesVisible()
    ? '▶ Spielregeln schließen'
    : '📋 Spielregeln anzeigen';

  button.onclick = () => {
    const visible = !rulesVisible();

    localStorage.setItem(
      RULES_KEY + session.code,
      visible ? '1' : '0'
    );

    button.textContent = visible
      ? '▶ Spielregeln schließen'
      : '📋 Spielregeln anzeigen';
  };

  $('.top')?.appendChild(button);
}

render = function() {
  rulesRender();
  rulesButton();
  showRulesScreen();
};

window.addEventListener('storage', e => {
  if (session && e.key === RULES_KEY + session.code) {
    showRulesScreen();
  }
});

// Spielleitung – Neustart und Rechercheanzeige
let judgePassword = '';
const researchKey = () => 'christmas-research-' + session?.code;
function setResearch(active) {
  if (!session) return;
  if (active) localStorage.setItem(researchKey(), String(Date.now()));
  else localStorage.removeItem(researchKey());
}
function researchScreen() {
  document.getElementById('research-overlay')?.remove();
  if (!tvMode || !room || room.state.phase !== 'collect') return;
  const started = Number(localStorage.getItem(researchKey()));
  if (!started || Date.now()-started > 150000) return;
  const el = document.createElement('div');
  el.id = 'research-overlay';
  Object.assign(el.style,{position:'fixed',inset:'0',zIndex:'11000',background:'#082a23',color:'#f6d58c',display:'grid',placeContent:'center',textAlign:'center'});
  el.innerHTML = '<div style="font-size:8vw" id="research-icon">🔎</div><h1 style="font-size:4vw">Die KI recherchiert …</h1><p style="font-size:2vw">Die Spannung steigt!</p>';
  document.body.appendChild(el);
  el.querySelector('#research-icon').animate([{transform:'scale(1)'},{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:1400,iterations:Infinity});
}
async function restartGame(same) {
  if (busy || !room || session?.role !== 'host') return;
  if (!confirm(same ? 'Spiel wirklich bei null neu starten? Beide Teams benötigen neue QR-Codes.' : 'Aktuelles Spiel verlassen und ein neues vorbereiten?')) return;
  const old = session;
  setup = {selected:[...room.state.selected],teamNames:[...room.state.teamNames],names:clone(room.state.names)};
  try {
    busy = true;
    if (same) {
      room = await createRoom(newState());
      screen = 'game';
    } else {
      session = null; room = null;
      localStorage.removeItem(STORE); sessionStorage.removeItem(STORE);
      screen = 'setup';
    }
    entry=''; player='1';
    render(); window.scrollTo(0,0);
  } catch(e) { session=old; saveSession(); modalError(e); }
  finally { busy=false; }
}
const polishRender = render;
let scrollKey = '';
render = function() {
  polishRender();
  if (session?.role === 'host' && !tvMode && screen === 'game' && room) {
    for (const [label,same] of [['🔄 Spiel neu starten',true],['🎮 Neues Spiel',false]]) {
      const b=document.createElement('button'); b.className='btn small secondary'; b.textContent=label;
      b.onclick=()=>restartGame(same); $('.top')?.appendChild(b);
    }
  }
  const key = room && session ? session.code+':'+room.state.current : '';
  if (key !== scrollKey) { scrollKey=key; window.scrollTo(0,0); }
  researchScreen();
};
window.addEventListener('storage', async e => {
  if (!tvMode) return;
  if (e.key === researchKey()) researchScreen();
  if (e.key === STORE) {
    try {
      session = JSON.parse(e.newValue || 'null');
      room = session ? await readRoom() : null;
      screen = session ? 'game' : 'home';
      render();
    } catch(e) { modalError(e); }
  }
});

init();
})();

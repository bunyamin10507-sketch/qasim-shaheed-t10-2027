import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const DEFAULT_TEAMS=["Team A1","Team A2","Team A3","Team A4","Team B1","Team B2","Team B3","Team B4"];
const MATCHES=[
["Day 1","08:00 AM","A1 vs A2","Group A"],["Day 1","09:30 AM","A3 vs A4","Group A"],
["Day 1","11:00 AM","A1 vs A3","Group A"],["Day 1","12:30 PM","A2 vs A4","Group A"],
["Day 1","02:00 PM","A1 vs A4","Group A"],["Day 1","03:30 PM","A2 vs A3","Group A"],
["Day 2","08:00 AM","B1 vs B2","Group B"],["Day 2","09:30 AM","B3 vs B4","Group B"],
["Day 2","11:00 AM","B1 vs B3","Group B"],["Day 2","12:30 PM","B2 vs B4","Group B"],
["Day 2","02:00 PM","B1 vs B4","Group B"],["Day 2","03:30 PM","B2 vs B3","Group B"],
["Day 3","09:00 AM","Group A #1 vs Group B #2","Semi Final 1"],
["Day 3","11:00 AM","Group B #1 vs Group A #2","Semi Final 2"],
["Day 3","03:00 PM","Winner SF1 vs Winner SF2","Grand Final"]];
const $=id=>document.getElementById(id), clone=x=>JSON.parse(JSON.stringify(x));
const initial={teams:DEFAULT_TEAMS.map((name,i)=>({id:String(i+1),name,group:i<4?"A":"B"})),matchIndex:0,innings:1,batting:"a",inningsData:[{runs:0,wickets:0,legal:0,balls:[]},{runs:0,wickets:0,legal:0,balls:[]}],status:"UPCOMING",venue:"Rawalpindi · To be confirmed",updatedAt:null,oversLimit:10,striker:"Batsman 1",nonStriker:"Batsman 2",bowler:"Bowler 1",leagueName:"Qasim Shaheed T10 League 2027",season:"Season 02"};
let state=load(),db=null,auth=null,liveRef=null,role="public",currentUser=null,unsubscribe=null,authReady=false;
function load(){try{return {...clone(initial),...JSON.parse(localStorage.getItem("qs_t10_state")||"{}")}}catch{return clone(initial)}}
function saveLocal(){localStorage.setItem("qs_t10_state",JSON.stringify(state))}
function current(){return state.inningsData[state.innings-1]}
function overs(d){return `${Math.floor(d.legal/6)}.${d.legal%6}`}
function rate(d){return d.legal?(d.runs/(d.legal/6)).toFixed(2):"0.00"}
function teamName(side){return state.teams[side==="a"?0:4]?.name||(side==="a"?"Team A":"Team B")}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function ballChip(x){return `<span class="ball-chip ${x.wicket?"wicket":([4,6].includes(x.total)?"boundary":"")}">${escapeHtml(x.label)}</span>`}
function canScore(){return role==="admin"||role==="scorer"}
function nav(view){if(view==="scorer"&&!canScore()){view="login"}document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===view));document.querySelectorAll(".view").forEach(s=>s.classList.toggle("active",s.id===`view-${view}`))}
function renderAccess(){
  $("scorerTab").hidden=!canScore();$("loginBtn").hidden=canScore();$("logoutBtn").hidden=!currentUser;
  $("roleBadge").textContent=canScore()?role.toUpperCase():"PUBLIC VIEW";
  if(canScore())$("roleBadge").style.color="#f0cf7a";
  if(!canScore()&&$("view-scorer").classList.contains("active"))nav("live");
  $("syncDetails").textContent=db?"Firebase connected. Public read access; authenticated Admin/Scorer write access.":"Local browser storage active. No cloud database connected.";
}
function render(){
 const a=state.inningsData[0],b=state.inningsData[1],d=current();
 $("live-stage").textContent=`MATCH ${String(state.matchIndex+1).padStart(2,"0")} · ${MATCHES[state.matchIndex][3]}`;
 $("live-status").textContent=state.status;$("live-team-a").textContent=teamName("a");$("live-team-b").textContent=teamName("b");
 $("live-badge-a").textContent="A";$("live-badge-b").textContent="B";
 $("live-score-a").textContent=`${a.runs}/${a.wickets}`;$("live-overs-a").textContent=`${overs(a)} overs`;
 $("live-score-b").textContent=b.legal||b.runs||b.wickets?`${b.runs}/${b.wickets}`:"Yet to bat";
 $("live-overs-b").textContent=b.legal||b.runs||b.wickets?`${overs(b)} overs`:"Yet to bat";
 $("live-target").textContent=state.innings===2?`Target: ${a.runs+1}`:"Target: —";
 $("live-runrate").textContent=`Run Rate: ${rate(d)}`;
 $("live-need").textContent=state.innings===2?`Need ${Math.max(0,a.runs+1-b.runs)} runs`:"Required: —";
 $("live-venue").textContent=state.venue;$("updated-at").textContent=state.updatedAt?new Date(state.updatedAt).toLocaleTimeString():"Not started";
 $("desk-score").textContent=`${d.runs}/${d.wickets}`;$("desk-overs").textContent=overs(d);
 $("desk-over-runs").textContent=`${d.balls.slice(-((d.legal%6)||6)).reduce((s,x)=>s+x.total,0)} runs`;$("desk-crr").textContent=rate(d);
 $("recent-balls").innerHTML=d.balls.length?d.balls.slice(-12).reverse().map(ballChip).join(""):'<span class="muted">No deliveries recorded yet.</span>';
 $("deliveryLog").innerHTML=d.balls.length?d.balls.slice().reverse().map((x,i)=>`<div class="log-row"><span>Ball ${d.balls.length-i} · ${escapeHtml(x.label)}</span><strong>+${x.total} run${x.total===1?"":"s"}${x.wicket?" · WICKET":""}</strong></div>`).join(""):'<p class="muted">No deliveries yet.</p>';
 $("matchSelect").value=String(state.matchIndex);$("battingTeam").value=state.batting;$("innings").value=String(state.innings);
 $("striker").value=state.striker;$("nonStriker").value=state.nonStriker;$("bowler").value=state.bowler;
 renderFixtures();renderTeams();renderPoints();renderAccess();
}
function persist(){
 saveLocal();if(db&&liveRef&&canScore())setDoc(liveRef,{state,updatedAt:Date.now(),published:true}).catch(e=>{console.error(e);alert("Cloud save failed. Check your scorer permissions and connection.")});
}
function addBall(code){
 if(!canScore())return alert("Only an approved scorer or admin can update scores.");
 const d=current();if(state.status==="FINISHED")return alert("This match is finished.");
 let total=0,legal=true,wicket=false,label=String(code);
 if(typeof code==="number")total=code;
 else if(code==="WD"||code==="NB"){total=1;legal=false}
 else if(code==="B"||code==="LB")total=1;
 else if(code==="W"){wicket=true;label="W"}
 if(d.wickets>=10)return alert("All wickets have fallen.");
 d.runs+=total;if(legal)d.legal++;if(wicket)d.wickets++;
 d.balls.push({code,total,legal,wicket,label,at:Date.now()});state.status="LIVE";state.updatedAt=Date.now();persist();render();
}
function renderFixtures(){$("fixturesList").innerHTML=MATCHES.map((m,i)=>`${i===0||m[0]!==MATCHES[i-1][0]?`<div class="fixture-day">${m[0].toUpperCase()}</div>`:""}<div class="fixture"><span class="time">${m[1]}</span><strong>${escapeHtml(m[2])}</strong><span class="phase">${m[3]}</span></div>`).join("")}
function renderTeams(){$("teamEditor").innerHTML=state.teams.map((t,i)=>`<label class="team-edit"><b>GROUP ${t.group} · ${t.id}</b><input data-team="${i}" value="${escapeHtml(t.name)}" maxlength="35"></label>`).join("")}
function renderPoints(){for(const g of ["A","B"]){$("points"+g).innerHTML=`<table class="table"><thead><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>Pts</th></tr></thead><tbody>${state.teams.filter(t=>t.group===g).map(t=>`<tr><td>${escapeHtml(t.name)}</td><td>0</td><td>0</td><td>0</td><td>0</td></tr>`).join("")}</tbody></table>`}}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.goto)));
document.querySelectorAll("[data-ball]").forEach(b=>b.addEventListener("click",()=>addBall(b.dataset.ball==="W"||["WD","NB","B","LB"].includes(b.dataset.ball)?b.dataset.ball:Number(b.dataset.ball))));
$("matchSelect").innerHTML=MATCHES.map((m,i)=>`<option value="${i}">Match ${String(i+1).padStart(2,"0")} · ${m[2]}</option>`).join("");
$("matchSelect").addEventListener("change",e=>{if(!canScore())return;state.matchIndex=Number(e.target.value);state.inningsData=[{runs:0,wickets:0,legal:0,balls:[]},{runs:0,wickets:0,legal:0,balls:[]}];state.innings=1;state.status="UPCOMING";persist();render()});
$("battingTeam").addEventListener("change",e=>{if(canScore()){state.batting=e.target.value;persist()}});
$("innings").addEventListener("change",e=>{if(canScore()){state.innings=Number(e.target.value);persist();render()}});
["striker","nonStriker","bowler"].forEach(id=>$(id).addEventListener("change",e=>{if(canScore()){state[id]=e.target.value;persist()}}));
$("undoBtn").addEventListener("click",()=>{if(!canScore())return;const d=current(),x=d.balls.pop();if(!x)return;d.runs-=x.total;if(x.legal)d.legal--;if(x.wicket)d.wickets--;state.updatedAt=Date.now();persist();render()});
$("endInningsBtn").addEventListener("click",()=>{if(!canScore())return;if(state.innings===1){state.innings=2;state.batting=state.batting==="a"?"b":"a";state.status="LIVE";persist();render()}else alert("Second innings is already selected.")});
$("finishMatchBtn").addEventListener("click",()=>{if(!canScore())return;if(confirm("Mark this match as finished?")){state.status="FINISHED";state.updatedAt=Date.now();persist();render()}});
$("clearLogBtn").addEventListener("click",()=>{if(!canScore())return;if(confirm("Clear both innings for this selected demo match?")){state.inningsData=[{runs:0,wickets:0,legal:0,balls:[]},{runs:0,wickets:0,legal:0,balls:[]}];state.innings=1;state.status="UPCOMING";persist();render()}});
$("saveTeamsBtn").addEventListener("click",()=>{if(!canScore())return;document.querySelectorAll("[data-team]").forEach(i=>state.teams[Number(i.dataset.team)].name=i.value.trim()||`Team ${Number(i.dataset.team)+1}`);persist();render();alert("Team names saved.")});
$("saveSettingsBtn").addEventListener("click",()=>{if(!canScore())return;state.leagueName=$("leagueName").value;state.venue=$("venueInput").value;state.oversLimit=Math.max(1,Math.min(20,Number($("oversInput").value)||10));state.season=$("seasonInput").value;persist();render();alert("Settings saved.")});
$("loginBtn").addEventListener("click",()=>nav("login"));$("cancelLoginBtn").addEventListener("click",()=>nav("live"));
$("doLoginBtn").addEventListener("click",async()=>{
 if(!auth){$("loginMessage").textContent="Firebase is not configured. Add your Firebase Web App config first.";return}
 $("loginMessage").textContent="Signing in…";
 try{await signInWithEmailAndPassword(auth,$("loginEmail").value.trim(),$("loginPassword").value)}
 catch(e){$("loginMessage").textContent="Sign-in failed. Check your email/password and Firebase Authentication setup."}
});
$("logoutBtn").addEventListener("click",async()=>{if(auth)await signOut(auth);role="public";currentUser=null;renderAccess();nav("live")});
$("saveSettingsBtn").disabled=true;$("saveTeamsBtn").disabled=true;
async function setupCloud(){
 if(!firebaseConfig||!firebaseConfig.apiKey||firebaseConfig.apiKey.includes("PASTE_"))return;
 try{
  const app=initializeApp(firebaseConfig);db=getFirestore(app);auth=getAuth(app);liveRef=doc(db,"qasimShaheedT10","season2027");
  onSnapshot(liveRef,snap=>{if(snap.exists()){const remote=snap.data();if(remote.published&&remote.state){state={...clone(initial),...remote.state};saveLocal();render()}}});
  onAuthStateChanged(auth,async user=>{
   currentUser=user;role="public";
   if(user){
    try{const {getDoc}=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");const profile=await getDoc(doc(db,"users",user.uid));const assigned=profile.exists()?profile.data().role:"";
     if(["admin","scorer"].includes(assigned))role=assigned;else{await signOut(auth);currentUser=null;$("loginMessage").textContent="This account has no Admin or Scorer role. Ask the tournament administrator to assign access.";}}
    catch(e){console.error(e);role="public"}
   }
   $("connection").textContent="CLOUD SYNC";$("syncDetails").textContent="Cloud connected. Public read access; Admin/Scorer accounts can write.";
   $("saveTeamsBtn").disabled=!canScore();$("saveSettingsBtn").disabled=!canScore();renderAccess();
  });
 }catch(e){console.error(e);$("syncDetails").textContent="Firebase setup error. Review firebase-config.js and deployment settings."}
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();window.deferredInstall=e;$("installBtn").hidden=false});
$("installBtn").addEventListener("click",async()=>{if(window.deferredInstall){window.deferredInstall.prompt();await window.deferredInstall.userChoice;window.deferredInstall=null;$("installBtn").hidden=true}});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(console.warn));
render();setupCloud();

/* GamdomBS rules: the same decisions as tracker.py, for the phone page. Data comes straight from ESPN (NBA) and 365scores (the rest), so the PC can be off. */
const ESPN='https://site.api.espn.com/apis/site/v2/sports/basketball/nba/',S365='https://webws.365scores.com/web/',Q365='appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6';
const erf=x=>{const t=1/(1+.3275911*Math.abs(x)),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);return x<0?-y:y};
const phi=z=>.5*(1+erf(z/Math.SQRT2)),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function inv(p){let a=-6,b=6;for(let i=0;i<50;i++){const c=(a+b)/2;phi(c)<p?a=c:b=c}return(a+b)/2}
function elapsed(g){if(g.state!=='in')return 0;if(g.el!=null)return g.el;const m=(g.clock||'0').match(/(?:(\d+):)?([\d.]+)/),left=m?(+(m[1]||0))+(+m[2])/60:0,q=g.full/4,p=g.period;return!p?0:p<=4?p*q-left:g.full+(p-4)*5-left}
function when(g){if(g.state==='pre')return'עוד לא התחיל';if(g.state==='post')return'נגמר';if(g.name==='STATUS_HALFTIME')return'מחצית';if(g.sport==='soccer')return'דקה '+Math.floor(g.el);if(!g.period)return g.label||'משחקים עכשיו';if(!g.clock)return g.period<=4?'סוף רבע '+g.period:'הארכה';return(g.period<=4?'רבע '+g.period:'הארכה '+(g.period-4))+' · נשארו '+g.clock}
function goals(lh,la,ok){const f=l=>{const o=[Math.exp(-l)];for(let k=1;k<11;k++)o.push(o[k-1]*l/k);return o},H=f(lh),A=f(la);let s=0;for(let i=0;i<11;i++)for(let j=0;j<11;j++)if(ok(i,j))s+=H[i]*A[j];return s}
/* live basketball chances, the same as margin_now and under_now in tracker.py */
function marginNow(m,exp,left,mins){return[m+exp*left-(.09*Math.min(1,mins)+.38*left)*(m-exp*(1-left)),Math.max(.05,Math.sqrt(196*left+4*Math.min(1,mins/.5)))]}
function underNow(v,K,rate,lead,left,mins,sd,shift,part=1){let[mu,s]=marginNow(lead,0,left,mins);const tie=clamp(1.4*(phi((mu+.5)/s)-phi((mu-.5)/s)),0,.5),late=clamp((6-mins)/4,0,1)*Math.min(1,mins/.5),gap=K-v-(rate-.86*part)*left-2.5*part*late/(1+Math.exp((Math.abs(lead)-10.4)/1.5))+shift*sd*left;s=Math.max(.05,Math.sqrt(sd*sd*left+5.3*part*late));return(1-tie)*phi(gap/s)+tie*phi((gap-22*part)/Math.hypot(s,7*part))}
const mood=p=>p>=.6?'good':p<.4?'bad':'even';
/* a total that counts only the first quarter or the first half (judge_part in tracker.py) */
function judgePart(leg,g,r,p0){const n=leg.part==='q1'?1:2,word=n===1?'הרבע הראשון':'המחצית הראשונה',L=leg.line,over=leg.type.endsWith('_over'),full=12*n,el=Math.min(full,elapsed(g)),done=g.done||g.period>n||(g.period===n&&['STATUS_END_PERIOD','STATUS_HALFTIME'].includes(g.name)),ls=g.ls||[[],[]],sum=x=>x.slice(0,n).reduce((a,b)=>a+b,0);
  let v;if(g.period<=n&&!g.done)v=g.hs+g.as;else if(Math.min(ls[0].length,ls[1].length)>=n)v=sum(ls[0])+sum(ls[1]);else return{...r,status:mood(p0),note:'מחכה לתוצאה של '+word,bar:0,chance:p0};
  const bar=clamp(v/L,0,1);if(v>L)return{...r,status:over?'won':'lost',note:`${v} נקודות ב${word.slice(1)}, עבר את הקו`,bar,chance:+over};
  if(done){const s=v===L?'void':over?'lost':'won';return{...r,status:s,note:`${word} נגמר${n===1?'':'ה'} על ${v}`,bar,chance:+(s!=='lost')}}
  const left=(full-el)/full,sd=n===1?8.1:11.5,u=phi((L-v-L*left+sd*inv(over?1-p0:p0)*left)/(sd*Math.sqrt(Math.max(left,.003)))),ch=clamp(over?1-u:u,.01,.99);
  return{...r,status:mood(ch),note:`${v} נקודות, ${over?'חסר עוד '+(Math.floor(L-v)+1):'מותר עוד '+Math.floor(L-v)}${el>=3?' · הקצב: '+Math.round(v/el*full):''}`,bar,chance:ch}}
function judge(leg,g,pl){
  const p0=clamp(leg.p||.875/(leg.odds||1.75),.02,.97);
  if(!g)return{status:'pending',note:'המשחק לא נמצא',when:'',bar:0,chance:p0};
  const r={when:when(g)};
  if(['STATUS_POSTPONED','STATUS_CANCELED','STATUS_CANCELLED'].includes(g.name))return{status:'void',note:'המשחק נדחה או בוטל, לבדוק בווינר',when:'בוטל',bar:0,chance:1};
  if(g.state==='pre')return{...r,status:'pending',note:'',bar:0,chance:p0};
  if(leg.part)return judgePart(leg,g,r,p0);
  const T=leg.type,L=leg.line||0,done=g.done,soccer=g.sport==='soccer',full=g.full,el=elapsed(g),h=g.hs,a=g.as,rest=full+5*Math.max(0,g.period-4)-el,left=soccer||el<full?Math.max(0,full-el)/full:(rest>0?rest:h===a?5:0)/full,over=T.endsWith('_over'),side=leg.team==='home'||leg.team===g.home?1:-1,isP=T.startsWith('player_');
  let unit=soccer?'שערים':'נקודות',n='',s=null,bar=0,ch=.5,v=0;
  if(isP){const[x,played]=pl||[null,false];
    if(x===null||!played)return done?{...r,status:'void',note:'לא שיחק, לבדוק בווינר',bar:0,chance:1}:{...r,status:mood(p0),note:'עוד לא נכנס למשחק',bar:0,chance:p0};
    v=x;unit={points:'נקודות',rebounds:'ריבאונדים',assists:'אסיסטים',threes:'שלשות'}[leg.stat||'points']}
  else if(T.startsWith('team_total_'))v=side===1?h:a;else if(T.startsWith('total_'))v=h+a;
  if(T.endsWith('_under')||over){
    bar=v/L;const exact=isP&&Number.isInteger(L);
    if(over){if(v>L){s='won';n=`${v} ${unit}, עבר את הקו`}else if(done){[s,n]=v===L&&!exact?['void','בדיוק על הקו']:['lost','נגמר על '+v]}else n=`${v} ${unit}, חסר עוד ${Math.floor(L-v)+1}`}
    else if(v>L||(v===L&&exact)){s='lost';n=v>L?`${v} ${unit}, עבר את הקו`:`${v} ${unit}, הגיע ל-${L}`}
    else if(done){[s,n]=v===L?['void','בדיוק על הקו']:['won','נגמר על '+v]}
    else n=`${v} ${unit}, מותר עוד ${exact?Math.ceil(L-v)-1:Math.floor(L-v)}`;
    if(!s){if(!soccer&&el>=full/16)n+=' · הקצב: '+Math.round(v/el*Math.max(full,el));
      if(soccer){const win=over?x=>x>L:x=>x<=L;let lo=.05,hi=8;for(let i=0;i<40;i++){const c=(lo+hi)/2;(goals(c,0,x=>win(x))<p0)===over?lo=c:hi=c}ch=goals((lo+hi)/2*left,0,x=>win(v+x))}
      else{const K=exact&&!over?L-.5:L;if(isP){const sd=(leg.stat||'points')==='points'?8:3,gap=over?v+K*left-K:K-v-K*left;ch=phi((gap+sd*inv(p0)*left)/(sd*Math.sqrt(Math.max(left,.003))))}else{const one=T.startsWith('team_'),u=underNow(v,K,L,h-a,left,left*full,one?12.5:17.1,inv(over?1-p0:p0),one?.5:1);ch=over?1-u:u}}}
  }else if(T==='goals_range'){
    const{lo,hi}=leg;v=h+a;bar=v/Math.max(hi,1);n=v+' שערים';if(v>hi){s='lost';n+=', יותר מדי'}else if(done){s=v>=lo?'won':'lost';n='נגמר על '+v}else{n+=v<lo?', חסר עוד '+(lo-v):', עכשיו בטווח';ch=goals((leg.mean||2.7)*left,0,i=>lo<=v+i&&v+i<=hi)}
  }else if(T==='half_more'){
    const two=leg.half===2,now=h+a,ht=g.ht??null,q=leg.mean||2.7;if(ht===null&&(done||el>45))return{...r,status:mood(p0),note:'מחכה לתוצאת המחצית',bar:0,chance:p0};
    const x=ht===null?now:ht,y=ht===null?0:now-ht,ok=(i,j)=>two?j>i:i>j;n=`מחצית ראשונה ${x} · שנייה ${y}`;bar=+ok(x,y);
    if(done)s=ok(x,y)?'won':'lost';else if(two&&y>x)s='won';else if(!two&&ht!==null&&y>=x)s='lost';
    else{let lo=.1,hi=.9,w;for(let i=0;i<40;i++){w=(lo+hi)/2;(goals(q*(1-w),q*w,ok)<p0)===two?lo=w:hi=w}ch=goals(ht!==null?0:q*(1-w)*Math.max(0,45-el)/45,q*w*(ht===null?1:Math.min(1,Math.max(0,90-el)/45)),(i,j)=>ok(x+i,y+j))}
  }else{
    const m=(h-a)*side,draw=leg.team==='draw',d=m+L;let ok;
    if(T==='spread'){ok=(x,y)=>(x-y)*side+L>0;bar=L<0?clamp(m/Math.abs(L),0,1):+(d>0)}
    else if(T==='winner'){ok=draw?(x,y)=>x===y:(x,y)=>(x-y)*side>0;bar=+ok(h,a)}
    else if(T==='double'){ok=(x,y)=>leg.teams.includes(x>y?'home':y>x?'away':'draw');bar=+ok(h,a)}
    else if(T==='btts'){const yes=leg.yes!==false;ok=(x,y)=>(x>0&&y>0)===yes;bar=+ok(h,a)}else throw Error(T);
    if(T==='btts')n=h&&a?'שתי הקבוצות הבקיעו':!h&&!a?'אף אחת לא הבקיעה עדיין':'רק אחת הבקיעה';
    else if(draw||T==='double')n=h===a?'שוויון':`${h>a?g.home:g.away} מובילה ב-${Math.abs(h-a)}`;
    else{n=m>0?'יתרון '+m:m===0?'שוויון':'פיגור '+-m;if(T==='spread'&&d<0)n+=' · חסר '+Math.ceil(-d)}
    if(done)s=T==='spread'&&d===0?'void':ok(h,a)?'won':'lost';else if(T==='btts'&&h&&a)s=leg.yes!==false?'won':'lost';
    else if(soccer){let w=.5,q=2.7;if(draw){let lo=.3,hi=6;for(let i=0;i<40;i++){q=(lo+hi)/2;goals(q/2,q/2,ok)>p0?lo=q:hi=q}}if((['spread','winner'].includes(T)&&!draw)||(T==='double'&&leg.teams.length===2&&leg.teams.includes('draw'))){const up=T!=='double'?side===1:leg.teams.includes('home');let lo=.03,hi=.97;for(let i=0;i<40;i++){w=(lo+hi)/2;(goals(q*w,q*(1-w),ok)<p0)===up?lo=w:hi=w}}ch=goals(q*w*left,q*(1-w)*left,(i,j)=>ok(h+i,a+j))}
    else{const line=T==='spread'?L:0,[mu,sd]=marginNow(m,14.1*inv(p0)-line,left,left*full);ch=phi((mu+line)/sd)}
  }
  if(!s){ch=clamp(ch,.01,.99);s=mood(ch)}else ch={won:1,void:1,lost:0}[s];
  return{...r,status:s,note:n,bar:clamp(bar,0,1),chance:ch};
}
function combine(st){if(st.includes('lost'))return'lost';if(st.every(s=>s==='won'||s==='void'))return st.every(s=>s==='void')?'void':'won';return st.some(s=>['good','even','bad','won'].includes(s))?'live':'pending'}
const get=async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error(r.status);return r.json()};
async function espnGames(dates){const o={};for(const d of dates)for(const e of(await get(ESPN+`scoreboard?dates=${d}&limit=50`)).events){const c=e.competitions[0],s=e.status,t={};c.competitors.forEach(x=>t[x.homeAway]=x);o[e.id]={home:t.home.team.abbreviation,away:t.away.team.abbreviation,homeColor:t.home.team.color,awayColor:t.away.team.color,homeLogo:t.home.team.logo,awayLogo:t.away.team.logo,hs:+(t.home.score||0),as:+(t.away.score||0),state:s.type.state,done:!!s.type.completed,name:s.type.name,period:s.period||0,clock:s.displayClock||'',sport:'basketball',full:48,ls:['home','away'].map(k=>(t[k].linescores||[]).map(x=>+x.value||0))}}return o}
async function espnPlayer(ev,name,stat){const col={points:'PTS',rebounds:'REB',assists:'AST',threes:'3PT'}[stat];for(const t of(await get(ESPN+'summary?event='+ev)).boxscore?.players||[])for(const g of t.statistics||[]){const i=g.names.indexOf(col),m=g.names.indexOf('MIN');for(const a of g.athletes)if(a.athlete.displayName===name){const s=a.stats||[];return a.didNotPlay||!s.length||['','0','--','0:00'].includes(s[m])?[0,false]:[parseInt(s[i]),true]}}return[null,false]}
function norm365(d){const H=d.homeCompetitor,A=d.awayCompetitor,soccer=d.sportId===1,txt=d.statusText||'';let st={2:'pre',3:'in',4:'post'}[d.statusGroup]||'pre',hs=Math.max(0,H.score||0),as=Math.max(0,A.score||0),name='X',period=0,clock=d.gameTimeDisplay||'',done=st==='post',el=null;
  if(['נדחה','בוטל','הופסק','ננטש'].some(w=>txt.includes(w)))name='STATUS_POSTPONED';else if(/^\s*(ב?מחצית|הפסקה)\s*$/.test(txt))name='STATUS_HALFTIME';let ht=null;
  if(soccer){for(const s of d.stages||[])if(s.id===7&&s.isEnded&&s.homeCompetitorScore>=0)ht=s.homeCompetitorScore+s.awayCompetitorScore;for(const s of d.stages||[])if(s.id===9&&s.isEnded&&s.homeCompetitorScore>=0){hs=s.homeCompetitorScore;as=s.awayCompetitorScore;done=true;st='post'}el=name==='STATUS_HALFTIME'?45:clamp(+d.gameTime||0,0,90)}
  else{const m=txt.match(/רבע (\d)/);period=m?+m[1]:name==='STATUS_HALFTIME'?2:txt.includes('הארכ')?5:0;if(name==='STATUS_HALFTIME')clock='0:00'}
  const lg=x=>`https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit,q_auto:eco,dpr_2,d_Competitors:default1.png/v${x.imageVersion||1}/Competitors/${x.id}`;return{home:H.name,away:A.name,homeLogo:lg(H),awayLogo:lg(A),homeColor:(H.color||'').replace('#',''),awayColor:(A.color||'').replace('#',''),hs,as,state:st,done,name,period,clock,sport:soccer?'soccer':'basketball',ht,full:soccer?90:40,el,label:txt}}
function player365(d,name,stat){const want={points:'נקודות',rebounds:'ריבאונדים',assists:'אסיסטים',threes:'שלשות'}[stat],names={};(d.members||[]).forEach(m=>names[m.id]=m.name);for(const s of['homeCompetitor','awayCompetitor'])for(const m of d[s].lineups?.members||[])if(names[m.id]===name){const v={};(m.stats||[]).forEach(x=>v[x.name]=String(x.value));return['0','00:00','0:00','',undefined].includes(v['דקות'])?[0,false]:[parseInt(v[want]||0),true]}return[null,false]}
async function check(bet){const dates=[...new Set(bet.legs.filter(l=>l.src!=='365').map(l=>l.date))].sort(),G=await espnGames(dates),R={};
  const legs=await Promise.all(bet.legs.map(async l=>{const isP=l.type.startsWith('player_'),stat=l.stat||'points';let g,pl=null;
    if(l.src==='365'){const d=(await(R[l.event]??=get(S365+`game/?${Q365}&gameId=${l.event}`))).game;g=norm365(d);if(isP&&g.state!=='pre')pl=player365(d,l.player,stat)}
    else{g=G[l.event];if(isP&&g&&g.state!=='pre')pl=await espnPlayer(l.event,l.player,stat)}
    if(g)g={...g,showHome:l.homeShort||g.home,showAway:l.awayShort||g.away};return{...l,g,...judge(l,g,pl)}}));
  return{legs,combo:combine(legs.map(l=>l.status)),chance:legs.reduce((a,l)=>a*l.chance,1)}}
if(typeof module!=='undefined')module.exports={judge,combine,check,elapsed,norm365,player365};

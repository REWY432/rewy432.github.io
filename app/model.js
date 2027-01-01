'use strict';
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog');
const icon=(name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const esc=v=>String(v??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n.toLocaleString('ru-RU')+' ₽';
const pad=n=>String(n).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const date=s=>new Date(s+'T12:00:00');
function add(s,n){const d=date(s);d.setDate(d.getDate()+n);return iso(d)}
const delta=(a,b)=>Math.round((date(b)-date(a))/86400000);
// The booking calendar follows the spreadsheet's time zone, even while travelling.
const moscowDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'});
const currentDay=()=>moscowDay.format(new Date());
let today=currentDay(), shift=n=>add(today,n);
const longDate=(s,opts={day:'numeric',month:'long'})=>date(s).toLocaleDateString('ru-RU',opts).replace(/ г\.$/,'');
const cap=s=>s[0].toUpperCase()+s.slice(1);
const month=s=>s.slice(0,7)+'-01';
function changeMonth(s,n){const d=date(month(s));d.setMonth(d.getMonth()+n);return iso(d)}
const monday=s=>add(s,-((date(s).getDay()+6)%7));
const short=s=>longDate(s,{day:'numeric',month:'short'}).replace('.','');
const range=v=>(v.start===v.end?short(v.start):(month(v.start)===month(v.end)?+v.start.slice(8):short(v.start))+' – '+short(v.end));
function num(n,a,b,c){return n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c)}
const days=n=>num(n,'день','дня','дней'), dogs=n=>num(n,'собака','собаки','собак');

const sizes=['Малая','Средняя','Большая'];
const labels={active:'На передержке',booked:'Подтверждённая бронь',tentative:'Предварительная бронь',wait:'Лист ожидания',done:'Завершён'};
const methods=['Перевод','Наличные','Карта','Другое'];
const storageKey='boarding.pages.v4';
const sum=(items,fn=x=>x.amount)=>items.reduce((acc,x)=>acc+fn(x),0);
const term=v=>delta(v.start,v.end)+1;
const extra=v=>sum(v.expenses)+(v.legacyAdjustment||0);
function lodging(v,start=v.start,end=v.end,beforeDiscounts=false){
 const t=v.tariff;
 if(!t)return (1+delta(start,end))*v.price;
 const long=!beforeDiscounts&&term(v)>=t.after?t.long:0;
 let cost=0;
 for(let d=date(start),last=date(end);d<=last;d.setDate(d.getDate()+1)){
  const day=iso(d),md=day.slice(5);
  const special=t.special.find(r=>statusOn(r,day));
  const holiday=t.holiday&&(md==='12-31'||md<='01-08');
  const percent=special?special.percent:holiday?t.holiday:d.getDay()%6===0?t.weekend:0;
  const family=!beforeDiscounts&&t.family&&t.shared.some(r=>statusOn(r,day))?t.family:0;
  cost+=Math.round(v.price*(100+percent)*(100-long)*(100-family)/1000000)
 }
 return cost
}
const discount=v=>Math.min(lodging(v),v.discount||0);
const net=v=>Math.max(0,lodging(v)-(v.discount||0));
const total=v=>v.status==='cancelled'?0:net(v)+extra(v);
function reschedule(v,end){
 const next={...v,end};
 next.discount=v.discountPercent?Math.round(lodging(next)*v.discountPercent/100):discount(next);
 return next
}
const paid=v=>sum(v.payments);
const balance=v=>total(v)-paid(v);
const holds=v=>['active','booked','done'].includes(v.status);
const statusOn=(v,s)=>v.start<=s&&v.end>=s;
// Derive the display state without rewriting bookings, payments or sync revisions.
function visitStatus(v){
 if(v.status!=='booked'&&v.status!=='active')return v.status;
 return v.start>today?'booked':'active'
}
const needsCheckout=v=>visitStatus(v)==='active'&&v.end<today;
function visitTab(v){
 const state=visitStatus(v);
 if(needsCheckout(v))return 'overdue';
 return state==='wait'||state==='tentative'?'booked':state
}
const byId=id=>visits.find(v=>v.id==id);
const pet=id=>db.pets.find(p=>p.id==id);
const group=id=>visits.filter(v=>v.petId==id);
function trackRate(p,from,to){
 if(from!==to)p.rateChange={day:today,from,to}
}
function petStats(p,items=group(p.id)){
 const closed=items.filter(v=>v.status==='done'&&v.end<=today).sort((a,b)=>b.start.localeCompare(a.start));
 const count=closed.length,stayDays=sum(closed,term),income=sum(closed,net);
 const savings=sum(closed,v=>lodging(v,v.start,v.end,true))-income;
 const reimbursed=sum(closed,extra);
 // Prior versions kept the price of each visit, but no timestamp for rate edits.
 let change=p.rateChange;
 for(let i=1;i<count;i++){
  const current=closed[i-1],prior=closed[i];
  if(current.price===prior.price)continue;
  if(!change||current.start>change.day)change={day:current.start,from:prior.price,to:current.price,inferred:true};
  break
 }
 return {count,stayDays,income,reimbursed,savings,change,average:stayDays?Math.round(income/stayDays):null,
  unchecked:closed.filter(v=>v.unverified).length,received:sum(items,paid)}
}
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(date(s))===s;
const full=s=>longDate(s,{day:'numeric',month:'short',year:'numeric'});
const diff=(a,b)=>a>b?a:b;
const limitOn=day=>(db.limits||[]).find(r=>statusOn(r,day));
const capacityOn=day=>Math.min(db.capacity,limitOn(day)?.count??db.capacity);
function spaceLevel(n,capacity){
 return !capacity?'closed':n>=capacity?'full':n>=capacity*.7?'tight':'open'
}
function occupancy(day,skip){
 return visits.filter(v=>v.id!=skip&&holds(v)&&statusOn(v,day)).length
}
function availability(start,end,skip,petId){
 const overlapping=visits.filter(v=>v.id!=skip&&holds(v)&&v.start<=end&&v.end>=start);
 const counts=new Map([[start,0]]);
 for(const v of overlapping){
  const first=diff(start,v.start),after=add(v.end,1);
  counts.set(first,(counts.get(first)||0)+1);
  if(after<=end)counts.set(after,(counts.get(after)||0)-1)
 }
 for(const r of db.limits||[]){
  for(const d of [r.start,add(r.end,1)])if(d>=start&&d<=end&&!counts.has(d))counts.set(d,0)
 }
 const existing=skip!=null?byId(skip):null;
 if(existing&&holds(existing)){
  const after=add(existing.end,1);
  if(after>=start&&after<=end&&!counts.has(after))counts.set(after,0)
 }
 let n=0,free=db.capacity,blocked='';
 for(const day of [...counts.keys()].sort()){
  n+=counts.get(day);
  const remaining=capacityOn(day)-n;
  free=Math.min(free,remaining);
  if(remaining<=0&&!blocked&&!(existing&&holds(existing)&&statusOn(existing,day)))blocked=day
 }
 return {free,blocked,duplicate:overlapping.some(v=>v.petId===petId)}
}
function warning(v){
 if(!holds(v))return '';
 const {blocked,duplicate}=availability(v.start,v.end,v.id,v.petId);
 if(duplicate)return 'На эти даты у питомца уже есть визит.';
 return blocked?'Нет мест '+full(blocked)+'. Измените даты или выберите лист ожидания.':''
}
const blank=()=>({version:2,prices:[1500,2000,3000],capacity:7,goal:0,visits:[],pets:[],costs:[]});
const integer=(n,max=1e10)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function validate(x){
 const ok=b=>{if(!b)throw Error('Файл повреждён или имеет другой формат')};
 const ids=arr=>{ok(Array.isArray(arr));const set=new Set();for(const t of arr){
  ok(['number','string'].includes(typeof t.id)&&/^[a-zA-Z0-9-]{1,80}$/.test(t.id)&&!set.has(String(t.id)));set.add(String(t.id))
 }return set};
 const str=s=>typeof s==='string'&&s.length<=5000;
 ok(x.version===2&&integer(x.capacity,999)&&x.capacity>0&&integer(x.goal)&&Array.isArray(x.prices)&&x.prices.length===3&&x.prices.every(n=>integer(n,9999999)&&n>0));
 const span=r=>validDate(r.start)&&validDate(r.end)&&r.start<=r.end;
 const checkRates=t=>t&&integer(t.holiday,500)&&integer(t.weekend,500)&&integer(t.after,9999)&&t.after>0&&integer(t.long,100)&&integer(t.family,100)&&Array.isArray(t.special)&&t.special.every(r=>span(r)&&integer(r.percent,500));
 if(x.limits){ids(x.limits);ok(x.limits.every(r=>span(r)&&integer(r.count,999)&&str(r.note)))}
 if(x.tariff)ok(checkRates(x.tariff));
 const pets=ids(x.pets);ids(x.visits);ids(x.costs);
 for(const p of x.pets){
  if(p.rateChange)ok(validDate(p.rateChange.day)&&integer(p.rateChange.from,9999999)&&integer(p.rateChange.to,9999999));
  ok(str(p.name)&&p.name.trim()&&str(p.breed)&&p.breed.trim()&&integer(p.size,2)&&integer(p.rate??0,9999999)&&integer(p.loyalty??0,100));
  for(const field of ['food','walk','care','owner','phone','age','telegram'])ok(str(p[field]??''))
 }
 for(const v of x.visits){
  ok(typeof v.petId==='string'&&pets.has(v.petId)&&(Object.hasOwn(labels,v.status)||v.status==='cancelled')&&typeof v.status==='string'&&validDate(v.start)&&validDate(v.end)&&v.start<=v.end&&integer(v.price,9999999)&&v.price>=0&&integer(v.discount)&&Number.isSafeInteger(v.legacyAdjustment??0)&&integer(v.discountPercent??0,100)&&str(v.note??''));
  if(v.tariff)ok(checkRates(v.tariff)&&Array.isArray(v.tariff.shared)&&v.tariff.shared.every(span));
  if(v.status==='cancelled')ok(validDate(v.cancelled?.day)&&str(v.cancelled?.reason)&&integer(v.cancelled?.original,Number.MAX_SAFE_INTEGER));
  ok(Array.isArray(v.expenses)&&Array.isArray(v.payments));
  for(const p of v.payments)ok(validDate(p.day)&&Number.isSafeInteger(p.amount)&&Math.abs(p.amount)<=1e10&&methods.includes(p.method)&&str(p.kind));
  for(const e of v.expenses)ok(integer(e.amount)&&str(e.title)&&validDate(e.day))
 }
 for(const c of x.costs)ok(integer(c.amount)&&str(c.title)&&validDate(c.day)&&(!c.petId||pets.has(c.petId)));
 return x
}
let db,visits,prices,saved='',storeError='',invalidSource=null;
function bind(){
 visits=db.visits;prices=db.prices;
 for(const v of visits){const p=pet(v.petId);v.name=p.name;v.breed=p.breed;v.size=p.size}
}
const readLocal=k=>{try{return localStorage.getItem(k)}catch{return null}};
function persistLocal(k,value){try{localStorage.setItem(k,value);return true}catch{return false}}
function restoreState(){
 try{
  const cur=readLocal(storageKey);
  db=validate(cur?JSON.parse(cur):blank());
  bind();saved=JSON.stringify(db);
  if(!cur&&!persistLocal(storageKey,saved))storeError='Браузер блокирует сохранение. Сделайте копию перед выходом.'
 }catch{
  invalidSource=readLocal(storageKey);storeError='Не удалось открыть данные. Изменения заблокированы до восстановления копии.';
  db=blank();bind();saved=JSON.stringify(db)
 }
}
restoreState();
function save(reason='Изменение данных',replaceInvalid=false){
 try{
  if(!replaceInvalid&&invalidSource!==null)throw Error('Для продолжения восстановите копию через настройки.');
  if(readLocal(storageKey)!==saved&&readLocal(storageKey)!==null&&!(replaceInvalid&&invalidSource===readLocal(storageKey)))throw Error('В другой вкладке есть изменения. Обновите страницу перед повтором.');
  validate(db);bind();
  const next=JSON.stringify(db);
  if(!persistLocal(storageKey,next))throw Error('Недостаточно места. Изменение не сохранено.');
  snapshot(saved,reason);invalidSource=null;saved=next;storeError='';
  try{queueSync()}catch{storeError='Локально сохранено. Проверьте настройки синхронизации.'}
  return true
 }catch(e){
  db=JSON.parse(saved);bind();storeError=e.message;dialog.close();render();return false
 }
}
let page='home',filter='active',sort='default',selected=today,mode='month',period=1,search='',timer;


const ownerKey=p=>p.phone?.replace(/\D/g,'')||p.telegram?.toLowerCase().replace(/^@/,'')||p.id;
const inPeriod=(s,a,b)=>s>=a&&s<=b;
const completed=(a,b)=>visits.filter(v=>v.status==='done'&&inPeriod(v.end,a,b));
const owing=()=>visits.filter(v=>v.status==='done'&&!v.unverified&&balance(v)>0);
function transactions(from,to){
 const entries=[];
 for(const v of visits){
  for(const p of v.payments)if(inPeriod(p.day,from,to))entries.push({...p,name:v.name,visit:v.id});
  for(const e of v.expenses)if(inPeriod(e.day,from,to))entries.push({...e,amount:-e.amount,name:v.name,kind:'К возмещению · '+e.title,visit:v.id})
 }
 for(const c of db.costs)if(inPeriod(c.day,from,to))entries.push({...c,amount:-c.amount,name:pet(c.petId)?.name||'',kind:'Свой расход · '+c.title});
 return entries.sort((a,b)=>b.day.localeCompare(a.day))
}
function summary(from,to){
 const rows=transactions(from,to),closed=completed(from,to);
 const received=sum(rows.filter(x=>x.method)),cost=-sum(rows.filter(x=>!x.method));
 let occupied=0;
 for(const v of visits.filter(holds)){
  if(v.start<=to&&v.end>=from)occupied+=1+delta(diff(v.start,from),v.end<to?v.end:to)
 }
 const activePets=new Set(closed.map(v=>v.petId));
 const owners=new Map();
 for(const v of closed){
  const p=pet(v.petId),k=ownerKey(p);
  if(!owners.has(k))owners.set(k,{owner:p.owner||p.name,items:[],amount:0,regular:false});
  const owner=owners.get(k);
  owner.items.push(v);
  owner.amount+=net(v);
  if(visits.some(o=>o!==v&&o.status==='done'&&o.end<=to&&ownerKey(pet(o.petId))===k))owner.regular=true
 }
 for(const owner of owners.values()){
  const keys=new Set(owner.items.map(v=>v.petId));
  owner.amount-=sum(db.costs.filter(c=>keys.has(c.petId)&&inPeriod(c.day,from,to)));
  if(owner.items.length>1)owner.regular=true
 }
 const clients=[...owners.values()].sort((a,b)=>b.amount-a.amount);
 return {from,to,rows,closed,received,cost,profit:received-cost,clients,regular:clients.filter(o=>o.regular).length,
  avg:closed.length?+(sum(closed,term)/closed.length).toFixed(1):0,check:Math.round(sum(closed,total)/(closed.length||1)),
  dogs:activePets.size,load:Math.round(100*occupied/((1+delta(from,to))*db.capacity))}
}
function forecast(s){
 const end=add(changeMonth(s,1),-1);
 return Math.round(sum(visits.filter(v=>['active','booked'].includes(v.status)&&v.start<=end&&v.end>=s),
  v=>net(v)/term(v)*(1+delta(diff(v.start,s),v.end<end?v.end:end))))
}
const selectedSummary=()=>summary(changeMonth(today,1-period),today);
function dailyLedger(s){
 modal('Движение денег',`<p>${full(s.from)} — ${full(s.to)}</p>${line('Получено после возвратов',money(s.received))}${line('Расходы',money(s.cost))}${line('Прибыль',money(s.profit),'sum')}${s.rows.map(r=>`<button class="option" data-a="${r.visit?'visit:'+r.visit:'cost:'+r.id}"><span>${esc(r.name)} ${esc(r.kind)}<br><small>${full(r.day)} ${esc(r.method)}</small></span><b class="${r.amount<0?'orange':'green'}">${money(r.amount)}</b></button>`).join('')||empty('Нет операций')}`)
}
function costView(c){
 modal(c?'Изменить расход':'Свой расход',`<form id="costForm" data-id="${c?.id||''}">
 ${field('title','На что потратили',c?.title,required)}
 ${pair(amountField('amount','Сумма, ₽',c?.amount,1,1e10),dateField('day','Дата',c?.day||today,'max="'+today+'"'))}
 ${select('petId','Отнести к питомцу',[['','Общий расход'],...petOptions()],c?.petId)}
 <p class="note">Уменьшает прибыль. В счёт хозяину не входит.</p>${submit('Сохранить расход')}</form>${c?action('removeCost:'+c.id,'Удалить расход','danger'):''}`)
}
function finance(){
 const s=selectedSummary(),start=month(today),now=summary(start,today);
 const prev=summary(changeMonth(today,-1),add(start,-1));
 const chart=Array.from({length:6},(_,i)=>{const a=changeMonth(today,i-5);return [a,summary(a,add(changeMonth(a,1),-1)).received]});
 const max=Math.max(1,...chart.map(p=>Math.abs(p[1]))),gap=now.received-prev.received;
 const season=[0,0,0,0];
 for(const row of transactions(changeMonth(today,-11),today))if(row.method)season[Math.floor((date(row.day).getMonth()+1)%12/3)]+=row.amount;
 const goal=db.goal?Math.round(now.received*100/db.goal):0;
 return `<div class="heading"><h1>Финансы</h1>${action('report','Отчёт','link','Download')}</div>
 ${tabs('period',[[1,'Месяц'],[3,'3 мес.'],[6,'6 мес.'],[12,'Год']],period)}
 <section class="balance"><small>Прибыль с ${full(s.from)}</small><h2>${money(s.profit)}</h2>
 <div class="split"><span>Получено<b>${money(s.received)}</b></span><span>Расходы<b>${money(s.cost)}</b></span><span>Загрузка<b>${s.load}%</b></span></div></section>
 <div class="quick">${action('ledger','Операции','link','History')}${action('cost','Свой расход','link','Plus')}</div>
 <div class="board">${action('debts',`<span>Долги по завершённым визитам</span><b class="orange">${money(sum(owing(),balance))}</b>${icon('ChevronRight',16)}`,'option')}
 ${line('К оплате за текущие визиты',money(sum(visits.filter(v=>v.status==='active'),v=>Math.max(0,balance(v)))))}
 ${line('К возврату по всем визитам',money(sum(visits,v=>Math.max(0,-balance(v)))))}</div>
 ${visits.some(v=>v.unverified)?action('unverified','Оплата не сверена · '+visits.filter(v=>v.unverified).length):''}
 <h2>Цель на месяц</h2><div class="board">${line(cap(longDate(today,{month:'long'})),money(now.received))}
 ${db.goal?`<progress value="${Math.max(goal,0)}" max="100"></progress>${line(goal+'% от цели',money(db.goal))}`:''}
 ${action('goal',db.goal?'Изменить цель':'Задать цель','link','Pencil')}</div>
 <h2>Поступления, тыс. ₽</h2><div class="board chart">${chart.map(([a,n])=>`<button data-a="revenue" data-id="${a}" title="${money(n)}"><small>${(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})}</small><i style="height:${Math.max(3,105*Math.abs(n)/max)}px;${n<0?'background:#db835e':''}"></i>${longDate(a,{month:'short'}).replace('.','')}</button>`).join('')}</div>
 <p class="hint">За этот месяц на сегодня ${gap<0?'на '+money(-gap)+' меньше':gap>0?'на '+money(gap)+' больше':'столько же'}, чем за весь прошлый месяц.</p>
 <h2>Прогноз по визитам</h2><div class="board">${[0,1,2,3].map(i=>{const a=changeMonth(today,i);return line(cap(longDate(a,{month:'long'})),money(forecast(a)))}).join('')}<p class="hint">Проживание по активным визитам и подтверждённым броням с учётом скидок, по дням.</p></div>
 <h2>Завершённые визиты</h2><div class="board">${line('Количество',s.closed.length)}${line('Питомцы',s.dogs)}${line('Средний чек',money(s.check))}${line('Средняя длительность',s.avg.toLocaleString('ru')+' дн.')}${line('Постоянные клиенты',s.regular)}</div>
 <h2>Прибыль по клиентам</h2><div class="board">${s.clients.slice(0,8).map((c,i)=>action('client:'+i,`<span>${esc(c.owner)} · ${c.items.length}</span><b>${money(c.amount)}</b>`,'option')).join('')||empty('За этот период визитов нет')}<p class="hint">Стоимость проживания после скидок за вычетом личных расходов на питомца. Общие расходы не распределяются.</p></div>
 <h2>Сезоны за 12 месяцев</h2><div class="board">${season.map((n,i)=>line(['Зима','Весна','Лето','Осень'][i],money(n))).join('')}</div>
 <p class="note">Прибыль считается по движению денег. Из платежей вычитаются возвраты, свои расходы и покупки для хозяев. Загрузка учитывает занятые дни с начала периода до сегодня. Долги показаны за всё время.</p>`
}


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
 // Completed visits are recognised on checkout. Payments are a separate cash ledger.
 const received=sum(rows.filter(x=>x.method)),cashCost=-sum(rows.filter(x=>!x.method))||0;
 const ownCost=sum(db.costs.filter(c=>inPeriod(c.day,from,to)));
 const revenue=sum(closed,total),reimbursed=sum(closed,extra),cost=ownCost+reimbursed;
 const unchecked=closed.filter(v=>v.unverified).length;
 const incomplete=unchecked>0||rows.some(r=>r.visit&&byId(r.visit)?.unverified);
 let occupied=0,places=0;
 for(let day=from;day<=to;day=add(day,1))places+=capacityOn(day);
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
 return {from,to,rows,closed,received,cashCost,incomplete,unchecked,revenue,reimbursed,ownCost,cost,profit:revenue-cost,clients,regular:clients.filter(o=>o.regular).length,
  avg:closed.length?+(sum(closed,term)/closed.length).toFixed(1):0,check:Math.round(sum(closed,total)/(closed.length||1)),
  dogs:activePets.size,load:places?Math.round(100*occupied/places):0}
}
function forecast(s){
 const end=add(changeMonth(s,1),-1);
 return Math.round(sum(visits.filter(v=>['active','booked'].includes(v.status)&&v.start<=end&&v.end>=s),
  v=>lodging(v,diff(v.start,s),v.end<end?v.end:end)*net(v)/(lodging(v)||1)))
}
function monthEstimate(){
 const first=month(today),last=add(changeMonth(today,1),-1);
 const items=visits.filter(v=>holds(v)&&inPeriod(v.end,first,last));
 const amounts=state=>sum(items.filter(v=>visitTab(v)===state),total);
 const done=amounts('done'),active=amounts('active'),booked=amounts('booked'),overdue=amounts('overdue');
 return {done,active,booked,overdue,estimate:done+active+booked+overdue}
}
function estimateCard(current){
 const x=monthEstimate();
 return `<h2>Прогноз до конца месяца</h2><section class="board estimate">
 ${line('Завершённые визиты',money(x.done))}
 ${line('Текущие визиты',money(x.active))}
 ${line('Подтверждённые брони',money(x.booked))}
 ${x.overdue?line('Выезд не подтверждён',money(x.overdue),'orange'):''}
 ${line('Ожидаемый доход',money(x.estimate),'sum')}
 ${action('monthLedger','<span>Поступило за месяц</span><b>'+money(current.received)+'</b>'+icon('ChevronRight',16),'option')}
 <p class="hint">Полный счёт относится к месяцу выезда. Поступления за вычетом возвратов показаны отдельно по датам платежей.${current.incomplete?' По части визитов оплата не сверена.':''}</p></section>`
}
const selectedSummary=()=>summary(changeMonth(today,1-period),today);
function expectedPayments(from,to){
 return visits.filter(v=>holds(v)&&!v.unverified&&v.end>=today&&inPeriod(v.end,from,to)&&balance(v)>0)
}
function incomingSummary(){
 const amount=sum(expectedPayments(today,shift(6)),balance);
 return action('incoming',icon('CalendarDays',22)+'<span>Ожидаемые поступления<small>За 7 дней с сегодняшнего дня</small></span><b>'+money(amount)+'</b>'+icon('ChevronRight',16),'incoming-summary')
}
function incomingCalendar(start=today,mode='week'){
 const weekly=mode==='week';
 const first=weekly?start:month(start),last=weekly?add(first,6):add(changeMonth(first,1),-1);
 const items=expectedPayments(first,last),byDay=new Map();
 for(const v of items){
  if(!byDay.has(v.end))byDay.set(v.end,[]);
  byDay.get(v.end).push(v)
 }
 const prev=weekly?add(first,-7):changeMonth(first,-1);
 const next=weekly?add(first,7):changeMonth(first,1);
 const title=weekly?range({start:first,end:last})+' '+last.slice(0,4):cap(longDate(first,{month:'long',year:'numeric'}));
 const row=d=>{
  const group=byDay.get(d)||[];
  const label=d===today?'Сегодня':d===shift(1)?'Завтра':cap(longDate(d,{weekday:'long'}));
  const summary=`<span><b>${label}</b><small>${short(d)}</small></span><b>${money(sum(group,balance))}</b>`;
  if(!group.length)return '<div class="incoming-day quiet">'+summary+'</div>';
  return `<details><summary class="incoming-day">${summary}${icon('ChevronDown',17)}</summary>
   ${group.map(v=>action('payments:'+v.id,avatar(v)+'<span>'+esc(v.name)+'<small>'+esc(v.breed)+'</small></span><b>'+money(balance(v))+'</b>'+icon('ChevronRight',16),'option')).join('')}</details>`
 };
 const dates=weekly?Array.from({length:7},(_,i)=>add(first,i)):[...byDay.keys()].sort();
 modal('Поступления',`<div class="incoming">
 ${tabs('incomingMode',[['week','7 дней'],['month','Месяц']],mode)}
 <div class="month-nav">${first>today?btn('incoming:'+prev+':'+mode,'ChevronLeft','Назад'):'<span class="icon"></span>'}
 <b>${title}</b>${btn('incoming:'+next+':'+mode,'ChevronRight','Вперёд')}</div>
 <div class="preview">${line('Осталось получить',money(sum(items,balance)))}</div>
 <p class="hint">По датам выезда, с учётом платежей. Нажмите на день с суммой, чтобы увидеть визиты.</p>
 ${dates.map(row).join('')||empty('Нет ожидаемых оплат')}
 ${first>today?action('incoming','Вернуться к текущей неделе'):''}
 <p class="hint">Без отмен, предварительных заявок и визитов с несверенной оплатой. Просроченные долги показаны отдельно.</p></div>`)
}
function dailyLedger(s){
 modal('Движение денег',`<p>${full(s.from)} — ${full(s.to)}</p>${s.incomplete?'<p class="note">В старой таблице есть визиты без сведений об оплате. Здесь показаны только записанные операции. Доход по визитам виден в сводке.</p>':''}${line('Получено после возвратов',money(s.received))}${line('Потрачено',money(s.cashCost))}${s.incomplete?'':line('Движение денег за период',money(s.received-s.cashCost),'sum')}${s.rows.map(r=>`<button class="option" data-a="${r.visit?'visit:'+r.visit:'cost:'+r.id}"><span>${esc(r.name)} ${esc(r.kind)}<br><small>${full(r.day)} ${esc(r.method)}</small></span><b class="${r.amount<0?'orange':'green'}">${money(r.amount)}</b></button>`).join('')||empty('Нет операций')}`)
}
function revenueDetails(s){
 modal('Доход по визитам',`<p>${full(s.from)} — ${full(s.to)}</p>
 ${line('Начислено',money(s.revenue))}${line('Покупки для хозяев',money(s.reimbursed))}${line('Свои расходы',money(s.ownCost))}
 ${line('Прибыль',money(s.profit),'sum')}${list(s.closed,'Нет завершённых визитов')}`)
}
function costView(c){
 modal(c?'Изменить расход':'Свой расход',`<form id="costForm" data-id="${c?.id||''}">
 ${field('title','На что потратили',c?.title,required)}
 ${pair(amountField('amount','Сумма, ₽',c?.amount,1,1e10),dateField('day','Дата',c?.day||today,'max="'+today+'"'))}
 ${select('petId','Отнести к питомцу',[['','Общий расход'],...petOptions()],c?.petId)}
 <p class="note">Уменьшает прибыль. В счёт хозяину не входит.</p>${submit('Сохранить расход')}</form>${c?action('removeCost:'+c.id,'Удалить расход','danger'):''}`)
}
const cancelledDuring=s=>visits.filter(v=>v.status==='cancelled'&&inPeriod(v.cancelled.day,s.from,s.to));
function finance(){
 const s=selectedSummary(),start=month(today),now=summary(start,today);
 const prev=summary(changeMonth(today,-1),add(start,-1));
 const chart=Array.from({length:6},(_,i)=>{const a=changeMonth(today,i-5);return [a,sum(completed(a,i===5?today:add(changeMonth(a,1),-1)),total)]});
 const max=Math.max(1,...chart.map(p=>Math.abs(p[1]))),gap=now.revenue-prev.revenue;
 const season=[0,0,0,0];
 for(const v of completed(changeMonth(today,-11),today))season[Math.floor((date(v.end).getMonth()+1)%12/3)]+=total(v);
 const goal=db.goal?Math.round(now.revenue*100/db.goal):0;
 return `<div class="heading"><h1>Финансы</h1>${action('report','Отчёт','link','Download')}</div>
 ${tabs('period',[[1,'Месяц'],[3,'3 мес.'],[6,'6 мес.'],[12,'Год']],period)}
 <section class="balance"><small>Доход по завершённым визитам с ${full(s.from)}</small><h2>${money(s.revenue)}</h2>
 <div class="split"><span>Прибыль<b>${money(s.profit)}</b></span><span>Расходы<b>${money(s.cost)}</b></span><span>Загрузка<b>${s.load}%</b></span></div></section>
 <div class="board">${action('breakdown','Расчёт дохода и прибыли '+icon('ChevronRight',16),'option')}
 ${s.unchecked?`<p class="hint">За период не сверена оплата по ${s.unchecked} из ${s.closed.length} визитов. Начисления учтены в доходе.</p>`:''}</div>
 <div class="quick">${action('ledger','Операции','link','History')}${action('cost','Свой расход','link','Plus')}</div>
 ${incomingSummary()}
 <div class="board">${action('debts',`<span>Долги по завершённым визитам</span><b class="orange">${money(sum(owing(),balance))}</b>${icon('ChevronRight',16)}`,'option')}
 ${line('К оплате за текущие визиты',money(sum(visits.filter(v=>visitTab(v)==='active'),v=>Math.max(0,balance(v)))))}
 ${action('refunds','<span>К возврату по всем визитам</span><b>'+money(sum(visits,v=>Math.max(0,-balance(v))))+'</b>'+icon('ChevronRight',16),'option')}</div>
 ${visits.some(v=>v.unverified)?action('unverified','Без сверки за всё время · '+visits.filter(v=>v.unverified).length):''}
 ${estimateCard(now)}
 <h2>Цель по доходу на месяц</h2><div class="board">${line(cap(longDate(today,{month:'long'})),money(now.revenue))}
 ${db.goal?`<progress value="${Math.max(goal,0)}" max="100"></progress>${line(goal+'% от цели',money(db.goal))}`:''}
 ${action('goal',db.goal?'Изменить цель':'Задать цель','link','Pencil')}</div>
 <h2>Доход по визитам, тыс. ₽</h2><div class="board chart">${chart.map(([a,n])=>`<button data-a="revenue" data-id="${a}" title="${money(n)}"><small>${(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})}</small><i style="height:${Math.max(3,105*Math.abs(n)/max)}px;${n<0?'background:#db835e':''}"></i>${longDate(a,{month:'short'}).replace('.','')}</button>`).join('')}</div>
 <p class="hint">За этот месяц на сегодня ${gap<0?'на '+money(-gap)+' меньше':gap>0?'на '+money(gap)+' больше':'столько же'}, чем за весь прошлый месяц.</p>
 <h2>Проживание по дням</h2><div class="board">${[0,1,2,3].map(i=>{const a=changeMonth(today,i);return line(cap(longDate(a,{month:'long'})),money(forecast(a)))}).join('')}<p class="hint">Проживание по активным визитам и подтверждённым броням с учётом скидок, по дням.</p></div>
 ${action('cancellations','Отменённые брони за период · '+cancelledDuring(s).length,'secondary','History')}
 <h2>Завершённые визиты</h2><div class="board">${line('Количество',s.closed.length)}${line('Питомцы',s.dogs)}${line('Средний чек',money(s.check))}${line('Средняя длительность',s.avg.toLocaleString('ru')+' дн.')}${line('Постоянные клиенты',s.regular)}</div>
 <h2>Прибыль по клиентам</h2><div class="board">${s.clients.slice(0,8).map((c,i)=>action('client:'+i,`<span>${esc(c.owner)} · ${c.items.length}</span><b>${money(c.amount)}</b>`,'option')).join('')||empty('За этот период визитов нет')}<p class="hint">Стоимость проживания после скидок за вычетом личных расходов на питомца. Общие расходы не распределяются.</p></div>
 <h2>Доход по сезонам за 12 месяцев</h2><div class="board">${season.map((n,i)=>line(['Зима','Весна','Лето','Осень'][i],money(n))).join('')}</div>
 <p class="note">Доход — сумма счетов по дате выезда, включая возмещение покупок. Для расчёта прибыли вычитаются покупки по этим визитам и свои расходы за период. Платежи и возвраты показаны в «Операциях». Загрузка учитывает занятые дни с начала периода до сегодня. Долги показаны за всё время.</p>`
}

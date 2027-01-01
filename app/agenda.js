'use strict';
const agendaKey='boarding.today.collapsed';
let folded=readLocal(agendaKey)==='1';
function todayEvents(){
 const arrival=visits.filter(v=>holds(v)&&v.start===today);
 const departure=visits.filter(v=>holds(v)&&v.end===today);
 const expected=expectedPayments(today,today);
 return {arrival,departure,expected}
}
function reminders(){
 const items=[];
 const addGroup=(title,rows,kind)=>{
  if(rows.length)items.push({title,rows,kind})
 };
 const unpaid=visits.filter(v=>visitTab(v)==='active'&&v.start===today&&!v.unverified&&paid(v)===0&&balance(v)>0);
 const tomorrow=visits.filter(v=>['active','booked'].includes(v.status)&&v.end===shift(1));
 addGroup('Проверить выезд',visits.filter(needsCheckout),'late');
 addGroup('Сегодня заезд без предоплаты',unpaid,'advance');
 addGroup('Завтра выезд',tomorrow,'out');
 const fullDay=[today,shift(1),shift(2)].find(day=>occupancy(day)>=capacityOn(day));
 if(fullDay)items.push({title:'Нет свободных мест',day:fullDay,kind:'full'});
 addGroup('Долги по завершённым визитам',owing(),'debt');
 return items
}
function showReminders(){
 const items=reminders();
 modal('Напоминания',items.map(item=>{
  const {rows,day,title,kind}=item;
  const detail=day?full(day)+' · '+occupancy(day)+' из '+capacityOn(day):
   num(rows.length,'визит','визита','визитов')+(kind==='debt'?' · '+money(sum(rows,balance)):'');
  return action(day?'goDay:'+day:'reminder:'+kind,
   '<span>'+title+'<br><small>'+detail+'</small></span>'+icon('ChevronRight',18),'option')
 }).join('')||empty('Напоминаний нет','Здесь появятся ближайшие выезды, дни без мест и вопросы по оплате.'))
}
function showExpected(){
 const {expected}=todayEvents();
 modal('К оплате сегодня',line('Осталось получить',money(sum(expected,balance)),'sum')+
  '<p class="note">Остатки по выездам на сегодня. Учтены внесённые платежи. Визиты без сверки оплаты исключены.</p>'+
  (expected.map(v=>action('payments:'+v.id,'<span>'+esc(v.name)+'</span><b>'+money(balance(v))+'</b>'+icon('ChevronRight',16),'option')).join('')||
  empty('Нет ожидаемых оплат'))+action('incoming','Календарь поступлений','secondary','CalendarDays'))
}
function todayPanel({arrival,departure,expected}){
 const count=reminders().length;
 const used=occupancy(today),capacity=capacityOn(today),free=capacity-used;
 const bar=capacity<=12?Array.from({length:capacity},(_,i)=>'<i'+(i<used?' class="taken"':'')+'></i>').join(''):
  '<i class="taken" style="flex:0 0 '+Math.min(100,used*100/capacity)+'%"></i>';
 const stat=(a,ic,title,value)=>`<button data-a="${a}">${icon(ic,19)}<span><small>${title}</small><b>${value}</b></span></button>`;
 return `<section class="agenda">
 <div class="agenda-head"><button data-a="fold" aria-expanded="${!folded}" aria-controls="today-stats">Сегодня ${icon('ChevronDown',17)}</button>
 <button data-a="reminders"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7m5 10q2 2 4 0"/></svg>Напоминания${count?'<b>'+count+'</b>':''}</button></div>
 <div id="today-stats" ${folded?'hidden':''}>
 ${stat('arrivals','ArrowDownLeft','Заезды',dogs(arrival.length))}
 ${stat('departures','ArrowUpRight','Выезды',dogs(departure.length))}
 ${stat('expected','Wallet','К оплате',money(sum(expected,balance)))}
 ${stat('freeToday','CalendarCheck',free<0?'Сверх лимита':'Свободно мест',(!capacity?'Закрыто':free<0?-free:free+' из '+capacity)+'<span class="capacity" aria-hidden="true">'+bar+'</span>')}
 </div></section>`
}
function toggleToday(target){
 folded=!folded;
 persistLocal(agendaKey,folded?'1':'0');
 target.setAttribute('aria-expanded',String(!folded));
 const panel=$('#today-stats');
 panel.hidden=folded;
 if(!folded)appear(panel,0,-5)
}

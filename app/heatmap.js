'use strict';

function heatLevel(used,capacity){
 if(used>capacity)return 'over';
 if(!capacity)return 'closed';
 if(!used)return 'empty';
 if(used===capacity)return 'full';
 return used>=capacity*.7?'high':used>=capacity*.4?'medium':'low'
}

function heatMonthData(first){
 const end=changeMonth(first,1),dates=[];
 for(let d=first;d<end;d=add(d,1)){
  const capacity=capacityOn(d),used=occupancy(d);
  dates.push({day:d,capacity,used,level:heatLevel(used,capacity)})
 }
 return dates
}

// Sum available places before dividing, so reduced capacity days carry the right weight.
function heatSummary(dates){
 const places=sum(dates,d=>d.capacity),used=sum(dates,d=>d.used);
 const rounded=places?Math.round(100*used/places):0;
 const load=!places?'—':!rounded&&used?'<1%':rounded===100&&used<places?'>99%':rounded+'%';
 return {load,empty:dates.filter(d=>d.level==='empty').length,
  full:dates.filter(d=>d.level==='full'||d.level==='over').length,
  over:dates.filter(d=>d.level==='over').length,closed:dates.filter(d=>!d.capacity).length}
}

function heatTotals(s){
 return `<div class="heat-totals">
 <span>Загрузка<b>${esc(s.load)}</b></span>
 <span>Без гостей<b>${days(s.empty)}</b></span>
 <span>Мест нет<b>${days(s.full)}</b></span></div>`
}

function heatLegend(s){
 const keys=[['empty','Пусто'],['low','До 40%'],['medium','40–69%'],['high','70–99%'],['full','Все места заняты'],['closed','Закрыто']];
 if(s.over)keys.push(['over','Сверх лимита']);
 return `<div class="heat-legend">${keys.map(([level,title])=>`<span><i data-heat="${level}"></i>${title}</span>`).join('')}</div>`
}

function yearCalendar(){
 const year=selected.slice(0,4);
 const months=Array.from({length:12},(_,i)=>heatMonthData(year+'-'+pad(i+1)+'-01'));
 const stats=heatSummary(months.flat());
 const blocks=months.map(dates=>{
  const first=dates[0].day,s=heatSummary(dates);
  const name=cap(longDate(first,{month:'long'}));
  const label=name+', '+(s.load==='—'?'закрыто':'загрузка '+s.load)+', без гостей '+days(s.empty)+', нет мест '+days(s.full);
  const cells=dates.map(({day,level},i)=>`<i data-heat="${level}" ${day===today?'class="heat-today"':''}
   ${!i?'style="grid-column:'+(delta(monday(first),first)+1)+'"':''}></i>`).join('');
  return `<button data-a="heatMonth:${first}" aria-label="${esc(label)}">
  <span class="heat-caption"><b>${name.slice(0,3)}</b><small>${esc(s.load)}</small></span>
  <span class="heat-cells" aria-hidden="true">${cells}</span></button>`
 }).join('');
 return `<section class="board heat-year">
 <div class="heading">${btn('prev','ChevronLeft','Предыдущий год')}<b aria-live="polite">Загрузка за ${year}</b>${btn('next','ChevronRight','Следующий год')}</div>
 ${heatTotals(stats)}
 <div class="heat-months">${blocks}</div>
 ${heatLegend(stats)}
 </section>
 <p class="hint">Нажмите на месяц, чтобы посмотреть дни и визиты.</p>
 <details class="heat-help"><summary>Как считаем загрузку</summary>
 <p>За весь календарный год, включая будущие подтверждённые брони. Дни заезда и выезда входят в срок. Заявки, ожидание и отмены места не занимают.</p>
 <p>Делим сумму занятых мест за все дни на сумму мест по дневным лимитам. Дни закрытия без гостей считаются отдельно. В каждой неделе первый день — понедельник.</p>
 ${line('Закрытые даты',days(stats.closed))}${stats.over?line('Сверх лимита',days(stats.over),'orange'):''}
 </details>`
}

function showHeatMonth(first){
 const dates=heatMonthData(first),stats=heatSummary(dates);
 const start=month(selected)===first?selected:first;
 const buttons=dates.map(({day,level,used,capacity},i)=>{
  const label=longDate(day)+', '+(capacity||used?dogs(used)+', мест '+capacity:'закрыто');
  return `<button data-a="heatDay:${day}" data-heat="${level}" aria-label="${label}"
  ${day===today?'aria-current="date"':''} ${!i?'style="grid-column:'+(delta(monday(first),first)+1)+'"':''}>
  ${i+1}<small>${capacity||used?used+'/'+capacity:'×'}</small></button>`
 }).join('');
 modal(cap(longDate(first,{month:'long',year:'numeric'})),`<div class="heat-detail">
 ${heatTotals(stats)}
 <div class="heat-days">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('')}${buttons}</div>
 <p class="hint">Под датой — занятые места из доступных</p>
 <div class="heat-focus" aria-live="polite"></div></div>`);
 showHeatDay(start)
}

function showHeatDay(day){
 const items=visits.filter(v=>holds(v)&&statusOn(v,day));
 const capacity=capacityOn(day);
 for(const b of dialog.querySelectorAll('.heat-days button'))b.setAttribute('aria-pressed',String(b.dataset.a==='heatDay:'+day));
 const focus=dialog.querySelector('.heat-focus');
 const status=items.length>capacity?'Сверх лимита на '+(items.length-capacity):!capacity?'Закрыто':items.length===capacity?'Мест нет':'Свободно '+(capacity-items.length)+' из '+capacity;
 focus.innerHTML=`<div class="heading"><h3>${longDate(day)}</h3><b>${status}</b></div>
 ${items.length?list(items):''}
 ${action('goDay:'+day,'Открыть в календаре','secondary','CalendarDays')}`
}

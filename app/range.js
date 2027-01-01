'use strict';
// Keep the draft in this dialog until the user applies both dates.
function openRange(form,windowDates=null){
 const picker=document.createElement('dialog'),f=form?.elements;
 const publishing=!!windowDates;
 let start=windowDates?.start??f.start.value,end=windowDates?.end??f.end.value,view=month(start),choosingEnd=false;
 picker.className='range-picker';
 picker.setAttribute('aria-labelledby','range-title');
 picker.innerHTML=`
 <div class="modal-head"><h2 id="range-title">${publishing?'Свободное окно':'Даты визита'}</h2>
 <button class="icon" data-pick="cancel" aria-label="Закрыть без изменений">${icon('X')}</button></div>
 <div class="range-body">
 <div class="endpoints"><button data-pick="start"></button>${icon('ArrowRight',17)}<button data-pick="end"></button></div>
 <div class="month-nav"><button class="icon" data-pick="prev" aria-label="Предыдущий месяц">${icon('ChevronLeft')}</button>
 <b></b><button class="icon" data-pick="next" aria-label="Следующий месяц">${icon('ChevronRight')}</button></div>
 <div class="date-grid"></div>
 <p class="hint">Под датой — свободные места до брони</p>
 <div class="range-tools"><button class="link" data-pick="today">Сегодня</button>
 <button class="link" data-pick="single">На один день</button></div>
 </div>
 <div class="range-foot"><div aria-live="polite"></div><button class="primary" data-pick="apply">Применить даты</button></div>`;
 document.body.append(picker);
 const get=s=>picker.querySelector(s),grid=get('.date-grid');
 function draw(){
  const first=monday(view);
  const {obj,n,free,duplicate,blocked}=publishing?
   {n:1+delta(start,end||start),...availability(start,end||start)}:quoteVisit(form,start,end||start);
  get('[data-pick=start]').innerHTML='<small>Заезд</small>'+full(start);
  get('[data-pick=end]').innerHTML='<small>Выезд</small>'+(end?full(end):'Выберите дату');
  get('[data-pick=start]').setAttribute('aria-pressed',String(!choosingEnd));
  get('[data-pick=end]').setAttribute('aria-pressed',String(choosingEnd));
  get('.month-nav b').textContent=cap(longDate(view,{month:'long',year:'numeric'}));
  const cells=7*Math.ceil(delta(first,changeMonth(view,1))/7);
  grid.innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span>'+d+'</span>').join('')+
   Array.from({length:cells},(_,i)=>{
    const day=add(first,i),left=Math.max(0,capacityOn(day)-occupancy(day,obj?.id));
    const edge=day===start||day===end,inside=end&&day>start&&day<end;
    const label=full(day)+', свободно мест: '+left+(day===start?', заезд':'')+(day===end?', выезд':'');
    return `<button data-day="${day}" class="${month(day)!==view?'muted ':''}${edge?'edge':inside?'inside':''}"
     aria-label="${label}" aria-pressed="${!!(edge||inside)}" ${day===today?'aria-current="date"':''} ${publishing&&day<today?'disabled':''}>
     ${+day.slice(8)}<small class="${left===0?'sold-out':''}">${left}</small></button>`
   }).join('');
  const issue=duplicate?'У питомца уже есть визит на эти даты':blocked?'Нет мест '+full(blocked):'';
  const message=issue||'Свободно мест на весь срок: '+free;
  get('.range-foot div').innerHTML=`<div class="line"><b>${end?days(n)+(n>1?' · с днём выезда':''):'Выберите выезд'}</b><b>${end&&!publishing?money(total(obj)):''}</b></div>
   <small class="${issue?'orange':''}">${end?message:'Для одного дня нажмите дату заезда ещё раз'}</small>`;
  const apply=get('[data-pick=apply]');
  apply.disabled=!end||publishing&&(free<1||start<today);
  apply.textContent=publishing?'Показать карточку':issue&&end&&holds(obj)?'Перенести даты в форму':'Применить даты'
 }
 function turn(n){
  view=changeMonth(view,n);draw();appear(grid,n*12,0)
 }
 picker.addEventListener('click',e=>{
  const target=e.target.closest('button');
  if(!target){
   if(e.target===picker){
    const b=picker.getBoundingClientRect();
    if(e.clientY<b.top||e.clientY>b.bottom||e.clientX<b.left||e.clientX>b.right)picker.close()
   }
   return
  }
  const {day,pick}=target.dataset;
  if(day){
   if(!choosingEnd||day<start){start=day;end='';choosingEnd=true}
   else{end=day;choosingEnd=false}
   view=month(day);
   draw();
   get('[data-day="'+day+'"]').focus({preventScroll:true});
   return
  }
  switch(pick){
   case 'cancel':picker.close();return;
   case 'apply':
    if(!end)return;
    if(publishing){picker.close();showWindowImage(start,end);return}
    f.start.value=start;f.end.value=end;
    updatePreview(form,'start');picker.close();return;
   case 'prev':turn(-1);return;
   case 'next':turn(1);return;
   case 'today':view=month(today);break;
   case 'single':end=start;view=month(start);choosingEnd=false;break;
   case 'start':view=month(start);choosingEnd=false;break;
   case 'end':view=month(end||start);choosingEnd=true;break
  }
  draw()
 });
 picker.addEventListener('close',()=>picker.remove(),{once:true});
 enableSwipe(picker,'.date-grid',turn);
 draw();picker.showModal()
}

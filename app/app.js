const navigation=[['home','House','Главная'],['calendar','CalendarDays','Календарь'],['new','Plus','Новый визит'],['dogs','PawPrint','Питомцы'],['money','ChartNoAxesColumn','Финансы']];
const btn=(a,ic,title,cls='')=>`<button type="button" class="icon ${cls}" data-a="${a}" aria-label="${title}" title="${title}">${icon(ic)}</button>`;
const tabs=(action,options,active)=>`<div class="tabs">${options.map(([id,text])=>`<button data-a="${action}" data-id="${id}" aria-pressed="${id==active}">${id==active?'<i class="marker"></i>':''}${text}</button>`).join('')}</div>`;
const avatar=(v,cls='')=>`<span aria-hidden="true" class="avatar tone${Array.from(v.name).reduce((a,c)=>a+c.charCodeAt(0),0)%5} ${cls}">${esc(Array.from(v.name)[0].toUpperCase())}</span>`;
const empty=(title,text='')=>`<div class="empty">${icon('PawPrint',32)}<strong>${title}</strong>${text}</div>`;
const paw=`<svg aria-hidden="true" width="32" height="32" viewBox="0 0 34 34" fill="currentColor"><g transform="rotate(-13 17 17)"><ellipse cx="5" cy="14" rx="3.7" ry="5.1" transform="rotate(-26 5 14)"/><ellipse cx="12.3" cy="7" rx="3.8" ry="5.7" transform="rotate(-9 12 7)"/><ellipse cx="22" cy="7" rx="3.8" ry="5.7" transform="rotate(10 22 7)"/><ellipse cx="29" cy="14" rx="3.7" ry="5.1" transform="rotate(25 29 14)"/><path d="M17 14c5 0 7 5 10 9 4 6-1 11-7 8-2-1-4-1-6 0-7 3-11-3-7-8 3-4 5-9 10-9"/></g></svg>`;
function render(effect='',direction=1){
 const previous=effect?captureSelection(effect):null;
 $('header').innerHTML=`<div class="mast">${paw}<div><button class="brand" data-a="home">Передержка</button>${syncStatus()}</div></div><div class="tools">${btn('search','Search','Поиск по визитам')}${btn('settings','Settings','Настройки')}</div>`;
 $('nav').innerHTML=navigation.map(([a,i,title])=>`<button data-a="${a}" aria-label="${title}" ${a===page?'aria-current="page"':''}>${a===page?'<i class="marker"></i>':''}${icon(i,a==='new'?28:23)}<span>${title}</span></button>`).join('');
 main.innerHTML=(storeError?'<p class="warning">'+esc(storeError)+'</p>':'')+({home,calendar,dogs:directory,money:finance})[page]();
 if(effect)reveal(effect,previous,direction);
}
function paymentLabel(v){
 const due=balance(v);
 if(v.status==='cancelled')return paid(v)?'<small class="orange">Вернуть '+money(paid(v))+'</small>':'<small>Закрыто</small>';
 if(v.unverified)return '<small>Без сверки</small>';
 if(due<0)return '<small class="blue">Возврат '+money(-due)+'</small>';
 if(!due)return total(v)?'<small class="green">✓ Оплачено</small>':'<small>Бесплатно</small>';
 if(paid(v)>0)return '<small class="orange">Остаток '+money(due)+'</small>';
 return '<small class="orange">Не оплачено</small>'
}
function row(v){
 const state=visitTab(v),active=state==='active',left=delta(today,v.end);
 const status=v.status==='cancelled'?'Отменена':state==='overdue'?'Проверить выезд':v.status==='wait'?'Ожидание':v.status==='tentative'?'Заявка':
  active?(left===0?'Выезд сегодня':left===1?'Выезд завтра':'Ещё '+days(left)):
  state==='booked'?(v.start===shift(1)?'Заезд завтра':'Бронь'):'Завершён';
 const progress=active?Math.round(100*(term(v)-left)/term(v)):0;
 const dates=range(v)+(v.end.slice(0,4)!==today.slice(0,4)?' '+v.end.slice(0,4):'');
 return `<button data-a="visit" data-id="${v.id}" class="row visit-row ${active&&left===0?'leaving':''}">
 ${avatar(v)}<span class="who"><b>${esc(v.name)}</b><small>${esc(v.breed)}</small></span>
 <span class="amount"><b>${v.status==='cancelled'?'Отмена':money(total(v))}</b>${paymentLabel(v)}</span>${icon('ChevronRight',16)}
 <span class="timeline"><small>${dates}</small>
 ${active?`<span class="track" aria-hidden="true"><i style="width:${progress}%"></i></span>`:''}
 <small class="${active&&left===0||state==='overdue'?'orange':active?'green':state==='booked'?'blue':''}">${status}</small></span></button>`
}
const list=(items,no='Визитов пока нет')=>items.length?`<div class="list">${items.map(row).join('')}</div>`:empty(no);
function home(){
 const active=visits.filter(v=>visitTab(v)==='active'),booked=visits.filter(v=>visitTab(v)==='booked');
 const pending=visits.filter(needsCheckout);
 const events=todayEvents(),{arrival,departure}=events;
 const items=visits.filter(v=>filter==='all'||visitTab(v)===filter||filter==='done'&&v.status==='cancelled');
 const order=sort==='default'?({active:'out',booked:'old'})[filter]||'new':sort;
 items.sort(({out:(a,b)=>a.end.localeCompare(b.end),new:(a,b)=>b.start.localeCompare(a.start),old:(a,b)=>a.start.localeCompare(b.start),name:(a,b)=>a.name.localeCompare(b.name,'ru')})[order]);
 return `<div class="dashboard"><aside>
 <section class="summary">
 <button class="date" data-a="today">${cap(longDate(today,{weekday:'long',day:'numeric',month:'long'}))}${icon('ChevronDown',16)}</button>
 <h1>${dogs(active.length)}</h1><div>на передержке</div>
 <button class="find-space" data-a="availability">${icon('CalendarSearch',16)}Найти даты</button>
 </section>
 ${todayPanel(events)}<div class="desk"><h2>План на сегодня</h2>${plan(arrival,departure)}</div>
 </aside>
 <section class="visits"><div class="heading"><h2>Визиты</h2><button data-a="sort" class="sort ${sort==='default'?'':'green'}">${icon('ArrowUpDown',16)}${sort==='default'?'Сортировка':{out:'По выезду',new:'Сначала новые',old:'Сначала ранние',name:'По кличке'}[sort]}</button></div>
 ${tabs('filter',[['active','Сейчас <span>'+active.length+'</span>'],['booked','Бронь <span>'+booked.length+'</span>'],['done','Архив'],['all','Все']],filter)}
 ${pending.length&&filter==='active'?action('overdue','Проверить выезд · '+pending.length,'option orange','Clock3'):''}
 ${list(items,'Здесь пока нет визитов')}</section></div>`
}
function plan(a,d){
 return [...d,...a].length?`<div class="list">${[...d,...a].map((v,i)=>`<button class="row" data-a="visit" data-id="${v.id}">${avatar(v)}<b class="who">${esc(v.name)}</b><span class="${i<d.length?'orange':'green'}">${i<d.length?'Выезд':'Заезд'}</span>${icon('ChevronRight',16)}</button>`).join('')}</div>`:empty('Сегодня без заездов и выездов')
}

function freeText(day){
 if(!capacityOn(day))return 'Закрыто';
 const n=capacityOn(day)-occupancy(day);
 return n>=0?'Свободно '+n:'Сверх лимита на '+(-n)
}
function calendar(){
 const heading=`<div class="heading"><h1>Календарь</h1><button class="link" data-a="today">Сегодня</button></div>`;
 const modes=tabs('mode',[['month','Месяц'],['week','Неделя'],['year','Год']],mode);
 if(mode==='year')return heading+modes+yearCalendar();
 const weekly=mode==='week',first=weekly?monday(selected):monday(month(selected));
 const length=weekly?7:Math.ceil(delta(first,changeMonth(selected,1))/7)*7;
 const dates=Array.from({length},(_,i)=>add(first,i));
 const chosen=visits.filter(v=>v.status!=='cancelled'&&statusOn(v,selected));
 const visible=visits.filter(v=>v.start<=dates[6]&&v.end>=first&&v.status!=='wait'&&v.status!=='cancelled').sort((a,b)=>a.start.localeCompare(b.start));
 const head=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
 const daysHtml=dates.map((s,i)=>{
  const n=occupancy(s),cap=capacityOn(s),level=cap?spaceLevel(n,cap):'full';
  return `<button data-a="date" data-id="${s}" aria-label="${longDate(s)}, ${dogs(n)}, ${freeText(s)}" aria-pressed="${s===selected}" class="${month(s)!==month(selected)&&!weekly?'dim ':''}${level} ${s===today?'now':''}"><small>${weekly?head[i]:''}</small>${Number(s.slice(8))}<small>${!cap?'×':limitOn(s)?n+'/'+cap:n}</small></button>`
 }).join('');
 const bars=visible.map(v=>{
  const start=Math.max(0,delta(first,v.start)),end=Math.min(6,delta(first,v.end));
  return `<button class="bar" data-a="visit" data-id="${v.id}" aria-label="${esc(v.name)}, ${range(v)}"><span>${esc(v.name)}</span><i class="${visitStatus(v)}" style="grid-column:${2+start}/${end+3}">${end-start>=3?range(v):''}${v.end<=dates[6]?'<em data-grip="'+v.id+'" aria-hidden="true"></em>':''}</i></button>`
 }).join('');
 const wait=visits.filter(v=>v.status==='wait');
 return `${heading}
 <div class="quick"><button data-a="availability">${icon('CalendarSearch',18)}Найти даты</button><button data-a="waitlist">Ожидание · ${wait.length}</button></div>
 <div class="quick">${action('limits','Закрытые даты','','CalendarDays')}${action('ical','На iPhone','','CalendarPlus')}</div>
 ${modes}
 <div class="board"><div class="heading">${btn('prev','ChevronLeft','Назад')}<b>${weekly?range({start:first,end:dates[6]}):cap(longDate(selected,{month:'long',year:'numeric'}))}</b>${btn('next','ChevronRight','Вперёд')}</div>
 <div class="grid ${mode}">${weekly?'<span>Собак</span>':head.map(t=>'<span>'+t+'</span>').join('')}${daysHtml}</div>
 ${weekly?bars+'<p class="hint">Потяните за правый край полосы, чтобы изменить выезд.</p><div class="legend"><span>На месте</span><span>Бронь</span><span>Архив</span><span>Заявка</span></div>':'<div class="legend load"><span>Есть места</span><span>Мало мест</span><span>Мест нет</span></div>'}</div>
 <div class="publish-dates"><small>Для публикации</small><div class="quick">
 ${action('monthImage','Весь месяц','','CalendarDays')}${action('windowDates','Свободное окно','','CalendarRange')}
 </div></div>
 <div class="heading"><h2>${longDate(selected)} · ${occupancy(selected)} из ${capacityOn(selected)}</h2>${btn('new','CalendarPlus','Новый визит на этот день')}</div>${limitOn(selected)?action('limits',(capacityOn(selected)?'Лимит мест: '+capacityOn(selected):'Для брони закрыто')+' · '+esc(limitOn(selected).note||'Изменить'),'option orange'):''}${list(chosen,'На эту дату визитов нет')}`
}
function availabilityView(length=3){
 modal('Свободные даты',`<form id="free"><label>Искать начиная с<input type="date" required name="from" value="${page==='calendar'?selected:today}"></label>
 <div class="pair"><label>Дней подряд<input name="lengthDays" type="number" value="${length}" min="1" max="365" required></label><label>Мест<input name="count" type="number" value="1" min="1" max="999" required></label></div>
 <button class="primary">Показать варианты</button></form><p class="note">Занятые места считаются с заезда по выезд включительно. Заявки и ожидание места не занимают.</p><div id="found"></div>`);
 findDates(new FormData($('#free')))
}
function findDates(f){
 const start=f.get('from'),n=+f.get('lengthDays'),need=+f.get('count');
 const options=[];
 for(let i=0;i<366&&options.length<8;i++){
  const a=add(start,i),b=add(a,n-1),{free}=availability(a,b);
  if(free>=need)options.push(`<div class="found-window"><button class="option" data-a="reserve:${a}:${b}"><b>${range({start:a,end:b})}</b>Свободно ${free} ${icon('ChevronRight',16)}</button>
  ${a>=today?btn('windowImage:'+a+':'+b,'Upload','Карточка для публикации · '+range({start:a,end:b})):''}</div>`)
 }
 $('#found').innerHTML=options.join('')||'<p class="warning">В ближайшие 12 месяцев нет подходящих дат.</p>'
}
let dragging=null;
document.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('[data-grip]');if(!grip)return;
 const v=byId(grip.dataset.grip),cell=$('.week button');
 dragging={grip,v,x:e.clientX,cell:cell.getBoundingClientRect().width,offset:0};
 grip.setPointerCapture(e.pointerId);e.preventDefault()
});
document.addEventListener('pointermove',e=>{
 if(!dragging)return;
 const d=dragging;
 d.offset=Math.max(1-term(d.v),Math.round((e.clientX-d.x)/d.cell));
 d.grip.parentElement.style.width='calc(100% + '+(d.offset*d.cell)+'px)';
 d.grip.dataset.tip=short(add(d.v.end,d.offset))
});
document.addEventListener('pointercancel',()=>{if(dragging){dragging=null;render()}});
document.addEventListener('pointerup',()=>{
 if(!dragging)return;
 const {v,offset,grip}=dragging;dragging=null;
 grip.parentElement.style.width='';delete grip.dataset.tip;
 if(!offset)return;
 const preventClick=e=>{if(e.target.closest(".bar")){e.preventDefault();e.stopImmediatePropagation()}};
 document.addEventListener('click',preventClick,{capture:true,once:true});
 setTimeout(()=>document.removeEventListener('click',preventClick,true),80);
 const changed=reschedule(v,add(v.end,offset)),problem=warning(changed);
 modal('Изменить выезд?',identity(v)+stay(changed)+bill(changed)+(problem?`<p class="warning">${problem}</p>`:`<button data-a="resize:${v.id}:${changed.end}" class="primary">Сохранить новый выезд</button>`)+'<button class="secondary" data-a="close">Отмена</button>')
});
const searchField=(id,value='')=>`<label class="find">${icon('Search',19)}<input type="search" id="${id}" aria-label="Питомец или хозяин" placeholder="Питомец или хозяин" value="${esc(value)}"></label>`;

function match(v,q){
 const p=pet(v.petId)||v;
 return matchesPet(p,q)
}
function petResults(){
 const pets=db.pets.filter(p=>match(p,search)).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 return pets.length?`<div class="list">${pets.map(p=>{
 const n=group(p.id).length;
 return `<button class="row" data-a="profile:${p.id}">${avatar(p)}<span class="who"><b>${esc(p.name)}</b><small>${esc(p.breed)}${ownerHint(p)?' · '+esc(ownerHint(p)):''}</small></span><small>${num(n,'визит','визита','визитов')}</small>${icon('ChevronRight',17)}</button>`
 }).join('')}</div>`:empty('Питомцы не найдены')
}
function directory(){return `<div class="heading"><h1>Питомцы</h1><button class="link" data-a="addPet">${icon('Plus',17)}Питомец</button></div>${searchField('findpet',search)}<div id="petResults">${petResults()}</div>`}

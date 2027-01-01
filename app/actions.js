function changePage(a){
 const direction=Math.sign(navigation.findIndex(([id])=>id===a)-navigation.findIndex(([id])=>id===page));
 dialog.close();page=a;search='';render(direction?'page':'',direction);window.scrollTo(0,0);
}

function refresh(reason){dialog.close();const success=save(reason);render();return success}
function searchResults(q){return list(visits.filter(v=>match(v,q)).sort((a,b)=>b.start.localeCompare(a.start)),'Ничего не найдено')}
function setStatus(v,status){
 const obj={...v,status},error=warning(obj);
 if(error){modal('Проверьте даты','<p class="warning">'+error+'</p>'+action('edit:'+v.id,'Изменить визит'));return}
 v.status=status;filter=needsCheckout(v)?'all':visitTab(v);
 if(refresh('Статус · '+v.name+' · '+labels[status]))notify('Статус обновлён')
}
function goHome(){filter='active';selected=today;mode='month';changePage('home')}
document.addEventListener('click',async e=>{
 const target=e.target.closest('button[data-a]');
 if(!target)return;
 const [a,param,arg,extraArg]=target.dataset.a.split(':'),id=param??target.dataset.id,v=byId(id);
 if(['home','calendar','dogs','money'].includes(a)){changePage(a);return}
 switch(a){
  case 'incoming':incomingCalendar(id||today,arg);break;
  case 'incomingMode':incomingCalendar(today,id);break;
  case 'bookingImage':showBookingImage(v);break;
  case 'monthImage':showMonthImage(id||month(selected));break;
  case 'windowDates':{
   const start=id||diff(today,page==='calendar'?selected:today);
   openRange(null,{start,end:arg||start});break
  }
  case 'windowImage':showWindowImage(id,arg);break;
  case 'close':dismissSheet();break;
  case 'settings':settings();break;
  case 'theme':theme=id;persistLocal('boarding.theme',theme);applyTheme();settings();break;
  case 'install':install();break;
  case 'journal':journal();break;
  case 'backup':backup();break;
  case 'import':case 'export':backupFile(a==='export');break;
  case 'sync':syncView();break;
  case 'syncNow':synchronize(true);break;
  case 'disconnect':remotePending=null;syncConfig=null;persistLocal(channelKey,'null');syncMessage='';render();settings();break;
  case 'exportHere':download('Передержка-'+today+'.json',new Blob([saved],{type:'application/json'}));break;
  case 'useLocal':case 'useRemote':chooseVersion(a==='useRemote');break;
  case 'restore':restore(id);break;
  case 'clear':prepareRestore(blank(),'Очистка базы');break;
  case 'overdue':modal('Проверить выезд',list(visits.filter(needsCheckout)));break;
  case 'unverified':modal('Сверка оплаты',list(visits.filter(v=>v.unverified)));break;
  case 'unpaid':delete v.unverified;if(save('Подтверждено отсутствие оплаты · '+v.name)){render();visit(v)}break;
  case 'confirmRestore':{
   if(!pendingRestore)return;
   const {x,reason}=pendingRestore;pendingRestore=null;db=x;
   if(save(reason,true)){goHome();notify('База обновлена')}
   break
  }
  case 'limits':limitsView();break;
  case 'lift':{
   const rule=db.limits.find(r=>r.id===id);
   modal('Снять ограничение?',stay(rule)+action('liftConfirm:'+id,'Снять ограничение','primary'),'limits');break
  }
  case 'liftConfirm':db.limits=db.limits.filter(r=>r.id!==id);if(save('Снято ограничение мест')){render();limitsView()}break;
  case 'smart':tariffSettings();break;
  case 'season':$('#seasons').insertAdjacentHTML('beforeend',seasonFields());break;
  case 'dropSeason':target.closest('fieldset').remove();break;
  case 'extend':extension(v);break;
  case 'plusDay':$('#extend').elements.end.value=add(v.end,+arg);previewExtension($('#extend'));break;
  case 'cancelBooking':cancelView(v);break;
  case 'ical':calendarExport(v);break;
  case 'availability':availabilityView();break;
  case 'freeToday':availabilityView(1);break;
  case 'fold':toggleToday(target);break;
  case 'reminders':showReminders();break;
  case 'expected':showExpected();break;
  case 'goDay':selected=id;if(mode==='year')mode='month';changePage('calendar');break;
  case 'heatmap':selected=today;mode='year';changePage('calendar');break;
  case 'heatMonth':showHeatMonth(id);break;
  case 'heatDay':showHeatDay(id);break;
  case 'reminder':{
   const item=reminders().find(r=>r.kind===id);
   if(item)modal(item.title,list(item.rows),'reminders');else showReminders();
   break
  }
  case 'chooseDates':openRange($('#visitForm'));break;
  case 'pickGuest':openGuestPicker(target.form);break;
  case 'newGuest':chooseGuest(target.form,null);break;
  case 'duplicates':confirmGuest(target.form);break;
  case 'reserve':newVisit(null,null,{start:id,end:arg});break;
  case 'waitlist':modal('Лист ожидания',list(visits.filter(v=>v.status==='wait').sort((a,b)=>a.start.localeCompare(b.start)),'Список пуст')+action('newWait','Добавить в ожидание','primary'));break;
  case 'newWait':newVisit();$('#visitForm [name=status]').value='wait';updatePreview($('#visitForm'),'status');break;
  case 'resize':{
   const obj=reschedule(v,arg);
   if(warning(obj))return;
   Object.assign(v,obj);refresh('Изменён выезд · '+v.name);break
  }
  case 'search':modal('Поиск визитов',searchField('find')+'<div id="results">'+searchResults('')+'</div>');$('#find').focus();break;
  case 'new':newVisit();break;
  case 'visit':visit(v);break;
  case 'edit':newVisit(v);break;
  case 'repeat':newVisit(null,pet(id));break;
  case 'profile':profile(pet(id));break;
  case 'addPet':editPet();break;
  case 'editPet':editPet(pet(id));break;
  case 'removePet':modal('Удалить профиль?',identity(pet(id))+action('deletePet:'+id,'Удалить','danger')+action('close','Отмена'));break;
  case 'deletePet':if(!group(id).length){db.pets=db.pets.filter(p=>p.id!=id);for(const c of db.costs)if(c.petId===id)c.petId='';refresh('Удаление питомца')}break;
  case 'filter':if(filter!==id){filter=id;render('filter')}break;
  case 'sort':modal('Сортировка',Object.entries({default:'По умолчанию',out:'Ближайший выезд',new:'Сначала новые',old:'Сначала ранние',name:'По кличке'}).map(([k,label])=>`<button class="option" data-a="order:${k}">${label}${k===sort?icon('Check'):''}</button>`).join(''));break;
  case 'order':sort=id;dialog.close();render('list');break;
  case 'arrivals':case 'departures':{
   const enter=a==='arrivals';
   modal(enter?'Заезды сегодня':'Выезды сегодня',list(visits.filter(v=>holds(v)&&(enter?v.start:v.end)===today),'На сегодня ничего не запланировано'));break
  }
  case 'today':selected=today;changePage('calendar');break;
  case 'date':if(selected!==id){selected=id;render('day')}break;
  case 'mode':if(mode!==id){mode=id;render('mode')}break;
  case 'prev':case 'next':{
   const n=a==='prev'?-1:1;
   selected=mode==='week'?add(selected,n*7):changeMonth(selected,mode==='year'?12*n:n);
   render('calendar',n);break
  }

  case 'period':if(period!==Number(id)){period=Number(id);render('period')}break;
  case 'revenue':revenueDetails(summary(id,id===month(today)?today:add(changeMonth(id,1),-1)));break;
  case 'breakdown':revenueDetails(selectedSummary());break;
  case 'refunds':modal('К возврату',list(visits.filter(v=>balance(v)<0),'Нет сумм к возврату'));break;
  case 'monthLedger':dailyLedger(summary(month(today),today));break;
  case 'cancellations':modal('Отменённые брони',list(cancelledDuring(selectedSummary()),'За период отмен нет'));break;
  case 'ledger':dailyLedger(selectedSummary());break;
  case 'client':{const c=selectedSummary().clients[id];modal(esc(c.owner),list(c.items));break}
  case 'goal':modal('Цель на месяц','<form id="goalForm">'+amountField('goal','Доход по визитам, ₽',db.goal||'',0,1e10)+'<small>Цель повторяется каждый месяц. Прогресс обновляется с первого числа. Введите 0, чтобы убрать цель.</small>'+submit('Сохранить цель')+'</form>');break;
  case 'audience':audience(id,arg?Number(arg):period,Number(extraArg||90));break;
  case 'audiencePet':profile(pet(id),target.dataset.a.replace('audiencePet:'+id+':','audience:'));break;
  case 'audienceMode':case 'audiencePeriod':case 'audienceLimit':{
   const {mode,months,limit}=$('.audience').dataset;
   audience(a==='audienceMode'?id:mode,Number(a==='audiencePeriod'?id:months),Number(a==='audienceLimit'?id:limit));break
  }
  case 'debts':modal('Долги по визитам',owing().map(t=>action('payments:'+t.id,`<span>${esc(t.name)} · ${full(t.end)}</span><b>${money(balance(t))}</b>`,'option')).join('')||empty('Все счета оплачены'));break;
  case 'cost':costView(db.costs.find(c=>c.id===id));break;
  case 'removeCost':modal('Удалить расход?',action('deleteCost:'+id,'Подтвердить удаление','danger')+action('close','Отмена'));break;
  case 'deleteCost':db.costs=db.costs.filter(c=>c.id!==id);refresh('Удалён свой расход');break;
  case 'report':report();break;
  case 'pdf':case 'xlsx':{
   target.disabled=true;
   try{await (a==='pdf'?pdfReport():excelReport())}
   catch(err){console.error(err);if($('.form-error'))$('.form-error').textContent='Не удалось сформировать отчёт.'}
   finally{target.disabled=false}
   break
  }
  case 'receipt':modal('Выездной лист',identity(v)+stay(v)+bill(v)+action('print','Печать','primary','Printer'),'visit:'+id);break;
  case 'print':window.print();break;
  case 'payments':payments(v);break;
  case 'expense':modal('К счёту хозяина',identity(v)+`<form id="expense" data-id="${id}">${field('title','Покупка','',required)}${pair(amountField('amount','Сумма, ₽','',1),dateField('day','Дата',today,'max="'+today+'"'))}${submit('Добавить к счёту')}</form>`,'visit:'+id);break;
  case 'remove':modal('Удалить визит?',identity(v)+stay(v)+bill(v)+action('delete:'+id,'Удалить с платежами и расходами','danger')+action('edit:'+id,'Отмена'));break;
  case 'delete':db.visits=visits.filter(t=>t!==v);if(refresh('Удалён визит · '+v.name))notify('Визит удалён');break;
  case 'status':{
   if(visitStatus(v)==='booked'){
    modal('Ранний заезд',identity(v)+stay(v)+'<p class="note">Чтобы отметить заезд раньше срока, укажите фактическую дату заезда. Стоимость пересчитается.</p>'+action('edit:'+v.id,'Изменить даты','primary'),'visit:'+v.id);break
   }
   const status={done:'active',active:'done',booked:'active',tentative:'booked',wait:'booked'}[visitStatus(v)];
   modal('Изменить статус?',identity(v)+stay(v)+bill(v)+`<p class="note">Статус после изменения — ${labels[visitStatus({...v,status})]}. Если изменились даты, сначала отредактируйте визит.</p>`+action('confirmStatus:'+v.id+':'+status,'Подтвердить','primary')+action('edit:'+v.id,'Изменить визит'),'visit:'+id);break
  }
  case 'confirmStatus':setStatus(v,arg);break;
 }
});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='find')$('#results').innerHTML=searchResults(t.value);
 if(t.id==='findpet'){search=t.value;$('#petResults').innerHTML=petResults()}
 if(t.form?.id==='extend')previewExtension(t.form);
 if(['visitForm','petForm'].includes(t.form?.id)&&['phone','nickname','breed'].includes(t.name))duplicateHint(t.form);
 if(t.form?.id==='visitForm')updatePreview(t.form,t.name)
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 const form=e.target,data=Object.fromEntries(new FormData(form)),id=form.dataset.id,v=byId(id);
 switch(form.id){
  case 'calendarExport':exportAlerts(form,data,e.submitter?.value==='share');break;
  case 'limits':saveLimit(form,data);break;
  case 'smart':saveRules(form,data);break;
  case 'extend':{
   const next=previewExtension(form);
   if(next){Object.assign(v,next);if(save('Продлён визит · '+v.name)){render();visit(v)}}
   break
  }
  case 'cancelBooking':{
   if(!v||['done','cancelled'].includes(v.status))break;
   const amount=Number(data.returned||0);
   if(amount>paid(v)||!integer(amount))break;
   v.cancelled={day:today,reason:data.reason.trim()||'Причина не указана',original:total(v)};
   if(amount)v.payments.push({day:today,amount:-amount,method:data.method,kind:'Возврат'});
   v.status='cancelled';
   if(refresh('Отмена брони · '+v.name))notify('Бронь отменена · запись в архиве');
   break
  }
  case 'pairing':connect(data);break;
  case 'free':findDates(new FormData(form));break;
  case 'rates':{
   const next=sizes.map((_,i)=>+data['p'+i]);
   for(const p of db.pets)if(!p.rate)trackRate(p,prices[p.size],next[p.size]);
   db.prices=next;db.capacity=+data.capacity;
   if(refresh('Тарифы и количество мест'))notify(occupancy(today)>capacityOn(today)?'Сегодня превышен лимит мест':'Настройки сохранены');break
  }
  case 'goalForm':{
   db.goal=+data.goal;
   if(refresh('Цель на месяц')){
    $('.estimate').scrollIntoView({block:'center'});
    notify(db.goal?'Цель сохранена':'Цель убрана')
   }
   break
  }
  case 'costForm':{
   const obj={title:data.title.trim(),amount:+data.amount,day:data.day,petId:data.petId};
   if(id)Object.assign(db.costs.find(c=>c.id===id),obj);
   else db.costs.push({...obj,id:uid()});
   refresh('Свой расход · '+obj.title);break
  }
  case 'payment':{
   const amount=(data.kind==='Возврат'?-1:1)*Number(data.amount);
   if(amount<0&&-amount>paid(v)||amount>0&&amount>balance(v)){
    $('.form-error').textContent=amount<0?'Возврат больше полученной суммы.':'Сумма превышает остаток к оплате.';return
   }
   delete v.unverified;v.payments.push({amount,method:data.method,kind:data.kind,day:data.day});
   if(save(data.kind+' · '+v.name+' · '+money(amount))){render();visit(v)}break
  }
  case 'petForm':{
   if(!form.dataset.confirmed&&!confirmGuest(form))break;
   const p=pet(id)||{id:uid()};
   const changes=profileFrom(data);
   if(id)trackRate(p,p.rate||prices[p.size],changes.rate||prices[changes.size]);
   Object.assign(p,changes);if(!id)db.pets.push(p);
   if(save('Профиль · '+p.name)){render();profile(p)}break
  }
  case 'expense':v.expenses.push({title:data.title.trim(),amount:+data.amount,day:data.day});if(save('Расход · '+v.name)){render();visit(v)}break;
  case 'visitForm':submitVisit(form,data,v);break;
 }
});
dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return;
 const box=dialog.getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismissSheet()
});
dialog.addEventListener('close',()=>{if(!dialog.open){refreshDay();dialog.innerHTML='';remotePending=null;pendingRestore=null}});
render();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{storeError='Не удалось подготовить офлайн-режим. Проверьте подключение.';render()});
startSync();
function refreshDay(){
 const d=currentDay();
 if(today!==d&&!dialog.open){if(selected===today)selected=d;today=d;render()}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshDay();synchronize()}});
setInterval(refreshDay,60000);

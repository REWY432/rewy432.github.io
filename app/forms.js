function notify(text){
 clearTimeout(timer);
 $('#message').textContent=text;
 timer=setTimeout(()=>$('#message').textContent='',2900);
}
function modal(title,html,back=''){
 const nested=dialog.open;
 cancelDismissal();
 dialog.innerHTML=`<div class="modal-head">${back?btn(back,'ArrowLeft','Назад'):''}<h2 id="modal-heading">${title}</h2>${btn('close','X','Закрыть')}</div><div class="content">${html}</div>`;
 dialog.classList.toggle('draggable',!dialog.querySelector('form,input,textarea,select'));
 if(!nested)dialog.showModal();
 else appear(dialog.querySelector('.content'),0,8);
 $('#message').textContent='';
 dialog.scrollTop=0;
}
function identity(v){
 return `<div class="identity">${avatar(v)}<div><h2>${esc(v.name)}</h2><small>${esc(v.breed)} · ${sizes[v.size]} порода</small></div></div>`
}

const line=(label,value,cls='')=>`<div class="line ${cls}"><span>${label}</span><b>${value}</b></div>`;
const action=(a,text,cls='secondary',ic='')=>`<button type="button" class="${cls}" data-a="${a}">${ic?icon(ic,18):''}${text}</button>`;
const field=(name,title,value='',opts='')=>`<label>${title}<input name="${name}" value="${esc(value)}" ${opts}></label>`;
const amountField=(name,title,value='',min=0,max=9999999)=>field(name,title,value,`type="number" inputmode="numeric" min="${min}" max="${max}" required`);
const dateField=(name,title,value,opts='')=>field(name,title,value,'type="date" required '+opts);
const select=(name,title,entries,value)=>`<label>${title}<select name="${name}">${entries.map(([id,text])=>`<option value="${id}" ${value==id?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
const area=(name,title,text)=>`<label>${title}<textarea name="${name}" rows="2" maxlength="800">${esc(text)}</textarea></label>`;
const submit=label=>`<button class="primary">${label}</button>`;
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
const required='required pattern=".*\\S.*" maxlength="60"';
const stay=v=>`<div class="stay"><div><small>Заезд</small>${full(v.start)}</div>${icon('ArrowRight',17)}<div><small>Выезд</small>${full(v.end)}</div></div>`;
const petOptions=()=>db.pets.map(p=>[p.id,p.name+' · '+p.breed+(p.owner?' · '+p.owner:'')]);
function nameFields(p){
 return pair(field('nickname','Кличка',p?.name,required),field('breed','Порода',p?.breed,required))
}
function profileFields(p={}){
 return field('owner','Имя хозяина',p.owner,'maxlength="85"')+pair(field('phone','Телефон',p.phone,'type="tel" maxlength="30"'),field('telegram','Telegram',p.telegram,'placeholder="@username" maxlength="80"'))+
 pair(field('age','Возраст',p.age,'placeholder="2 года" maxlength="30"'),amountField('loyalty','Скидка, %',p.loyalty||0,0,100))+
 field('rate','Индивидуальный тариф, ₽ в день',p.rate||'','type="number" min="1" max="9999999" placeholder="По размеру породы"')+
 area('food','Кормление',p.food)+area('walk','Прогулки',p.walk)+area('care','Указания владельца',p.care)
}
function profileFrom(data){
 return {name:data.nickname.trim(),breed:data.breed.trim(),size:+data.size,owner:data.owner.trim(),phone:data.phone.trim(),telegram:data.telegram.trim(),age:data.age.trim(),loyalty:+data.loyalty,rate:+data.rate,food:data.food.trim(),walk:data.walk.trim(),care:data.care.trim()}
}
function editPet(p){
 modal(p?'Изменить профиль':'Новый питомец',`<form id="petForm" data-id="${p?.id||''}">${nameFields(p)}${duplicateButton}${select('size','Размер породы',Object.entries(sizes),p?.size??1)}${profileFields(p)}${submit('Сохранить питомца')}</form>`+(p&&!group(p.id).length?action('removePet:'+p.id,'Удалить профиль','danger'):''),p?'profile:'+p.id:'')
}
function petStatsPanel(p,items){
 const s=petStats(p,items),change=s.change;
 const metric=(title,value)=>`<div><small>${title}</small><b>${value}</b></div>`;
 return `<section class="pet-stats">
 <h3>Статистика питомца</h3>
 <div class="pet-totals">
  <small>Доход от проживания</small><strong>${money(s.income)}</strong>
  <div class="pet-metrics">
   ${metric('Завершено визитов',s.count)}${metric('Дней проживания',s.stayDays)}
   ${metric('Скидки',money(s.savings))}${metric('В среднем за день',s.average===null?'—':money(s.average))}
  </div>
 </div>
 ${s.count?'':'<p class="hint">Итоги появятся после первого завершённого визита.</p>'}
 <div class="rate-history">
  <small>Последнее изменение тарифа</small>
  ${change?`<b>${money(change.from)} ${icon('ArrowRight',16)} ${money(change.to)}</b>
  <small>${change.inferred?'По дате заезда':'По настройкам'} · ${full(change.day)}</small>`:'<b>Нет данных об изменениях</b>'}
 </div>
 <details><summary>Начисления и платежи</summary>
 ${line('За проживание',money(s.income))}
 ${line('Возмещение покупок',money(s.reimbursed))}
 ${line('Доход по завершённым визитам',money(s.income+s.reimbursed))}
 ${line('Получено за всё время',money(s.received))}
 <p class="hint">Доход и средняя цена учитывают скидки и наценки по завершённым визитам. В платежи входят предоплаты за будущие визиты за вычетом возвратов.${s.unchecked?' Без сверки оплаты: '+s.unchecked+'.':''}</p>
 </details></section>`
}
function profile(p,back=''){
 const items=group(p.id).sort((a,b)=>b.start.localeCompare(a.start));
 const phone=(p.phone||'').replace(/[^\d+]/g,''),username=(p.telegram||'').replace(/^@/,'');
 const notes=[['Кормление',p.food],['Прогулки',p.walk],['Указания владельца',p.care]].filter(r=>r[1]).map(([t,s])=>`<p class="note"><b>${t}</b><br>${esc(s)}</p>`).join('');
 modal('Профиль питомца',identity(p)+`<div class="line"><span>${esc(p.age||'Возраст не указан')}</span>${action('editPet:'+p.id,'Изменить','link','Pencil')}</div>
 <div class="note"><strong>${esc(p.owner||'Хозяин не указан')}</strong><div class="contacts">${phone?`<a href="tel:${phone}">${esc(p.phone)}</a>`:''} ${/^\w+$/.test(username)?`<a href="https://t.me/${username}" target="_blank" rel="noopener noreferrer">@${username}</a>`:esc(p.telegram)}</div></div>
 ${line('Тариф в день',money(p.rate||prices[p.size]))}${p.loyalty?line('Скидка',p.loyalty+'%'):''}
 ${action('repeat:'+p.id,'Новый визит','primary','Plus')}
 ${petStatsPanel(p,items)}${notes}
 <h3>История · ${items.length}</h3>${list(items)}`,back)
}
function bill(v){
 if(v.status==='cancelled')return line('К возврату',money(paid(v)),'sum');
 const due=balance(v);
 return line(days(term(v))+' × '+money(v.price),money(term(v)*v.price))+pricingLine(v)+
 (discount(v)?line('Скидка','− '+money(discount(v))):'')+
 v.expenses.map(e=>line(esc(e.title),'+ '+money(e.amount))).join('')+
 (v.legacyAdjustment?line('Сверка с исходной таблицей',money(v.legacyAdjustment)):'')+
 line('Стоимость визита',money(total(v)),'sum')+(v.unverified?'<p class="note">Оплата не сверена. В старой таблице нет данных о платежах.</p>':line('Получено',money(paid(v)))+
 line(due<0?'К возврату':due?'Осталось получить':'Всё оплачено',money(Math.abs(due)),due?'orange':'green'))
}
function visit(v){
 if(v.status==='cancelled')return cancelledView(v);
 const id=v.id,due=balance(v),pending=['tentative','wait'].includes(v.status);
 const status={done:'Вернуть на передержку',active:'Завершить визит',booked:'Отметить заезд',wait:'Подтвердить бронь',tentative:'Подтвердить бронь'};
 modal('Визит',identity(v)+`<div class="line"><strong class="green">${needsCheckout(v)?'Проверить выезд':labels[visitStatus(v)]}</strong>${action('edit:'+id,'Изменить','link','Pencil')}</div>
 ${stay(v)}${v.note?`<p class="note">${esc(v.note)}</p>`:''}${bill(v)}
 ${!pending?action('bookingImage:'+id,'Карточка для хозяина','secondary','ReceiptText'):''}
 ${['active','booked'].includes(visitStatus(v))?'<div class="quick">'+action('extend:'+id,'Продлить','','Plus')+action('ical:'+id,'На iPhone','','CalendarPlus')+'</div>':''}
 ${action('payments:'+id,v.unverified?'Сверить оплату':due>0?'Внести оплату':due<0?'Оформить возврат':'История оплат','primary','Wallet')}
 <div class="actions">${action('profile:'+v.petId,'Профиль','','Dog')}${action('receipt:'+id,'Выездной лист','','ReceiptText')}${action('expense:'+id,'Расход','','Plus')}${action('payments:'+id,'Платежи','','History')}</div>
 ${pending&&warning({...v,status:'booked'})?'<p class="warning">'+warning({...v,status:'booked'})+'</p>':''}${action('status:'+id,status[visitStatus(v)])}
 ${v.status!=='done'?action('cancelBooking:'+id,visitStatus(v)==='active'?'Оформить отмену':'Отменить бронь','danger'):''}`)
}
function payments(v){
 const due=balance(v),history=v.payments.map(p=>line(esc(p.kind)+' · '+esc(p.method)+'<br><small>'+full(p.day)+'</small>',money(p.amount))).join('');
 if(v.status==='cancelled'&&!paid(v))return modal('История оплат',identity(v)+(history||empty('Нет платежей')),'visit:'+v.id);
 modal('Платежи',identity(v)+bill(v)+`${v.unverified?action('unpaid:'+v.id,'Подтвердить, что оплаты не было'):''}<form id="payment" data-id="${v.id}">
 ${pair(select('kind','Тип',v.status==='cancelled'?[['Возврат','Возврат']]:[['Оплата','Оплата'],['Предоплата','Предоплата'],...(paid(v)>0?[['Возврат','Возврат']]:[])],due<0?'Возврат':visitStatus(v)==='booked'?'Предоплата':'Оплата'),amountField('amount','Сумма, ₽',Math.abs(due)||'',1,1e10))}
 ${pair(select('method','Способ',methods.map(m=>[m,m]),methods[0]),dateField('day','Дата',v.unverified&&v.end<today?v.end:today,'max="'+today+'"'))}
 <div class="form-error"></div>${submit('Сохранить платёж')}</form>${history?'<h3>История оплат</h3>'+history:''}`,'visit:'+v.id)
}
function newVisit(v,p,dates){
 p=p||pet(v?.petId);
 const start=v?.start||dates?.start||(page==='calendar'?selected:today);
 const end=v?.end||dates?.end||add(start,1),size=p?.size??1;
 const status=v?visitStatus(v):(start>today?'booked':end<today?'done':'active');
 modal(v?'Изменить визит':'Новый визит',`<form id="visitForm" data-id="${v?.id||''}">
 ${v?identity(p):`<input type="hidden" name="pet" value="${p?.id??''}">
 <button class="pick-guest" type="button" data-a="pickGuest" aria-haspopup="dialog">${petChoice(p)}</button>
 <button type="button" class="link new-guest" data-a="newGuest" ${p||!db.pets.length?'hidden':''}>${icon('Plus',17)}Новый питомец</button>`}
 <fieldset id="newPet" ${p||db.pets.length?'hidden disabled':''}>${nameFields()}${select('size','Размер породы',Object.entries(sizes),1)}<details><summary>Хозяин, уход и скидка</summary>${profileFields()}</details>${duplicateButton}</fieldset>
 <input type="hidden" name="start" value="${start}"><input type="hidden" name="end" value="${end}">
 <button type="button" class="choose-dates" data-a="chooseDates" aria-haspopup="dialog"></button>
 ${select('status','Статус',Object.entries(labels),status)}
 ${pricingOptions(v)}
 ${pair(amountField('price','Цена за день, ₽',v?.price??(p?.rate||prices[size]),0),amountField('discount','Скидка, ₽',v?.discount||0,0,1e10))}
 ${!v?`<details><summary>Внести предоплату</summary>${pair(amountField('advance','Сумма, ₽',0),select('method','Способ',methods.map(m=>[m,m]),methods[0]))}</details>`:''}
 ${area('note','Комментарий к визиту',v?.note)}
 <div class="preview"></div><div class="form-error"></div>
 ${submit(v?'Сохранить изменения':'Добавить визит')}
 ${v?action('remove:'+v.id,'Удалить визит','danger'):''}
 </form>`,v?'visit:'+v.id:'');
 updatePreview($('#visitForm'))
}
// The calendar and the form use the same pricing rules, including existing expenses.
function quoteVisit(form,start,end){
 const f=form.elements,v=byId(form.dataset.id),p=pet(v?.petId||f.pet?.value);
 const price=+f.price.value,n=delta(start,end)+1;
 const percent=v?v.discountPercent:p?p.loyalty||0:+f.loyalty.value;
 const tariff=snapshotRates(form,p,v);
 const gross=lodging({start,end,price,tariff});
 const discount=(!v||percent)&&!form.dataset.manual?Math.max(0,Math.round(gross*percent/100)):+f.discount.value;
 const obj={...v,petId:p?.id,start,end,status:f.status.value,price,discount,tariff,expenses:v?.expenses||[],payments:v?.payments||[]};
 const {free,duplicate,blocked}=availability(start,end,v?.id,p?.id);
 return {obj,n,free,duplicate,blocked}
}
function updatePreview(form,changed=''){
 const f=form.elements,v=byId(form.dataset.id);
 const p=pet(v?.petId||f.pet?.value);
 if(changed==='pet'){
  $('#newPet').hidden=$('#newPet').disabled=!!p
 }
 if(changed==='price')form.dataset.priceManual='1';
 if(['pet','size','rate'].includes(changed)&&!form.dataset.priceManual)f.price.value=(p?p.rate:+f.rate?.value)||prices[p?.size??f.size.value];
 const start=f.start.value,end=f.end.value;

 if((changed==='start'||changed==='end')&&start&&!form.dataset.status){
  if(!v)f.status.value=start>today?'booked':end<today?'done':'active';
  else if(['booked','active'].includes(v.status))f.status.value=start>today?'booked':'active'
 }
 if(changed==='status')form.dataset.status='true';
 if(changed==='discount')form.dataset.manual='true';
 const {obj,n,free}=quoteVisit(form,start,end);
 if(!form.dataset.manual)f.discount.value=obj.discount;
 const problem=n>0?warning(obj):'Проверьте даты заезда и выезда.';
 form.querySelector('.choose-dates').innerHTML=`${icon('CalendarRange',22)}<span><small>Заезд</small>${full(start)}</span>${icon('ArrowRight',16)}<span><small>Выезд</small>${full(end)}</span>${icon('ChevronRight',16)}`;
 $('.preview').innerHTML=n>0?(obj.tariff?line(days(n)+' × '+money(obj.price),money(n*obj.price))+pricingLine(obj)+line('Итого со скидками',money(total(obj))):line(days(n)+' × '+money(obj.price),money(total(obj))))+'<small>Оба дня включены. '+(free>0?'Свободно мест до брони — '+free:'Свободных мест нет')+'</small>'+(obj.discount||extra(obj)?line('Скидка и расходы учтены',''):'')+line('Остаток',money(balance(obj)-(+f.advance?.value||0))):'';
 const error=problem||(obj.discount>lodging(obj)?'Скидка превышает стоимость проживания.':'')||(+f.advance?.value>total(obj)?'Предоплата превышает стоимость.':'');
 $('.form-error').textContent=error;
 return !error
}
function submitVisit(form,data,v){
 if(!v&&!data.pet&&form.querySelector('#newPet').disabled){openGuestPicker(form);return}
 if(!updatePreview(form)){$('.form-error').scrollIntoView({block:'center'});return}
 let p=pet(v?.petId||data.pet);
 if(!p&&!form.dataset.confirmed&&!confirmGuest(form))return;
 if(!p){p={id:uid(),...profileFrom(data)};db.pets.push(p)}
 const obj={petId:p.id,discountPercent:form.dataset.manual?0:v?v.discountPercent||0:p.loyalty||0,start:data.start,end:data.end,status:data.status,note:data.note.trim(),price:+data.price,discount:+data.discount};
 const tariff=snapshotRates(form,pet(v?.petId||data.pet),v);
 if(tariff)obj.tariff=tariff;
 else if(v)delete v.tariff;
 if(v)Object.assign(v,obj);
 else visits.unshift({...obj,id:uid(),expenses:[],payments:+data.advance?[{kind:'Предоплата',amount:+data.advance,method:data.method,day:today}]:[]});
 filter=needsCheckout(obj)?'all':visitTab(obj);
 selected=obj.start;search='';
 if(save((v?'Изменён визит · ':'Новый визит · ')+p.name)){
  changePage(page==='calendar'?'calendar':'home');notify(v?'Изменения сохранены':'Визит добавлен')
 }
}

'use strict';
function extension(v,end=add(v.end,1)){
 const earliest=add(v.end,1);
 modal('Продлить визит',identity(v)+stay(v)+
 '<form id="extend" data-id="'+v.id+'"><div class="quick">'+[1,2,3].map(n=>action('plusDay:'+v.id+':'+n,'+ '+days(n),'')).join('')+'</div>'+
 dateField('end','Новый выезд',end,'min="'+earliest+'"')+
 '<div class="preview"></div><div class="form-error"></div>'+submit('Подтвердить продление')+'</form>','visit:'+v.id);
 previewExtension($('#extend'))
}
function previewExtension(form){
 const v=byId(form.dataset.id),end=form.elements.end.value;
 const next=validDate(end)&&end>v.end?reschedule(v,end):null;
 const error=next?warning(next):'Укажите дату позже текущего выезда.';
 form.querySelector('.preview').innerHTML=next?line('Добавлено',days(delta(v.end,end)))+line('Изменение цены',money(total(next)-total(v)))+line('Итого',money(total(next)))+line(balance(next)<0?'К возврату':'Остаток',money(Math.abs(balance(next)))):'';
 form.querySelector('.form-error').textContent=error;
 form.querySelector('.primary').disabled=!!error;
 return error?null:next
}
function cancelView(v){
 modal('Отмена брони',identity(v)+stay(v)+line('Получено',money(paid(v)))+
 '<form id="cancelBooking" data-id="'+v.id+'">'+area('reason','Причина отмены','')+
 (paid(v)>0?amountField('returned','Сумма возврата сейчас, ₽',0,0,paid(v))+select('method','Способ возврата',methods.map(m=>[m,m]),methods[0]):'')+
 '<p class="note">Место освободится. История сохранится в архиве. Запишите только фактический возврат. Приложение не переводит деньги. Невозвращённый остаток будет виден в финансах.</p>'+
 submit('Подтвердить отмену')+'</form>','visit:'+v.id)
}
function cancelledView(v){
 modal('Бронь отменена',identity(v)+stay(v)+'<p class="note">'+full(v.cancelled.day)+' · '+esc(v.cancelled.reason)+'</p>'+
 line('Стоимость до отмены',money(v.cancelled.original))+
 line('Всего получено',money(sum(v.payments.filter(p=>p.amount>0))))+line('Возвращено',money(-sum(v.payments.filter(p=>p.amount<0))||0))+
 line('Осталось вернуть',money(paid(v)),'sum')+
 v.expenses.map(e=>line(esc(e.title),money(e.amount))).join('')+
 (v.note?'<p class="note">'+esc(v.note)+'</p>':'')+
 action('payments:'+v.id,paid(v)?'Записать возврат':'История оплат','primary','Wallet')+
 action('repeat:'+v.petId,'Новый визит','secondary','Plus'))
}
function limitsView(){
 const start=page==='calendar'?selected:today;
 modal('Закрытые даты',`<p class="note">Укажите 0 мест для выходных или отпуска. Можно оставить часть мест. Действующие визиты сохранятся.</p>
 <form id="limits">${pair(dateField('start','С',start),dateField('end','По включительно',start))}
 ${amountField('count','Всего доступно мест',0,0,db.capacity)}
 ${field('note','Причина','','maxlength="100" placeholder="Например, отпуск"')}
 <div class="form-error"></div>${submit('Установить ограничение')}</form>
 ${(db.limits||[]).map(r=>action('lift:'+r.id,'<span>'+full(r.start)+' — '+full(r.end)+'<br><small>'+(r.count?'Мест: '+r.count:'Закрыто')+' · '+esc(r.note)+'</small></span>Снять','option')).join('')}`)
}
function tariffSettings(){
 const t=db.tariff||{weekend:0,holiday:0,long:0,after:7,family:0,special:[]};
 modal('Умные тарифы',`<form id="smart">
 <p class="note">Нулевое значение отключает правило. Изменения действуют для новых визитов. Сохранённые визиты продлеваются по согласованным правилам.</p>
 <h3>Наценки за день</h3>
 ${pair(amountField('weekend','Сб и Вс, %',t.weekend,0,500),amountField('holiday','31 дек — 8 янв, %',t.holiday,0,500))}
 <div id="seasons">${t.special.map(seasonFields).join('')}</div>
 ${action('season','Добавить особый период','secondary','Plus')}
 <p class="hint">Особые даты важнее новогодних, новогодние важнее выходных. Наценки не складываются.</p>
 <h3>Скидки</h3>
 ${pair(amountField('after','От скольких дней',t.after,1,9999),amountField('long','За весь срок, %',t.long,0,100))}
 ${amountField('family','Вторая и следующие собаки, %',t.family,0,100)}
 <p class="note">Скидка за несколько собак действует на совпадающие дни новой брони при одинаковом телефоне или Telegram хозяина. Учитываются подтверждённые визиты. Скидки применяются по очереди, затем учитывается личная скидка.</p>
 <div class="form-error"></div>${submit('Сохранить правила')}</form>`,'settings')
}
function seasonFields(r={start:today,end:today,percent:0}){
 return '<fieldset class="season">'+pair(dateField('from','С',r.start),dateField('to','По',r.end))+pair(amountField('percent','Наценка, %',r.percent,0,500),action('dropSeason','Убрать','danger'))+'</fieldset>'
}
const usesRules=t=>!!(t&&(t.holiday||t.weekend||t.long||t.family||t.special.length));
function snapshotRates(form,p,v){
 const mode=form.elements.pricing?.value;
 if(mode==='saved')return v.tariff;
 if(mode!=='auto'||!usesRules(db.tariff))return null;
 const contact=p||{phone:form.elements.phone.value,telegram:form.elements.telegram.value};
 const phone=x=>x.phone?.replace(/\D/g,'');
 const tg=x=>x.telegram?.trim().toLowerCase().replace(/^@/,'');
 const shared=[];
 if(db.tariff.family)for(const other of visits){
  if(other.id===v?.id||other.petId===p?.id||!holds(other))continue;
  const owner=pet(other.petId);
  if(phone(contact)&&phone(contact)===phone(owner)||tg(contact)&&tg(contact)===tg(owner))shared.push({start:other.start,end:other.end})
 }
 return {...db.tariff,shared}
}
function pricingOptions(v){
 if(!v?.tariff&&!usesRules(db.tariff))return '';
 const opts=[['flat','Одинаковая цена на все дни']];
 if(v?.tariff)opts.unshift(['saved','Согласованные правила']);
 if(usesRules(db.tariff))opts.push(['auto','Текущие умные тарифы']);
 return select('pricing','Расчёт цены',opts,v?v.tariff?'saved':'flat':'auto')
}
function pricingLine(v){
 const deltaPrice=lodging(v)-term(v)*v.price;
 return v.tariff?line('Поправка по тарифам',(deltaPrice>0?'+':'')+money(deltaPrice)):''
}
function saveRules(form,data){
 const special=[];
 for(const row of form.querySelectorAll('.season')){
  const start=row.querySelector('[name=from]').value,end=row.querySelector('[name=to]').value;
  if(end<start||special.some(s=>s.start<=end&&s.end>=start)){
   form.querySelector('.form-error').textContent='Проверьте даты. Особые периоды не должны пересекаться.';return
  }
  special.push({start,end,percent:+row.querySelector('[name=percent]').value})
 }
 db.tariff={special,weekend:+data.weekend,holiday:+data.holiday,long:+data.long,after:+data.after,family:+data.family};
 if(refresh('Умные тарифы'))notify('Тарифы сохранены')
}
function saveLimit(form,data){
 const {start,end,note}=data,count=+data.count;
 if(end<start||(db.limits||[]).some(r=>r.start<=end&&r.end>=start)){
  form.querySelector('.form-error').textContent='Проверьте даты. Сначала снимите пересекающееся ограничение.';return
 }
 db.limits=[...(db.limits||[]),{id:uid(),start,end,note:note.trim(),count}].sort((a,b)=>a.start.localeCompare(b.start));
 if(refresh('Ограничение мест'))notify(count?'Лимит мест сохранён':'Даты закрыты')
}

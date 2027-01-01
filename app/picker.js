'use strict';
const duplicateButton='<button type="button" data-a="duplicates" class="duplicate-hint" hidden></button>';
const petText=value=>String(value??'').toLowerCase().replace(/ё/g,'е').replace(/[-‑–\s]+/g,' ').trim();
const phoneDigits=value=>String(value??'').replace(/\D/g,'');
const contactPhone=value=>phoneDigits(value).replace(/^[78](?=\d{10}$)/,'');
function ownerHint(p){
 const suffix=phoneDigits(p.phone).slice(-4);
 return [p.owner,suffix?'•• '+suffix:''].filter(Boolean).join(' · ')
}
function matchesPet(p,query){
 const digits=phoneDigits(query);
 if(digits&&/^[+\d\s().–-]+$/.test(query)){
  return phoneDigits(p.phone).includes(digits)||contactPhone(p.phone).includes(contactPhone(query))
 }
 const text=petText([p.name,p.breed,p.owner,p.telegram,phoneDigits(p.phone)].join(' '));
 return petText(query).split(' ').every(word=>text.includes(word))
}

// Build once per picker opening. Future bookings and unconfirmed stays are not visits.
function guestHistory(){
 const history=new Map();
 for(const v of visits){
  if(v.start>today||!(v.status==='done'||visitTab(v)==='active'))continue;
  const key=String(v.petId),item=history.get(key)||{count:0,last:v};
  item.count++;
  if(v.start>item.last.start||v.start===item.last.start&&v.end>item.last.end)item.last=v;
  history.set(key,item)
 }
 return history
}
function previousStay(v,detail=false){
 if(!v)return '<small>Первый визит</small>';
 const dateText=v.start===v.end?full(v.end):month(v.start)===month(v.end)?
  Number(v.start.slice(-2))+' – '+full(v.end):(v.start.slice(0,4)===v.end.slice(0,4)?short(v.start):full(v.start))+' – '+full(v.end);
 const average=Math.round(net(v)/term(v));
 const adjusted=detail&&average!==v.price;
 return `<small class="previous">${v.status==='done'?(detail?'Последний визит · ':''):'Сейчас · '}${dateText}</small>
 <small class="last-rate">${detail?(v.status==='done'?'Прошлый тариф · ':'Тариф визита · '):''}<span>${money(v.price)}/день</span></small>
 ${adjusted?'<small>С учётом скидок и наценок в среднем '+money(average)+'/день</small>':''}`
}
function guestInfo(p,item,detail=false){
 const owner=ownerHint(p);
 return `${avatar(p)}<span class="guest-info"><b>${esc(p.name)}</b>
 <small>${esc(p.breed)}${owner?' · '+esc(owner):''}</small>
 ${previousStay(item?.last,detail)}</span>`
}
function petChoice(p){
 if(!p)return icon('Search',21)+'<span>Выбрать питомца<small>Кличка, порода, хозяин или телефон</small></span>'+icon('ChevronRight',18);
 return guestInfo(p,guestHistory().get(String(p.id)),true)+icon('ChevronRight',18)
}
function chooseGuest(form,p,name=''){
 const f=form.elements;
 const changed=f.pet.value!==String(p?.id??'');
 f.pet.value=p?.id??'';
 form.querySelector('[data-a=pickGuest]').innerHTML=petChoice(p);
 const create=form.querySelector('[data-a=newGuest]');
 create.hidden=true;
 const fields=form.querySelector('#newPet');
 fields.hidden=fields.disabled=!!p;
 if(!p&&name)f.nickname.value=name;
 updatePreview(form,changed?'pet':'');
 if(!p){
  const focus=f.nickname.value?f.breed:f.nickname;
  focus.focus();
  duplicateHint(form)
 }else form.querySelector('[data-a=pickGuest]').scrollIntoView({block:'nearest'})
}
function guestSheet(title,html){
 const sheet=document.createElement('dialog');
 sheet.className='guest-sheet';
 sheet.setAttribute('aria-labelledby','guest-heading');
 sheet.innerHTML=`<div class="modal-head"><h2 id="guest-heading">${title}</h2><button type="button" class="icon" data-dismiss aria-label="Закрыть">${icon('X')}</button></div>${html}`;
 document.body.append(sheet);
 sheet.addEventListener('close',()=>sheet.remove(),{once:true});
 sheet.addEventListener('click',e=>{
  if(e.target.closest('[data-dismiss]'))sheet.close();
  if(e.target===sheet){
   const r=sheet.getBoundingClientRect();
   if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)sheet.close()
  }
 });
 return sheet
}
function openGuestPicker(form){
 const history=guestHistory();
 const info=p=>history.get(String(p.id));
 const all=[...db.pets].sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'}));
 const recent=all.filter(info).sort((a,b)=>info(b).last.start.localeCompare(info(a).last.start));
 const groups={recent:recent.slice(0,5),regular:recent.filter(p=>info(p).count>=2).sort((a,b)=>info(b).count-info(a).count),all};
 let groupName=recent.length?'recent':'all';
 const sheet=guestSheet('Выбор питомца',`<div class="guest-tools">
 <label class="find">${icon('Search',19)}<input type="search" autocomplete="off" enterkeyhint="search" placeholder="Кличка, порода, хозяин, телефон" aria-label="Найти собаку"></label>
 <button class="add-guest" type="button">${icon('Plus',18)}<span></span></button>
 <div class="tabs">${[['recent','Недавние'],['regular','Частые'],['all','Все · '+all.length]].map(([key,title])=>`<button type="button" data-group="${key}">${title}</button>`).join('')}</div>
 <small class="guest-count" role="status"></small></div>
 <div class="guest-list"></div>`);
 const input=sheet.querySelector('input'),list=sheet.querySelector('.guest-list');
 let typedName='';
 function draw(){
  const query=input.value.trim(),key=petText(query);
  const rank=p=>petText(p.name)===key?0:petText(p.name).startsWith(key)?1:2;
  const rows=query?all.filter(p=>matchesPet(p,query)).sort((a,b)=>rank(a)-rank(b)):groups[groupName];
  typedName=/^[^\d@+]{1,60}$/u.test(query)&&(!rows.length||rows.some(p=>petText(p.name)===key))?query:'';
  sheet.querySelector('.tabs').hidden=!!query;
  for(const tab of sheet.querySelectorAll('[data-group]')){
   const active=tab.dataset.group===groupName;
   tab.setAttribute('aria-pressed',String(active));
   tab.querySelector('.marker')?.remove();
   if(active)tab.insertAdjacentHTML('afterbegin','<i class="marker"></i>')
  }
  sheet.querySelector('.guest-count').textContent=query?'Найдено: '+rows.length:'';
  sheet.querySelector('.add-guest span').textContent=typedName?'Добавить «'+typedName+'»':'Добавить нового питомца';
  let letter='';
  list.innerHTML=rows.map(p=>{
   const initial=Array.from(p.name.trim())[0].toUpperCase(),item=info(p);
   const heading=!query&&groupName==='all'&&letter!==initial?'<h3>'+esc(initial)+'</h3>':'';
   letter=initial;
   const selected=String(p.id)===form.elements.pet.value;
   return heading+`<button type="button" class="guest-row" data-guest="${p.id}" aria-pressed="${selected}">
   ${guestInfo(p,item)}<span class="guest-side">${icon(selected?'Check':'ChevronRight',18)}
   ${item?'<small>'+num(item.count,'визит','визита','визитов')+'</small>':''}</span></button>`
  }).join('')||empty(query?'Питомец не найден':groupName==='regular'?'Пока нет частых гостей':'Список пуст',query?'Можно добавить новый профиль выше.':groupName==='regular'?'Здесь появятся питомцы с двумя и более визитами.':'');
  list.scrollTop=0
 }
 input.addEventListener('input',draw);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}});
 sheet.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.group){groupName=button.dataset.group;draw();return}
  if(button.dataset.guest){sheet.close();chooseGuest(form,pet(button.dataset.guest));return}
  if(button.matches('.add-guest')){
   sheet.close();chooseGuest(form,null,typedName)
  }
 });
 // Keep the scrollable results above the software keyboard on phones.
 const viewport=window.visualViewport;
 function fit(){
  if(viewport.scale!==1||innerWidth>=480)return;
  sheet.style.bottom=Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px';
  sheet.style.maxHeight=Math.floor(viewport.height*.97)+'px'
 }
 if(viewport){
  viewport.addEventListener('resize',fit);
  viewport.addEventListener('scroll',fit);
  sheet.addEventListener('close',()=>{
   viewport.removeEventListener('resize',fit);
   viewport.removeEventListener('scroll',fit)
  },{once:true});
  fit()
 }
 draw();sheet.showModal()
}

function possibleDuplicates(form){
 const f=form.elements,phone=contactPhone(f.phone.value);
 const name=petText(f.nickname.value),breed=petText(f.breed.value);
 return db.pets.filter(p=>!(form.id==='petForm'&&p.id==form.dataset.id)&&(
  name&&breed&&petText(p.name)===name&&petText(p.breed)===breed||
  phone.length>=7&&contactPhone(p.phone)===phone))
}
function duplicateHint(form){
 const hint=form.querySelector('.duplicate-hint');
 if(!hint)return;
 const found=possibleDuplicates(form);
 hint.hidden=!found.length;
 hint.textContent=found.length?'Возможное совпадение · '+found.map(p=>p.name).slice(0,3).join(', ')+'. Проверить':''
}
function confirmGuest(form){
 const found=possibleDuplicates(form);
 if(!found.length)return true;
 const history=guestHistory(),booking=form.id==='visitForm',editing=!booking&&form.dataset.id;
 const sheet=guestSheet('Проверить совпадение',`<div class="guest-list">
 <p class="note">Совпали кличка и порода или телефон хозяина. У одного хозяина может быть несколько собак.</p>
 ${found.map(p=>`<button class="guest-row" type="button" data-match="${p.id}" ${editing?'disabled':''}>${guestInfo(p,history.get(String(p.id)))}${editing?'':icon('ChevronRight',16)}</button>`).join('')}
 </div><div class="guest-confirm">
 ${editing?'':'<p class="hint">'+(booking?'Выберите существующего питомца выше или создайте отдельный профиль.':'Открытие существующего профиля закроет черновик.')+'</p>'}
 <button class="primary" data-save>${editing?'Сохранить изменения':booking?'Создать нового и сохранить визит':'Создать отдельный профиль'}</button>
 <button class="secondary" data-dismiss>Вернуться к форме</button></div>`);
 sheet.addEventListener('click',e=>{
  const row=e.target.closest('[data-match]');
  if(row&&!editing){
   sheet.close();
   const p=pet(row.dataset.match);
   if(booking)chooseGuest(form,p);else profile(p)
  }else if(e.target.closest('[data-save]')){
   sheet.close();
   form.dataset.confirmed='1';
   try{form.requestSubmit()}finally{delete form.dataset.confirmed}
  }
 });
 sheet.showModal();
 return false
}

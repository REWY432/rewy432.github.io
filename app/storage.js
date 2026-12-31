
let theme=readLocal('boarding.theme')||'light',installEvent=null,pendingRestore=null;
function applyTheme(){
 const dark=theme==='dark'||theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches;
 document.documentElement.dataset.theme=dark?'dark':'light';
 $('meta[name=theme-color]').content=dark?'#12211d':'#f6f7f3'
}
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyTheme);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});
async function install(){
 if(installEvent){const evt=installEvent;installEvent=null;await evt.prompt();return}
 modal('Установка',`<p class="note">${location.protocol==='file:'?'Для установки на телефон откройте веб-версию приложения по HTTPS. Этот HTML работает отдельно, без установки.':'Откройте меню браузера и выберите «Установить приложение» или «На экран Домой». На iPhone используйте «Поделиться» в Safari.'}</p><p class="note">База привязана к браузеру и адресу. Перед переносом сохраните копию или настройте синхронизацию.</p>`,'settings')
}
function settings(){
 modal('Настройки',`<h3>Оформление</h3>${tabs('theme',[['light','Светлое'],['dark','Тёмное'],['auto','Системное']],theme)}
 <div class="quick">${action('smart','Умные тарифы','','Percent')}${action('limits','Закрытые даты','','CalendarDays')}</div>
 ${action('ical','Календарь iPhone','secondary','CalendarPlus')}
 <form id="rates">${amountField('capacity','Количество мест',db.capacity,1,999)}
 <h3>Стоимость дня</h3>${prices.map((p,i)=>amountField('p'+i,sizes[i]+' порода, ₽',p,1).replace('<label>','<label class="price">')).join('')}
 ${submit('Сохранить настройки')}</form>
 <h3>Данные и устройства</h3>
 ${[['journal','Журнал и восстановление','History'],['backup','Резервная копия','Database'],['sync','Синхронизация','Cloud'],['install','На главный экран','Smartphone']].map(([a,t,i])=>action(a,`${icon(i,19)}<span>${t}</span>${icon('ChevronRight',16)}`,'option')).join('')}
 <p class="note">${syncConfig?'Данные синхронизируются с Google Таблицей. Журнал хранится на этом устройстве.':'Данные хранятся на этом устройстве. Для связи с Google Таблицей откройте ссылку из личного QR-кода.'}</p>
 ${syncConfig?'':action('clear','Начать с пустой базы','danger')}`)
}
function historyDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('boarding.pages.history',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('backups',{autoIncrement:true});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error)
 })
}
function dbRequest(req){
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
}
let historyQueue=Promise.resolve(),historyError='';
function snapshot(before,reason){
 const when=Date.now();
 historyQueue=historyQueue.then(async()=>{
  const h=await historyDB();
  const tx=h.transaction('backups','readwrite'),store=tx.objectStore('backups');
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
  store.add({before,when,reason});
  const keys=await dbRequest(store.getAllKeys());
  for(const k of keys.slice(0,-30))store.delete(k);
  await done;h.close()
 }).catch(()=>{historyError='Не удалось записать автокопию. Скачайте копию вручную.';storeError=historyError;render()});
 return historyQueue
}
async function journal(){
 await historyQueue;
 try{
  const h=await historyDB(),st=h.transaction('backups').objectStore('backups');
  const [values,keys]=await Promise.all([dbRequest(st.getAll()),dbRequest(st.getAllKeys())]);h.close();
  modal('Журнал изменений','<p class="note">Хранятся 30 последних автокопий. Можно вернуть всю базу к состоянию перед выбранным действием.</p>'+ (values.map((entry,i)=>action('restore:'+keys[i],`<span>${esc(entry.reason)}<br><small>${new Date(entry.when).toLocaleString('ru-RU')}</small></span>${icon('RotateCcw',17)}`,'option')).reverse().join('')||empty('Изменений пока нет')),'settings')
 }catch{modal('Журнал недоступен','В этом браузере нет доступа к IndexedDB. Используйте резервные копии в файлах.','settings')}
}
function prepareRestore(x,reason){
 validate(x);
 pendingRestore={x,reason};
 modal('Заменить текущую базу?',`<p class="note">${esc(reason)}. В новой базе ${x.pets.length} питомцев и ${x.visits.length} визитов. Будут заменены также платежи, расходы и тарифы. ${syncConfig?'Изменение передастся связанным устройствам.':''}</p>
 ${action('confirmRestore','Заменить базу','primary')}${action('backup','Сначала сохранить копию')}${action('close','Отмена','danger')}`)
}
async function restore(id){
 const h=await historyDB(),entry=await dbRequest(h.transaction('backups').objectStore('backups').get(+id));h.close();
 prepareRestore(JSON.parse(entry.before),'Восстановление до действия «'+entry.reason+'»')
}
function download(file,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const encode=arr=>{let s='';for(const b of new Uint8Array(arr))s+=String.fromCharCode(b);return btoa(s)};
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf=new TextEncoder();
async function seal(text,key){
 const iv=bytes(12);
 return {iv:encode(iv),cipher:encode(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(text)))}
}
async function openBox(box,key){
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(box.iv)},key,decode(box.cipher));
 return new TextDecoder().decode(raw)
}
async function backupKey(pass,salt){
 const base=await crypto.subtle.importKey('raw',utf.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(salt),hash:'SHA-256',iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
function backup(){
 modal('Резервная копия',`<p class="note">В копию входят профили, визиты, расчёты и тарифы. Журнал и код синхронизации остаются на устройстве.</p>
 ${field('password','Пароль для файла (необязательно)','','type="password" autocomplete="off" id="pass"')}
 <small>Без пароля файл можно прочитать напрямую. Забытый пароль восстановить нельзя.</small>
 ${action('export','Скачать копию','primary','Download')}
 <h3>Восстановление из файла</h3><label>Выберите JSON-файл<input type="file" id="importFile" accept=".json,application/json"></label>
 ${action('import','Проверить копию','secondary','Upload')}<div class="form-error"></div>`,'settings')
}
async function backupFile(write){
 try{
  const pass=$('#pass').value;
  if(write){
   let text=saved;
   if(pass){const salt=encode(bytes(16));text=JSON.stringify({salt,...await seal(saved,await backupKey(pass,salt))})}
   download('Передержка-'+today+'.json',new Blob([text],{type:'application/json'}));return
  }
  const file=$('#importFile').files[0];
  if(!file){$('.form-error').textContent='Выберите файл копии.';return}
  const parsed=JSON.parse(await file.text());
  prepareRestore(parsed.cipher?JSON.parse(await openBox(parsed,await backupKey(pass,parsed.salt))):parsed,'Импорт резервной копии')
 }catch{if($('.form-error'))$('.form-error').textContent='Проверьте файл и пароль. Для шифрования нужен защищённый контекст браузера.'}
}

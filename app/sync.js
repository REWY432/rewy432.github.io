const channelKey='boarding.pages.sync';
let syncConfig=JSON.parse(readLocal(channelKey)||'null'),syncBusy=false,syncTimer,syncMessage='',remotePending=null;
const privateCode=()=>syncConfig?syncConfig.endpoint+'.'+syncConfig.code:'';
function syncStatus(){
 const message=!syncConfig?'Только на устройстве':syncBusy?'Синхронизация…':syncConfig.dirty?'Есть несохранённые изменения':syncMessage||'Google Таблицы';
 return `<button type="button" class="cloud-state" data-a="sync">${icon(syncConfig?'Cloud':'CloudOff',17)}<span>${esc(message)}</span>${icon('ChevronRight',15)}</button>`
}
function drawStatus(){
 const bar=$('.cloud-state');if(bar)bar.outerHTML=syncStatus();
 if($('#syncState'))$('#syncState').textContent=syncMessage
}
function syncView(){
 const c=syncConfig;
 modal('Google Таблицы',c?
  `<p id="syncState" class="note">${esc(syncMessage||'Подключена зашифрованная база')}</p>
  ${action('syncNow','Обновить сейчас','primary','Cloud')}
  <p class="note">Сохраняйте код в секрете. Для второго телефона откройте на нём персональную ссылку или введите этот код.</p>
  <details><summary>Код для подключения</summary><textarea aria-label="Код" readonly rows="4">${esc(privateCode())}</textarea></details>
  <p class="hint">После отключения записи останутся на этом устройстве.</p>${action('disconnect','Отключить синхронизацию','danger')}`:
  `<form id="pairing"><p class="note">Откройте личную ссылку из QR-кода или введите код подключения. До подключения изменения сохраняются только в этом браузере.</p>
  <label>Код подключения<textarea rows="3" required name="code" autocomplete="off" spellcheck="false"></textarea></label>
  ${submit('Подключить таблицу')}<div class="form-error"></div></form>`,'settings')
}
const hex=arr=>Array.from(arr,b=>b.toString(16).padStart(2,'0')).join('');
async function requestHub(c,send){
 if(!/^[a-zA-Z0-9_-]{30,200}$/.test(c.endpoint))throw Error('Адрес');
 const raw=decode(c.code);
 if(raw.length!==32)throw Error('Код');
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 const channel=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)));
 const payload={channel,op:send?'save':'load',revision:c.remote};
 if(send)payload.box=await seal(send,key);
 const response=await fetch('https://script.google.com/macros/s/'+c.endpoint+'/exec',{
  method:'POST',body:JSON.stringify(payload),cache:'no-store',credentials:'omit',
  referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000)
 });
 if(!response.ok)throw Error('Сеть');
 const r=await response.json();
 if(!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('Таблица не подключена');
 if(r.box)r.data=validate(JSON.parse(await openBox(r.box,key)));
 return r
}
function remember(c){
 if(!persistLocal(channelKey,JSON.stringify(c)))throw Error('Не удалось сохранить параметры');
 syncConfig=c
}
function showConflict(c,r,joining=false){
 remotePending={c,r};
 modal(joining?'Принять данные таблицы?':'Изменения на двух устройствах',`<p class="note">На устройстве ${visits.length} визитов, в таблице ${r.data.visits.length}. Выберите версию целиком. Сохраните местную копию перед заменой.</p>${action('exportHere','Скачать местную копию')+action('useRemote','Принять из таблицы','primary')+(joining?'':action('useLocal','Заменить копию в таблице','danger'))+action('close','Отложить')}`)
}
function receive(c,r){
 if(!r.data||readLocal(storageKey)!==saved)throw Error('Данные изменились');
 const original=db;
 db=r.data;bind();
 const next=JSON.stringify(db);
 try{
  if(!persistLocal(storageKey,next))throw Error('Нет места');
  remember({...c,dirty:false,remote:r.revision})
 }catch(err){db=original;bind();persistLocal(storageKey,saved);throw err}
 snapshot(saved,'Получены данные Google Таблицы');saved=next;render()
}
function chooseVersion(useRemote){
 if(!remotePending)return;
 const {c,r}=remotePending;remotePending=null;
 if(useRemote)receive(c,r);
 else remember({...c,remote:r.revision,dirty:true});
 changePage('home');synchronize()
}
async function connect(data){
 if(syncBusy)return;
 const token=data.code.trim().split('#pair=').pop().replace(/\s/g,'');
 const [endpoint,code]=token.split('.');
 const c={endpoint,code,remote:0,dirty:false};
 syncBusy=true;drawStatus();
 try{
  if(syncConfig){
   if(token!==privateCode())throw Error('Уже подключено');
   dialog.close();return
  }
  const button=$('#pairing button');
  if(button){button.disabled=true;button.textContent='Загружаю визиты…'}
  const r=await requestHub(c);
  if(!r.data||!$('#pairing')||!dialog.open)throw Error();
  if(saved!==JSON.stringify(blank())&&JSON.stringify(r.data)!==saved){showConflict(c,r,true);return}
  receive(c,r);changePage('home');notify('Таблица подключена');syncMessage='Google Таблицы · подключено'
 }catch{
  const button=$('#pairing button');
  if(button){button.disabled=false;button.textContent='Повторить';$('.form-error').textContent='Не удалось подключиться. Проверьте код и интернет.'}
 }finally{syncBusy=false;drawStatus()}
}
function queueSync(){
 if(!syncConfig)return;
 remember({...syncConfig,dirty:true});drawStatus();
 clearTimeout(syncTimer);syncTimer=setTimeout(()=>synchronize(false),450)
}
async function synchronize(manual=false){
 const c=syncConfig;
 if(!c||syncBusy||remotePending||(!manual&&!c.dirty&&(dialog.open||document.hidden)))return;
 syncBusy=true;drawStatus();
 try{
  const current=saved;
  const r=await requestHub(c,c.dirty?current:null);
  if(!syncConfig||syncConfig.code!==c.code||readLocal(storageKey)!==saved)return;
  if(r.ok&&c.dirty)remember({...c,remote:r.revision,dirty:saved!==current});
  else if(r.revision!==c.remote){
   if(!r.data)throw Error();
   if(dialog.open&&!manual)return;
   if(JSON.stringify(r.data)===saved)remember({...c,remote:r.revision,dirty:false});
   else if(syncConfig.dirty||saved!==current){showConflict(c,r);return}
   else receive(c,r)
  }else if(c.dirty)throw Error();
  syncMessage='Обновлено в '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
 }catch{syncMessage='Нет связи с таблицей. Повторим позже.'}
 finally{
  syncBusy=false;drawStatus();
  if(syncConfig&&syncConfig.dirty&&syncConfig!==c&&!remotePending){clearTimeout(syncTimer);syncTimer=setTimeout(()=>synchronize(),800)}
 }
}
function startSync(){
 if(location.hash.startsWith('#pair=')){
  const code=location.hash.slice(6);history.replaceState(null,'',location.pathname);
  if(!syncConfig){syncView();$('#pairing textarea').value=code;connect({code});return}
 }
 synchronize()
}
window.addEventListener('online',()=>synchronize());
window.addEventListener('storage',e=>{
 if(e.key===channelKey){syncConfig=JSON.parse(e.newValue||'null');drawStatus()}
 if(e.key===storageKey&&e.newValue){
  if(dialog.open){storeError='Данные изменились в другой вкладке. Закройте форму и обновите страницу.';render()}
  else{restoreState();render()}
 }
});
setInterval(()=>synchronize(),60000);

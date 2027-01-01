'use strict';
// The public renderer only receives a month and one availability class per day.
function publicMonth(start){
 const first=month(start);
 const levels=Array.from({length:delta(first,changeMonth(first,1))},(_,i)=>{
  const day=add(first,i);
  return spaceLevel(occupancy(day),capacityOn(day))
 });
 return {first,levels}
}
function clientBooking(v){
 const amount=total(v),received=paid(v);
 return {
  name:v.name,start:v.start,end:v.end,state:visitTab(v),length:term(v),
  lodging:net(v),extras:extra(v),amount,received:v.unverified?null:received,
  prepaid:received>0&&v.payments.every(p=>p.amount<=0||p.kind==='Предоплата')
 }
}
function cardPainter(){
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext('2d'),ink='#103e33',green='#087653',muted='#54736a',mint='#d6f3e5';
 function box(x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill()
 }
 function label(text,x,y,size,weight=600,color=ink,align='left',max=960){
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
  c.font=weight+' '+size+'px Onest, Arial, sans-serif';
  const width=c.measureText(text).width;
  if(width>max)c.font=weight+' '+Math.max(28,Math.floor(size*max/width))+'px Onest, Arial, sans-serif';
  c.fillText(text,x,y,max)
 }
 function dot(x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
 }
 function pawMark(x,y,scale,color){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.16);
  for(const [a,b,r] of [[-21,-4,-.47],[-8,-18,-.2],[9,-18,.2],[22,-4,.47]]){
   c.beginPath();c.ellipse(a,b,6.6,9.5,r,0,Math.PI*2);c.fillStyle=color;c.fill()
  }
  c.beginPath();c.moveTo(-18,10);c.bezierCurveTo(-8,-9,8,-9,18,10);c.bezierCurveTo(32,34,8,21,0,21);c.bezierCurveTo(-8,21,-32,34,-18,10);c.fill();
  c.restore()
 }
 function header(art,baseline){
  box(0,0,1080,1350,0,mint);
  pawMark(97,77,1.05,green);
  label('Передержка',147,80,40,760,ink);
  const w=Math.min(480,baseline*240/190);
  if(art)c.drawImage(art,1080-w,baseline-w*190/240,w,w*190/240);
  else pawMark(877,baseline/2,4.7,'#a3ddbf')
 }
 return {canvas,box,label,dot,pawMark,header,ink,green,muted}
}
function drawBooking(b,art){
 const {canvas,box,label,dot,header,ink,green,muted}=cardPainter();
 const headerEnd=414,inset=46,ticketTop=headerEnd+inset;
 header(art,headerEnd);
 const confirmed=b.state==='booked';
 const status=confirmed?'Бронь подтверждена':b.state==='active'?'На передержке':b.state==='done'?'Визит завершён':'Детали визита';
 label(status,70,165,42,610,green,'left',554);
 const name=Array.from(b.name);
 if(name.length<=14)label(b.name,66,263,92,790,ink,'left',602);
 else{
  const at=Math.ceil(name.length/2);
  label(name.slice(0,at).join(''),68,231,58,760,ink,'left',580);
  label(name.slice(at).join(''),68,291,58,760,ink,'left',580)
 }
 label(days(b.length)+' проживания',70,353,37,520,ink,'left',545);
 box(0,headerEnd,1080,canvas.height-headerEnd,0,'#0c694f');
 box(inset,ticketTop,1080-2*inset,1261-ticketTop,44,'#ffffff');
 label('Заезд',105,525,35,530,muted);
 label('Выезд',598,525,35,530,muted);
 label(full(b.start),104,589,48,720,ink,'left',380);
 label(full(b.end),596,589,48,720,ink,'left',380);
 label('→',537,586,53,500,green,'center');
 for(let x=92;x<986;x+=27)box(x,662,14,3,1,'#c7ddd5');
 dot(46,663,19,'#0c694f');dot(1034,663,19,'#0c694f');
 function pair(title,value,y,bold=false){
  label(title,105,y,bold?43:37,bold?710:500,bold?ink:muted,'left',450);
  label(value,974,y,bold?50:42,bold?760:630,ink,'right',415)
 }
 pair('Проживание',money(b.lodging),738);
 if(b.extras)pair('Доп. расходы',money(b.extras),812);
 else pair('В среднем за день',money(Math.round(b.lodging/b.length)),812);
 box(105,867,870,2,1,'#e1ece6');
 pair('Стоимость визита',money(b.amount),936,true);
 pair(b.prepaid?'Предоплата':'Оплачено',b.received===null?'Без сверки':money(b.received),1016);
 const due=b.amount-b.received;
 box(82,1081,916,138,32,'#e2f5ea');
 if(b.received===null)label('Оплату нужно уточнить',540,1152,43,670,green,'center');
 else if(due===0)label(b.amount?'Всё оплачено':'Без оплаты',540,1152,50,720,green,'center');
 else{
  label(due>0?'Осталось внести':'К возврату',121,1151,39,620,green,'left',395);
  label(money(Math.abs(due)),955,1151,62,780,green,'right',425)
 }
 label(confirmed?'До встречи!':b.state==='done'?'Спасибо за доверие!':'Спасибо, что выбрали нас!',540,1307,33,570,'#edfff4','center');
 return canvas
}
function drawMonth({first,levels},art){
 const {canvas,box,label,header,ink,green,muted}=cardPainter();
 const palette={
  open:['#d4f4e3','#086442','Есть места'],
  tight:['#ffe4a8','#844709','Мало мест'],
  full:['#ffd5cc','#a02d23','Мест нет'],
  closed:['#e8ebee','#59636a','Закрыто']
 };
 header(art,328);
 label('Свободные места',68,172,49,600,green,'left',628);
 label(cap(longDate(first,{month:'long',year:'numeric'})),66,262,76,780,ink,'left',674);
 box(0,328,1080,1022,0,'#ffffff');
 const offset=delta(monday(first),first),weeks=Math.ceil((offset+levels.length)/7);
 const stepY=660/weeks;
 ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach((w,i)=>label(w,126+138*i,398,36,610,muted,'center'));
 levels.forEach((state,i)=>{
  const n=offset+i,x=63+(n%7)*138,y=449+Math.floor(n/7)*stepY;
  const [bg,fg]=palette[state];
  box(x,y,126,stepY-12,24,bg);
  label(String(i+1),x+63,y+(stepY-12)/2,47,710,fg,'center');
  if(state==='closed')box(x+27,y+(stepY-12)/2,72,4,2,fg)
 });
 Object.values(palette).forEach(([bg,fg,text],i)=>{
  const x=i%2?562:75,y=i<2?1152:1224;
  box(x,y-22,44,44,13,bg);
  if(i===3)box(x+9,y-2,26,4,2,fg);
  label(text,x+65,y,37,560,ink)
 });
 label('Обновлено '+full(today),540,1306,30,480,muted,'center');
 return canvas
}
async function prepareCard(){
 const art=new Image();
 const loaded=new Promise(resolve=>{
  art.onload=()=>resolve(art);art.onerror=()=>resolve(null);
  art.src='assets/park.svg#still'
 });
 if(document.fonts)await document.fonts.ready;
 return loaded
}
function pngFile(canvas,name){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
  if(!blob){reject(Error('PNG'));return}
  resolve(new File([blob],name,{type:'image/png'}))
 },'image/png'))
}
async function cardPreview({title,back='',name,controls='',alt,paint}){
 modal(title,`<section class="share-card">${controls}
  <div class="card-image"><small role="status">Готовлю картинку…</small></div>
  <div class="card-tools"><button class="primary" type="button" disabled>${icon('Upload',18)}Поделиться</button>
  <button class="secondary" type="button" disabled>${icon('Download',18)}Сохранить PNG</button></div>
  <p role="status" class="hint"></p></section>`,back);
 const root=dialog.querySelector('.share-card'),slot=root.querySelector('.card-image');
 const saveButton=root.querySelector('.secondary'),send=root.querySelector('.primary'),hint=root.querySelector('.hint');
 try{
  const art=await prepareCard();
  if(!root.isConnected)return;
  const file=await pngFile(paint(art),name);
  if(!root.isConnected)return;
  // Show the exact file that will be shared. A data URL also permits a long press on iOS.
  const image=new Image(),reader=new FileReader();
  image.alt=alt;
  reader.onload=()=>{image.src=reader.result;slot.replaceChildren(image)};
  reader.readAsDataURL(file);
  saveButton.disabled=false;
  saveButton.onclick=()=>download(name,file);
  send.hidden=!navigator.share||!navigator.canShare?.({files:[file]});
  send.disabled=false;
  send.onclick=async()=>{
   try{await navigator.share({files:[file]})}
   catch(e){if(e.name!=='AbortError')hint.textContent='Не удалось поделиться. Сохраните PNG или удерживайте картинку.'}
  };
  hint.textContent=back?'Проверьте даты и суммы перед отправкой.':'Только доступность мест, без данных клиентов.';
 }catch{
  slot.textContent='Не удалось подготовить картинку. Закройте окно и попробуйте ещё раз.'
 }
}
function showBookingImage(v){
 if(!v||!holds(v))return;
 const booking=clientBooking(v);
 cardPreview({title:'Карточка для хозяина',back:'visit:'+v.id,name:'Визит-'+v.start+'.png',
  alt:'Визит · '+v.name+' · '+range(v)+' · '+money(booking.amount),paint:art=>drawBooking(booking,art)})
}
function showMonthImage(start){
 const data=publicMonth(start),title=cap(longDate(data.first,{month:'long',year:'numeric'}));
 const controls=`<div class="month-nav">${btn('monthImage:'+changeMonth(start,-1),'ChevronLeft','Предыдущий месяц')}
  <b>${title}</b>${btn('monthImage:'+changeMonth(start,1),'ChevronRight','Следующий месяц')}</div>`;
 cardPreview({title:'Свободные места',name:'Места-'+data.first.slice(0,7)+'.png',controls,
  alt:'Доступность мест · '+title,paint:art=>drawMonth(data,art)})
}
// No visit, owner, or private closure details are passed to the public image.
function publicWindow(start,end){
 if(!validDate(start)||!validDate(end)||start<today||end<start)return null;
 const {free}=availability(start,end);
 return free>0?{start,end,free}:null
}
function windowPeriod(start,end){
 const dateWithMonth=day=>longDate(day,{day:'numeric',month:'long'});
 if(start===end)return [dateWithMonth(start),start.slice(0,4)];
 if(start.slice(0,4)!==end.slice(0,4))return [full(start)+' — '+full(end),''];
 const from=month(start)===month(end)?Number(start.slice(8)):dateWithMonth(start);
 return [from+' — '+dateWithMonth(end),end.slice(0,4)]
}
function drawWindow({start,end,free},art){
 const {canvas,box,label,header,ink,green,muted,pawMark}=cardPainter();
 const [period,year]=windowPeriod(start,end);
 const duration=days(1+delta(start,end));
 header(art,414);
 label('Свободные',66,207,90,790,ink,'left',554);
 label('даты',66,309,94,790,ink,'left',530);
 box(0,414,1080,936,0,'#0c694f');
 box(46,460,988,611,44,'#ffffff');
 label('Домашняя передержка собак',540,554,44,550,muted,'center',894);
 label(period,540,675,95,780,ink,'center',900);
 label((year?year+' г.  ·  ':'')+duration+' проживания',540,775,44,560,green,'center',900);
 box(104,859,872,150,75,'#ffecb7');
 label('Свободно '+num(free,'место','места','мест'),540,934,59,740,'#62400e','center',810);
 pawMark(100,1176,.85,'#98dfb9');
 pawMark(980,1176,.85,'#98dfb9');
 label('Запись в личные сообщения',540,1177,52,690,'#ffffff','center',786);
 label('Обновлено '+full(today),540,1280,32,480,'#d4f4e3','center');
 return canvas
}
function showWindowImage(start,end){
 const data=publicWindow(start,end);
 if(!data){
  modal('Свободное окно','<p class="note">На весь выбранный срок нет свободных мест. Выберите другие даты.</p>'+action('windowDates','Выбрать даты','primary'));
  return
 }
 const controls=action('windowDates:'+start+':'+end,'Изменить даты','link edit-window','CalendarRange');
 cardPreview({title:'Свободное окно',name:'Окно-'+start+'-'+end+'.png',controls,
  alt:windowPeriod(start,end).join(' ')+' · '+num(data.free,'место','места','мест'),paint:art=>drawWindow(data,art)})
}

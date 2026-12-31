'use strict';
function calendarExport(v){
 const time=readLocal('boarding.alertTime')||'09:00';
 modal('Календарь iPhone',`<form id="calendarExport" data-id="${v?.id||''}">
 ${v?identity(v)+stay(v):pair(dateField('start','С',today),dateField('end','По',shift(30)))}
 ${select('events','События',[['both','Заезды и выезды'],['in','Только заезды'],['out','Только выезды'],['care','Уход каждый день'],['all','Заезды, выезды и уход']],'both')}
 ${pair(field('time','Время, МСК',/^\d\d:\d\d$/.test(time)?time:'09:00','type="time" required'),select('lead','Напомнить',[['0','Сразу'],['30','За 30 мин'],['60','За час'],['1440','За сутки']],readLocal('boarding.alertLead')||'0'))}
 ${select('names','На экране блокировки',[['no','Только тип события'],['yes','Также кличка питомца']],'no')}
 <p class="note">Откройте файл .ics на iPhone и добавьте события в отдельный календарь «Передержка». Проверьте уведомления Календаря. Время общее для всех событий. Для ухода можно создать отдельный файл с другим временем. Напоминание об уходе повторяется каждый день проживания.</p>
 <p class="hint">Разовый импорт подтверждённых визитов. После отмены или продления обновите события вручную. Повторный импорт может создавать дубли.</p>
 <div class="form-error"></div>${submit('Скачать .ics')}
 ${navigator.share?'<button class="secondary" value="share">Поделиться файлом</button>':''}
 <p class="hint" role="status" id="icsResult"></p></form>`,v?'visit:'+v.id:'')
}
function icsText(value){
 return String(value).replaceAll('\\','\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&')
}
function foldIcs(s){
 let result='',length=0;
 const encoder=new TextEncoder();
 for(const ch of s){
  const n=encoder.encode(ch).length;
  if(length+n>75){result+='\r\n ';length=1}
  result+=ch;length+=n
 }
 return result
}
function makeCalendar(data,only){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Boarding//Visits//RU','CALSCALE:GREGORIAN'];
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const now=stamp(new Date());
 let count=0;
 for(const v of visits){
  if(only&&only!==v||!['active','booked'].includes(v.status))continue;
  const first=diff(today,only?v.start:diff(v.start,data.start));
  const last=only||v.end<data.end?v.end:data.end;
  if(first>last)continue;
  const entries=[['in',v.start,'Заезд'],['out',v.end,'Выезд']];
  if(['all','care'].includes(data.events))entries.push(['care',first,'Уход']);
  for(const [kind,day,label] of entries){
   if(!inPeriod(day,first,last)||!['both','all',kind].includes(data.events))continue;
   const start=new Date(day+'T'+data.time+':00+03:00');
   const title=icsText('Передержка · '+label+(data.names==='yes'?' · '+v.name:''));
   lines.push('BEGIN:VEVENT','UID:'+v.id+'-'+kind+'@rewy432.github.io','DTSTAMP:'+now,
    'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(+start+900000)),'SUMMARY:'+title,'TRANSP:TRANSPARENT',
    ...(kind==='care'?['RRULE:FREQ=DAILY;COUNT='+(delta(first,last)+1)]:[]),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:-PT'+Number(data.lead)+'M','END:VALARM','END:VEVENT');
   count++
  }
 }
 lines.push('END:VCALENDAR');
 return {count,text:lines.map(foldIcs).join('\r\n')+'\r\n'}
}
async function exportAlerts(form,data,share){
 const result=form.querySelector('#icsResult'),error=form.querySelector('.form-error');
 result.textContent='';error.textContent='';
 if(data.end<data.start){error.textContent='Проверьте даты.';return}
 const {count,text}=makeCalendar(data,byId(form.dataset.id));
 if(!count){error.textContent='Нет подходящих событий с сегодняшнего дня.';return}
 persistLocal('boarding.alertTime',data.time);persistLocal('boarding.alertLead',data.lead);
 const file=new File([text],'Передержка-'+today+'.ics',{type:'text/calendar'});
 if(share){
  try{
   if(navigator.canShare?.({files:[file]})){
    await navigator.share({files:[file]});result.textContent='Событий в файле: '+count;return
   }
  }catch(e){if(e.name==='AbortError')return}
  error.textContent='Отправка недоступна. Скачайте файл .ics.';return
 }
 download(file.name,file);
 result.textContent='Событий в файле: '+count+'. Для уведомлений завершите импорт в Календаре.'
}

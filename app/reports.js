
function report(){
 const s=selectedSummary();
 modal('Выгрузить отчёт',`<p class="note">${full(s.from)} — ${full(s.to)}. В отчёт входят итоги периода, операции, завершённые визиты и текущие долги за всё время.</p>
 ${action('xlsx','Скачать Excel','primary','FileSpreadsheet')}${action('pdf','Скачать PDF','secondary','FileText')}<p class="form-error"></p>`)
}
function tables(){
 const s=selectedSummary();
 return [
 ['Итоги',[['Показатель','Значение'],['Начало периода',s.from],['Конец периода',s.to],['Доход по завершённым визитам, ₽',s.revenue],['Покупки для хозяев по визитам, ₽',s.reimbursed],['Свои расходы, ₽',s.ownCost],['Расходы всего, ₽',s.cost],['Прибыль по визитам, ₽',s.profit],['Визитов без сверки оплаты',s.unchecked],['Записанные платежи за вычетом возвратов, ₽',s.received],['Потрачено по датам операций, ₽',s.cashCost],['Загрузка, %',s.load],['Завершено визитов',s.closed.length],['Средняя длительность, дней',s.avg],['Средний чек, ₽',s.check],['Постоянные клиенты',s.regular],['Долги за всё время, ₽',sum(owing(),balance)]]],
 ['Операции',[['Дата','Питомец','Операция','Способ','Сумма, ₽'],...s.rows.map(r=>[r.day,r.name,r.kind,r.method||'',r.amount])]],
 ['Завершённые визиты',[['Питомец','Заезд','Выезд','Скидка, ₽','Итого, ₽','Оплачено, ₽'],...s.closed.map(v=>[v.name,v.start,v.end,discount(v),total(v),v.unverified?'Не сверено':paid(v)])]],
 ['Долги за всё время',[['Питомец','Выезд','Итого, ₽','Получено, ₽','Остаток, ₽'],...owing().map(v=>[v.name,v.end,total(v),paid(v),balance(v)])]]]
}
async function excelReport(){
 const zip=new JSZip(),sheets=tables();
 const schema='http://schemas.openxmlformats.org/',rel=schema+'officeDocument/2006/relationships',base=schema+'spreadsheetml/2006/main',type='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 const xml=(name,body)=>zip.file(name,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body);
 const relationships=children=>`<Relationships xmlns="${schema}package/2006/relationships">${children}</Relationships>`;
 xml('[Content_Types].xml',`<Types xmlns="${schema}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${type}worksheet+xml"/>`).join('')}</Types>`);
 xml('_rels/.rels',relationships(`<Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/>`));
 xml('xl/workbook.xml',`<workbook xmlns="${base}" xmlns:r="${rel}"><sheets>${sheets.map(([name],i)=>`<sheet name="${name}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`);
 xml('xl/_rels/workbook.xml.rels',relationships(sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')));
 sheets.forEach(([,rows],i)=>{
  const cols=rows[0].map((_,j)=>`<col min="${j+1}" max="${j+1}" width="${Math.max(...rows.map(r=>Math.min(65,Math.max(String(r[j]).length+6,15))))}" customWidth="1"/>`).join('');
  const data=rows.map((r,j)=>`<row r="${j+1}">${r.map((v,k)=>{
   const cell=String.fromCharCode(65+k)+(j+1);
   return typeof v==='number'?`<c r="${cell}"><v>${v}</v></c>`:`<c r="${cell}" t="inlineStr"><is><t>${esc(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')}</t></is></c>`
  }).join('')}</row>`).join('');
  xml('xl/worksheets/sheet'+(i+1)+'.xml',`<worksheet xmlns="${base}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${String.fromCharCode(64+rows[0].length)}${rows.length}"/></worksheet>`)
 });
 download('Отчёт-'+today+'.xlsx',await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:type+'sheet'}))
}
async function pdfReport(){
 await document.fonts.ready;
 const doc=await PDFLib.PDFDocument.create(),canvas=document.createElement('canvas');
 canvas.width=1240;canvas.height=1754;
 const ctx=canvas.getContext('2d'),s=selectedSummary();
 let y=0,num=0;
 function text(str,x,y,size=23,bold=false,color='#17392f'){
  ctx.fillStyle=color;ctx.font=(bold?'650 ':'400 ')+size+'px Onest, sans-serif';ctx.fillText(String(str),x,y)
 }
 function begin(){
  ctx.fillStyle='white';ctx.fillRect(0,0,1240,1754);
  text('Передержка',65,97,46,true);text(full(s.from)+' — '+full(s.to),780,95,24);
  text('Финансовый отчёт     /     '+ ++num,65,1690,21);y=157
 }
 async function finish(){
  const jpg=await doc.embedJpg(canvas.toDataURL('image/jpeg',.95));
  doc.addPage([595,842]).drawImage(jpg,{x:0,y:0,width:595,height:842})
 }
 begin();
 for(const [index,[name,rows]] of tables().entries()){
  const widths=[[720,390],[177,200,356,180,197],[195,176,176,170,183,210],[245,195,220,225,225]][index];
  function draw(row,head=false){
   ctx.font=(head?'650 ':'400 ')+'22px Onest, sans-serif';
   const cells=row.map((value,i)=>{
    const str=typeof value==='number'?value.toLocaleString('ru-RU'):String(value);
    const lines=[''];
    for(const word of str.split(/ +/)){
     let last=lines.at(-1);
     if(last&&ctx.measureText(last+' '+word).width>widths[i]-22)lines.push('');
     else if(last)lines[lines.length-1]+=' ';
     for(const ch of word){
      if(ctx.measureText(lines.at(-1)+ch).width>widths[i]-22)lines.push('');
      lines[lines.length-1]+=ch
     }
    }
    return lines
   });
   const height=26*Math.max(...cells.map(c=>c.length))+20;
   if(y+height>1640)return false;
   ctx.fillStyle=head?'#dcf2e7':'#f5f8f6';ctx.fillRect(65,y,1110,height-2);
   let x=76;cells.forEach((lines,i)=>{lines.forEach((v,j)=>text(v,x,y+30+j*26,22,head));x+=widths[i]});
   y+=height;return true
  }
  function section(){text(name,65,y+27,30,true,'#087455');y+=48;draw(rows[0],true)}
  if(y>1450){await finish();begin()}
  section();
  for(const row of (rows.length>1?rows.slice(1):[[index===3?"Долгов нет":"Нет данных"]]))if(!draw(row)){await finish();begin();section();draw(row)}
  y+=35
 }
 await finish();
 download('Отчёт-'+today+'.pdf',new Blob([await doc.save()],{type:'application/pdf'}))
}

'use strict';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const phone=matchMedia('(max-width:479px)');
const easeOut='cubic-bezier(.2,.8,.2,1)';
const timing={press:150,move:240,enter:300};
function tween(el,frames,duration,delay=0,easing=easeOut){
 if(!el?.animate||reduced.matches)return;
 return el.animate(frames,{duration,easing,delay,fill:'backwards'})
}
function appear(el,x=0,y=6,delay=0){
 return tween(el,[{opacity:.42,transform:'translate('+x+'px,'+y+'px)'},{opacity:1,transform:'none'}],timing.move,delay)
}

// Keep the highlight moving from its visible position, even on rapid taps.
function marker(effect){
 return $(effect==='page'?'nav .marker':'main .tabs .marker')
}
function captureSelection(effect){
 if(!reduced.matches)return marker(effect)?.getBoundingClientRect()
}
function reveal(effect,old,direction){
 chartObserver?.disconnect();
 if(reduced.matches)return;
 const pill=marker(effect);
 if(old?.width&&pill){
  const box=pill.getBoundingClientRect();
  const dx=old.left-box.left+(old.width-box.width)/2;
  if(box.width&&Math.abs(dx)>1){
   direction=-Math.sign(dx);
   tween(pill,[{transform:'translateX('+dx+'px) scaleX('+old.width/box.width+')'},{transform:'none'}],timing.enter)
  }
 }
 if(effect==='page'){
  appear(main,10*direction,3);
  tween($('nav [aria-current] svg'),[{transform:'translateY(3px) scale(.9)'},{transform:'translateY(-2px) scale(1.09)',offset:.55},{transform:'none'}],timing.enter);
  if(page==='money')animateChart();
 }else if(effect==='period'){
  appear($('.balance h2'),0,7);
  appear($('.balance .split'),0,6,30)
 }else if(effect==='filter'||effect==='list'){
  const rows=main.querySelectorAll('.visits .list>.row:nth-child(-n+5)');
  rows.forEach((row,i)=>appear(row,0,6,i*22));
  appear($('.visits .empty'))
 }else if(effect==='calendar'||effect==='mode'||effect==='day'){
  if(effect==='day'){
   tween($('.grid [aria-pressed=true]'),[{transform:'scale(.89)'},{transform:'scale(1.035)',offset:.6},{transform:'none'}],timing.move)
  }else{
   appear($('.grid,.heat-months'),direction*16,0);
   appear($('.board .heading b'),direction*8,0)
  }
  if(mode!=='year')appear(main.lastElementChild)
 }
}
function animateChart(){
 const chart=$('.chart');
 if(!chart)return;
 const play=()=>chart.querySelectorAll('i').forEach((el,i)=>
  tween(el,[{transform:'scaleY(.04)'},{transform:'none'}],400,i*38));
 if(!window.IntersectionObserver){play();return}
 chartObserver=new IntersectionObserver((entries,observer)=>{
  if(entries.some(entry=>entry.isIntersecting)){
   observer.disconnect();play()
  }
 },{threshold:.15});
 chartObserver.observe(chart)
}
let chartObserver;

// Only the heading of a read-only sheet can be dragged. Forms keep the close button.
let closing,drag;
function cancelDismissal(){
 closing?.cancel();closing=null;drag=null;dialog.style.transform=''
}
function dismissSheet(){
 if(!dialog.open||closing)return;
 const end=phone.matches?'translateY(100%)':'translateY(8px) scale(.98)';
 closing=tween(dialog,[{transform:getComputedStyle(dialog).transform,opacity:1},{transform:end,opacity:0}],timing.press,0,'ease-in');
 if(!closing){dialog.close();return}
 closing.onfinish=()=>{if(dialog.open)dialog.close();cancelDismissal()}
}
dialog.addEventListener('close',()=>{if(!dialog.open)cancelDismissal()});
dialog.addEventListener('cancel',e=>{e.preventDefault();dismissSheet()});
dialog.addEventListener('pointerdown',e=>{
 if(!phone.matches||closing||!e.isPrimary||e.button!==0||e.target.closest('button'))return;
 const head=e.target.closest('.draggable .modal-head');
 if(!head)return;
 head.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,start:e.clientY,time:e.timeStamp}
});
dialog.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId||reduced.matches)return;
 dialog.style.transform='translateY('+Math.max(0,e.clientY-drag.start)+'px)'
});
function releaseSheet(e){
 if(drag?.id!==e.pointerId)return;
 const dy=e.clientY-drag.start,speed=dy/Math.max(1,e.timeStamp-drag.time);
 drag=null;
 if(e.type==='pointerup'&&(dy>95||dy>32&&speed>.55)){dismissSheet();return}
 if(dialog.style.transform)tween(dialog,[{transform:dialog.style.transform},{transform:'none'}],timing.move);
 dialog.style.transform=''
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])dialog.addEventListener(name,releaseSheet);

// Swipe over dates only, leaving vertical scroll and the visit resize handles alone.
function enableSwipe(root,selector,turn){
 let swipe;
 root.addEventListener('pointerdown',e=>{
  const grid=e.target.closest(selector);
  if(!grid||!e.isPrimary||e.pointerType!=='touch'){swipe=null;return}
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY,grid}
 });
 root.addEventListener('pointercancel',()=>{swipe=null});
 root.addEventListener('pointerup',e=>{
  if(swipe?.id!==e.pointerId)return;
  const {x,y,grid}=swipe;
  swipe=null;
  const dx=e.clientX-x;
  if(!grid.isConnected||Math.abs(dx)<55||Math.abs(dx)<1.6*Math.abs(e.clientY-y))return;
  turn(dx<0?1:-1)
 })
}
enableSwipe(main,'.grid,.heat-months',n=>main.querySelector(n>0?'[data-a=next]':'[data-a=prev]').click());

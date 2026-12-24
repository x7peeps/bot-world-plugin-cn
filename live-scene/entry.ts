import {OFFICE_RECOVERY_COPY} from '../shared/i18n-office-recovery.ts';
import '../src/protocol.ts';
import {LiveScenePainter} from '../shared/live-office-scene.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {LIVE_COPY} from '../shared/i18n-live-office.ts';

const canvas=document.querySelector('canvas')!;
const painter=new LiveScenePainter(canvas);
const health=document.createElement('p');health.className='bw-office-readonly-status';health.setAttribute('role','status');health.hidden=true;document.body.append(health);
let locale:'zh-CN'|'en'|'ko'='zh-CN';
let epoch=0,sampling=false,closed=false,timer:ReturnType<typeof setInterval>|null=null;
const black=()=>{
  const c=canvas.getContext('2d');
  if(c){c.resetTransform();c.fillStyle='#05070b';c.fillRect(0,0,canvas.width,canvas.height);}
};
async function update(){
  if(sampling||closed||document.hidden)return;
  const own=epoch;sampling=true;
  try{
    const data=await orca.plugin.request('botWorld.liveOfficeScene');
    if(!closed&&own===epoch&&!document.hidden){
      locale=data.locale;health.hidden=true;
      canvas.setAttribute('aria-label',LIVE_COPY[locale]?.live??LIVE_COPY.en.live);
      painter.render(safeOfficeScene(data.scene),data.locale);
      painter.setQqMusic(data.qqMusic);painter.setPublishedOwnerAnswer(data.publicAnswer??null);
    }
  }catch{if(!closed&&own===epoch){
    painter.setQqMusic(null);painter.setPublishedOwnerAnswer(null);painter.render(safeOfficeScene(null),locale);
    health.textContent=OFFICE_RECOVERY_COPY[locale].connection;health.hidden=false;
  }}
  finally{sampling=false;}
}
function stop(){
  closed=true;epoch++;
  if(timer)clearInterval(timer);timer=null;
  health.hidden=true;painter.dispose();black();
}
window.addEventListener('pagehide',stop,{once:true});
window.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();stop();}});
document.addEventListener('visibilitychange',()=>{
  if(closed)return;
  if(document.hidden){epoch++;painter.setActive(false);}
  else{painter.setActive(true);void update();}
});
painter.render(safeOfficeScene(null),locale);
void update();timer=setInterval(()=>void update(),2000);

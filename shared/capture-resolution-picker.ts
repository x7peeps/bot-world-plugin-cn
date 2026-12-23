import {CAPTURE_PRESETS,captureDimensions,readCaptureResolution,type CaptureResolution} from './capture-resolution.ts';
import {CAPTURE_RESOLUTION_COPY} from './i18n-live-capture-menu.ts';
import type {UiLocale} from '../src/types.ts';

/** A private, accessible control shared by the compact menu and full control panel. */
export class CaptureResolutionPicker{
 readonly root=document.createElement('div');
 private readonly label=document.createElement('label');
 private readonly title=document.createElement('span');
 private readonly select=document.createElement('select');
 private readonly note=document.createElement('small');
 constructor(private readonly onPick:(id:CaptureResolution)=>void){
  this.root.className='bw-capture-resolution-picker';
  for(const id of CAPTURE_PRESETS){
   const opt=document.createElement('option'),size=captureDimensions(id);
   opt.value=id;opt.textContent=id+' · '+size.width+' × '+size.height;this.select.append(opt);
  }
  this.label.append(this.title,this.select);this.root.append(this.label,this.note);
  this.select.addEventListener('change',ev=>{
   if(!ev.isTrusted||document.hidden||this.select.disabled)return;
   const id=readCaptureResolution(this.select.value);if(id)this.onPick(id);
  });
 }
 paint(locale:UiLocale,id:CaptureResolution,disabled:boolean){
  const copy=CAPTURE_RESOLUTION_COPY[locale];
  this.title.textContent=copy.title;this.select.setAttribute('aria-label',copy.title);
  this.select.value=id;this.select.disabled=disabled;this.note.textContent=copy.note;
 }
}

import {LIVE_COPY} from './i18n-live-office.ts';
import {setTooltip} from './tooltip.ts';
import type {UiLocale} from '../src/types.ts';

export function paintLiveOfficeButton(button:HTMLElement,locale:UiLocale,open:boolean){
  const copy=LIVE_COPY[locale],name=open?copy.leave:copy.live;
  if(button.getAttribute('data-live-configuration')==='true'){button.setAttribute('aria-pressed',String(open));return;}
  if(button.getAttribute('data-live-icon')!=='true')button.textContent=name;
  button.setAttribute('data-live-active',String(open));
  button.setAttribute('aria-label',name);
  button.setAttribute('aria-pressed',String(open));
  setTooltip(button,open?copy.leaveTip:copy.tip,open?'Esc':undefined);
}

import {LIVE_COPY} from './i18n-live-office.ts';
import {setTooltip} from './tooltip.ts';
import type {UiLocale} from '../src/types.ts';

export function paintLiveOfficeButton(button:HTMLElement,locale:UiLocale,open:boolean){
  const copy=LIVE_COPY[locale],name=open?copy.leave:copy.live;
  button.textContent=name;
  button.setAttribute('aria-label',name);
  button.setAttribute('aria-pressed',String(open));
  setTooltip(button,open?copy.leaveTip:copy.tip,open?'Esc':undefined);
}

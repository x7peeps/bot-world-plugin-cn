import {readBroadcastReport} from './broadcast-report.ts';
import {previewObject,previewPixels} from './delivery-preview.ts';

/** Only the trusted worker selects approved records. No registry identity,
 * attribution or timing fields are part of the public scene. */
export type DeliveryShowcase=readonly (
 |{kind:'report';title:string;lines:readonly string[];original?:true}
 |{kind:'image';pixels:string}
)[];

const internal=/(?:\b(?:bot[-_: ]?(?:id|\d+)|eventid|runtimeid|api[-_ ]?key|bearer|sk-[a-z0-9_-]{8,}|private (?:chat|message)|direct message)\b|\u79c1\u804a|\u5bc6\u94a5|\u79c1\u5bc6\u6d88\u606f|\ube44\uacf5\uac1c\s*\ub300\ud654)/iu;
export function safeShowcase(raw:unknown):DeliveryShowcase|undefined{
 if(!Array.isArray(raw)||raw.length>5)return undefined;
 const safe:DeliveryShowcase[number][]=[];
 for(const input of raw){
  const row=previewObject(input);
  if(!row)return undefined;
  if(row.kind==='image'&&Object.keys(row).length===2&&previewPixels(row.pixels)){
   safe.push({kind:'image',pixels:row.pixels});
  }else if(row.kind==='report'&&(Object.keys(row).length===3||row.original===true&&Object.keys(row).length===4)){
   const report=readBroadcastReport({category:'report',title:row.title,lines:row.lines,...(row.original===true?{original:true}:{})});
   if(!report||!report.original&&(report.lines.length>2||[report.title,...report.lines].some(s=>internal.test(s.normalize('NFKC')))))return undefined;
   safe.push({kind:'report',title:report.title,lines:report.lines,...(report.original?{original:true}:{})});
  }else return undefined;
 }
 return safe;
}

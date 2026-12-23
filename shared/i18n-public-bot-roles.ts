import type {UiLocale} from '../src/types.ts';

/** Compact role names, not copied roster strings. These occupational labels are
 * safe to project to the dedicated office-only capture. */
export const PUBLIC_BOT_ROLE_COPY={
  'zh-CN':{assistant:'小助理',advisor:'赚钱参谋',music:'音乐制作',copywriter:'文案大师',developer:'奇思',research:'信息收集',operations:'运维管家',stream:'直播助手',ecommerce:'电商运营',film:'影视制作',art:'图片总监',security:'安全专家',investor:'投资官',notes:'笔记管家',career:'求职教练',executive:'企业负责人'},
  en:{assistant:'Assistant',advisor:'Advisor',music:'Music',copywriter:'Writer',developer:'Developer',research:'Research',operations:'Ops',stream:'Live host',ecommerce:'Commerce',film:'Film',art:'Art director',security:'Security',investor:'Investor',notes:'Notes',career:'Career coach',executive:'Executive'},
  ko:{assistant:'보조',advisor:'수익 조언',music:'음악 제작',copywriter:'문안 작성',developer:'개발 담당',research:'정보 수집',operations:'운영 관리',stream:'방송 보조',ecommerce:'상거래 운영',film:'영상 제작',art:'이미지 감독',security:'보안 전문가',investor:'투자 담당',notes:'기록 관리',career:'취업 지도',executive:'기업 책임자'},
} as const satisfies Record<UiLocale,Record<string,string>>;
export type PublicBotRole=keyof typeof PUBLIC_BOT_ROLE_COPY.en;

/** Closed semantic mapping of approved occupational names. Deliberately exact:
 * no substring matches, no stripping free-form suffixes, no guessing a role
 * from a name, and never copying an unrecognized roster value to capture. */
const aliases:Record<PublicBotRole,readonly string[]>={
  assistant:['小助理'],advisor:['赚钱参谋'],music:['音乐制作人','音乐制作'],copywriter:['文案编写大师','文案大师'],
  developer:['奇思开发官','奇思'],research:['信息收集专家','信息收集'],operations:['日常运维管家','运维管家'],
  stream:['直播助手'],ecommerce:['电商运营官','电商运营'],film:['影视制作官','影视制作'],
  art:['图片处理艺术总监','图片总监'],security:['信息安全专家','安全专家'],investor:['A股投资官','大A投资官','投资官'],notes:['笔记维护管家','笔记管家'],career:['求职提升教练','求职教练'],executive:['企业负责人'],
};
const nameToRole=new Map<string,PublicBotRole>();
for(const role of Object.keys(aliases) as PublicBotRole[]){
  for(const name of aliases[role])nameToRole.set(name,role);
}
export function readPublicBotRole(value:unknown):PublicBotRole|null{
  return typeof value==='string'&&Object.hasOwn(PUBLIC_BOT_ROLE_COPY.en,value)?value as PublicBotRole:null;
}
export function rosterPublicBotRole(name:unknown,specialty?:unknown):PublicBotRole|null{
  return (typeof name==='string'?nameToRole.get(name):undefined)??
    (typeof specialty==='string'?nameToRole.get(specialty):undefined)??null;
}
export function publicBotRoleLabel(role:unknown,locale:UiLocale):string{
  const key=readPublicBotRole(role);return key?PUBLIC_BOT_ROLE_COPY[locale][key]:'';
}

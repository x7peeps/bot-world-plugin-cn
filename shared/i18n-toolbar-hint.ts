import type {UiLocale} from '../src/types.ts';
export const TOOLBAR_HINT_STATE:Readonly<Record<UiLocale,{on:string;off:string;open:string;closed:string;running:string}>>={
  'zh-CN':{on:'已开启',off:'已关闭',open:'已展开',closed:'已收起',running:'进行中'},
  en:{on:'On',off:'Off',open:'Open',closed:'Closed',running:'Running'},
  ko:{on:'켜짐',off:'꺼짐',open:'열림',closed:'닫힘',running:'진행 중'},
};

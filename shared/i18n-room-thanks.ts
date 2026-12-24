/** Chinese coordinator-approved speech contract; other UI locales keep the
 * existing stock voice until their own exact gateway templates are approved. */
import type {ThanksKind} from './room-thanks.ts';
const THANKS_KINDS=['enter','like','gift','danmu','follow','share'] as const;
export type Row=Readonly<{id:string;text:string;kinds:readonly ThanksKind[];general?:true;context?:'repeat'|'return'|'supportive'|'sustained'|'disabled'}>;
const all:readonly ThanksKind[]=THANKS_KINDS;
const row=(n:number,text:string,kinds:readonly ThanksKind[],options:Pick<Row,'general'|'context'>={}):Row=>
 Object.freeze({id:'thanks-'+String(n).padStart(2,'0'),text,kinds:Object.freeze([...kinds]),...options});
/** Coordinator-approved v3 replaces every older numbered line. Cache IDs
 * MUST be qualified by this exact revision, never interpreted as v2 IDs. */
const THANKS_TEMPLATE_REVISION='thanks-20261225-v3';
const ROOM_THANKS_ROWS:readonly Row[]=Object.freeze([
 row(1,'感谢{name}，祝老老板发大财！',all,{general:true}),
 row(2,'欢迎{name}来到直播间，祝您天天开心！',['enter']),
 row(3,'欢迎回家，{name}来了就是热闹，祝您顺顺利利！',['enter']),
 row(4,'感谢{name}捧场，祝老板生意兴隆，财源广进！',all,{general:true}),
 row(5,'感谢{name}点赞，祝老板发大财，好运连连！',['like']),
 row(6,'感谢{name}点赞支持，祝您身体健康，天天开心！',['like']),
 row(7,'感谢{name}连赞两次，祝老板发大财，好运连连！',['like'],{context:'repeat'}),
 row(8,'感谢{name}三连赞，祝老板发大财，好运连连！',['like'],{context:'repeat'}),
 row(9,'感谢{name}连赞五次，祝老板发大财，好运连连！',['like'],{context:'repeat'}),
 row(10,'感谢{name}连赞好几次，祝老板发大财，好运连连！',['like'],{context:'repeat'}),
 row(11,'感谢{name}的礼物，祝老板生意兴隆，财源广进！',['gift']),
 row(12,'礼物收到，谢{name}，祝您天天开心，好运不断！',['gift']),
 row(13,'感谢{name}大气送礼，祝您财源广进，越做越红火！',['gift']),
 row(14,'{name}说得对，祝老板天天开心，万事顺意！',['danmu'],{context:'supportive'}),
 row(15,'弹幕收到，谢{name}，祝您顺顺利利，好事连连！',['danmu']),
 row(16,'感谢{name}留言互动，祝您身体健康，心情好！',['danmu']),
 row(17,'{name}关注了，祝老板财源广进，好运常伴！',['follow']),
 row(18,'谢谢{name}点关注，以后就是一家人啦，天天开心！',['follow']),
 row(19,'感谢{name}关注，祝您天天开心，顺顺利利！',['follow']),
 row(20,'谢谢{name}分享，祝您好运连连，好事接着来！',['share']),
 row(21,'感谢{name}转发，祝老板财源广进，生意兴隆！',['share']),
 row(22,'感谢{name}分享给朋友，祝您身边都是好人！',['share']),
 row(23,'感谢{name}一直陪着，祝老板好运连连，不发愁！',all,{general:true,context:'sustained'}),
 row(24,'感谢{name}捧个人场，祝老板发大财，日子越过越旺！',all,{general:true}),
 row(25,'欢迎{name}进来坐坐，茶已泡好，祝您开心！',['enter']),
 row(26,'哇，{name}又来了，祝您好事发生，财源广进！',['enter'],{context:'return'}),
 row(27,'感谢{name}点赞，祝老板暴富不累，身体倍儿棒！',['like']),
 row(28,'连赞收到，谢{name}，祝老板生意兴隆，顺心顺意！',['like'],{context:'repeat'}),
 row(29,'感谢{name}一路支持，祝老板好运连连，一路发发发！',all,{general:true,context:'sustained'}),
 row(30,'新朋友老朋友都谢谢，欢迎{name}，日子红火！',['enter'],{general:true}),
]);

export const THANKS_GENERIC_COPY={
 'zh-CN':{enter:'新朋友',other:'老铁'},
 en:{enter:'new friend',other:'friend'},
 ko:{enter:'새로운 친구',other:'친구'},
} as const;
const ZH_THANKS_GENERIC=THANKS_GENERIC_COPY['zh-CN'];
// The versioned speech bank is approved Chinese source content, not a
// general interface translation. Exact templates have separate contract tests.
export {THANKS_TEMPLATE_REVISION,ROOM_THANKS_ROWS,ZH_THANKS_GENERIC};
export function zhThanksCountCaption(display:string,n:number){
 return display.replace(/连赞两次|三连赞|连赞五次|连赞好几次/u,'连赞×'+n);
}

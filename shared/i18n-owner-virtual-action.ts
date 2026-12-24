/** Only local pixel-owner movement. Exact whole-string aliases; no phrases for
 * system actions, tasks, external apps or real purchases. */
export const OWNER_VIRTUAL_ACTION_PHRASES={
 'zh-CN':{
  sofa:['去沙发休息','主人去沙发休息','你去沙发休息'],coffee:['去喝咖啡','主人去喝咖啡','你去喝咖啡'],
  yoga:['去瑜伽','主人去瑜伽','你去瑜伽'],cycle:['去动感单车','主人去动感单车','你去动感单车'],
  books:['去书架','主人去书架','你去书架'],desk:['回工位','主人回工位','你回工位'],
  tree:['去圣诞树','主人去圣诞树','你去圣诞树'],door:['去门口','主人去门口','你去门口'],
  sleep:['去睡觉','主人去睡觉','你去睡觉'],stay:['别走','就在这','待着别动'],wander:['去遛弯','随便走走','去转转'],
 },
 en:{
  sofa:['go rest on the sofa','owner go rest on the sofa','you go rest on the sofa'],coffee:['go get coffee','owner go get coffee','you go get coffee'],
  yoga:['go to yoga','owner go to yoga','you go to yoga'],cycle:['go to the bike','owner go to the bike','you go to the bike'],
  books:['go to the bookshelf','owner go to the bookshelf','you go to the bookshelf'],desk:['go back to the desk','owner go back to the desk','you go back to the desk'],
  tree:['go to the tree','owner go to the tree','you go to the tree'],door:['go to the door','owner go to the door','you go to the door'],
  sleep:['go to sleep','owner go to sleep','you go to sleep'],stay:['stay here','owner stay here','you stay here'],wander:['take a walk','owner take a walk','you take a walk'],
 },
 ko:{
  sofa:['소파로 가기','주인 소파로 가기','너 소파로 가기'],coffee:['커피 마시러 가기','주인 커피 마시러 가기','너 커피 마시러 가기'],
  yoga:['요가하러 가기','주인 요가하러 가기','너 요가하러 가기'],cycle:['자전거 타러 가기','주인 자전거 타러 가기','너 자전거 타러 가기'],
  books:['책장으로 가기','주인 책장으로 가기','너 책장으로 가기'],desk:['자리로 돌아가기','주인 자리로 돌아가기','너 자리로 돌아가기'],
  tree:['트리로 가기','주인 트리로 가기','너 트리로 가기'],door:['문으로 가기','주인 문으로 가기','너 문으로 가기'],
  sleep:['자러 가기','주인 자러 가기','너 자러 가기'],stay:['여기 있어','주인 여기 있어','너 여기 있어'],wander:['산책하기','주인 산책하기','너 산책하기'],
 },
} as const;
export const OWNER_DESK_ACTION_ALIASES={
 'zh-CN':{desk:['去工位','主人去工位','你去工位']},
 en:{desk:['go to the desk','owner go to the desk','you go to the desk']},
 ko:{desk:['자리로 가기','주인 자리로 가기','너 자리로 가기']},
} as const;

/** Whole approved phrases from the local owner-state contract; prefixes are exact, not a substring parser. */
export const OWNER_COMMAND_ALIASES={
 'zh-CN':{
  sleep:['去睡吧','去沙发睡','睡一会儿去','去眯一会','去歇着'],coffee:['喝咖啡去','去咖啡机','来杯咖啡','泡咖啡'],
  yoga:['练瑜伽去','去拉伸','去瑜伽垫'],books:['去看书','看书去','去读书','翻会儿书'],
  cycle:['去健身','去骑车','去锻炼','去运动'],tree:['去圣诞','去看圣诞树','去树下'],
  desk:['去工位','去干活','回去干活','去上班'],stay:['别走','就在这','待着别动','回来别去'],
  wander:['去遛弯','随便走走','去转转','走两步'],door:['去门口'],
 },
 en:{
  sleep:['go rest','sleep on the sofa','take a nap','go nap','get some rest'],coffee:['get coffee','go to the coffee machine','have a coffee','make coffee'],
  yoga:['do yoga','go stretch','go to the yoga mat'],books:['go read','read a book','go to the books','read for a bit'],
  cycle:['go exercise','go cycling','go train','go work out'],tree:['go to the christmas tree','see the tree','go under the tree'],
  desk:['go to the desk','go work','back to work','go to work'],stay:['do not go','stay right here','stay still','come back and stay'],
  wander:['go for a walk','walk around','take a stroll','walk a bit'],door:['go to the door'],
 },
 ko:{
  sleep:['쉬러 가기','소파에서 자기','낮잠 자기','눈 붙이기','쉬기'],coffee:['커피 마시기','커피 머신으로 가기','커피 한잔하기','커피 내리기'],
  yoga:['요가하기','스트레칭하기','요가 매트로 가기'],books:['책 읽으러 가기','책 읽기','책 있는 곳으로 가기','책 좀 읽기'],
  cycle:['운동하기','자전거 타기','운동하러 가기','운동 좀 하기'],tree:['크리스마스 트리로 가기','트리 보러 가기','트리 아래로 가기'],
  desk:['작업 자리로 가기','일하러 가기','다시 일하기','자리로 가기'],stay:['가지 마','여기 있어','움직이지 마','돌아와서 있어'],
  wander:['산책하러 가기','돌아다니기','한 바퀴 돌기','조금 걷기'],door:['문 앞으로 가기'],
 },
} as const;
export const OWNER_PREFIX_COPY={
 'zh-CN':{owner:'主人',second:'你',polite:'您'},
 en:{owner:'owner ',second:'you ',polite:'please '},
 ko:{owner:'주인 ',second:'너 ',polite:'당신 '},
} as const;
export const OWNER_STATE_QUESTION_PREFIX={
 'zh-CN':{host:'主播'},
 en:{host:'host '},
 ko:{host:'방송 진행자 '},
} as const;
export const OWNER_STATE_QUESTIONS={
 'zh-CN':{whatDoing:['在干嘛','在干嘛呢','干嘛','干嘛呢','在干啥','在干啥呢','在忙啥呢','在干什么','在做什么','做什么呢','正在做什么','现在在做什么','在做啥','在忙啥','忙啥呢','干啥呢','在整啥'],sleeping:['睡了吗','睡着了','在睡','睡没睡','还在睡'],whereAreYou:['在哪','在哪里','在哪儿','在哪呢'],busy:['忙吗','在忙','忙不忙']},
 en:{whatDoing:['what are you doing','what is the owner doing','what are you up to','what is happening','what are you doing now','what are you working on','what are you up to now','what are you doing right now','what are you up to at the moment','what are you busy with','what is your current task','what are you doing in the office','what are you doing there','what are you up to right now','what are you occupied with','what are you doing at present','what are you doing today'],sleeping:['are you sleeping','are you asleep','are you resting','did you sleep','still sleeping'],whereAreYou:['where are you','where is the owner','where are you now','whereabouts are you'],busy:['are you busy','busy now','are you very busy']},
 ko:{whatDoing:['뭐 하고 있어','뭐 해요','뭘 하고 있나요','무슨 일이야','지금 뭐 해','무슨 일 해','지금 뭐 하고 있어','지금 무엇을 하고 있나요','지금 뭘 하는 중인가요','무슨 일로 바쁜가요','현재 뭘 하고 있나요','사무실에서 뭐 하고 있나요','거기서 뭐 해','지금 무얼 하고 있어','뭘 하고 있어요','현재 무슨 일 해요','오늘 뭐 하고 있어'],sleeping:['자고 있어','잠들었어','쉬고 있어','잤어','아직 자고 있어'],whereAreYou:['어디에 있어','어디야','지금 어디야','어디에 있나요'],busy:['바빠','바쁘니','지금 바빠']},
} as const;
/** Virtual visual states only. No claim of real work, consumption or identity. */
export const OWNER_STATE_COPY={
 'zh-CN':{
  states:{unknown:'我暂时不确定现在的位置。',walking:'我正走动呢，边走边跟你唠。',roaming:'我在办公室里呢。',desk:'我在工位这边呢，有事你直说。',sleep:'小点声哈，我在沙发眯一会儿。',sofa:'我在沙发这边休息呢。',coffee:'我在咖啡机这边呢。',yoga:'我在瑜伽垫这边拉伸呢。',cycle:'我在动感单车这儿呢。',books:'我在书架这儿呢。',tree:'我在圣诞树旁站会儿。',door:'我到门口了，里边请！'},
  targets:{desk:'工位',sleep:'沙发',sofa:'沙发',coffee:'咖啡机',yoga:'瑜伽垫',cycle:'动感单车',books:'书架',tree:'圣诞树',door:'门口',stay:'这里',wander:'办公室'},
  go:'好嘞，我这就去{target}。',stay:'行，我就在这儿待着。',unreachable:'那边过不去，换个地方？',protected:'我这会儿暂时不能挪动。',generic:'老铁',join:'，',
 },
 en:{
  states:{unknown:'I am not sure where I am yet.',walking:'I am walking now.',roaming:'I am in the office.',desk:'I am at the desk.',sleep:'I am resting on the sofa.',sofa:'I am near the sofa.',coffee:'I am at the coffee machine.',yoga:'I am at the yoga mat.',cycle:'I am at the exercise bike.',books:'I am by the bookshelf.',tree:'I am by the tree.',door:'I am by the door.'},
  targets:{desk:'the desk',sleep:'the sofa',sofa:'the sofa',coffee:'the coffee machine',yoga:'the yoga mat',cycle:'the bike',books:'the bookshelf',tree:'the tree',door:'the door',stay:'here',wander:'the office'},
  go:'Heading to {target}.',stay:'Staying here.',unreachable:'I cannot reach that spot.',protected:'I cannot move right now.',generic:'Friend',join:', ',
 },
 ko:{
  states:{unknown:'지금 위치가 확실하지 않아요.',walking:'지금 걸어가고 있어요.',roaming:'사무실에 있어요.',desk:'제자리에 있어요.',sleep:'소파에서 쉬고 있어요.',sofa:'소파 쪽에 있어요.',coffee:'커피 머신 쪽이에요.',yoga:'요가 매트에 있어요.',cycle:'자전거 쪽에 있어요.',books:'책장 옆에 있어요.',tree:'트리 옆에 있어요.',door:'문 앞에 있어요.'},
  targets:{desk:'자리',sleep:'소파',sofa:'소파',coffee:'커피 머신',yoga:'요가 매트',cycle:'자전거',books:'책장',tree:'트리',door:'문',stay:'여기',wander:'사무실'},
  go:'{target} 쪽으로 가고 있어요.',stay:'여기 있을게요.',unreachable:'그쪽은 갈 수 없어요.',protected:'지금은 이동할 수 없어요.',generic:'친구',join:', ',
 },
} as const;

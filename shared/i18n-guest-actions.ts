/** Explicit self-only visitor navigation; a bare movement phrase never targets
 * the viewer and is reserved for the separately authorized virtual owner. */
export const GUEST_ACTION_PHRASES={
 'zh-CN':{yoga:'我去瑜伽',coffee:'我去喝咖啡',sofa:'我去沙发休息',cycle:'我去动感单车',books:'我去书架',tree:'我去圣诞树',wander:'四处走走'},
 en:{yoga:'I go to yoga',coffee:'I get coffee',sofa:'I rest on the sofa',cycle:'I go to the bike',books:'I go to the bookshelf',tree:'I go to the tree',wander:'I walk around'},
 ko:{yoga:'나는 요가하러 가기',coffee:'나는 커피 마시기',sofa:'나는 소파에서 쉬기',cycle:'나는 자전거 타기',books:'나는 책장으로 가기',tree:'나는 트리로 가기',wander:'나는 둘러보기'},
} as const;
export const GUEST_ROLE_ACTION_PHRASES={
 'zh-CN':{yoga:'我的角色去瑜伽',coffee:'我的角色去喝咖啡',sofa:'我的角色去沙发休息',cycle:'我的角色去动感单车',books:'我的角色去书架',tree:'我的角色去圣诞树',wander:'我的角色四处走走'},
 en:{yoga:'my avatar goes to yoga',coffee:'my avatar gets coffee',sofa:'my avatar rests on the sofa',cycle:'my avatar goes to the bike',books:'my avatar goes to the bookshelf',tree:'my avatar goes to the tree',wander:'my avatar walks around'},
 ko:{yoga:'내 캐릭터는 요가하러 가기',coffee:'내 캐릭터는 커피 마시기',sofa:'내 캐릭터는 소파에서 쉬기',cycle:'내 캐릭터는 자전거 타기',books:'내 캐릭터는 책장으로 가기',tree:'내 캐릭터는 트리로 가기',wander:'내 캐릭터는 둘러보기'},
} as const;

/** Unlike explicit owner commands, these exact standalone phrases ask only
 * the speaking viewer's own virtual avatar to take a short walk. */
export const GUEST_WANDER_ALIASES={
 'zh-CN':['四处走走','去逛逛','走走','我去逛逛','我四处走走'],
 en:['I go for a stroll','my avatar takes a stroll','I stroll around','my avatar goes for a walk','I take a short walk'],
 ko:['나는 한 바퀴 돌기','내 캐릭터는 한 바퀴 돌기','나는 잠깐 산책','나는 둘러보러 가기','내 캐릭터는 잠깐 산책']
} as const;

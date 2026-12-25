import {OFFICE_DETAIL_STRINGS} from './i18n-office-detail.ts';
import {deskKeepsakeName,deskExhibit,type DeskDisplay} from './desk-display.ts';
import type {DeskKeepsake} from '../src/desk-keepsakes.ts';
import type {BotRpgProfile,DeskPropId,UiLocale} from '../src/types.ts';
import {DESK_PROP_CATALOG} from './bot-rpg.ts';
import {type DomChild,el} from './dom.ts';
import {tStrings} from './i18n.ts';

/** One private renderer for equipment and role gifts, used by both menus.
 * The worker remains the only unlock/equip authority; never copy inventory. */
export type DeskPickerBot={id:string;name:string;profile:BotRpgProfile;keepsake?:DeskKeepsake;display?:DeskDisplay|null};
export function deskOrnamentPicker(botId:string,resolvedRpg:BotRpgProfile,deskKeepsake:DeskKeepsake|undefined,deskDisplay:DeskDisplay|null|undefined,locale:UiLocale,equip?:(botId:string,prop:DeskPropId)=>void){
 const s=tStrings(locale);
  const exhibit=deskExhibit(deskKeepsake,resolvedRpg.equippedProp,deskDisplay);
  const exhibitStrings = OFFICE_DETAIL_STRINGS[locale];
  const shown = (status:typeof exhibit.role):string =>
    status && status !== 'unknown' ? exhibitStrings[status] : '';
  const rpgName=resolvedRpg.equippedProp==='dual_monitor'
    ? exhibitStrings.display
    : s.rpgPropLabels[resolvedRpg.equippedProp];
  const propPills: DomChild[] = [
    el(
      'button',
      {
        type: 'button',
        className:
          resolvedRpg.equippedProp === 'none' ? 'bw-prop-btn bw-prop-btn-active' : 'bw-prop-btn',
        ariaPressed: String(resolvedRpg.equippedProp === 'none'),
        onClick: () => equip?.(botId, 'none'),
      },
      `— ${s.rpgPropLabels.none}`
    ),
    ...DESK_PROP_CATALOG.map((spec) => {
      const unlocked = resolvedRpg.unlockedProps.includes(spec.id);
      const isEquipped = resolvedRpg.equippedProp === spec.id;
      const label = s.rpgPropLabels[spec.id];
      return el(
        'button',
        {
          type: 'button',
          className: isEquipped
            ? 'bw-prop-btn bw-prop-btn-active'
            : unlocked
              ? 'bw-prop-btn'
              : 'bw-prop-btn bw-prop-btn-locked',
          disabled: !unlocked,
          ariaPressed: String(isEquipped),
          tooltip: unlocked ? label : s.rpgPropLockedHint(spec.unlockLevel),
          onClick: () => {
            if (unlocked) equip?.(botId, spec.id);
          },
        },
        unlocked ? `${spec.emoji} ${label}` : `🔒 ${spec.emoji} Lv.${spec.unlockLevel}`
      );
    }),
  ];
  return el('div',{className:'bw-desk-ornament-picker'},
        el('div', { className: 'bw-rpg-prop-label' }, exhibitStrings.xp),
        exhibit.xp ? el('p',{className:'bw-rpg-exhibit bw-rpg-exhibit-'+exhibit.xp},
          [rpgName,shown(exhibit.xp)].filter(Boolean).join(' · ')) : null,
        el('div', { className: 'bw-rpg-prop-grid' }, ...propPills),
        deskKeepsake ? el('div',{className:'bw-rpg-gift'},
          el('div',{className:'bw-rpg-prop-label'},exhibitStrings.gift),
          el('p',{className:'bw-rpg-exhibit bw-rpg-exhibit-'+(exhibit.role??'unknown')},
            [deskKeepsakeName(deskKeepsake,locale),shown(exhibit.role),exhibit.shared?exhibitStrings.same:''].filter(Boolean).join(' · '))) : null
  );
}

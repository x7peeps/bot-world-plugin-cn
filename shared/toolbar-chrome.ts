import {RHYTHM_COPY} from './i18n-rhythm-practice.ts';
import {TOOLBAR_HINT_STATE} from './i18n-toolbar-hint.ts';
import {paintLiveOfficeButton} from './live-office-button.ts';
import {LIVE_CAPTURE_MENU_COPY} from './i18n-live-capture-menu.ts';
import {LIVE_COPY} from './i18n-live-office.ts';
import {
  type AtmosphereMode,
  type SoundMode,
  type ThemeId,
  type UiLocale,
  VALID_THEME_IDS,
  type ViewMode,
  type WeatherMode,
  isValidThemeId,
} from '../src/types.ts';
import { el } from './dom.ts';
import { tStrings } from './i18n.ts';
import {
  atmosphereIconName,
  setButtonContent,
  soundIconName,
  svgIcon,
  weatherIconName,
} from './icons.ts';
import { setTooltip as writeTooltip } from './tooltip.ts';


function setTooltip(el:HTMLElement,text:string,key?:string){
  writeTooltip(el,text,key);
  if(key)el.setAttribute('aria-keyshortcuts',key==='?'?'Shift+/':key);
}

export type ToolbarMode = 'panel' | 'editor';

export type ToolbarSyncState = {
  mode: ToolbarMode;
  locale: UiLocale;
  themeId: ThemeId;
  atmosphereMode: AtmosphereMode;
  weatherMode: WeatherMode;
  soundMode: SoundMode;
  viewMode: ViewMode;
  redactMode: boolean;
  demoMode: boolean;
  roaming: boolean;
  showCollabNetwork: boolean;
  zonesActive: boolean;
  creatorOpen: boolean;
  reportOpen: boolean;
  raidOpen?: boolean;
  raidActive?: boolean;
  theaterOpen?: boolean;
  theaterActive?: boolean;
  shortcutsOpen: boolean;
  connected: boolean;
  retryAfterSecs: number | null;
  botCount: number;
  docReadOnly?: boolean;
};

export type ToolbarChromeHandlers = {
  onSelectTheme: (themeId: ThemeId) => void;
  onToggleViewMode: () => void;
  onToggleRoam: () => void;
  onToggleBroadcast: () => void;
  onLiveScene?: () => void;
  onLiveConsole?: () => void;
  onCycleAtmosphere: () => void;
  onCycleWeather: () => void;
  onCycleSound: () => void;
  onFocusSpotlight: () => void;
  onToggleCollab: () => void;
  onToggleZones: () => void;
  onToggleCreatorStudio: () => void;
  onTakePhoto: () => void;
  onToggleReport: () => void;
  onToggleRaid?: () => void;
  onToggleTheater?: () => void;
  onOpenRhythm?: (trigger:HTMLButtonElement,event:MouseEvent) => void;
  onToggleRedact: () => void;
  onToggleLanguage: () => void;
  onToggleDemo: () => void;
  onToggleHelp: () => void;
  onRefresh: () => void;
};

export type ToolbarChrome = {
  mode: ToolbarMode;
  root: HTMLElement;
  titleEl: HTMLElement;
  connPill: HTMLElement;
  docSyncPill: HTMLElement | null;
  themeSelect: HTMLSelectElement;
  themeOptions: Map<ThemeId, HTMLOptionElement>;
  viewModeBtn: HTMLButtonElement;
  roamBtn: HTMLButtonElement;
  broadcastBtn: HTMLButtonElement;
  liveSceneBtn: HTMLButtonElement;
  liveConsoleBtn: HTMLButtonElement;
  atmoBtn: HTMLButtonElement;
  weatherBtn: HTMLButtonElement;
  soundBtn: HTMLButtonElement;
  focusBtn: HTMLButtonElement;
  collabBtn: HTMLButtonElement;
  zonesBtn: HTMLButtonElement;
  studioBtn: HTMLButtonElement;
  photoBtn: HTMLButtonElement;
  reportBtn: HTMLButtonElement;
  raidBtn: HTMLButtonElement;
  theaterBtn: HTMLButtonElement;
  rhythmBtn: HTMLButtonElement;
  redactBtn: HTMLButtonElement;
  langBtn: HTMLButtonElement;
  demoBtn: HTMLButtonElement;
  helpBtn: HTMLButtonElement;
  refreshBtn: HTMLButtonElement;
};

export function createToolbarChrome(
  mode: ToolbarMode,
  initialLocale: UiLocale,
  handlers: ToolbarChromeHandlers
): ToolbarChrome {
  const s = tStrings(initialLocale);
  const isPanel = mode === 'panel';

  const titleEl = el(
    'span',
    {
      className: isPanel
        ? 'bw-title bw-tb-fixed bw-tb-w-title-panel'
        : 'bw-title bw-tb-fixed bw-tb-w-title-editor',
    },
    isPanel ? s.appTitlePanel : s.appTitleEditor
  );

  const connPill = el(
    'span',
    {
      className: isPanel
        ? 'bw-status-pill bw-tb-fixed bw-tb-w-conn-panel'
        : 'bw-status-pill bw-tb-fixed bw-tb-w-conn-editor',
    },
    s.connecting
  );

  const docSyncPill = isPanel
    ? null
    : el('span', { className: 'bw-chip bw-tb-fixed bw-tb-w-docsync' }, s.docSynced);

  const themeOptions = new Map<ThemeId, HTMLOptionElement>();
  const themeSelect = el('select', {
    className: isPanel
      ? 'bw-select bw-tb-fixed bw-tb-w-theme-panel'
      : 'bw-select bw-tb-fixed bw-tb-w-theme-editor',
    ariaLabel: s.themeAriaLabel,
    tooltip: s.tipThemeSelect,
    tooltipKbd: 'T',
    onChange: () => {
      const val = themeSelect.value;
      if (isValidThemeId(val)) {
        handlers.onSelectTheme(val);
      }
    },
  }) as HTMLSelectElement;

  for (const tid of VALID_THEME_IDS) {
    const opt = el(
      'option',
      { value: tid, selected: tid === 'startup_office' },
      isPanel ? s.themeShort[tid] : s.themeFull[tid]
    ) as HTMLOptionElement;
    themeOptions.set(tid, opt);
    themeSelect.appendChild(opt);
  }

  const fixedBtnClass = (slotClass: string) =>
    isPanel ? 'bw-btn bw-icon-btn' : `bw-btn bw-tb-fixed ${slotClass}`;
  const iconBtnClass = 'bw-btn bw-icon-btn';

  const viewModeBtn = el(
    'button',
    {
      type: 'button',
      className: isPanel
        ? 'bw-btn bw-tb-fixed bw-tb-w-view-panel'
        : 'bw-btn bw-tb-fixed bw-tb-w-view',
      tooltip: s.tipPetMode,
      tooltipKbd: 'G',
      ariaLabel: s.viewModeToggleTitle('office'),
      onClick: () => handlers.onToggleViewMode(),
    },
    svgIcon('paw'),
    el('span', { className: 'bw-btn-label' }, s.viewModePetButton)
  ) as HTMLButtonElement;

  const roamBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipRoam,
      tooltipKbd: 'V',
      ariaLabel: s.roamButtonTitle,
      onClick: () => handlers.onToggleRoam(),
    },
    svgIcon('walk')
  ) as HTMLButtonElement;

  const broadcastBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipStream,
      tooltipKbd: 'B',
      ariaLabel: s.broadcastButtonTitle,
      onClick: () => handlers.onToggleBroadcast(),
    },
    svgIcon('tv')
  ) as HTMLButtonElement;

  const liveSceneBtn=el('button',{type:'button',className:'bw-btn bw-icon-btn bw-live-toolbar-btn bw-live-scene-control',
    tooltip:LIVE_COPY[initialLocale].tip,ariaLabel:LIVE_COPY[initialLocale].live,onClick:()=>handlers.onLiveScene?.()},svgIcon('live')) as HTMLButtonElement;
  liveSceneBtn.setAttribute('data-live-icon','true');
  const liveConsoleBtn=el('button',{type:'button',className:'bw-live-toolbar-btn bw-live-console-btn',
    tooltip:LIVE_CAPTURE_MENU_COPY[initialLocale].title,ariaLabel:LIVE_CAPTURE_MENU_COPY[initialLocale].title,
    onClick:()=>handlers.onLiveConsole?.()},LIVE_CAPTURE_MENU_COPY[initialLocale].title) as HTMLButtonElement;
  liveSceneBtn.hidden=!handlers.onLiveScene;
  liveConsoleBtn.hidden=!handlers.onLiveConsole;
  liveConsoleBtn.setAttribute('aria-expanded','false');
  liveConsoleBtn.setAttribute('aria-controls','bw-office-capture-menu');

  const atmoBtn = el(
    'button',
    {
      type: 'button',
      className: fixedBtnClass('bw-tb-w-atmo'),
      ariaLabel: s.atmosphereAriaLabel,
      tooltip: s.tipAtmosphere(s.atmosphereModes.auto),
      tooltipKbd: 'A',
      onClick: () => handlers.onCycleAtmosphere(),
    },
    svgIcon(atmosphereIconName('auto')),
    ...(isPanel ? [] : [el('span', { className: 'bw-btn-label' }, s.atmosphereModes.auto)])
  ) as HTMLButtonElement;

  const weatherBtn = el(
    'button',
    {
      type: 'button',
      className: fixedBtnClass('bw-tb-w-weather'),
      ariaLabel: s.weatherAriaLabel,
      tooltip: s.tipWeather(s.weatherModes.auto),
      tooltipKbd: 'W',
      onClick: () => handlers.onCycleWeather(),
    },
    svgIcon(weatherIconName('auto')),
    ...(isPanel ? [] : [el('span', { className: 'bw-btn-label' }, s.weatherModes.auto)])
  ) as HTMLButtonElement;

  const soundBtn = el(
    'button',
    {
      type: 'button',
      className: fixedBtnClass('bw-tb-w-sound'),
      ariaLabel: s.soundAriaLabel,
      tooltip: s.tipSound(s.soundModes.off),
      tooltipKbd: 'M',
      onClick: () => handlers.onCycleSound(),
    },
    svgIcon(soundIconName('off')),
    ...(isPanel ? [] : [el('span', { className: 'bw-btn-label' }, s.soundModes.off)])
  ) as HTMLButtonElement;

  const focusBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipFocus,
      tooltipKbd: 'N',
      ariaLabel: s.focusButtonTitle,
      onClick: () => handlers.onFocusSpotlight(),
    },
    svgIcon('crosshair')
  ) as HTMLButtonElement;

  const collabBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipCollab,
      tooltipKbd: 'C',
      ariaLabel: s.collabButtonTitle,
      onClick: () => handlers.onToggleCollab(),
    },
    svgIcon('network')
  ) as HTMLButtonElement;

  const zonesBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipZones,
      tooltipKbd: 'Z',
      ariaLabel: s.zonesButtonTitle,
      onClick: () => handlers.onToggleZones(),
    },
    svgIcon('map')
  ) as HTMLButtonElement;

  const studioBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipStudio,
      tooltipKbd: 'U',
      ariaLabel: s.studioButtonTitle,
      onClick: () => handlers.onToggleCreatorStudio(),
    },
    svgIcon('palette')
  ) as HTMLButtonElement;

  const photoBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipPhoto,
      tooltipKbd: 'P',
      ariaLabel: s.photoButtonTitle,
      onClick: () => handlers.onTakePhoto(),
    },
    svgIcon('camera')
  ) as HTMLButtonElement;

  const reportBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipReport,
      tooltipKbd: 'I',
      ariaLabel: s.reportButtonTitle,
      onClick: () => handlers.onToggleReport(),
    },
    svgIcon('bar-chart')
  ) as HTMLButtonElement;

  const raidBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipRaid,
      tooltipKbd: 'X',
      ariaLabel: s.raidButtonTitle,
      onClick: () => handlers.onToggleRaid?.(),
    },
    svgIcon('swords')
  ) as HTMLButtonElement;

  const theaterBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipTheater,
      tooltipKbd: 'Y',
      ariaLabel: s.toolbarTheaterTitle,
      onClick: () => handlers.onToggleTheater?.(),
    },
    svgIcon('film')
  ) as HTMLButtonElement;

  const redactBtn = el(
    'button',
    {
      type: 'button',
      className: fixedBtnClass('bw-tb-w-redact'),
      tooltip: s.tipRedact,
      tooltipKbd: 'R',
      ariaLabel: s.redactToggleTitle,
      onClick: () => handlers.onToggleRedact(),
    },
    svgIcon('eye'),
    ...(isPanel ? [] : [el('span', { className: 'bw-btn-label' }, s.redactOff)])
  ) as HTMLButtonElement;

  const langBtn = el(
    'button',
    {
      type: 'button',
      className: fixedBtnClass('bw-tb-w-lang'),
      tooltip: s.tipLanguage,
      tooltipKbd: 'L',
      ariaLabel: s.langToggleTitle,
      onClick: () => handlers.onToggleLanguage(),
    },
    svgIcon('globe'),
    ...(isPanel ? [] : [el('span', { className: 'bw-btn-label' }, s.langToggleText)])
  ) as HTMLButtonElement;

  const demoBtn = el(
    'button',
    {
      type: 'button',
      className: isPanel
        ? 'bw-btn bw-tb-fixed bw-tb-w-demo-panel'
        : 'bw-btn bw-tb-fixed bw-tb-w-demo',
      tooltip: s.tipDemo,
      tooltipKbd: 'D',
      ariaLabel: s.demoToggleTitle,
      onClick: () => handlers.onToggleDemo(),
    },
    svgIcon('play-circle'),
    el('span', { className: 'bw-btn-label' }, s.demoButton)
  ) as HTMLButtonElement;

  const helpBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipShortcuts,
      tooltipKbd: '?',
      ariaLabel: s.shortcutsButtonTitle,
      onClick: () => handlers.onToggleHelp(),
    },
    svgIcon('help-circle')
  ) as HTMLButtonElement;

  const refreshBtn = el(
    'button',
    {
      type: 'button',
      className: iconBtnClass,
      tooltip: s.tipRefresh,
      ariaLabel: s.refresh,
      onClick: () => handlers.onRefresh(),
    },
    svgIcon('refresh-cw')
  ) as HTMLButtonElement;

  const rhythmBtn=el('button',{type:'button',className:iconBtnClass+' bw-rhythm-toolbar',ariaLabel:RHYTHM_COPY[initialLocale].title,
    tooltip:RHYTHM_COPY[initialLocale].title},svgIcon('clock')) as HTMLButtonElement;
  rhythmBtn.hidden=!handlers.onOpenRhythm;rhythmBtn.setAttribute('aria-haspopup','dialog');rhythmBtn.setAttribute('aria-expanded','false');
  rhythmBtn.addEventListener('click',ev=>handlers.onOpenRhythm?.(rhythmBtn,ev));

  const root = isPanel
    ? el(
        'div',
        { className: 'bw-toolbar bw-toolbar-panel' },
        el(
          'div',
          { className: 'bw-toolbar-row bw-toolbar-row-1' },
          el('div', { className: 'bw-toolbar-group bw-toolbar-group-left' }, titleEl, connPill),
          el(
            'div',
            { className: 'bw-toolbar-group bw-toolbar-group-right' },
            themeSelect,
            viewModeBtn,
            demoBtn
          )
        ),
        el(
          'div',
          { className: 'bw-toolbar-row bw-toolbar-row-2' },
          liveSceneBtn,
          liveConsoleBtn,
          roamBtn,
          broadcastBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          atmoBtn,
          weatherBtn,
          soundBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          focusBtn,
          collabBtn,
          zonesBtn,
          studioBtn,
          photoBtn,
          reportBtn,
          raidBtn,
          theaterBtn,
          rhythmBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          redactBtn,
          langBtn,
          helpBtn,
          refreshBtn
        )
      )
    : el(
        'div',
        { className: 'bw-toolbar bw-toolbar-editor' },
        el(
          'div',
          { className: 'bw-toolbar-group bw-toolbar-group-left' },
          titleEl,
          connPill,
          docSyncPill
        ),
        el(
          'div',
          { className: 'bw-toolbar-group bw-toolbar-group-right' },
          liveSceneBtn,
          liveConsoleBtn,
          themeSelect,
          viewModeBtn,
          roamBtn,
          broadcastBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          atmoBtn,
          weatherBtn,
          soundBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          focusBtn,
          collabBtn,
          zonesBtn,
          studioBtn,
          photoBtn,
          reportBtn,
          raidBtn,
          theaterBtn,
          rhythmBtn,
          el('span', { className: 'bw-toolbar-sep' }),
          redactBtn,
          langBtn,
          demoBtn,
          helpBtn,
          refreshBtn
        )
      );

  return {
    mode,
    root,
    titleEl,
    connPill,
    docSyncPill,
    themeSelect,
    themeOptions,
    viewModeBtn,
    roamBtn,
    broadcastBtn,
    liveSceneBtn,
    liveConsoleBtn,
    atmoBtn,
    weatherBtn,
    soundBtn,
    focusBtn,
    collabBtn,
    zonesBtn,
    studioBtn,
    photoBtn,
    reportBtn,
    raidBtn,
    theaterBtn,
    rhythmBtn,
    redactBtn,
    langBtn,
    demoBtn,
    helpBtn,
    refreshBtn,
  };
}

export function syncToolbarChrome(chrome: ToolbarChrome, st: ToolbarSyncState): void {
  const s = tStrings(st.locale);
  const isPanel = chrome.mode === 'panel';
  const atmoLabel = s.atmosphereModes[st.atmosphereMode];
  const weatherLabel = s.weatherModes[st.weatherMode];
  const soundLabel = s.soundModes[st.soundMode];
  const hints=TOOLBAR_HINT_STATE[st.locale];
  const stateTip=(button:HTMLButtonElement,text:string,key:string,active:boolean,
      kind:'pressed'|'expanded'|'status',running=false)=>{
    if(kind!=='status')button.setAttribute('aria-'+kind,String(active));
    const state=running?hints.running:kind==='expanded'?(active?hints.open:hints.closed):(active?hints.on:hints.off);
    setTooltip(button,`${text} · ${state}`,key);
  };

  if (typeof document !== 'undefined') {
    document.documentElement.lang = st.locale;
    document.title = isPanel ? s.appTitlePanel : s.appTitleEditor;
  }
  chrome.titleEl.textContent = isPanel ? s.appTitlePanel : s.appTitleEditor;

  for (const [tid, opt] of chrome.themeOptions.entries()) {
    opt.textContent = isPanel ? s.themeShort[tid] : s.themeFull[tid];
  }
  chrome.themeSelect.value = st.themeId;
  chrome.themeSelect.setAttribute('aria-label', s.themeAriaLabel);
  setTooltip(chrome.themeSelect, s.tipThemeSelect, 'T');

  if (st.demoMode) {
    chrome.connPill.textContent = s.demoModeBadge(st.botCount);
  } else if (st.connected) {
    chrome.connPill.textContent = s.connectedBots(st.botCount);
  } else {
    chrome.connPill.textContent = st.retryAfterSecs
      ? s.offlineRetry(st.retryAfterSecs)
      : s.offline;
  }
  chrome.connPill.classList.toggle('bw-status-demo', st.demoMode);
  chrome.connPill.classList.toggle('bw-status-online', !st.demoMode && st.connected);
  chrome.connPill.classList.toggle('bw-status-offline', !st.demoMode && !st.connected);

  if (chrome.docSyncPill) {
    chrome.docSyncPill.textContent =
      st.demoMode || st.docReadOnly ? s.docReadOnly : s.docSynced;
  }

  setButtonContent(
    chrome.viewModeBtn,
    st.viewMode === 'pet' ? 'building' : 'paw',
    st.viewMode === 'pet' ? s.viewModeOfficeButton : s.viewModePetButton
  );
  setTooltip(
    chrome.viewModeBtn,
    st.viewMode === 'pet' ? s.tipOfficeMode : s.tipPetMode,
    'G'
  );
  chrome.viewModeBtn.setAttribute('aria-label', s.viewModeToggleTitle(st.viewMode));
  chrome.viewModeBtn.classList.toggle('bw-btn-active', st.viewMode === 'pet');

  setButtonContent(
    chrome.demoBtn,
    'play-circle',
    st.demoMode ? s.exitDemoOffice : s.demoButton
  );
  stateTip(chrome.demoBtn,s.tipDemo,'D',st.demoMode,'status');
  chrome.demoBtn.setAttribute('aria-label', s.demoToggleTitle);
  chrome.demoBtn.classList.toggle('bw-btn-active', st.demoMode);

  setButtonContent(chrome.roamBtn, 'walk');
  stateTip(chrome.roamBtn,s.tipRoam,'V',st.roaming&&st.viewMode==='office','pressed');
  chrome.roamBtn.setAttribute('aria-label', s.roamButtonTitle);
  chrome.roamBtn.classList.toggle('bw-btn-active', st.roaming && st.viewMode === 'office');

  setButtonContent(chrome.broadcastBtn, 'tv');
  stateTip(chrome.broadcastBtn,s.tipStream,'B',st.viewMode==='broadcast','pressed');
  chrome.broadcastBtn.setAttribute('aria-label', s.broadcastButtonTitle);
  chrome.broadcastBtn.classList.toggle('bw-btn-active', st.viewMode === 'broadcast');
  paintLiveOfficeButton(chrome.liveSceneBtn,st.locale,chrome.liveSceneBtn.getAttribute('aria-pressed')==='true');
  // The attached status entry owns its live copy. Standalone toolbars still
  // localize their fallback text and attributes without relying on dataset.
  if(!chrome.liveConsoleBtn.getAttribute('data-interaction-status')){
    const title=LIVE_CAPTURE_MENU_COPY[st.locale].title;
    chrome.liveConsoleBtn.textContent=title;chrome.liveConsoleBtn.setAttribute('aria-label',title);
    setTooltip(chrome.liveConsoleBtn,title);
  }

  setButtonContent(
    chrome.atmoBtn,
    atmosphereIconName(st.atmosphereMode),
    isPanel ? undefined : atmoLabel
  );
  setTooltip(chrome.atmoBtn, s.tipAtmosphere(atmoLabel), 'A');
  chrome.atmoBtn.setAttribute('aria-label', `${s.atmosphereAriaLabel}: ${atmoLabel}`);
  chrome.atmoBtn.classList.toggle('bw-btn-active', st.atmosphereMode !== 'auto');

  setButtonContent(
    chrome.weatherBtn,
    weatherIconName(st.weatherMode),
    isPanel ? undefined : weatherLabel
  );
  setTooltip(chrome.weatherBtn, s.tipWeather(weatherLabel), 'W');
  chrome.weatherBtn.setAttribute('aria-label', `${s.weatherAriaLabel}: ${weatherLabel}`);
  chrome.weatherBtn.classList.toggle('bw-btn-active', st.weatherMode !== 'auto');

  setButtonContent(
    chrome.soundBtn,
    soundIconName(st.soundMode),
    isPanel ? undefined : soundLabel
  );
  setTooltip(chrome.soundBtn, s.tipSound(soundLabel), 'M');
  chrome.soundBtn.setAttribute('aria-label', `${s.soundAriaLabel}: ${soundLabel}`);
  chrome.soundBtn.classList.toggle('bw-btn-active', st.soundMode !== 'off');

  setButtonContent(chrome.focusBtn, 'crosshair');
  setTooltip(chrome.focusBtn, s.tipFocus, 'N');
  chrome.focusBtn.setAttribute('aria-label', s.focusButtonTitle);

  setButtonContent(chrome.collabBtn, 'network');
  stateTip(chrome.collabBtn,s.tipCollab,'C',st.showCollabNetwork,'pressed');
  chrome.collabBtn.setAttribute('aria-label', s.collabButtonTitle);
  chrome.collabBtn.classList.toggle('bw-btn-active', st.showCollabNetwork);

  setButtonContent(chrome.zonesBtn, 'map');
  stateTip(chrome.zonesBtn,s.tipZones,'Z',st.zonesActive,'status');
  chrome.zonesBtn.setAttribute('aria-label', s.zonesButtonTitle);
  chrome.zonesBtn.classList.toggle('bw-btn-active', st.zonesActive);

  setButtonContent(chrome.studioBtn, 'palette');
  stateTip(chrome.studioBtn,s.tipStudio,'U',st.creatorOpen,'expanded');
  chrome.studioBtn.setAttribute('aria-label', s.studioButtonTitle);
  chrome.studioBtn.classList.toggle('bw-btn-active', st.creatorOpen);

  setButtonContent(chrome.photoBtn, 'camera');
  setTooltip(chrome.photoBtn, s.tipPhoto, 'P');
  chrome.photoBtn.setAttribute('aria-label', s.photoButtonTitle);

  setButtonContent(chrome.reportBtn, 'bar-chart');
  stateTip(chrome.reportBtn,s.tipReport,'I',st.reportOpen,'expanded');
  chrome.reportBtn.setAttribute('aria-label', s.reportButtonTitle);
  chrome.reportBtn.classList.toggle('bw-btn-active', st.reportOpen);

  setButtonContent(chrome.raidBtn, 'swords');
  stateTip(chrome.raidBtn,s.tipRaid,'X',!!st.raidOpen,'expanded',!!st.raidActive);
  chrome.raidBtn.setAttribute('aria-label', s.raidButtonTitle);
  chrome.raidBtn.classList.toggle('bw-btn-active', Boolean(st.raidOpen || st.raidActive));

  setButtonContent(chrome.rhythmBtn,'clock');
  setTooltip(chrome.rhythmBtn,RHYTHM_COPY[st.locale].title);
  chrome.rhythmBtn.setAttribute('aria-label',RHYTHM_COPY[st.locale].title);

  setButtonContent(chrome.theaterBtn, 'film');
  stateTip(chrome.theaterBtn,s.tipTheater,'Y',!!st.theaterOpen,'expanded',!!st.theaterActive);
  chrome.theaterBtn.setAttribute('aria-label', s.toolbarTheaterTitle);
  chrome.theaterBtn.classList.toggle('bw-btn-active', Boolean(st.theaterOpen || st.theaterActive));

  setButtonContent(
    chrome.redactBtn,
    st.redactMode ? 'eye-off' : 'eye',
    isPanel ? undefined : st.redactMode ? s.redactOn : s.redactOff
  );
  stateTip(chrome.redactBtn,s.tipRedact,'R',st.redactMode,'pressed');
  chrome.redactBtn.setAttribute('aria-label', s.redactToggleTitle);
  chrome.redactBtn.classList.toggle('bw-btn-warn', st.redactMode);

  // The button names the language the page is in right now. 1.1.1 labelled it with the *next*
  // language, which reads as the page being one step behind ("says Korean, shows English").
  setButtonContent(chrome.langBtn, 'globe', isPanel ? undefined : s.langToggleText);
  setTooltip(chrome.langBtn, s.tipLanguage, 'L');
  chrome.langBtn.setAttribute('aria-label', s.langToggleTitle);

  setButtonContent(chrome.helpBtn, 'help-circle');
  stateTip(chrome.helpBtn,s.tipShortcuts,'?',st.shortcutsOpen,'expanded');
  chrome.helpBtn.setAttribute('aria-label', s.shortcutsButtonTitle);
  chrome.helpBtn.classList.toggle('bw-btn-active', st.shortcutsOpen);

  setButtonContent(chrome.refreshBtn, 'refresh-cw');
  setTooltip(chrome.refreshBtn, s.tipRefresh);
  chrome.refreshBtn.setAttribute('aria-label', s.refresh);
}

export function watchDocumentVisibility(
  onVisibilityChange: (visible: boolean) => void
): { isVisible: () => boolean; dispose: () => void } {
  let visible = typeof document !== 'undefined' ? !document.hidden : true;
  const handleVisibility = () => {
    const next = typeof document !== 'undefined' ? !document.hidden : true;
    if (next === visible) return;
    visible = next;
    onVisibilityChange(visible);
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibility);
  }
  return {
    isVisible: () => visible,
    dispose: () => {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    },
  };
}

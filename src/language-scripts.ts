import type { UiLocale } from './types.ts';

/** Writing systems these three interface languages can be told apart by. */
export type Script = 'Hangul' | 'Han' | 'Kana';

export const SCRIPT_PATTERNS: Readonly<Record<Script, RegExp>> = {
  Hangul: /[가-힣ᄀ-ᇿ㄰-㆏]/,
  Han: /[㐀-䶿一-鿿豈-﫿]/,
  Kana: /[぀-ヿｦ-ﾟ]/,
};

/** Scripts that never belong in interface text of the given language. */
export const FOREIGN_SCRIPTS: Readonly<Record<UiLocale, readonly Script[]>> = {
  en: ['Hangul', 'Han', 'Kana'],
  ko: ['Han', 'Kana'],
  'zh-CN': ['Hangul', 'Kana'],
};

export const ALL_UI_LOCALES: readonly UiLocale[] = ['en', 'ko', 'zh-CN'];

/** The order the language button goes through, starting from the shipped default. */
export const LANGUAGE_SWITCH_CYCLE: readonly UiLocale[] = ['zh-CN', 'en', 'ko', 'zh-CN'];

/** The scripts of `text` that do not belong in a page shown in `locale`. */
export function foreignScripts(locale: UiLocale, text: string): Script[] {
  return FOREIGN_SCRIPTS[locale].filter((script) => SCRIPT_PATTERNS[script].test(text));
}

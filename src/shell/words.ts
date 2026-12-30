/**
 * Pure word-id gap-filling dialogue & bilingual UI helper (`src/shell/words.ts`, Job 210 / 215 hook).
 * ZERO DOM, Three.js, or Node imports.
 *
 * Every Vietnamese line is stored as `{ vi, parts: [{ vi, en, learnWord? }], draft: true }`:
 *   - `'normal'` (default): full Vietnamese text; learned word IDs show English below,
 *     unknown word IDs show blank gaps (`_____`).
 *   - `'more'`: shows soft English hints even for unlearned words.
 *   - `'off'`: pure Vietnamese only.
 *
 * NOTE: Every Vietnamese string in this file is marked `draft: true` for review by a
 * fluent Vietnamese-American reader before calling the demo finished.
 */
import type { DialogueLineDoc, DialoguePart } from '../schema/types';
import { DEFAULT_WORDS } from '../schema/defaults';

export type ViHelpMode = 'more' | 'normal' | 'off';

export interface ResolvedDialoguePart {
  vi: string;
  en: string;
  display: string;
  state: 'known' | 'hint' | 'gap' | 'plain';
  learnWord?: string;
}

export interface ResolvedDialogueLine {
  id: string;
  speaker: string;
  vi: string;
  parts: ResolvedDialoguePart[];
  filledCount: number;
  totalGated: number;
  isComplete: boolean;
  draft: boolean;
}

/** Sample containing every Vietnamese base vowel/consonant & tone mark for typeface checks. */
export const VI_DIACRITIC_SAMPLE =
  'ă â đ ê ô ơ ư á à ả ã ạ ắ ằ ẳ ẵ ặ ấ ầ ẩ ẫ ậ ế ề ể ễ ệ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ứ ừ ử ữ ự ý ỳ ỷ ỹ ỵ';

/** Single centralized hero name source (`DEFAULT_WORDS.heroName`). */
export const HERO_NAME = DEFAULT_WORDS.heroName;

export function resolveDialogueParts(
  parts: readonly DialoguePart[],
  learnedIds: ReadonlySet<string>,
  helpMode: ViHelpMode = 'normal',
): { parts: ResolvedDialoguePart[]; filledCount: number; totalGated: number; isComplete: boolean } {
  let filledCount = 0;
  let totalGated = 0;
  const resolved: ResolvedDialoguePart[] = parts.map((p) => {
    if (!p.learnWord) {
      if (helpMode === 'off') {
        return { vi: p.vi, en: p.en, display: '', state: 'plain' };
      }
      return { vi: p.vi, en: p.en, display: p.en, state: 'plain' };
    }
    totalGated++;
    const known = learnedIds.has(p.learnWord);
    if (known) {
      filledCount++;
      return {
        vi: p.vi,
        en: p.en,
        display: helpMode === 'off' ? '' : p.en,
        state: 'known',
        learnWord: p.learnWord,
      };
    }
    if (helpMode === 'more') {
      return { vi: p.vi, en: p.en, display: p.en, state: 'hint', learnWord: p.learnWord };
    }
    return { vi: p.vi, en: p.en, display: '_____', state: 'gap', learnWord: p.learnWord };
  });
  return {
    parts: resolved,
    filledCount,
    totalGated,
    isComplete: totalGated === 0 || filledCount === totalGated,
  };
}

export function resolveMemoryLine(
  line: DialogueLineDoc,
  learnedIds: ReadonlySet<string>,
  helpMode: ViHelpMode = 'normal',
): ResolvedDialogueLine {
  const r = resolveDialogueParts(line.parts, learnedIds, helpMode);
  return {
    id: line.id,
    speaker: line.speaker,
    vi: line.vi,
    ...r,
    draft: line.draft,
  };
}

export function findLineById(id: string): DialogueLineDoc | undefined {
  return DEFAULT_WORDS.lines.find((l) => l.id === id);
}

/** UI strings in English and draft Vietnamese (`draft: true` — fluent reader review required). */
export const EN_UI = {
  titleDream: 'Dream',
  titleContinue: 'Continue',
  titleSettings: 'Settings',
  titleStory: 'Story',
  pauseTitle: 'Paused',
  resume: 'Resume',
  backToTitle: 'Title',
  newNight: 'New night',
  backToSleep: 'Back to sleep',
  walkHouseNote: 'The house unlocks in the next update.',
  settingsTitle: 'Settings',
  close: 'Close',
  soundHeading: 'Sound',
  musicVol: 'Music',
  sfxVol: 'Effects',
  muteAll: 'Mute all',
  pictureHeading: 'Picture',
  tierAuto: 'Auto',
  tierPhone: 'Phone',
  tierMedium: 'Medium',
  tierHigh: 'High',
  tierUltra: 'Ultra',
  shakeHeading: 'Shake & flashes',
  shakeFull: 'Full',
  shakeLess: 'Less',
  shakeNone: 'None',
  viHeading: 'Vietnamese help',
  viMore: 'More',
  viNormal: 'Normal',
  viOff: 'Off',
  fullViUi: 'Vietnamese menu (draft)',
  calmLabel: 'Calm (softer sound, no flashes)',
  largeText: 'Larger text',
  controlsHeading: 'Controls',
  btnSize: 'Button size',
  btnSide: 'Button side',
  sideRight: 'Right',
  sideLeft: 'Left',
  vibrate: 'Vibration',
  autoAim: 'Aim help',
  sleepWell: 'Sleep well (less damage per loss)',
  braveMode: 'Brave mode (faster enemies)',
  learnAgain: 'Show hints again',
  skip: 'Skip',
  tapNext: 'Tap to continue · Hold to skip',
  draftNote: 'Draft Vietnamese — awaiting reader check',
  keysSummary: 'WASD / Arrows · J/Click hit · K/RMB hat · Space dash · G/L/F chorus · Esc pause',
  padSummary: 'L-stick move · A hit · B dash · Y hat · LT chorus · Start pause',
  morningCall: 'Telephone ringing — Christmas morning',
  endingLineHint: 'You understand every word.',
  ellaAnswerLabel: `${HERO_NAME} answers (one tone gently wrong):`,
  giftTitle: 'Take one gift',
  giftBody: 'Choose a strength for the rest of tonight (or press 1, 2, 3).',
  doorTitle: 'Choose the next door',
  chapelRest: 'Rested at the chapel',
  chapelBody: 'Quiet — candles and a bell. You sit down, breathe, and leave fully rested.',
  lastDoor: 'The mirror waits ahead.',
  wokeTitle: 'Waking up',
  wonTitle: 'Christmas morning',
  dayPrefix: 'Day',
  daysBefore: 'days before Christmas',
  dayBefore: 'day before Christmas',
  pauseBtn: 'Pause',
  skipHints: 'Hide hint',
  wakeUpBtn: 'Wake up',
  wakeUpConfirmTitle: 'Wake up now?',
  wakeUpConfirmBody: 'End this dream and go back to the house?',
  stayInDream: 'Stay in dream',
  dayCycleResetBody: 'The dream starts over. Ella remembers more than it thinks.',
  beginDayOne: 'Begin Day 1',
} as const;

export type UiKey = keyof typeof EN_UI;

/** Draft Vietnamese translations (`draft: true` — awaiting fluent Vietnamese-American reader check). */
export const VI_UI_DRAFT: Record<UiKey, string> = {
  titleDream: 'Mơ',
  titleContinue: 'Chơi tiếp',
  titleSettings: 'Cài đặt',
  titleStory: 'Câu chuyện',
  pauseTitle: 'Tạm dừng',
  resume: 'Tiếp tục',
  backToTitle: 'Màn chính',
  newNight: 'Đêm mới',
  backToSleep: 'Ngủ lại',
  walkHouseNote: 'Ngôi nhà sẽ mở ở bước tiếp theo.',
  settingsTitle: 'Cài đặt',
  close: 'Đóng',
  soundHeading: 'Âm thanh',
  musicVol: 'Nhạc',
  sfxVol: 'Tiếng động',
  muteAll: 'Tắt tiếng',
  pictureHeading: 'Hình ảnh',
  tierAuto: 'Tự động',
  tierPhone: 'Điện thoại',
  tierMedium: 'Vừa',
  tierHigh: 'Cao',
  tierUltra: 'Rất cao',
  shakeHeading: 'Rung & chớp',
  shakeFull: 'Đầy đủ',
  shakeLess: 'Ít',
  shakeNone: 'Không',
  viHeading: 'Học tiếng Việt',
  viMore: 'Nhiều',
  viNormal: 'Vừa',
  viOff: 'Tắt',
  fullViUi: 'Menu tiếng Việt (bản nháp)',
  calmLabel: 'Êm dịu (nhẹ tiếng, không chớp)',
  largeText: 'Chữ to',
  controlsHeading: 'Điều khiển',
  btnSize: 'Cỡ nút',
  btnSide: 'Phía nút',
  sideRight: 'Phải',
  sideLeft: 'Trái',
  vibrate: 'Rung máy',
  autoAim: 'Hỗ trợ ngắm',
  sleepWell: 'Ngủ ngon (bớt đau sau mỗi lần thức)',
  braveMode: 'Dũng cảm (nhanh hơn)',
  learnAgain: 'Xem lại hướng dẫn',
  skip: 'Bỏ qua',
  tapNext: 'Chạm để tiếp · Giữ để bỏ qua',
  draftNote: 'Bản nháp tiếng Việt — chờ người đọc kiểm tra',
  keysSummary: 'WASD / Mũi tên · J/Chuột đánh · K/Chuột phải nón · Space né · G/L/F hợp xướng · Esc dừng',
  padSummary: 'Cần trái đi · A đánh · B né · Y nón · LT hợp xướng · Start dừng',
  morningCall: 'Điện thoại reo — Sáng Giáng Sinh',
  endingLineHint: 'Con đã hiểu hết cả câu.',
  ellaAnswerLabel: `${HERO_NAME} trả lời:`,
  giftTitle: 'Chọn một món quà',
  giftBody: 'Chọn một sức mạnh cho đêm nay (hoặc bấm 1, 2, 3).',
  doorTitle: 'Chọn cánh cửa tiếp theo',
  chapelRest: 'Nghỉ ở nhà nguyện',
  chapelBody: 'Yên lặng — nến và tiếng chuông. Em ngồi thở, nghỉ ngơi rồi đi tiếp.',
  lastDoor: 'Tấm gương đang chờ phía trước.',
  wokeTitle: 'Thức giấc',
  wonTitle: 'Sáng Giáng Sinh',
  dayPrefix: 'Ngày',
  daysBefore: 'ngày nữa tới Giáng Sinh',
  dayBefore: 'ngày nữa tới Giáng Sinh',
  pauseBtn: 'Dừng',
  skipHints: 'Ẩn gợi ý',
  wakeUpBtn: 'Thức dậy',
  wakeUpConfirmTitle: 'Thức dậy ngay bây giờ?',
  wakeUpConfirmBody: 'Kết thúc giấc mơ này và quay về nhà?',
  stayInDream: 'Tiếp tục mơ',
  dayCycleResetBody: 'Giấc mơ bắt đầu lại. Ella nhớ nhiều hơn nó tưởng.',
  beginDayOne: 'Bắt đầu Ngày 1',
};

export function uiText(key: UiKey, fullVietnamese: boolean): string {
  return fullVietnamese ? VI_UI_DRAFT[key] : EN_UI[key];
}

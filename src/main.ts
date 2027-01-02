import { campaign } from './campaign';
/**
 * Mơ game entry — Job 210 Complete Demo Shell (`src/main.ts`):
 *  - Live lacquer Title screen (`Dream · Continue · Settings · Story`)
 *  - Short playable story + close-up pre-blurred Christmas memory at Grandma's
 *    (zero live blur, spoon-on-pot rhythm echoed as Level 1's 108 BPM beat,
 *    word-id gap-filling Vietnamese lines, tap to continue / hold to skip)
 *  - One-at-a-time Level 1 learning prompts showing the REAL active device button
 *  - Pause menu (`Esc` / `Start` / Pause button)
 *  - Full Settings (sound, picture tier, shake/flashes, Vietnamese help + full Vietnamese UI,
 *    Calm, text size, button size/side, vibration, aim help, Sleep well, Brave, Learn again)
 *  - Fixed demo level order (`DEMO_ROOM_ORDER`: 5 levels with Chapel rest between 3 & 4)
 *  - Versioned `SaveStore` (`mo_night`, v2 with v1 migration)
 *  - Losing = Waking 3-day arc with one-tap `Back to sleep` + Christmas Morning ending
 *  - Clean `enterMemory` / `exitMemory` switch hook for Job 214 house integration
 *  - Preserves `?play=1` bypass for automated GPU captures
 */
import { InputManager, SaveStore, TouchControls, blockBrowserGestures } from 'fresnel-engine';
import { drawLaunchImages, fillHomeScreen, installOffline } from 'fresnel-engine/offline';
import { MoAudio } from './audio';
import { MoRenderer } from './render';
import { GIFT_BY_ID } from './rules/gifts';
import { DEMO_ROOM_ORDER, ROOM_DEFS, isDemoRoomOrder, roomTag } from './rules/rooms';
import { MoSim, MO_DT } from './rules/sim';
import { DEFAULT_MO_TUNING, MO_TUNE_FIELDS, type MoTuning } from './rules/tuning';
import type { InputState } from './rules/types';
import { DEFAULT_WORDS } from './schema/defaults';
import {openingTake} from './acting/take';
import {
  DAY_CYCLE_RESET_TEXT,
  DEFAULT_MO_SETTINGS,
  DEFAULT_SHELL_SAVE,
  advanceDayAfterLoss,
  dayHeaderText,
  isGiftKeyPressed,
  migrateMoSave,
  resetDreamForWakeUp,
  shouldShowCycleResetCard,
  wakeStoryBySource,
  type MoSettings,
  type MoShellSave,
  type PictureTierSetting,
  type ShakeSetting,
} from './shell/settings';
import { MEMORY_BY_ID, OPENING_STORY_BEATS, SpoonRhythmTracker, type StoryBeatDef } from './shell/story';
import { TutorialTracker, type InputDeviceKind } from './shell/tutorial';
import { findLineById, resolveMemoryLine, uiText, type ResolvedDialogueLine } from './shell/words';
import { type HouseFloorId, type HouseInteractive } from './house/data';
import { ScooterLapTracker, findNearestInteractive, gateIsOpen, moveInHouse, nearestFreeSpot, nextView, openGate, roomAtPoint, turnedStep, updateStairFloor, wallBetween } from './house/geometry';
import {
  HOUSE_TOUCH_ROWS,
  TOUCH_ROW_BY_ID,
  createInitialTouchState,
  findNearestTouchRow,
  stepHouseTouchState,
  triggerHouseTouch,
  type TouchActionRow,
} from './house/interactions';
import { HOUSE_PEOPLE, HouseTalk, PERSON_NAME } from './house/family';
import { HouseFun, SNOWMAN_STEPS, type FunResult } from './house/fun';
import { HouseLife, type LiveRow } from './house/life';
import { VISITS, VISIT_IDS, type LiveId } from './house/routines';
import { EXTRA_ROWS, EXTRA_ROW_BY_ID, isOutside } from './house/yardPlan';
import { renderHousePanel } from './house/ui';

type ShellMode = 'title' | 'story' | 'memory' | 'house' | 'playing' | 'paused';

const params = new URLSearchParams(location.search);
const forceWebGL = params.has('webgl');
const tuneMode = params.has('tune');
const skipTitle = params.has('play') || params.has('skipTitle');
const lacquerMode = params.get('look') !== 'gray';
const sideViewStart = params.has('side');
const touchForced = params.get('touch') === '1' || matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
if (touchForced) document.body.classList.add('touch-on');

// Versioned Fresnel `SaveStore` v2 (migrates v1 saves cleanly without losing progress).
const saveStore = new SaveStore<MoShellSave>('mo_night', 2, DEFAULT_SHELL_SAVE, { migrate: migrateMoSave });
let shellSave: MoShellSave = saveStore.load();
let settings: MoSettings = { ...DEFAULT_MO_SETTINGS, ...shellSave.settings };
if (touchForced && !params.has('noAutoAim')) settings.autoAim = settings.autoAim || touchForced;

// Offline PWA bootstrap
fillHomeScreen();
if (import.meta.env.PROD && document.querySelector('link[rel="manifest"]')) {
  void drawLaunchImages();
  void installOffline({ worker: './sw.js' });
}

const stageEl = document.getElementById('stage')!;
const lostNotice = document.getElementById('lostNotice')!;
const renderer = await MoRenderer.create(
  stageEl,
  forceWebGL,
  lacquerMode,
  (msg) => {
    lostNotice.textContent = `Graphics paused (${msg}). Tap to reload.`;
    lostNotice.style.display = 'flex';
    lostNotice.onclick = () => location.reload();
  },
  settings.pictureTier,
  campaign?.lights,
);
const audio = new MoAudio(touchForced || settings.pictureTier === 'phone');
renderer.setSideView(sideViewStart);
renderer.onTelegraphStart = (heavy) => audio.telegraph(heavy);
renderer.onLightsCome = () => audio.tinyBells();

const startSeed = params.has('seed') ? Number(params.get('seed')) | 0 : (Math.floor(Date.now() / 1000) & 0x7fffffff);
let sim = new MoSim(startSeed, {}, {
  losses: shellSave.losses,
  wins: shellSave.wins,
  sleepWell: settings.sleepWell,
  difficulty: settings.braveMode ? 'brave' : 'normal',
  roomOrder: DEMO_ROOM_ORDER,
  fixedOrder: true,
});
let tutorial = new TutorialTracker(shellSave.tutorialDone);
const spoonRhythm = new SpoonRhythmTracker();

let shellMode: ShellMode = skipTitle ? 'playing' : 'title';
let activeDevice: InputDeviceKind = touchForced ? 'touch' : 'keyboard';
let storyIndex = 0;
let activeMemoryBeat: StoryBeatDef | null = null;
let memoryReturnCallback: (() => void) | null = null;
let storyHoldTimer = 0;
let storyHoldActive = false;
let storyElapsed = 0;
let lastSavedStep = -1;
let lastPhase = sim.state.phase;

// Walkable measured house state (Job 214)
let houseX = 9.8;
let houseY = 0;
let houseZ = 3.2;
let houseSpeed = 0;
let houseFacingX = 0;
let houseFacingZ = 1;
let houseFloor: HouseFloorId = 'first';
let houseNearest: HouseInteractive | null = null;
let houseNearestTouch: TouchActionRow | null = null;
let housePerson: LiveRow | null = null;
/** A family schedule that was made in Studio stays as it was made: nobody walks about, and nobody says more. */
const ownFamily = Boolean(campaign?.family);
const houseTalk = new HouseTalk(!ownFamily);
const houseLife = new HouseLife();
let houseFun = new HouseFun();
let houseLifeDay = 0;
const HOUSE_ROWS = [...HOUSE_TOUCH_ROWS, ...EXTRA_ROWS];
/** What she can use without getting off the scooter. */
const FROM_THE_SCOOTER = new Set(['front_door', 'front_door_out', 'garage_door', 'garage_door_out']);
/** While she rides, the scooter is always the nearest thing. So only the doors count. */
const RIDING_ROWS = EXTRA_ROWS.filter((r) => FROM_THE_SCOOTER.has(r.id));
const houseTouchState = createInitialTouchState();
let houseLookTarget: [number, number, number] | null = null;
let houseLookTimer = 0;
let houseToastTimer = 0;
let housePanelOpen = false;
let houseFocusItemId: string | null = null;
/** How far the view at home is turned around her, and where it is turning to (radians). */
let houseYaw = 0;
let houseYawTo = 0;
let viewHintShown = false;
const scooterLap = new ScooterLapTracker();
/** Set while she rides the scooter through the house (Job 226, second batch). */
let houseRiding = false;

// Pre-blurred canvas renderer (warm Christmas home blurred ONCE in advance!)
const storyFrame = document.querySelector<HTMLElement>('.story-frame')!;

function cardText(button: HTMLButtonElement, from:string, title:string, desc:string) {
  for (const [className, text] of [['from',from],['title',title],['desc',desc]]) {
    const line = document.createElement('div');
    line.className = className;
    line.textContent = text;
    button.append(line);
  }
}

function persist(cur: MoSim = sim) {
  const base = cur.toSaveData();
  shellSave = {
    ...shellSave,
    ...base,
    bestRoomStep: Math.max(shellSave.bestRoomStep, base.roomStep),
    tutorialDone: tutorial.isDone,
    lastWakeSource: cur.state.lastWakeSource || shellSave.lastWakeSource,
    settings: { ...settings },
  };
  saveStore.save(shellSave);
}

// ---- Fresnel `InputManager` + `TouchControls` ----
const inputMgr = new InputManager();
inputMgr.attach(renderer.pipeline.renderer.domElement);
const pending = { attack: false, dash: false, throwHat: false, gift: false, swap: false, interact: false, choose: -1 };
const touchControls = new TouchControls(
  [
    { id: 'gift', label: 'GIFT', accent: true, onPress: () => { audio.unlock(); activeDevice = 'touch'; pending.gift = true; } },
    { id: 'throw', label: 'HAT', onPress: () => { audio.unlock(); activeDevice = 'touch'; pending.throwHat = true; } },
    { id: 'dash', label: 'DASH', onPress: () => { audio.unlock(); activeDevice = 'touch'; pending.dash = true; } },
    { id: 'attack', label: 'HIT', hold: true, danger: true, onPress: () => { audio.unlock(); activeDevice = 'touch'; pending.attack = true; } },
  ],
  { autoShowOnTouch: true, floatingStick: true },
);
// iPhones take quick taps for "zoom in here" and ignore the page's own wish not to zoom. Hitting fast is the game.
blockBrowserGestures([stageEl, ...document.querySelectorAll<HTMLElement>('.fe-touch-root')]);
if (touchForced && shellMode === 'playing') touchControls.setVisible(true);
else touchControls.setVisible(false);

let mouseHeld = false;
let mouseX = innerWidth * 0.5;
let mouseY = innerHeight * 0.35;
let hasMouseAim = false;
const canvas = renderer.pipeline.renderer.domElement;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouseX = e.clientX; mouseY = e.clientY; hasMouseAim = true; }
});
canvas.addEventListener('pointerdown', (e) => {
  if (shellMode !== 'playing' || e.pointerType !== 'mouse') return;
  audio.unlock();
  activeDevice = 'keyboard';
  if (e.button === 0) { pending.attack = true; mouseHeld = true; }
  else if (e.button === 2) pending.throwHat = true;
});
window.addEventListener('pointerup', (e) => { if (e.button === 0) mouseHeld = false; });

// At home a finger or the mouse turns the view around her. The left thumb has its own place for walking.
let houseDrag: { id: number; x: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  if (shellMode !== 'house' || housePanelOpen || houseTalk.person || houseDrag) return;
  houseDrag = { id: e.pointerId, x: e.clientX };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (houseDrag?.id !== e.pointerId) return;
  // Once across the shorter side of the screen is half a turn.
  houseYawTo -= ((e.clientX - houseDrag.x) / Math.min(innerWidth, innerHeight)) * Math.PI;
  houseDrag.x = e.clientX;
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(end, (e) => { if (houseDrag?.id === e.pointerId) houseDrag = null; });
}
/** An eighth of a turn, to the next even angle. */
function turnHouseView(way: -1 | 1) {
  houseYawTo = nextView(houseYawTo, way);
  audio.houseSound('curtain_swish', 1.5);
}
for (const [id, way] of [['btnViewLeft', -1], ['btnViewRight', 1]] as const) {
  document.getElementById(id)!.onclick = () => turnHouseView(way);
}
function sizeView(){
  if(canvas.parentElement===storyFrame)renderer.resize(storyFrame.clientWidth,storyFrame.clientHeight);
  else renderer.resize(innerWidth,innerHeight);
}
window.addEventListener('resize', sizeView);
new ResizeObserver(()=>{if(canvas.parentElement===storyFrame&&storyFrame.clientWidth)sizeView();}).observe(storyFrame);

// ---- DOM refs ----
const titleScreen = document.getElementById('titleScreen')!;
const titleDaySub = document.getElementById('titleDaySub')!;
const btnTitleDream = document.getElementById('btnTitleDream')!;
const btnTitleHouse = document.getElementById('btnTitleHouse')!;
const btnTitleContinue = document.getElementById('btnTitleContinue')!;
const btnTitleSettings = document.getElementById('btnTitleSettings')!;
const btnTitleStory = document.getElementById('btnTitleStory')!;
const titleFootNote = document.getElementById('titleFootNote')!;
const titleVersion = document.getElementById('titleVersion')!;
const houseHud = document.getElementById('houseHud')!;
const houseRoomTag = document.getElementById('houseRoomTag')!;
const btnHouseTime = document.getElementById('btnHouseTime')!;
const btnHouseNotebook = document.getElementById('btnHouseNotebook')!;
const btnHouseBed = document.getElementById('btnHouseBed')!;
const btnHouseExit = document.getElementById('btnHouseExit')!;
const btnHouseAct = document.getElementById('btnHouseAct')!;
const houseToastEl = document.getElementById('houseToast');

/** Vietnamese words stand between stars and are drawn in gold. */
function fillWords(el: HTMLElement, text: string) {
  el.textContent = '';
  text.split('*').forEach((part, i) => {
    if (i % 2 === 0) return el.append(part);
    const word = document.createElement('b');
    word.lang = 'vi';
    word.textContent = part;
    el.append(word);
  });
}

function showHouseToast(msg: string, seconds = 2.4) {
  if (!houseToastEl || !msg) return;
  fillWords(houseToastEl, msg);
  houseToastEl.style.opacity = '1';
  houseToastTimer = seconds;
}

const houseTalkEl = document.getElementById('houseTalk')!;

/** Show the line that is being said, or put the box away. */
function showHouseTalk() {
  const line = houseTalk.line;
  houseTalkEl.classList.toggle('show', Boolean(line));
  document.body.classList.toggle('house-talking', Boolean(line));
  renderer.setHouseTalk(houseTalk.person, line);
  if (!line) return;
  houseTalkEl.classList.toggle('ella', line.who === 'ella');
  houseTalkEl.querySelector('.name')!.textContent = PERSON_NAME[line.who];
  fillWords(houseTalkEl.querySelector<HTMLElement>('.text')!, line.text);
  const touch = touchForced || activeDevice === 'touch';
  houseTalkEl.querySelector('.more')!.textContent = `${houseTalk.last ? 'Done' : 'Next'}${touch ? '' : ' (E)'}`;
  audio.talkNote(line.who);
  if (line.learn && learnWord(line.learn)) showHouseToast('A new word for the notebook');
}

function learnWord(id: string): boolean {
  if (shellSave.learnedWords.includes(id)) return false;
  shellSave.learnedWords.push(id);
  persist();
  return true;
}

/** The day at home begins. Coming back from a memory it simply goes on. */
function beginHouseDay(anew = false) {
  if (houseLifeDay === shellSave.day && !anew) return;
  houseLifeDay = shellSave.day;
  houseFun = new HouseFun();
  houseLife.setDay(shellSave.day, HOUSE_PEOPLE, !ownFamily);
  renderer.setHouseLife(houseLife.rows, houseFun);
}

const houseEyes = document.getElementById('houseEyes')!;
function say(who: LiveId, text: string) {
  audio.talkNote(who);
  showHouseToast(`${PERSON_NAME[who]}: ${text}`, 2.2 + text.length * 0.045);
}

function playFun(r: FunResult, at: readonly [number, number] = [houseX, houseZ]) {
  if (r.sound) audio.houseSound(r.sound, r.pitch, at);
  if (r.toast) showHouseToast(r.toast, r.seconds);
  if (r.learn) learnWord(r.learn);
}

/** The family's day goes on by `dt`, with everything that one hears and sees of it. */
function stepHouseLife(dt: number) {
  houseLife.step(dt, { x: houseX, z: houseZ, floor: houseFloor, talking: houseTalk.person?.who ?? null });
  for (const e of houseLife.events.splice(0)) {
    if (e.type === 'say') say(e.who, e.text);
    else if (e.type === 'use') {
      // She may have opened or closed it in the meantime.
      if (e.id === 'fridge_kitchen' && houseTouchState.fridgeOpen === !e.back) continue;
      if (e.id === 'tv_living' && houseTouchState.tvOn === !e.back) continue;
      const r = triggerHouseTouch(houseTouchState, e.id);
      if (e.id === 'fridge_kitchen') houseTouchState.looksInFridge = false;
      if (e.id === 'washer_laundry') houseTouchState.looksInWasher = false;
      if (r.sound && TOUCH_ROW_BY_ID[e.id].floor === houseFloor) audio.houseSound(r.sound, r.pitchMul, e.at);
    } else if (e.type === 'ring') {
      audio.houseSound(VISITS[e.visit].sound, 1, houseFloor === 'first' ? [7.4, 9.7] : undefined);
      showHouseToast(e.visit === 'grandma' ? 'Knock, knock, knock-knock. Who knocks like that?' : 'Ding-dong! Somebody is at the front door.', 4);
    } else if (e.type === 'door') {
      if (houseFloor === 'first') audio.houseSound('door_swing', 1, [7.4, 9.7]);
    } else if (e.type === 'welcome') {
      if (houseFloor === 'first') VISITS[e.visit].hello.forEach(([who, text], i) => setTimeout(() => shellMode === 'house' && say(who, text), 700 + i * 3600));
      else showHouseToast(`${VISITS[e.visit].name}: down in the hall!`, 3);
    } else if (e.type === 'jingle') {
      if (houseFloor === 'first') audio.houseSound('plush_squeak', 0.62, e.at);
    } else {
      audio.houseSound('fanfare');
      showHouseToast(`Found ${PERSON_NAME[e.who]} in ${Math.max(1, Math.round(e.seconds))} seconds! “How? I was invisible.”`, 4.5);
    }
  }
  const counting = houseLife.hiding?.counting ?? 0;
  houseEyes.classList.toggle('show', counting > 0);
  if (counting > 0) houseEyes.textContent = String(counting);
}

/** One of the things that came later than the house: the doors, the phone, the sofa, the yard. */
function useExtra(id: string) {
  const row = EXTRA_ROW_BY_ID[id];
  renderer.triggerHouseHand(row.handMove, row.lookAt);
  houseLookTarget = row.lookAt;
  houseLookTimer = 1.1;
  if (id.startsWith('front_door')) {
    if (gateIsOpen('front') && Math.abs(houseZ - 9.74) < 0.35 && Math.abs(houseX - 7.36) < 0.75) return showHouseToast('One step back first');
    return houseLife.useFrontDoor();
  }
  if (id.startsWith('garage_door')) {
    const open = !gateIsOpen('garage');
    if (!open && Math.abs(houseZ - 12.19) < 0.5 && houseX < 6.2) return showHouseToast('One step back first');
    openGate('garage', open);
    audio.houseSound('garage_door', 1, [3.1, 12.2]);
    return;
  }
  if (id === 'phone_kitchen') {
    audio.houseSound('phone_pick');
    return openPhone();
  }
  playFun(houseFun.press(id));
}

function extraLabel(id: string): string {
  if (id.startsWith('front_door')) return gateIsOpen('front') ? 'Close the door' : 'Open the door';
  if (id.startsWith('garage_door')) return gateIsOpen('garage') ? 'Close the garage' : 'Open the garage';
  if (id === 'snowman') return houseFun.snowman < SNOWMAN_STEPS ? 'Build a snowman' : 'Hello, snowman';
  return EXTRA_ROW_BY_ID[id].label;
}

/** Whom does she call? */
function openPhone() {
  const free = ownFamily ? [] : VISIT_IDS.filter((v) => houseLife.canCall(v));
  if (!free.length) return showHouseToast(houseLife.somebodyAtTheDoor ? 'Nobody answers. They are at the door!' : 'Nobody answers. They must be on their way, or here already.', 3.5);
  housePanelOpen = true;
  overlay.classList.add('show');
  modalViBlock.style.display = 'none';
  modalTitle.textContent = 'Who do you want to call?';
  modalBody.textContent = '';
  modalCards.innerHTML = '';
  modalFooter.innerHTML = '';
  const close = () => { housePanelOpen = false; overlay.classList.remove('show'); };
  for (const id of free) {
    const card = document.createElement('button');
    card.className = 'card';
    const title = document.createElement('div'), desc = document.createElement('div');
    title.className = 'title';
    title.textContent = VISITS[id].name;
    desc.className = 'desc';
    desc.textContent = id === 'grandma' ? 'She lives far away. But you never know.' : 'They live close by.';
    card.append(title, desc);
    card.onclick = () => {
      close();
      houseLife.call(id);
      // While the bell is still a few seconds off, there is time to build her.
      renderer.prepareVisitors(VISITS[id].people.map((p) => p.who));
      showHouseToast(VISITS[id].phone, 4.5);
    };
    modalCards.append(card);
  }
  const back = document.createElement('button');
  back.className = 'pill';
  back.textContent = uiText('close', settings.fullVietnamese);
  back.onclick = close;
  modalFooter.append(back);
}

function nextHouseLine() {
  if (!houseTalk.person || houseTalk.seconds < 0.25) return;
  const hides = houseTalk.startsHiding && houseTalk.last;
  houseTalk.next();
  showHouseTalk();
  if (hides) houseLife.startHiding();
}
houseTalkEl.onclick = () => nextHouseLine();

/** Where she last stood on flat ground. */
let flatX = 0, flatZ = 0;
/** She gets off, and it stands beside her, where there is room. */
function parkScooter() {
  const side = moveInHouse(houseX, houseZ, -houseFacingZ * 0.36, houseFacingX * 0.36, 'first');
  houseTouchState.ridingScooter = false;
  houseTouchState.scooterParked = [side.x, side.z, Math.atan2(houseFacingX, houseFacingZ)];
  showHouseToast('Scooter parked');
}

let houseActAt = 0;
function handleHouseInteract(fingerLocalX = 0) {
  // A key press arrives as an event and again from the input manager. It counts once.
  const now = performance.now();
  if (now - houseActAt < 150) return;
  houseActAt = now;
  if (houseLife.hiding?.counting) return;
  if (houseTalk.person) return nextHouseLine();
  if (housePerson) {
    houseTalk.start(housePerson);
    showHouseTalk();
    return;
  }
  if (houseTouchState.ridingScooter && houseFloor === 'first' && houseNearestTouch?.id !== 'scooter_first' && !FROM_THE_SCOOTER.has(houseNearestTouch?.id ?? '')) {
    parkScooter();
    return;
  }
  if (houseNearestTouch && EXTRA_ROW_BY_ID[houseNearestTouch.id]) return useExtra(houseNearestTouch.id);
  if (houseNearestTouch) {
    const row = houseNearestTouch;
    // Only what she opens herself is looked into.
    if (row.id === 'fridge_kitchen') houseTouchState.looksInFridge = true;
    if (row.id === 'washer_laundry') houseTouchState.looksInWasher = true;
    const res = triggerHouseTouch(houseTouchState, row.id, fingerLocalX);
    if (res.sound) audio.houseSound(res.sound, res.pitchMul, houseNearestTouch ? [houseNearestTouch.spot[0], houseNearestTouch.spot[1]] : [houseX, houseZ]);
    if (row.id === 'scooter_first' && !houseTouchState.ridingScooter) {
      houseTouchState.scooterParked = [houseX, houseZ, 0];
    }
    if (res.handMove && res.lookAt && row.id !== 'bed_ella' && row.id !== 'scooter_first') {
      renderer.triggerHouseHand(res.handMove, res.lookAt);
    }
    houseLookTarget = row.lookAt;
    houseLookTimer = 1.1;
    if (res.toast) showHouseToast(res.toast);
    if (res.startDream) { startDream(true); return; }
    if (res.openMirrorDraw) {
      const mItem = findNearestInteractive(10.05, 4.7, 'upper', 2.0);
      if (mItem) openHousePanel(mItem);
    }
    return;
  }
  if (houseNearest) openHousePanel(houseNearest);
}

const storyScreen = document.getElementById('storyScreen')!;
const storyCap = document.getElementById('storyCap')!;
const storySub = document.getElementById('storySub')!;
const storyViBlock = document.getElementById('storyViBlock')!;
const storyViText = document.getElementById('storyViText')!;
const storyViParts = document.getElementById('storyViParts')!;
const btnStoryTap = document.getElementById('btnStoryTap')!;
const btnStoryNext = document.getElementById('btnStoryNext')!;
const btnStorySkip = document.getElementById('btnStorySkip')!;
const storyNote = document.getElementById('storyNote')!;

const heroNameEl = document.getElementById('heroName')!;
const roomTagEl = document.getElementById('roomTag')!;
const hpFillEl = document.getElementById('hpFill')!;
const giftFillEl = document.getElementById('giftFill')!;
const chipRowEl = document.getElementById('chipRow')!;
const bannerEl = document.getElementById('banner')!;
const beatPipEl = document.getElementById('beatPip')!;
const learnToast = document.getElementById('learnToast')!;
const learnAction = document.getElementById('learnAction')!;
const learnKey = document.getElementById('learnKey')!;
const btnWeapon = document.getElementById('btnWeapon')!;
const btnPause = document.getElementById('btnPause')!;
const btnOpts = document.getElementById('btnOpts')!;
const bossBar = document.getElementById('bossBar')!;
const bossLabel = document.getElementById('bossLabel')!;
const bossFill = document.getElementById('bossFill')!;
const overlay = document.getElementById('overlay')!;
const modalTitle = document.getElementById('modalTitle')!;
const modalBody = document.getElementById('modalBody')!;
const modalViBlock = document.getElementById('modalViBlock')!;
const modalViText = document.getElementById('modalViText')!;
const modalViParts = document.getElementById('modalViParts')!;
const modalCards = document.getElementById('modalCards')!;
const modalFooter = document.getElementById('modalFooter')!;
const optsDrawer = document.getElementById('optsDrawer')!;
const perfReadout = document.getElementById('perfReadout')!;

// ---- Bilingual Vietnamese UI & Word-ID Gap Rendering ----
function renderDialogueInto(textEl: HTMLElement, partsEl: HTMLElement, resolved: ResolvedDialogueLine) {
  textEl.textContent = resolved.vi;
  partsEl.innerHTML = '';
  for (const p of resolved.parts) {
    const span = document.createElement('span');
    span.className = `vi-part ${p.state}`;
    const word = document.createElement('span');
    word.textContent = p.vi;
    const gloss = document.createElement('small');
    gloss.textContent = p.display;
    span.append(word, gloss);
    partsEl.appendChild(span);
  }
}

function applySettings() {
  const vi = settings.fullVietnamese;
  audio.muted = settings.muted;
  audio.calm = settings.calm;
  audio.setVolumes(settings.musicVolume, settings.sfxVolume);
  renderer.setCalm(settings.calm);
  renderer.setShakeMode(settings.shake);
  sim.state.sleepWell = settings.sleepWell;
  sim.state.difficulty = settings.braveMode ? 'brave' : 'normal';
  document.body.classList.toggle('large-text', settings.largeText);
  document.body.classList.toggle('btn-left', settings.buttonSide === 'left');
  document.documentElement.style.setProperty('--btn-scale', String(settings.buttonScale));

  btnTitleDream.textContent = uiText('titleDream', vi);
  btnTitleContinue.textContent = uiText('titleContinue', vi);
  btnTitleSettings.textContent = uiText('titleSettings', vi);
  btnTitleStory.textContent = uiText('titleStory', vi);
  titleDaySub.textContent = dayHeaderText(shellSave.day);
  titleVersion.textContent = `${vi ? 'Phiên bản' : 'Version'} ${__MO_VERSION__}`;
  titleFootNote.textContent = uiText('draftNote', vi);
  btnStorySkip.textContent = uiText('skip', vi);
  storyNote.textContent = uiText('tapNext', vi);
  btnPause.textContent = uiText('pauseBtn', vi);
  btnOpts.textContent = uiText('titleSettings', vi);
  document.getElementById('lblSettingsTitle')!.textContent = uiText('settingsTitle', vi);
  document.getElementById('closeOpts')!.textContent = uiText('close', vi);
  document.getElementById('secSound')!.textContent = uiText('soundHeading', vi);
  document.getElementById('lblMusic')!.textContent = uiText('musicVol', vi);
  document.getElementById('lblSfx')!.textContent = uiText('sfxVol', vi);
  document.getElementById('lblMute')!.textContent = uiText('muteAll', vi);
  document.getElementById('secPicture')!.textContent = uiText('pictureHeading', vi);
  document.getElementById('lblTier')!.textContent = uiText('pictureHeading', vi);
  document.getElementById('lblShake')!.textContent = uiText('shakeHeading', vi);
  document.getElementById('secVi')!.textContent = uiText('viHeading', vi);
  document.getElementById('lblViHelp')!.textContent = uiText('viHeading', vi);
  document.getElementById('lblFullVi')!.textContent = uiText('fullViUi', vi);
  const segLabels = (id: string, map: Record<string, string>) => {
    document.getElementById(id)!.querySelectorAll('button').forEach((b) => {
      const k = b.getAttribute('data-val')!;
      if (map[k]) b.textContent = map[k];
    });
  };
  segLabels('segTier', { auto: uiText('tierAuto', vi), phone: uiText('tierPhone', vi), medium: uiText('tierMedium', vi), high: uiText('tierHigh', vi), ultra: uiText('tierUltra', vi) });
  segLabels('segShake', { full: uiText('shakeFull', vi), less: uiText('shakeLess', vi), none: uiText('shakeNone', vi) });
  segLabels('segVi', { more: uiText('viMore', vi), normal: uiText('viNormal', vi), off: uiText('viOff', vi) });
  segLabels('segSide', { right: uiText('sideRight', vi), left: uiText('sideLeft', vi) });
  document.getElementById('lblCalm')!.textContent = uiText('calmLabel', vi);
  document.getElementById('lblLarge')!.textContent = uiText('largeText', vi);
  document.getElementById('secCtrl')!.textContent = uiText('controlsHeading', vi);
  document.getElementById('lblBtnSize')!.textContent = uiText('btnSize', vi);
  document.getElementById('lblBtnSide')!.textContent = uiText('btnSide', vi);
  document.getElementById('lblVibrate')!.textContent = uiText('vibrate', vi);
  document.getElementById('lblAutoAim')!.textContent = uiText('autoAim', vi);
  document.getElementById('lblSleepWell')!.textContent = uiText('sleepWell', vi);
  document.getElementById('lblBrave')!.textContent = uiText('braveMode', vi);
  document.getElementById('btnLearnAgain')!.textContent = uiText('learnAgain', vi);
  document.getElementById('btnNewNight')!.textContent = uiText('newNight', vi);
  document.getElementById('btnSkipHints')!.textContent = uiText('skipHints', vi);
  document.getElementById('keyMapText')!.textContent = `${uiText('keysSummary', vi)} · ${uiText('padSummary', vi)}`;

  const syncSeg = (id: string, val: string) => {
    document.getElementById(id)!.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.getAttribute('data-val') === val);
    });
  };
  syncSeg('segTier', settings.pictureTier);
  syncSeg('segShake', settings.shake);
  syncSeg('segVi', settings.viHelp);
  syncSeg('segSide', settings.buttonSide);
  (document.getElementById('optMusic') as HTMLInputElement).value = String(settings.musicVolume);
  (document.getElementById('optSfx') as HTMLInputElement).value = String(settings.sfxVolume);
  (document.getElementById('optMute') as HTMLInputElement).checked = settings.muted;
  (document.getElementById('optFullVi') as HTMLInputElement).checked = settings.fullVietnamese;
  (document.getElementById('optCalm') as HTMLInputElement).checked = settings.calm;
  (document.getElementById('optLargeText') as HTMLInputElement).checked = settings.largeText;
  (document.getElementById('optBtnSize') as HTMLInputElement).value = String(settings.buttonScale);
  (document.getElementById('optVibrate') as HTMLInputElement).checked = settings.vibrate;
  (document.getElementById('optAutoAim') as HTMLInputElement).checked = settings.autoAim;
  (document.getElementById('optSleepWell') as HTMLInputElement).checked = settings.sleepWell;
  (document.getElementById('optBrave') as HTMLInputElement).checked = settings.braveMode;

  if (shellMode === 'story' || shellMode === 'memory') renderStoryBeat();
}

function vibrate(ms: number) {
  if (settings.vibrate && !settings.calm && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

// ---- Mode Switching (Title / Story / Memory / Playing / Paused) ----
function setShellMode(mode: ShellMode) {
  shellMode = mode;
  if (mode !== 'playing') audio.rest();
  document.body.classList.toggle('shell-open', mode !== 'playing');
  document.body.classList.toggle('in-house', mode === 'house');
  titleScreen.classList.toggle('show', mode === 'title');
  storyScreen.classList.toggle('show', mode === 'story' || mode === 'memory');
  houseHud.classList.toggle('show', mode === 'house');
  const story=mode==='story'||mode==='memory';
  if(!story)renderer.setStoryMode(false);
  renderer.setTitleMode(mode === 'title');
  renderer.setHouseMode(mode === 'house');
  if(story)renderer.setStoryMode(true);
  const mount=story?storyFrame:stageEl;
  if(canvas.parentElement!==mount){mount.append(canvas);sizeView();}
  if(story)storyElapsed=0;
  touchControls.setVisible(touchForced && (mode === 'playing' || mode === 'house'));
  if (mode !== 'playing') {
    mouseHeld = false;
    pending.attack = pending.dash = pending.throwHat = pending.gift = pending.swap = pending.interact = false;
    pending.choose = -1;
  }
  if (mode !== 'house') { houseTalk.stop(); showHouseTalk(); housePanelOpen = false; houseFocusItemId = null; houseDrag = null; }

  const hasContinue = shellSave.losses > 0 || shellSave.wins > 0 || shellSave.roomStep > 0 || shellSave.storySeen;
  btnTitleContinue.style.display = hasContinue ? 'block' : 'none';
  if (mode === 'paused') {
    renderPauseModal();
  } else if (mode === 'playing') {
    renderModalIfNeeded();
  } else {
    overlay.classList.remove('show');
  }
}

function currentBeat(): StoryBeatDef {
  return shellMode === 'memory' && activeMemoryBeat ? activeMemoryBeat : OPENING_STORY_BEATS[storyIndex];
}

function renderStoryBeat() {
  const beat = currentBeat();
  storyCap.textContent = beat.caption;
  storySub.textContent = beat.rhythm && spoonRhythm.completed && beat.ellaReply ? beat.ellaReply : beat.subline;
  const line = beat.lineId ? findLineById(beat.lineId) : undefined;
  if (line && (!beat.rhythm || spoonRhythm.completed)) {
    const resolved = resolveMemoryLine(line, new Set(shellSave.learnedWords), settings.viHelp);
    storyViBlock.style.display = 'block';
    renderDialogueInto(storyViText, storyViParts, resolved);
  } else {
    storyViBlock.style.display = 'none';
  }
  if (beat.rhythm && !spoonRhythm.completed) {
    btnStoryTap.style.display = 'inline-block';
    btnStoryTap.textContent = `Tap pot rhythm (${spoonRhythm.taps}/${spoonRhythm.targetTaps})`;
    btnStoryNext.style.display = 'none';
  } else {
    btnStoryTap.style.display = 'none';
    btnStoryNext.style.display = 'inline-block';
    btnStoryNext.textContent = shellMode === 'memory' ? uiText('close', settings.fullVietnamese) : storyIndex >= OPENING_STORY_BEATS.length - 1 ? uiText('titleDream', settings.fullVietnamese) : 'Continue';
  }
}

function openStory(startFresh = true) {
  audio.unlock();
  if (startFresh) storyIndex = 0;
  spoonRhythm.reset();
  setShellMode('story');
  renderStoryBeat();
}

function enterMemory(memoryId: string, onExit?: () => void) {
  const beat = MEMORY_BY_ID[memoryId] ?? OPENING_STORY_BEATS[2];
  activeMemoryBeat = beat;
  memoryReturnCallback = onExit ?? null;
  spoonRhythm.reset();
  if (!shellSave.memoriesSeen.includes(memoryId)) {
    shellSave.memoriesSeen.push(memoryId);
    persist();
  }
  setShellMode('memory');
  renderStoryBeat();
}

function exitMemory() {
  const cb = memoryReturnCallback;
  activeMemoryBeat = null;
  memoryReturnCallback = null;
  if (cb) cb();
  else setShellMode('title');
}

function advanceStory() {
  const beat = currentBeat();
  if (beat.rhythm && !spoonRhythm.completed) {
    audio.spoonTap(spoonRhythm.taps === 0);
    vibrate(14);
    spoonRhythm.tap();
    if(spoonRhythm.completed)storyElapsed=0;
    renderStoryBeat();
    return;
  }
  if (shellMode === 'memory') {
    exitMemory();
    return;
  }
  if (storyIndex < OPENING_STORY_BEATS.length - 1) {
    storyIndex++;
    storyElapsed=0;
    spoonRhythm.reset();
    renderStoryBeat();
  } else {
    shellSave.storySeen = true;
    startDream(true);
  }
}

function skipStory() {
  if (shellMode === 'memory') {
    exitMemory();
    return;
  }
  shellSave.storySeen = true;
  startDream(true);
}

let usedUrlSeed = false;
function startDream(freshSeed = true) {
  audio.unlock();
  const useUrlSeed = freshSeed && params.has('seed') && !usedUrlSeed;
  if (useUrlSeed) usedUrlSeed = true;
  const seed = useUrlSeed ? startSeed : freshSeed ? Math.floor(Math.random() * 1e6) : (shellSave.seed || startSeed);
  const resumeRun = !freshSeed && shellSave.roomStep > 0 && isDemoRoomOrder(shellSave.roomOrder) && shellSave.roomOrder.length > shellSave.roomStep;
  sim = new MoSim(seed, { ...sim.tuning }, {
    losses: shellSave.losses,
    wins: shellSave.wins,
    sleepWell: settings.sleepWell,
    difficulty: settings.braveMode ? 'brave' : 'normal',
    roomOrder: resumeRun ? shellSave.roomOrder : DEMO_ROOM_ORDER,
    fixedOrder: true,
  });
  if (resumeRun) {
    const targetRoom = shellSave.roomOrder[shellSave.roomStep];
    sim.state.hp = Math.max(1, Math.min(sim.state.maxHp, shellSave.hp || sim.state.maxHp));
    sim.state.weapon = shellSave.weapon || 'staff';
    sim.state.gifts = [...(shellSave.gifts || [])];
    sim.state.roomStep = Math.max(0, shellSave.roomStep - 1);
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = [targetRoom];
    sim.choose(0);
  }
  tutorial = new TutorialTracker(shellSave.tutorialDone);
  lastSavedStep = resumeRun ? sim.state.roomStep : -1;
  lastPhase = 'playing';
  optsDrawer.classList.remove('show');
  setShellMode('playing');
  persist(sim);
}

function renderPauseModal() {
  const vi = settings.fullVietnamese;
  overlay.classList.add('show');
  modalViBlock.style.display = 'none';
  modalTitle.textContent = uiText('pauseTitle', vi);
  modalBody.textContent = `${dayHeaderText(shellSave.day)} · ${ROOM_DEFS[sim.state.currentRoom].label}`;
  modalCards.innerHTML = '';
  modalFooter.innerHTML = '';
  const mk = (label: string, primary: boolean, fn: () => void) => {
    const b = document.createElement('button');
    b.className = `pill${primary ? ' primary' : ''}`;
    b.textContent = label;
    b.onclick = fn;
    modalFooter.appendChild(b);
  };
  mk(uiText('resume', vi), true, () => setShellMode('playing'));
  mk(uiText('wakeUpBtn', vi), false, () => renderWakeUpConfirmModal());
  mk(uiText('titleSettings', vi), false, () => optsDrawer.classList.add('show'));
  mk(uiText('titleStory', vi), false, () => openStory(true));
  mk(uiText('newNight', vi), false, () => startDream(true));
  mk(uiText('backToTitle', vi), false, () => setShellMode('title'));
}

function renderWakeUpConfirmModal() {
  const vi = settings.fullVietnamese;
  overlay.classList.add('show');
  modalViBlock.style.display = 'none';
  modalTitle.textContent = uiText('wakeUpConfirmTitle', vi);
  modalBody.textContent = uiText('wakeUpConfirmBody', vi);
  modalCards.innerHTML = '';
  modalFooter.innerHTML = '';
  const mk = (label: string, primary: boolean, fn: () => void) => {
    const b = document.createElement('button');
    b.className = `pill${primary ? ' primary' : ''}`;
    b.textContent = label;
    b.onclick = fn;
    modalFooter.appendChild(b);
  };
  mk(uiText('wakeUpBtn', vi), true, () => {
    shellSave = resetDreamForWakeUp(shellSave);
    lastSavedStep = -1;
    persist();
    renderer.beginDreamPassage('toHouse', [sim.state.px, 0.9, sim.state.pz], () => {
      openHouse('upper', 10.1, 2.2);
    });
  });
  mk(uiText('stayInDream', vi), false, () => renderPauseModal());
}

function openHouse(roomFloor?: HouseFloorId, x?: number, z?: number) {
  audio.unlock();
  if (roomFloor) houseFloor = roomFloor;
  if (x !== undefined) houseX = x;
  if (z !== undefined) houseZ = z;
  beginHouseDay();
  const free = nearestFreeSpot(houseX, houseZ, houseFloor);
  houseX = free.x;
  houseZ = free.z;
  houseSpeed = 0;
  houseTalk.stop();
  showHouseTalk();
  housePanelOpen = false;
  houseYaw = houseYawTo = 0;
  setShellMode('house');
  if (!viewHintShown) {
    viewHintShown = true;
    showHouseToast(touchForced || activeDevice === 'touch' ? 'Drag to turn the view' : 'Drag, or press Q and R, to turn the view', 4);
  }
}

function openHousePanel(item: HouseInteractive | 'notebook') {
  if (item !== 'notebook' && item.kind === 'bed') {
    renderer.beginDreamPassage('toDream', [houseX, 0.9, houseZ], () => startDream(true));
    return;
  }
  if (item !== 'notebook' && item.kind === 'memory') {
    const prevX = houseX, prevZ = houseZ, prevFloor = houseFloor;
    enterMemory(item.memoryId || 'christmas_pot_1', () => openHouse(prevFloor, prevX, prevZ));
    return;
  }
  housePanelOpen = true;
  houseFocusItemId = item === 'notebook' ? null : item.id;
  overlay.classList.add('show');
  modalViBlock.style.display = 'none';
  modalCards.innerHTML = '';
  renderHousePanel(modalTitle, modalBody, modalFooter, item, {
    day: shellSave.day,
    calm: settings.calm,
    learnedWords: shellSave.learnedWords,
    winterChecked: shellSave.winterChecked,
    chosenToy: shellSave.chosenToy,
    hatPaintDataUrl: shellSave.hatPaintDataUrl,
    bestLapSec: shellSave.bestScooterLap || null,
    onLearnWord: (id) => {
      if (!shellSave.learnedWords.includes(id)) {
        shellSave.learnedWords.push(id);
        persist();
      }
    },
    onToggleWinter: (id) => {
      const idx = shellSave.winterChecked.indexOf(id);
      if (idx >= 0) shellSave.winterChecked.splice(idx, 1);
      else shellSave.winterChecked.push(id);
      persist();
    },
    onChooseToy: (toy) => { shellSave.chosenToy = toy; persist(); },
    onSaveHatPaint: (url) => { shellSave.hatPaintDataUrl = url; persist(); },
    onBeatTap: () => audio.spoonTap(true),
    onMirrorStroke: (u0, v0, u1, v1) => renderer.drawHouseMirrorStroke(u0, v0, u1, v1),
    onClose: () => { housePanelOpen = false; houseFocusItemId = null; overlay.classList.remove('show'); },
  });
  const closeBtn = document.createElement('button');
  closeBtn.className = 'pill';
  closeBtn.textContent = uiText('close', settings.fullVietnamese);
  closeBtn.style.marginTop = '12px';
  closeBtn.onclick = () => { housePanelOpen = false; houseFocusItemId = null; overlay.classList.remove('show'); };
  const closeWrap = document.createElement('div');
  closeWrap.style.cssText = 'width:100%;display:flex;justify-content:flex-end';
  closeWrap.appendChild(closeBtn);
  modalFooter.appendChild(closeWrap);
}

// ---- Wire Buttons & Settings ----
btnTitleDream.onclick = () => (shellSave.storySeen ? startDream(true) : openStory(true));
btnTitleHouse.onclick = () => openHouse('first', 9.2, 3.2);
btnTitleContinue.onclick = () => startDream(false);
let houseTimeOfDay: 'morning' | 'evening' = 'morning';
btnHouseTime.onclick = () => {
  houseTimeOfDay = houseTimeOfDay === 'morning' ? 'evening' : 'morning';
  renderer.setHouseTimeOfDay(houseTimeOfDay);
  btnHouseTime.textContent = houseTimeOfDay === 'morning' ? 'Evening' : 'Morning';
};
btnHouseNotebook.onclick = () => openHousePanel('notebook');
btnHouseBed.onclick = () => renderer.beginDreamPassage('toDream', [houseX, 0.9, houseZ], () => startDream(true));
btnHouseExit.onclick = () => setShellMode('title');
btnHouseAct.onclick = () => handleHouseInteract();
btnTitleSettings.onclick = () => optsDrawer.classList.toggle('show');
btnTitleStory.onclick = () => openStory(true);
btnStoryTap.onclick = () => advanceStory();
btnStoryNext.onclick = () => advanceStory();
btnStorySkip.onclick = () => skipStory();
storyScreen.addEventListener('pointerdown', (e) => {
  if ((e.target as HTMLElement).closest('button')) return;
  audio.unlock();
  storyHoldActive = true;
  storyHoldTimer = 0;
});
window.addEventListener('pointerup', () => {
  if (storyHoldActive) {
    if (storyHoldTimer < 0.65 && (shellMode === 'story' || shellMode === 'memory')) advanceStory();
    storyHoldActive = false;
    storyHoldTimer = 0;
  }
});

btnWeapon.onclick = () => { pending.swap = true; audio.unlock(); };
btnPause.onclick = () => { audio.unlock(); setShellMode(shellMode === 'paused' ? 'playing' : 'paused'); };
btnOpts.onclick = () => optsDrawer.classList.toggle('show');
document.getElementById('closeOpts')!.onclick = () => optsDrawer.classList.remove('show');
document.getElementById('btnSkipHints')!.onclick = () => { tutorial.skip(); persist(); learnToast.classList.remove('show'); };
document.getElementById('btnLearnAgain')!.onclick = () => { tutorial.reset(); shellSave.tutorialDone = false; persist(); };
document.getElementById('btnNewNight')!.onclick = () => startDream(true);

const bindSeg = (id: string, cb: (val: string) => void) => {
  document.getElementById(id)!.querySelectorAll('button').forEach((b) => {
    b.onclick = () => { cb(b.getAttribute('data-val')!); applySettings(); persist(); };
  });
};
bindSeg('segTier', (v) => { settings.pictureTier = v as PictureTierSetting; });
bindSeg('segShake', (v) => { settings.shake = v as ShakeSetting; });
bindSeg('segVi', (v) => { settings.viHelp = v as MoSettings['viHelp']; });
bindSeg('segSide', (v) => { settings.buttonSide = v as MoSettings['buttonSide']; });

(document.getElementById('optMusic') as HTMLInputElement).oninput = (e) => { settings.musicVolume = Number((e.target as HTMLInputElement).value); applySettings(); persist(); };
(document.getElementById('optSfx') as HTMLInputElement).oninput = (e) => { settings.sfxVolume = Number((e.target as HTMLInputElement).value); applySettings(); persist(); };
(document.getElementById('optMute') as HTMLInputElement).onchange = (e) => { settings.muted = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optFullVi') as HTMLInputElement).onchange = (e) => { settings.fullVietnamese = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optCalm') as HTMLInputElement).onchange = (e) => { settings.calm = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optLargeText') as HTMLInputElement).onchange = (e) => { settings.largeText = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optBtnSize') as HTMLInputElement).oninput = (e) => { settings.buttonScale = Number((e.target as HTMLInputElement).value); applySettings(); persist(); };
(document.getElementById('optVibrate') as HTMLInputElement).onchange = (e) => { settings.vibrate = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optAutoAim') as HTMLInputElement).onchange = (e) => { settings.autoAim = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optSleepWell') as HTMLInputElement).onchange = (e) => { settings.sleepWell = (e.target as HTMLInputElement).checked; applySettings(); persist(); };
(document.getElementById('optBrave') as HTMLInputElement).onchange = (e) => { settings.braveMode = (e.target as HTMLInputElement).checked; applySettings(); persist(); };

// Keyboard navigation for Title, Pause, Story, and Escape
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.code === 'Escape') {
    if (optsDrawer.classList.contains('show')) { optsDrawer.classList.remove('show'); return; }
    if (shellMode === 'playing') { setShellMode('paused'); return; }
    if (shellMode === 'paused') { setShellMode('playing'); return; }
    if (shellMode === 'memory') { exitMemory(); return; }
    if (shellMode === 'house' && housePanelOpen) { housePanelOpen = false; houseFocusItemId = null; overlay.classList.remove('show'); return; }
  }
  if (shellMode === 'house' && !housePanelOpen && !houseTalk.person && (e.code === 'KeyQ' || e.code === 'KeyR')) {
    if (!e.repeat) turnHouseView(e.code === 'KeyQ' ? -1 : 1);
    return;
  }
  if (shellMode === 'house' && !housePanelOpen && (e.code === 'KeyE' || e.code === 'Enter')) {
    if (!e.repeat && (houseTalk.person || housePerson || houseNearestTouch || houseNearest || houseTouchState.ridingScooter)) handleHouseInteract();
    return;
  }
  if (shellMode === 'story' || shellMode === 'memory') {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advanceStory(); }
    return;
  }
  if (shellMode === 'title' && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
    const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('#titleMenu button')).filter((b) => b.style.display !== 'none');
    const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.code === 'ArrowDown' ? (idx + 1) % btns.length : (idx - 1 + btns.length) % btns.length;
    btns[next]?.focus();
    return;
  }
  if (shellMode === 'playing' && !e.code.startsWith('Mouse')) activeDevice = 'keyboard';
}, { passive: false });

// Live tuning drawer (`?tune`)
const btnTune = document.getElementById('btnTune')!;
const tuneDrawer = document.getElementById('tuneDrawer')!;
const tuneRows = document.getElementById('tuneRows')!;
if (tuneMode) { btnTune.style.display = 'inline-block'; tuneDrawer.classList.add('show'); }
btnTune.onclick = () => tuneDrawer.classList.toggle('show');
const buildTuneUI = () => {
  tuneRows.innerHTML = '';
  for (const field of MO_TUNE_FIELDS) {
    const row = document.createElement('label');
    row.className = 'row';
    const val = sim.tuning[field.key] as number;
    row.innerHTML = `<span>${field.label}</span><input type="range" min="${field.min}" max="${field.max}" step="${field.step}" value="${val}" /><strong style="width:36px;text-align:right">${val}</strong>`;
    const input = row.querySelector('input')!;
    const out = row.querySelector('strong')!;
    input.oninput = () => { const n = Number(input.value); (sim.tuning as Record<keyof MoTuning, number>)[field.key] = n; out.textContent = String(n); };
    tuneRows.appendChild(row);
  }
};
buildTuneUI();
document.getElementById('resetTune')!.onclick = () => { sim.tuning = { ...DEFAULT_MO_TUNING }; buildTuneUI(); };

// ---- Gamepad Sampling (also drives menu pause!) ----
let prevPadButtons: boolean[] = [];
function sampleGamepad(): Partial<InputState> & { startEdge?: boolean } {
  const pad = navigator.getGamepads?.()?.[0];
  if (!pad) return {};
  const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
  const edge = (idx: number) => Boolean(pad.buttons[idx]?.pressed) && !prevPadButtons[idx];
  const anyPad = pad.buttons.some((b) => b.pressed) || Math.abs(dz(pad.axes[0] ?? 0)) > 0 || Math.abs(dz(pad.axes[1] ?? 0)) > 0;
  if (anyPad && shellMode === 'playing') activeDevice = 'gamepad';
  const out = {
    moveX: dz(pad.axes[0] ?? 0),
    moveZ: dz(pad.axes[1] ?? 0),
    aimX: dz(pad.axes[2] ?? 0),
    aimZ: dz(pad.axes[3] ?? 0),
    attackHeld: Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed),
    attackPressed: edge(0) || edge(2),
    dashPressed: edge(1) || edge(5),
    throwPressed: edge(3) || edge(4),
    giftPressed: edge(6) || edge(7),
    switchWeaponPressed: edge(8),
    startEdge: edge(9),
  };
  prevPadButtons = pad.buttons.map((b) => Boolean(b.pressed));
  return out;
}

function gatherInput(): InputState {
  const snap = inputMgr.poll(MO_DT);
  const gp = sampleGamepad();
  if (gp.startEdge) { setShellMode(shellMode === 'paused' ? 'playing' : 'paused'); }
  const dashEdge = inputMgr.consumeEdge('Space') || inputMgr.consumeEdge('ShiftLeft') || inputMgr.consumeEdge('ShiftRight');
  const attackEdge = inputMgr.consumeEdge('KeyJ');
  const throwEdge = inputMgr.consumeEdge('KeyK') || snap.interactPressed;
  const giftEdge = isGiftKeyPressed((code) => inputMgr.consumeEdge(code), snap.ragdollPressed);
  const swapEdge = inputMgr.consumeEdge('KeyQ');
  const chooseIndex = inputMgr.consumeEdge('Digit1') ? 0 : inputMgr.consumeEdge('Digit2') ? 1 : inputMgr.consumeEdge('Digit3') ? 2 : pending.choose;

  let moveX = touchControls.state.moveX || snap.moveX || gp.moveX || 0;
  let moveZ = -touchControls.state.moveY || -snap.moveY || gp.moveZ || 0;
  if (touchControls.state.moveX || touchControls.state.moveY) { moveX = touchControls.state.moveX; moveZ = -touchControls.state.moveY; }
  else if (snap.moveX || snap.moveY) { moveX = snap.moveX; moveZ = -snap.moveY; }
  let aimX = gp.aimX || 0;
  let aimZ = gp.aimZ || 0;
  if (!settings.autoAim && hasMouseAim && !aimX && !aimZ) [aimX, aimZ] = renderer.aimFromPointer(mouseX, mouseY, sim.state.px, sim.state.pz);

  const inp: InputState = {
    moveX: Math.max(-1, Math.min(1, moveX)),
    moveZ: Math.max(-1, Math.min(1, moveZ)),
    aimX, aimZ,
    attackPressed: pending.attack || attackEdge || Boolean(gp.attackPressed),
    attackHeld: mouseHeld || Boolean(touchControls.state.holds.attack) || inputMgr.isDown('KeyJ') || Boolean(gp.attackHeld),
    dashPressed: pending.dash || dashEdge || Boolean(gp.dashPressed),
    throwPressed: pending.throwHat || throwEdge || Boolean(gp.throwPressed),
    giftPressed: pending.gift || giftEdge || Boolean(gp.giftPressed),
    switchWeaponPressed: pending.swap || swapEdge || Boolean(gp.switchWeaponPressed),
    interactPressed: pending.interact || snap.interactPressed,
    chooseIndex,
  };
  pending.attack = pending.dash = pending.throwHat = pending.gift = pending.swap = pending.interact = false;
  pending.choose = -1;
  return inp;
}

// ---- Modals (Gift, Door, Waking 3-Day Arc, Christmas Morning Ending) ----
let pendingCycleResetCard = false;
let handledWakeLossSeedTick = '';
function renderModalIfNeeded() {
  if (shellMode !== 'playing') return;
  const s = sim.state;
  const vi = settings.fullVietnamese;
  modalViBlock.style.display = 'none';
  modalFooter.innerHTML = '';

  if (s.phase === 'gift_choice') {
    overlay.classList.add('show');
    modalTitle.textContent = uiText('giftTitle', vi);
    modalBody.textContent = uiText('giftBody', vi);
    modalCards.innerHTML = '';
    s.giftChoices.forEach((gid, idx) => {
      const g = GIFT_BY_ID[gid];
      const b = document.createElement('button');
      b.className = 'card';
      cardText(b,g.from,`${idx+1}. ${g.name}`,g.short);
      b.onclick = () => { sim.choose(idx); audio.gift(); persist(sim); };
      modalCards.appendChild(b);
    });
  } else if (s.phase === 'door_choice') {
    overlay.classList.add('show');
    modalTitle.textContent = s.currentRoom === 'chapel' ? uiText('chapelRest', vi) : s.roomStep >= 4 ? uiText('lastDoor', vi) : uiText('doorTitle', vi);
    modalBody.textContent = s.currentRoom === 'chapel' ? uiText('chapelBody', vi) : uiText('lastDoor', vi);
    modalCards.innerHTML = '';
    s.doorChoices.forEach((rid, idx) => {
      const d = ROOM_DEFS[rid];
      const b = document.createElement('button');
      b.className = 'card';
      cardText(b,d.fight ? 'Fight' : 'Calm',`${idx+1}. ${d.label}`,d.subtitle);
      b.onclick = () => { sim.choose(idx); persist(sim); };
      modalCards.appendChild(b);
    });
  } else if (s.phase === 'woke_lost') {
    const lossKey = `${s.seed}:${s.losses}:${s.tick}`;
    if (handledWakeLossSeedTick !== lossKey) {
      handledWakeLossSeedTick = lossKey;
      const prevDay = shellSave.day;
      shellSave.day = advanceDayAfterLoss(prevDay);
      shellSave.losses = s.losses;
      shellSave.lastWakeSource = s.lastWakeSource || '';
      pendingCycleResetCard = shouldShowCycleResetCard(prevDay, shellSave.day);
      persist(sim);
    }
    overlay.classList.add('show');
    modalCards.innerHTML = '';
    if (pendingCycleResetCard) {
      const resetMsg = vi ? uiText('dayCycleResetBody', true) : DAY_CYCLE_RESET_TEXT;
      modalTitle.textContent = uiText('wokeTitle', vi);
      modalBody.textContent = resetMsg;
      const resetCard = document.createElement('button');
      resetCard.className = 'card';
      resetCard.innerHTML = `<div class="from">${dayHeaderText(shellSave.day)}</div><div class="title">${uiText('beginDayOne', vi)}</div><div class="desc">${resetMsg}</div>`;
      resetCard.onclick = () => { pendingCycleResetCard = false; startDream(true); };
      modalCards.appendChild(resetCard);
    } else {
      const wake = wakeStoryBySource(shellSave.lastWakeSource, shellSave.day, s.sleepWell);
      modalTitle.textContent = `${wake.title} · ${dayHeaderText(shellSave.day)}`;
      modalBody.textContent = `${wake.body} ${wake.keptStrength}`;
      const sleepCard = document.createElement('button');
      sleepCard.className = 'card';
      sleepCard.innerHTML = `<div class="from">${dayHeaderText(shellSave.day)}</div><div class="title">${uiText('backToSleep', vi)}</div><div class="desc">Jump right back in (5 s).</div>`;
      sleepCard.onclick = () => startDream(true);
      const houseCard = document.createElement('button');
      houseCard.className = 'card';
      houseCard.innerHTML = `<div class="from">Measured house</div><div class="title">Walk through the house</div><div class="desc">Visit the kitchen, bathroom mirror, or Ella’s bed.</div>`;
      houseCard.onclick = () => openHouse('upper', 10.1, 2.2);
      modalCards.append(sleepCard, houseCard);
    }
  } else if (s.phase === 'woke_won') {
    // Christmas morning! The sentence comes back whole for the first time.
    for (const w of ['ba_grandma', 'thuong', 'con']) {
      if (!shellSave.learnedWords.includes(w)) shellSave.learnedWords.push(w);
    }
    shellSave.wins = s.wins;
    persist(sim);
    audio.phoneRing();
    overlay.classList.add('show');
    modalTitle.textContent = uiText('wonTitle', vi);
    modalBody.textContent = `${uiText('morningCall', vi)} — ${uiText('endingLineHint', vi)}`;
    const grandmaLine = findLineById('grandma_loves_ella');
    if (grandmaLine) {
      modalViBlock.style.display = 'block';
      renderDialogueInto(modalViText, modalViParts, resolveMemoryLine(grandmaLine, new Set(shellSave.learnedWords), settings.viHelp));
    }
    modalCards.innerHTML = '';
    const again = document.createElement('button');
    again.className = 'card';
    again.innerHTML = `
      <div class="from">${uiText('ellaAnswerLabel', vi)}</div>
      <div class="title" style="display:flex;align-items:center;gap:10px">
        <span>Con thương bà.</span>
        <svg width="76" height="26" viewBox="0 0 76 26" aria-label="Ella drawn tone slightly off">
          <path d="M4 13 L26 13" fill="none" stroke="rgba(244,196,78,0.45)" stroke-width="2" stroke-dasharray="3 3"/>
          <path d="M4 15 Q16 5 26 14" fill="none" stroke="#e56c9c" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M36 8 L58 20" fill="none" stroke="#f4c44e" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="desc">Her written words stay right; her spoken tone curls gently high. Play another night.</div>
    `;
    again.onclick = () => startDream(true);
    modalCards.appendChild(again);
  } else {
    overlay.classList.remove('show');
  }
}

function syncHUD() {
  const s = sim.state;
  heroNameEl.textContent = s.nameStages[s.nameStage] ?? DEFAULT_WORDS.rollCallNameStages[0];
  roomTagEl.textContent = roomTag(s.roomOrder, s.roomStep, s.currentRoom);
  document.body.classList.toggle('hint-faded', shellMode === 'playing' && s.time > 5.0);
  hpFillEl.style.width = `${Math.max(0, (s.hp / s.maxHp) * 100)}%`;
  giftFillEl.style.width = `${Math.max(0, (s.giftMeter / sim.tuning.giftMeterMax) * 100)}%`;
  btnWeapon.textContent = s.weapon === 'staff' ? DEFAULT_WORDS.ui.staffLabel : DEFAULT_WORDS.ui.hatLabel;
  bannerEl.textContent = s.chorusTimer > 0
    ? `${ROOM_DEFS[s.currentRoom].label} · Chorus!`
    : s.waveBreathTimer > 0
      ? `${ROOM_DEFS[s.currentRoom].label} · next wave`
      : s.roomMessage && s.roomStep === 0 && s.tick < 260
        ? s.roomMessage
        : ROOM_DEFS[s.currentRoom].label;

  if (s.lastComboLabel && (s.attackTimer > 0 || s.chorusTimer > 0)) {
    beatPipEl.textContent = s.lastComboLabel;
    beatPipEl.classList.add('show');
  } else {
    beatPipEl.classList.remove('show');
  }

  // One-at-a-time contextual learning toast inside Level 1
  const dmHint = renderer.dreamMagicStats();
  const prompt = shellMode === 'playing' && !(dmHint.passageActive && dmHint.passageProgress < 0.70) ? tutorial.current(s, activeDevice) : null;
  if (prompt) {
    learnAction.textContent = prompt.action;
    learnKey.textContent = prompt.control;
    learnToast.classList.add('show');
  } else {
    learnToast.classList.remove('show');
  }

  chipRowEl.replaceChildren();
  function chip(text:string, hot = true) {
    const span=document.createElement('span');
    span.className=hot ? 'chip hot' : 'chip';
    span.textContent=text;
    chipRowEl.append(span);
  }
  if (s.hatEmpowered) chip(DEFAULT_WORDS.ui.hatReady);
  if (s.shellReady) chip(DEFAULT_WORDS.ui.shellReady);
  if (s.giftMeter >= sim.tuning.giftMeterMax) chip(DEFAULT_WORDS.ui.giftReady);
  for (const gid of s.gifts.slice(0,4)) chip(GIFT_BY_ID[gid].name,false);

  const boss = s.enemies.find((e) => e.kind === 'mirror_girl');
  if (boss) {
    document.body.classList.add('boss-on');
    bossBar.classList.add('show');
    bossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    bossLabel.textContent = s.bossEndingTimer > 0
      ? "You're beautiful."
      : boss.state === 'offer_hand'
        ? (touchForced || activeDevice === 'touch') ? 'Walk closer — take her hand' : 'Walk closer or press E — take her hand'
        : boss.phase === 2
          ? `Con Nhà Người Ta · New moves ${s.bossScorePlayer}/${sim.tuning.mirrorPhase2PointsTarget}`
          : 'Con Nhà Người Ta';
  } else {
    document.body.classList.remove('boss-on');
    bossBar.classList.remove('show');
  }

  touchControls.updateAction('gift', { accent: s.giftMeter >= sim.tuning.giftMeterMax });
  if (s.phase !== lastPhase) {
    if (s.phase === 'woke_won') audio.wake(true);
    if (s.phase === 'woke_lost') audio.wake(false);
    lastPhase = s.phase;
    renderModalIfNeeded();
  }
  if (s.roomStep !== lastSavedStep) {
    lastSavedStep = s.roomStep;
    persist(sim);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    mouseHeld = false;
    pending.attack = pending.dash = pending.throwHat = pending.gift = pending.swap = pending.interact = false;
    pending.choose = -1;
    persist(sim);
    if (shellMode === 'playing') setShellMode('paused');
  }
});
window.addEventListener('pagehide', () => persist(sim));

applySettings();
setShellMode(shellMode);
renderer.setDoorSwingCallback(() => audio.houseSound('door_swing'));

let acc = 0;
let lastNow = performance.now();
let frames = 0;

const emaMs = { v: 16.6 };

function frame(now: number) {
  if (renderer.pipeline.failed) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  emaMs.v += (dt * 1000 - emaMs.v) * 0.08;

  if (shellMode === 'story' || shellMode === 'memory') {
    storyElapsed += dt;
    if (storyHoldActive) {
      storyHoldTimer += dt;
      if (storyHoldTimer >= 0.65) { storyHoldActive = false; skipStory(); }
    }
    const beat = currentBeat();
    if (beat.rhythm && !spoonRhythm.completed) {
      const hitBeat = spoonRhythm.step(dt);
      if (hitBeat && !settings.muted) audio.spoonTap(spoonRhythm.demoPulse > 0.8);
    } else {
      spoonRhythm.lastTapFlash = Math.max(0, spoonRhythm.lastTapFlash - dt * 3);
    }
    const take=beat.take??openingTake(beat.kind);
    const time=beat.rhythm?(spoonRhythm.completed?3+storyElapsed:spoonRhythm.taps?2.25:storyElapsed%1.8):storyElapsed;
    const answer=spoonRhythm.completed?Math.max(0,1-Math.abs(storyElapsed-0.45)*6):spoonRhythm.demoPulse;
    renderer.syncStory(beat.kind,take,time,dt,answer,spoonRhythm.lastTapFlash,settings.calm);
    requestAnimationFrame(frame);
    return;
  }

  if (shellMode === 'house') {
    // A press that opened a panel, or turned the view, is used up. It must not come again later.
    inputMgr.consumeEdge('KeyQ');
    if (housePanelOpen) inputMgr.consumeEdge('KeyE');
    if (houseToastTimer > 0) {
      houseToastTimer = Math.max(0, houseToastTimer - dt);
      if (houseToastTimer === 0 && houseToastEl) houseToastEl.style.opacity = '0';
    }
    if (houseLookTimer > 0) {
      houseLookTimer = Math.max(0, houseLookTimer - dt);
      if (houseLookTimer === 0) houseLookTarget = null;
    }
    stepHouseTouchState(houseTouchState, dt);
    if (!housePanelOpen) {
      stepHouseLife(dt);
      const counting = Boolean(houseLife.hiding?.counting);
      const snap = inputMgr.poll(dt);
      const gp = sampleGamepad();
      if (gp.aimX) houseYawTo += gp.aimX * 2.4 * dt;
      houseYaw += (houseYawTo - houseYaw) * Math.min(1, dt * 12);
      const right = Math.max(-1, Math.min(1, touchControls.state.moveX || snap.moveX || gp.moveX || 0));
      const near = Math.max(-1, Math.min(1, -touchControls.state.moveY || -snap.moveY || gp.moveZ || 0));
      const [mx, mz] = turnedStep(right, near, houseYaw);
      const moving = Math.hypot(mx, mz) > 0.08 && !counting;
      if (moving) houseFun.stopJumping();
      if (houseTalk.person) {
        houseTalk.seconds += dt;
        // Walking away ends it, as in life.
        if (moving && houseTalk.seconds > 0.6) { houseTalk.stop(); showHouseTalk(); }
      }
      if (moving && houseTouchState.sittingOnBed) houseTouchState.sittingOnBed = false;
      // A light touch walks, a full one trots (1.2 / 2.4 m/s); riding the scooter glides faster across the ground floor!
      const push = Math.min(1, Math.hypot(mx, mz));
      const wanted = !moving ? 0 : houseTouchState.ridingScooter && houseFloor === 'first' ? (isOutside(houseX, houseZ) ? 4.6 : 3.2) : push < 0.6 ? 1.2 : 2.4;
      houseSpeed += (wanted - houseSpeed) * Math.min(1, dt * (moving ? 11 : 15));
      let walked = 0;
      // Let go, she takes one more short step before she stands.
      if (!moving && houseSpeed < 0.35) houseSpeed = 0;
      if ((moving || houseSpeed > 0) && !houseTalk.person) {
        const wayX = moving ? mx : houseFacingX, wayZ = moving ? mz : houseFacingZ;
        const len = Math.hypot(wayX, wayZ) || 1;
        const from = { x: houseX, z: houseZ };
        const at = moveInHouse(houseX, houseZ, (wayX / len) * houseSpeed * dt, (wayZ / len) * houseSpeed * dt, houseFloor);
        houseX = at.x;
        houseZ = at.z;
        houseFacingX = wayX / len;
        houseFacingZ = wayZ / len;
        if (houseTouchState.ridingScooter && houseFloor === 'first') {
          houseTouchState.scooterParked = [houseX, houseZ, Math.atan2(houseFacingX, houseFacingZ)];
        }
        // Her legs follow the way she really made, so she stands still in front of a wall.
        walked = dt > 0 ? Math.hypot(houseX - from.x, houseZ - from.z) / dt : 0;
      }
      const st = updateStairFloor(houseX, houseZ, houseFloor);
      if (houseFloor === 'first' && st.y <= 0.15) { flatX = houseX; flatZ = houseZ; }
      if (houseTouchState.ridingScooter && (st.floor !== 'first' || st.y > 0.15)) {
        // Nobody rides up the stairs. It waits where the floor was still flat.
        houseTouchState.ridingScooter = false;
        houseTouchState.scooterParked = [flatX, flatZ, houseTouchState.scooterParked[2]];
        showHouseToast('Scooter parked by the stairs');
      }
      houseFloor = st.floor;
      houseY = st.y;
      houseNearestTouch = Math.abs(houseY) > 0.3 ? null : houseTouchState.ridingScooter && houseFloor === 'first'
        ? findNearestTouchRow(houseX, houseZ, houseFloor, wallBetween, 1.15, undefined, RIDING_ROWS)
        : findNearestTouchRow(houseX, houseZ, houseFloor, wallBetween, 1.65, houseTouchState.scooterParked, HOUSE_ROWS);
      houseNearest = Math.abs(houseY) > 0.3 ? null : findNearestInteractive(houseX, houseZ, houseFloor, 1.65);
      for (const r of houseFun.step(dt, { x: houseX, y: houseY, z: houseZ, floor: houseFloor, moving, outside: houseFloor === 'first' && isOutside(houseX, houseZ) })) playFun(r);
      const thing = Math.min(
        houseNearestTouch ? Math.hypot(houseNearestTouch.spot[0] - houseX, houseNearestTouch.spot[1] - houseZ) : Infinity,
        houseNearest ? Math.hypot(houseNearest.x - houseX, houseNearest.z - houseZ) : Infinity,
      );
      housePerson = Math.abs(houseY) > 0.3 ? null : houseLife.nearest(houseX, houseZ, houseFloor, thing, houseFacingX, houseFacingZ);
      const roomName = roomAtPoint(houseX, houseZ, houseFloor);
      // The clock runs for the scooter, not for her feet.
      houseRiding = Boolean(houseTouchState.ridingScooter && houseFloor === 'first');
      const lap = scooterLap.observe(houseRiding ? roomName : '', dt);
      if (lap.finished && (shellSave.bestScooterLap === 0 || lap.timeSec < shellSave.bestScooterLap)) {
        shellSave.bestScooterLap = Number(lap.timeSec.toFixed(2));
        persist();
      }
      houseRoomTag.textContent = `${roomName} · Day ${shellSave.day}${houseLife.hiding && !counting ? ` · Seeking ${Math.floor(houseLife.hiding.seconds)}s` : ''}${houseRiding && scooterLap.active ? ` · Lap ${scooterLap.elapsed.toFixed(1)}s` : ''}`;
      const extra = houseNearestTouch && EXTRA_ROW_BY_ID[houseNearestTouch.id] ? extraLabel(houseNearestTouch.id) : null;
      const labelTarget = houseTalk.person || counting ? null : housePerson ? PERSON_NAME[housePerson.who]
        : extra && (!houseRiding || FROM_THE_SCOOTER.has(houseNearestTouch!.id)) ? extra
        : houseTouchState.ridingScooter && houseFloor === 'first' ? 'Park scooter'
        : houseNearestTouch
          ? (houseNearestTouch.id === 'bed_ella' && houseTouchState.sittingOnBed ? 'Dream' : houseNearestTouch.label)
          : houseNearest?.label;
      btnHouseAct.classList.toggle('show', Boolean(labelTarget));
      if (labelTarget) btnHouseAct.textContent = (touchForced || activeDevice === 'touch') ? labelTarget : `${labelTarget} (E)`;
      if (snap.interactPressed && !counting && (houseTalk.person || housePerson || houseTouchState.ridingScooter || houseNearestTouch || houseNearest)) {
        if (houseTouchState.ridingScooter && !houseTalk.person && !housePerson && houseNearestTouch?.id !== 'scooter_first' && !FROM_THE_SCOOTER.has(houseNearestTouch?.id ?? '')) {
          parkScooter();
        } else handleHouseInteract();
      }
      audio.updateHouseEar(houseX, houseZ, houseFacingX, houseFacingZ, houseFloor, dt);
      renderer.syncHouse(
        houseX, houseY, houseZ, houseFacingX, houseFacingZ, walked, houseFloor,
        housePerson ? null : houseNearest?.x ?? null, housePerson ? null : houseNearest?.z ?? null, dt, houseFocusItemId, houseYaw,
        shellSave.learnedWords, houseTouchState, housePerson ? null : houseNearestTouch?.box ?? null, houseLookTarget,
      );
    } else {
      audio.updateHouseEar(houseX, houseZ, houseFacingX, houseFacingZ, houseFloor, dt);
      renderer.syncHouse(
        houseX, houseY, houseZ, houseFacingX, houseFacingZ, 0, houseFloor,
        houseNearest?.x ?? null, houseNearest?.z ?? null, dt, houseFocusItemId, houseYaw,
        shellSave.learnedWords, houseTouchState, null, houseLookTarget,
      );
    }
    frames++;
    requestAnimationFrame(frame);
    return;
  }

  if (shellMode === 'playing') {
    const dm = renderer.dreamMagicStats();
    const holdDream = dm.passageActive && dm.passageProgress < 0.70;
    if (!holdDream) {
      acc += dt;
      while (acc >= MO_DT) {
        const inp = gatherInput();
        sim.step(inp, MO_DT);
        tutorial.observe(sim.state, MO_DT);
        const s = sim.state;
        for (const ev of s.events) {
          const isPond = s.currentRoom === 'water_puppet_stage' || s.currentRoom === 'mirror_stage';
          if (ev.kind === 'enemy_hit') { audio.hit(ev.heavy, sim.song); renderer.spawnBurst(ev.x, ev.z, ev.heavy ? 10 : 5, ev.heavy, isPond ? 'water' : 'default'); if (ev.heavy) vibrate(16); }
          else if (ev.kind === 'enemy_kill') { audio.kill(); renderer.spawnBurst(ev.x, ev.z, 16, true, 'default'); vibrate(20); }
          else if (ev.kind === 'player_hit') { audio.playerHit(); renderer.spawnBurst(ev.x, ev.z, 8, true, 'default'); vibrate(35); }
          else if (ev.kind === 'dash') audio.dash();
          else if (ev.kind === 'throw') { audio.throwHat(ev.heavy); renderer.spawnBurst(ev.x, ev.z, 5, false, 'draw'); }
          else if (ev.kind === 'catch') { audio.catchHat(); renderer.spawnBurst(ev.x, ev.z, 6, false, 'beat'); }
          else if (ev.kind === 'gift') { audio.gift(); renderer.spawnBurst(ev.x, ev.z, 14, true, 'draw'); }
          else if (ev.kind === 'fore_tock') { audio.foreTock(); renderer.spawnBurst(ev.x, ev.z, 12, true, 'default'); }
          else if (ev.kind === 'beat_hit') { audio.beatHit(ev.amount); renderer.spawnBurst(ev.x, ev.z, 4, ev.heavy, 'beat'); }
          else if (ev.kind === 'awning_drop') { audio.awningDrop(); renderer.triggerAwningDrop(ev.x, ev.z); renderer.spawnBurst(ev.x, ev.z, 14, true, 'beat'); vibrate(24); }
          else if (ev.kind === 'chorus_beat') { audio.chorusBeat(ev.heavy); renderer.spawnBurst(ev.x, ev.z, ev.heavy ? 18 : 8, ev.heavy, 'draw'); }
          else if (ev.kind === 'weapon_draw') { audio.weaponDraw(ev.heavy); renderer.spawnBurst(ev.x, ev.z, 7, false, 'draw'); }
        }
        acc -= MO_DT;
      }
      if (sim.state.phase === 'playing' && !sim.state.roomCleared) audio.follow(sim.song, sim.state.noticeActive, sim.state.currentRoom);
      else audio.rest();
    } else {
      acc = 0;
    }
  } else {
    // Title / Pause: still poll gamepad Start edge so controller can unpause cleanly.
    const gp = sampleGamepad();
    if (gp.startEdge && shellMode === 'paused') setShellMode('playing');
  }

  const vb = renderer.sync(sim.state, sim.tuning, shellMode === 'paused' ? 0 : dt);
  sim.setViewBounds(vb.minX, vb.maxX, vb.minZ, vb.maxZ);
  if (shellMode === 'playing') syncHUD();
  frames++;
  if (frames % 20 === 0) {
    const st = renderer.stats();
    perfReadout.textContent = `${st.backend} · ${emaMs.v.toFixed(1)} ms · ${st.draws}d · ${st.triangles}t · ${st.materials}m`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Public hooks for automated checks & Job 214 house switching (`enterMemory` / `exitMemory`).
(window as unknown as { mo?: unknown }).mo = {
  sim: () => sim,
  stats: () => ({
    ...renderer.stats(),
    ella: renderer.ellaStats(),
    frameMs: emaMs.v,
    frames,
    mode: shellMode,
    day: shellSave.day,
    learnedWords: [...shellSave.learnedWords],
    phase: sim.state.phase,
    room: sim.state.currentRoom,
    roomSize: `${sim.state.roomHalfW * 2}x${sim.state.roomHalfH * 2}`,
    pieces: sim.state.pieceIds,
    tick: sim.state.tick,
    camPos: renderer.camera.position.toArray(),
  }),
  step: (inp: Partial<InputState>, n = 1) => {
    for (let i = 0; i < n; i++) sim.step(inp, MO_DT);
    const vb = renderer.sync(sim.state, sim.tuning, MO_DT);
    sim.setViewBounds(vb.minX, vb.maxX, vb.minZ, vb.maxZ);
    syncHUD();
  },
  openTitle: () => setShellMode('title'),
  openStory: (idx = 0) => { storyIndex = idx; spoonRhythm.reset(); setShellMode('story'); renderStoryBeat(); },
  enterMemory: (id = 'christmas_pot_1') => enterMemory(id),
  exitMemory: () => exitMemory(),
  tapMemoryPot: () => advanceStory(),
  openHouse: (floor: HouseFloorId = 'first', x = 9.8, z = 3.2) => openHouse(floor, x, z),
  houseMoveTo: (floor: HouseFloorId, x: number, z: number) => {
    houseFloor = floor; houseX = x; houseZ = z; houseY = 0;
    housePerson = houseLife.nearest(x, z, floor);
    houseNearestTouch = findNearestTouchRow(houseX, houseZ, houseFloor, wallBetween, 1.65, undefined, HOUSE_ROWS);
    houseNearest = findNearestInteractive(houseX, houseZ, houseFloor, 1.65);
    renderer.syncHouse(
      houseX, houseY, houseZ, 0, 1, 0, houseFloor, houseNearest?.x ?? null, houseNearest?.z ?? null, 0,
      null, houseYaw, shellSave.learnedWords, houseTouchState, houseNearestTouch?.box ?? null, houseLookTarget,
    );
  },
  /** Another day at home, for checks. */
  houseSetDay: (day: 1 | 2 | 3) => {
    shellSave.day = day;
    beginHouseDay(true);
  },
  /** Who is where, and what the surprises are up to. */
  houseState: () => ({
    people: houseLife.rows.map((r) => ({ who: r.who, floor: r.floor, room: r.room, at: [...r.at], move: r.move, seat: r.seat, hidden: r.hidden })),
    door: houseLife.somebodyAtTheDoor, hiding: houseLife.hiding, snowman: houseFun.snowman, dumplings: houseFun.found,
    gates: [gateIsOpen('front'), gateIsOpen('garage')], x: houseX, y: houseY, z: houseZ, floor: houseFloor, near: houseNearestTouch?.id ?? null, person: housePerson?.who ?? null,
  }),
  /** Let the family's day run ahead, without waiting for it. */
  houseAhead: (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) stepHouseLife(1 / 30); },
  houseCall: (id: 'nana_paps' | 'grandma') => houseLife.call(id),
  houseUse: (id: string) => useExtra(id),
  houseTalkNow: () => { houseActAt = 0; handleHouseInteract(); return houseTalk.line; },
  houseTriggerTouch: (id?: string, fingerLocalX = 0) => {
    if (id) {
      const r = triggerHouseTouch(houseTouchState, id, fingerLocalX);
      if (r.sound) audio.houseSound(r.sound, r.pitchMul, [houseX, houseZ]);
      if (r.handMove && r.lookAt && id !== 'bed_ella' && id !== 'scooter_first') {
        renderer.triggerHouseHand(r.handMove, r.lookAt);
      }
      if (r.toast) showHouseToast(r.toast);
      return r;
    }
    handleHouseInteract(fingerLocalX);
    return { ...houseTouchState, counts: { ...houseTouchState.counts } };
  },
  houseTouchState: () => ({ ...houseTouchState, lamps: { ...houseTouchState.lamps }, counts: { ...houseTouchState.counts } }),
  houseOpenNotebook: () => openHousePanel('notebook'),
  houseOpenMirror: () => {
    const it = findNearestInteractive(10.05, 4.7, 'upper', 2.0);
    if (it) openHousePanel(it);
  },
  houseOpenFridge: () => {
    const it = findNearestInteractive(10.0, 3.92, 'first', 2.0);
    if (it) openHousePanel(it);
  },
  houseSetFocus: (itemId: string | null) => {
    houseFocusItemId = itemId;
    renderer.syncHouse(houseX, houseY, houseZ, houseFacingX, houseFacingZ, 0, houseFloor, houseNearest?.x ?? null, houseNearest?.z ?? null, 0, houseFocusItemId, houseYaw);
  },
  lights: () => renderer.lightsStats(),
  houseSetTime: (mode: 'morning' | 'evening') => {
    houseTimeOfDay = mode;
    renderer.setHouseTimeOfDay(mode);
    btnHouseTime.textContent = mode === 'morning' ? 'Evening' : 'Morning';
  },
  /** Turn the view at home at once, in degrees, for checks. */
  houseTurnView: (degrees: number) => {
    houseYaw = houseYawTo = (degrees * Math.PI) / 180;
    renderer.syncHouse(houseX, houseY, houseZ, houseFacingX, houseFacingZ, 0, houseFloor, houseNearest?.x ?? null, houseNearest?.z ?? null, 0, houseFocusItemId, houseYaw);
  },
  openPause: () => setShellMode('paused'),
  openSettings: (open = true) => optsDrawer.classList.toggle('show', open),
  setFullVi: (v: boolean) => { settings.fullVietnamese = v; applySettings(); },
  startPlaying: () => startDream(true),
  setSideView: (v: boolean) => renderer.setSideView(v),
  setCalm: (v: boolean) => { settings.calm = v; applySettings(); },
  openGift: () => { sim.state.enemies = []; sim.state.pendingWaves = []; sim.step({}); renderModalIfNeeded(); syncHUD(); },
  setReveal: (t01: number) => { renderer.setRevealForTest(t01, `${sim.state.roomStep}:${sim.state.currentRoom}`); const vb = renderer.sync(sim.state, sim.tuning, MO_DT); sim.setViewBounds(vb.minX, vb.maxX, vb.minZ, vb.maxZ); },
  jumpBoss: () => { sim.state.roomStep = 5; sim.state.currentRoom = 'mirror_stage'; sim.state.enemies = []; sim.state.pendingWaves = []; sim.state.phase = 'door_choice'; sim.state.doorChoices = ['mirror_stage']; sim.choose(0); setShellMode('playing'); renderModalIfNeeded(); syncHUD(); },
  setMirrorPhase: (phase: 1 | 2 | 3) => {
    const boss = sim.state.enemies.find((e) => e.kind === 'mirror_girl');
    if (!boss) return;
    boss.phase = phase;
    boss.hp = phase === 1 ? boss.maxHp : phase === 2 ? Math.round(boss.maxHp * 0.42) : 1;
    boss.hitFlash = phase === 2 ? 0.15 : 0;
    boss.x = 0;
    boss.z = phase === 3 ? -0.4 : -2.2;
    boss.facingX = 0;
    boss.facingZ = 1;
    boss.state = phase === 3 ? 'offer_hand' : 'chase';
    boss.telegraph = undefined;
    if (phase === 3) {
      sim.state.px = -0.95;
      sim.state.pz = 1.45;
      sim.state.facingX = 0.45;
      sim.state.facingZ = -0.89;
    } else if (phase === 2) {
      sim.state.px = -1.1;
      sim.state.pz = 2.6;
      sim.state.facingX = 0.35;
      sim.state.facingZ = -0.94;
    }
    syncHUD();
  },
  jumpStreet: () => {
    sim.state.roomStep = 0;
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['lantern_street'];
    sim.choose(0);
    setShellMode('playing');
    renderModalIfNeeded();
    syncHUD();
  },
  jumpClassroom: () => {
    sim.state.roomStep = 1;
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['classroom'];
    sim.choose(0);
    // Ensure a Perfect Score stands cleanly visible in the opening classroom shot!
    if (!sim.state.enemies.some((e) => e.kind === 'perfect_score')) {
      sim.state.enemies.push({
        id: sim.state.nextEntityId++,
        kind: 'perfect_score',
        x: 3.1, z: -2.2, vx: 0, vz: 0, facingX: -0.7, facingZ: 0.7,
        radius: 0.72, hp: 110, maxHp: 110, revived: false,
        slowTimer: 0, hitFlash: 0, state: 'windup', stateTimer: 0.45,
        cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
      });
    }
    setShellMode('playing');
    renderModalIfNeeded();
    syncHUD();
  },
  foldDesks: (x = 0, z = -2.2, strength = 1.35) => renderer.triggerDeskFold(x, z, strength),
  jumpMarket: (showAllThree = false) => {
    sim.state.roomStep = 0;
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['morning_market'];
    sim.choose(0);
    if (showAllThree) {
      if (!sim.state.enemies.some((e) => e.kind === 'roll_call')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'roll_call', x: -5.2, z: -2.0, vx: 0, vz: 0, facingX: 1, facingZ: 0.3,
          radius: 0.56, hp: 90, maxHp: 90, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'chase', stateTimer: 0.5, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
      if (!sim.state.enemies.some((e) => e.kind === 'perfect_score')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'perfect_score', x: 5.0, z: -2.2, vx: 0, vz: 0, facingX: -0.8, facingZ: 0.4,
          radius: 0.72, hp: 110, maxHp: 110, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'chase', stateTimer: 0.5, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
    }
    setShellMode('playing'); renderModalIfNeeded(); syncHUD();
  },
  jumpGiantKitchen: (showAllThree = false) => {
    sim.state.roomStep = 1;
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['giant_kitchen'];
    sim.choose(0);
    if (showAllThree) {
      if (!sim.state.enemies.some((e) => e.kind === 'roll_call')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'roll_call', x: -4.4, z: -1.8, vx: 0, vz: 0, facingX: 1, facingZ: 0.3,
          radius: 0.56, hp: 90, maxHp: 90, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'chase', stateTimer: 0.5, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
      if (!sim.state.enemies.some((e) => e.kind === 'perfect_score')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'perfect_score', x: 4.5, z: -1.9, vx: 0, vz: 0, facingX: -0.8, facingZ: 0.4,
          radius: 0.72, hp: 110, maxHp: 110, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'chase', stateTimer: 0.5, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
    }
    setShellMode('playing'); renderModalIfNeeded(); syncHUD();
  },
  jumpRiver: (showAllThree = false) => {
    sim.state.roomStep = 3;
    sim.state.enemies = [];
    sim.state.pendingWaves = [];
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['motorbike_river'];
    sim.choose(0);
    if (showAllThree) {
      if (!sim.state.enemies.some((e) => e.kind === 'roll_call')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'roll_call', x: -3.2, z: -2.6, vx: 0, vz: 0, facingX: 1, facingZ: 0.4,
          radius: 0.56, hp: 90, maxHp: 90, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'chase', stateTimer: 0.5, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
      if (!sim.state.enemies.some((e) => e.kind === 'perfect_score')) {
        sim.state.enemies.push({
          id: sim.state.nextEntityId++, kind: 'perfect_score', x: 3.6, z: -2.8, vx: 0, vz: 0, facingX: -1, facingZ: 0.4,
          radius: 0.72, hp: 110, maxHp: 110, revived: false, slowTimer: 0, hitFlash: 0,
          state: 'windup', stateTimer: 0.45, cooldown: 0, phase: 1, moveIndex: 0, vulnerableTimer: 0,
        });
      }
    }
    setShellMode('playing');
    renderModalIfNeeded();
    syncHUD();
  },
  riverStats: () => ({
    scooter: sim.state.scooter,
    bikes: (sim.state.riverBikes ?? []).map((b) => ({ id: b.id, x: b.x, z: b.z, partOffsetZ: b.partOffsetZ })),
    px: sim.state.px,
    pz: sim.state.pz,
  }),
  triggerWake: () => { sim.state.hp = 1; sim.state.hurtInvuln = 0; sim.state.losses++; sim.state.lastWakeSource = 'roll_call'; sim.state.phase = 'woke_lost'; lastPhase = 'woke_lost'; renderModalIfNeeded(); syncHUD(); },
  triggerWin: () => { sim.state.wins++; sim.state.phase = 'woke_won'; lastPhase = 'woke_won'; renderModalIfNeeded(); syncHUD(); },
  dreamMagic: () => renderer.dreamMagicStats(),
  spawnPaperBoat: (x = 0, z = -1.2) => renderer.spawnPaperBoatForTest(x, z),
  beatOneEnemy: () => {
    if (sim.state.enemies.length > 0) sim.state.enemies.shift();
  },
  previewPassage: (dir: 'toDream' | 'toHouse', progress = 0.42) => {
    if (dir === 'toDream') {
      renderer.beginDreamPassage('toDream', [houseX, 0.9, houseZ], () => {
        startDream(true);
        renderer.setPassageProgressForTest(progress);
      });
    } else {
      renderer.beginDreamPassage('toHouse', [sim.state.px, 0.9, sim.state.pz], () => {
        openHouse('upper', 10.1, 2.2);
        renderer.setPassageProgressForTest(progress);
      });
    }
  },
  stageFight: (opts: {
    telegraphFrac?: number;
    dash?: boolean;
    hitFlash?: boolean;
    chorus?: boolean;
    attack?: boolean;
    scooterJump?: number;
  }) => {
    const s = sim.state;
    if (opts.dash) { s.dashTimer = sim.tuning.dashDuration; s.pvx = 8; s.pvz = 0; }
    if (opts.attack) { s.attackTimer = sim.tuning.staffSwingDuration; s.comboStep = 2; }
    if (opts.chorus) { s.chorusTimer = sim.tuning.chorusDurationSec; s.chorusWeapon = 'hat'; s.beatPulse = 0.95; }
    if (opts.scooterJump !== undefined && s.scooter) { s.scooter.active = true; s.scooter.jumpY = opts.scooterJump; }
    if (opts.telegraphFrac !== undefined || opts.hitFlash) {
      const e = s.enemies[0];
      if (e) {
        if (opts.hitFlash) e.hitFlash = 0.22;
        if (opts.telegraphFrac !== undefined) {
          e.state = 'windup';
          e.telegraph = { kind: 'circle', x: e.x, z: e.z, dirX: 0, dirZ: 1, radius: 2.2, length: 2.2, arcRad: Math.PI * 2, sourceId: e.id, elapsed: opts.telegraphFrac * 0.9, duration: 0.9, heavy: true };
        }
      }
    }
    renderer.sync(s, sim.tuning, 0.016);
  },
  burstAtPlayer: (heavy = true) => renderer.spawnBurst(sim.state.px, sim.state.pz, heavy ? 16 : 8, heavy, heavy ? 'beat' : 'default'),
};

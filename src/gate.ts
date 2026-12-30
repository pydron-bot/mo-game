/**
 * The door of the unlisted page: the game starts after the right word.
 *
 * This page has no server, so the door is a latch, not a safe. It keeps out people who come by.
 * The word itself is not in this repository. Only what a slow, salted hash makes of it is here.
 */
const SALT = 'aaeff0825e222ebefde027309e0a06a3';
const RIGHT = '07441a6cee62234073dbd4010a7d37ef9909bf3db130b21fcea3f49f8d0f4c3e';
const ROUNDS = 400_000;
const KEY = 'mo_door';

const bytes = (hex: string) => Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16));

/** What the hash makes of a word. Capitals and spaces around it make no difference. */
export async function hashWord(word: string): Promise<string> {
  const text = new TextEncoder().encode(word.trim().toLowerCase().normalize('NFC'));
  const key = await crypto.subtle.importKey('raw', text, 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const isRightWord = async (word: string): Promise<boolean> => (await hashWord(word)) === RIGHT;

/** On the machine of someone who works on the game the door stands open. `?gate` closes it there for a test. */
export function doorIsOpen(host: string, query: string, kept: string | null): boolean {
  const atHome = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '';
  return kept === RIGHT || (atHome && !new URLSearchParams(query).has('gate'));
}

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function ask(): Promise<void> {
  return new Promise((done) => {
    const door = document.createElement('div');
    door.className = 'door';
    door.innerHTML = `<style>
      .door { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; overflow: auto; touch-action: manipulation;
        padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
        background: radial-gradient(circle at 50% 38%, #3a2140 0, #1a1022 48%, #0c0806 100%); }
      .door form { width: min(19rem, 82vw); display: grid; gap: 0.7rem; text-align: center; }
      .door h1 { margin: 0; font: 700 4rem/1.1 var(--font-display); color: #ffeef5; }
      .door label { color: #e2d6c2; }
      .door input { font: 1.15rem var(--font-body); text-align: center; padding: 0.7rem; border-radius: 0.8rem; color: #fff; min-width: 0;
        border: 1.5px solid var(--border); background: rgba(0, 0, 0, 0.45); user-select: text; -webkit-user-select: text; }
      .door button { font: 600 1.05rem var(--font-body); padding: 0.75rem; border: 0; border-radius: 0.8rem; color: #2a0f1c; background: #f49abf; cursor: pointer; }
      .door button:disabled { opacity: 0.6; }
      .door :focus-visible { outline: 3px solid #f4c44e; outline-offset: 2px; }
      .door p { margin: 0; min-height: 1.4em; color: #ffd4e6; }
    </style><form><h1>Mơ</h1><label for=doorWord>Password</label>
      <input id=doorWord type=password autocomplete=current-password autocapitalize=off autocorrect=off spellcheck=false enterkeyhint=go required />
      <button>Come in</button><p role=status></p></form>`;
    document.body.append(door);
    const form = door.querySelector('form')!, input = door.querySelector('input')!, button = door.querySelector('button')!, say = door.querySelector('p')!;
    // The game's own keys must not hear what is typed here.
    for (const kind of ['keydown', 'keyup']) door.addEventListener(kind, (e) => e.stopPropagation());
    input.focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      button.disabled = true;
      say.textContent = 'One moment…';
      try {
        if (await isRightWord(input.value)) {
          try { localStorage.setItem(KEY, RIGHT); } catch { /* A private window asks again next time. */ }
          input.blur();
          door.remove();
          done();
          return;
        }
        say.textContent = 'That is not the word. Try again.';
        input.select();
      } catch {
        say.textContent = 'This browser can’t check the password. Open the page over https.';
      }
      button.disabled = false;
    });
  });
}

if (typeof document !== 'undefined') {
  if (!doorIsOpen(location.hostname, location.search, read())) await ask();
  await import('./entry');
}

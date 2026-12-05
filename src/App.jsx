import { useEffect, useRef, useState } from 'react';
import { Game, MAX_SCORE } from './engine/game.js';
import * as snd from './engine/sound.js';
import { W, H } from './engine/gfx.js';
import { ITEMS } from './engine/rooms.js';

const VERBS = [['walk', 'Walk'], ['look', 'Look'], ['get', 'Get'], ['talk', 'Talk'], ['use', 'Use'], ['give', 'Give']];

export default function App() {
  const cv = useRef(null), game = useRef(null), input = useRef(null), drag = useRef(false);
  const [screen, setScreen] = useState('title');
  const [msg, setMsg] = useState(null);
  const [score, setScore] = useState(0);
  const [sound, setSound] = useState(true);
  const [death, setDeath] = useState(null);
  const [mode, setMode] = useState({ verb: 'walk' });
  const [picker, setPicker] = useState(null);
  const [menu, setMenu] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    const g = new Game({
      onMessage: setMsg, onScore: setScore, onDeath: setDeath, onSound: setSound,
      onWin: () => setTimeout(() => setScreen('won'), 400),
    });
    game.current = g;
    const c = cv.current.getContext('2d'), img = c.createImageData(W, H);
    let raf, last = performance.now(), acc = 0;
    const loop = (now) => {
      acc += Math.min(100, now - last); last = now;
      while (acc >= 1000 / 60) { g.update(); acc -= 1000 / 60; }
      g.render(c, img);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const held = new Set();
    const sync = () => { let dx = 0, dy = 0; held.forEach((k) => { dx += dirs[k][0]; dy += dirs[k][1]; }); g.keys.dx = Math.sign(dx); g.keys.dy = Math.sign(dy); };
    const down = (e) => {
      if (g.queue.length && (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); g.dismiss(); return; }
      if (dirs[e.key] && !(document.activeElement === input.current && input.current.value)) { e.preventDefault(); held.add(e.key); sync(); }
    };
    const up = (e) => { if (dirs[e.key]) { held.delete(e.key); sync(); } };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // Track the *visible* area (iOS keyboard shrinks it and scrolls the page underneath).
  useEffect(() => {
    const vv = window.visualViewport, root = document.documentElement;
    const fit = () => {
      const h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
      root.style.setProperty('--vvh', `${h}px`);
      root.style.setProperty('--vvt', `${top}px`);
      const touch = window.matchMedia?.('(pointer: coarse)').matches;
      root.classList.toggle('kb', !!touch && document.activeElement === input.current);
    };
    fit();
    vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    window.addEventListener('resize', fit);
    const el = input.current;
    const onFocus = () => { fit(); setTimeout(fit, 50); setTimeout(fit, 350); };
    const onBlur = () => { document.documentElement.classList.remove('kb'); setTimeout(() => { window.scrollTo(0, 0); fit(); }, 50); };
    el.addEventListener('focus', onFocus); el.addEventListener('blur', onBlur);
    return () => {
      vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit); el.removeEventListener('focus', onFocus); el.removeEventListener('blur', onBlur);
    };
  }, []);

  const g = () => game.current;
  const begin = () => { snd.unlock(); snd.sfx('theme'); g().start(); setScore(0); setScreen('play'); };
  const pos = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };

  const onDown = (e) => {
    snd.unlock();
    if (screen !== 'play' || msg || death) return;
    const [x, y] = pos(e);
    if (mode.verb === 'walk') { drag.current = true; cv.current.setPointerCapture?.(e.pointerId); g().walkTo(x, y); }
    else { g().act(mode, x, y); if (mode.item) setMode({ verb: 'walk' }); }
  };
  const onMove = (e) => { if (drag.current && mode.verb === 'walk') { const [x, y] = pos(e); g().walkTo(x, y); } };
  const onUp = () => { drag.current = false; };

  const submit = (e) => {
    e.preventDefault();
    snd.unlock();
    if (!text.trim()) return;
    if (g().queue.length) g().dismiss();
    g().command(text); setText(''); input.current?.blur();
  };

  const chooseVerb = (v) => {
    snd.unlock();
    if (v === 'use' || v === 'give') {
      if (v === 'give' && !g().s.inv.length) { g().say('You aren\'t carrying anything.'); return; }
      setPicker(v); return;
    }
    setMode({ verb: v });
  };
  const pick = (item) => {
    setPicker(null);
    if (picker === 'use' && ['horn', 'bottle', 'mushroom', 'lantern'].includes(item)) { g().command(`use ${item}`); setMode({ verb: 'walk' }); return; }
    setMode({ verb: picker, item });
  };

  const modeLabel = mode.item ? `${mode.verb === 'give' ? 'Give' : 'Use'} ${ITEMS[mode.item][0].replace(/^(an?|the) /, '')} ${mode.verb === 'give' ? 'to' : 'on'}... (tap something)`
    : mode.verb === 'walk' ? 'Tap the ground to walk, or type a command' : `${VERBS.find((v) => v[0] === mode.verb)[1]}... (tap something)`;

  const toggleSound = () => { const v = !snd.isOn(); snd.setOn(v); setSound(v); };

  return (
    <div className="app">
      <div className="status">
        <span>Score: {score} of {MAX_SCORE}</span>
        <span className="statusR">
          <button className="link" onClick={toggleSound}>Sound:{sound ? 'on' : 'off'}</button>
          <button className="link menuBtn" onClick={() => setMenu(!menu)} aria-label="Menu">≡</button>
        </span>
      </div>

      <div className="stage">
        <canvas ref={cv} width={W} height={H} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        {screen === 'title' && (
          <div className="overlay title" onClick={begin}>
            <h1>ELDMOOR<br />QUEST</h1>
            <p className="sub">The Three Relics</p>
            <p className="blink">Tap to begin</p>
          </div>
        )}
        {msg && !death && (
          <div className="overlay dim" onClick={() => g().dismiss()}>
            <div className="msg">{msg}</div>
          </div>
        )}
        {death && (
          <div className="overlay dim">
            <div className="msg dead">
              {death}
              <p className="small">Thank you for playing Eldmoor Quest. Next time, be more careful!</p>
              <div className="row">
                <button onClick={() => { g().retry(); setDeath(null); }}>Try again</button>
                <button onClick={() => { setDeath(null); g().restore(); }}>Restore</button>
                <button onClick={() => { setDeath(null); g().start(); }}>Restart</button>
              </div>
            </div>
          </div>
        )}
        {screen === 'won' && (
          <div className="overlay dim">
            <div className="msg won">
              <h2>The realm is saved!</h2>
              <p>Sir Wren has returned the Warden&apos;s Lantern, the Silver Horn and the Sunstone to Castle Eldmoor.</p>
              <p>Final score: {score} of {MAX_SCORE}</p>
              <div className="row"><button onClick={() => { setScreen('play'); g().start(); }}>Play again</button></div>
            </div>
          </div>
        )}
      </div>

      <div className="hint">{screen === 'play' ? modeLabel : ' '}</div>
      <form className="parser" onSubmit={submit}>
        <span className="prompt">&gt;</span>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go" placeholder="type a command" disabled={screen !== 'play'} />
        <button type="submit" disabled={screen !== 'play'}>Enter</button>
      </form>
      <div className="verbs">
        {VERBS.map(([v, label]) => (
          <button key={v} className={mode.verb === v && !mode.item ? 'on' : mode.verb === v ? 'on' : ''} disabled={screen !== 'play'} onClick={() => chooseVerb(v)}>{label}</button>
        ))}
        <button disabled={screen !== 'play'} onClick={() => g().command('inventory')}>Items</button>
        <button disabled={screen !== 'play'} onClick={() => g().command('look')}>Where?</button>
      </div>

      {picker && (
        <div className="overlay modal" onClick={() => setPicker(null)}>
          <div className="msg" onClick={(e) => e.stopPropagation()}>
            <p>{picker === 'give' ? 'Give what?' : 'Use what?'}</p>
            <div className="col">
              {picker === 'use' && <button onClick={() => { setPicker(null); setMode({ verb: 'use' }); }}>Touch / press something</button>}
              {g().s.inv.map((i) => <button key={i} onClick={() => pick(i)}>{ITEMS[i][0]}</button>)}
              <button className="ghost" onClick={() => setPicker(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {menu && (
        <div className="overlay modal" onClick={() => setMenu(false)}>
          <div className="msg" onClick={(e) => e.stopPropagation()}>
            <div className="col">
              <button onClick={() => { setMenu(false); if (screen === 'play') g().command('save'); }}>Save game</button>
              <button onClick={() => { setMenu(false); setDeath(null); setScreen('play'); g().restore(); }}>Restore game</button>
              <button onClick={() => { setMenu(false); setDeath(null); begin(); }}>Restart</button>
              <button onClick={() => { setMenu(false); if (screen === 'play') g().command('help'); }}>How to play</button>
              <button className="ghost" onClick={() => setMenu(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Checks of the built app in a real browser, against a real PocketBase server.
// Run all or some of them with run.mjs. The ids are of messages on the server
// this app was made for.
import { writeFileSync } from 'node:fs';

const [scenario, port, B, shots] = process.argv.slice(2);
const D = `http://127.0.0.1:${port}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(path, w = 1200) {
  const t = await (await fetch(`${D}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const p = new Map(),
    errs = [],
    reqs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      p.get(d.id)(d);
      p.delete(d.id);
    } else if (d.method === 'Runtime.exceptionThrown')
      errs.push(d.params.exceptionDetails.exception?.description?.slice(0, 150));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      errs.push(String(d.params.args[0]?.value ?? d.params.args[0]?.description).slice(0, 150));
    else if (d.method === 'Network.requestWillBeSent') reqs.push(d.params.request.url);
  };
  const c = (method, params = {}) =>
    new Promise((r) => {
      p.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', {
      expression: e,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.result.exceptionDetails)
      throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result.result.value;
  };
  await c('Runtime.enable');
  await c('Network.enable');
  await c('Page.enable');
  await c('Emulation.setFocusEmulationEnabled', { enabled: true });
  await c('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await c('Page.navigate', { url: B + path });
  const until = async (e, ms = 15000) => {
    const s = Date.now();
    while (Date.now() - s < ms) {
      try {
        if (await ev(`!!(${e})`)) return true;
      } catch {}
      await sleep(100);
    }
    return false;
  };
  const typeIn = async (sel, q) => {
    await ev(
      `(()=>{const i=document.querySelector(${JSON.stringify(sel)});i.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(q)});i.dispatchEvent(new Event('input',{bubbles:true}))})()`
    );
    await sleep(60);
    for (const type of ['keyDown', 'keyUp'])
      await c('Input.dispatchKeyEvent', {
        type,
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
        text: type === 'keyDown' ? '\r' : undefined,
      });
  };
  const type = async (q) => {
    if (!(await until(`document.querySelector('.navbar .input-search input')`)))
      throw new Error(
        'no search box: ' + (await ev('location.href+" "+document.body.innerText.slice(0,200)'))
      );
    await ev(
      `(()=>{const i=document.querySelector('.navbar .input-search input');i.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(q)});i.dispatchEvent(new Event('input',{bubbles:true}))})()`
    );
    await sleep(60);
    for (const type of ['keyDown', 'keyUp'])
      await c('Input.dispatchKeyEvent', {
        type,
        key: 'Enter',
        code: 'Enter',
        windowsVirtualKeyCode: 13,
        text: type === 'keyDown' ? '\r' : undefined,
      });
  };
  return {
    ev,
    until,
    type,
    typeIn,
    errs,
    reqs,
    shot: async (name) => {
      if (!shots) return;
      const r = await c('Page.captureScreenshot');
      writeFileSync(`${shots}/${name}.png`, Buffer.from(r.result.data, 'base64'));
    },
    close: () => fetch(`${D}/json/close/${t.id}`),
  };
}
const loaded = `document.querySelector('.feed .post-card-title, .feed .post-card a[href*="/post/"], .feed-none') && !document.querySelector('.feed .is-skeleton, .feed [class*=skeleton]')`;
const title = `document.querySelector('.select-bar-name')?.textContent`;
const ids = `new Set([...document.querySelectorAll('.feed a[href*="/post/"]')].map(a=>a.getAttribute('href').split('/post/')[1].split(/[/?#]/)[0])).size`;
const out = [];
const ok = (n, v, x = '') => out.push(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`);
const T = {
  async empty() {
    const p = await page('/?q=zzqqxxyy');
    ok(
      'empty: says nothing found',
      await p.until(`document.querySelector('.feed-none')?.textContent==='Nothing found'`),
      await p.ev(`document.querySelector('.feed')?.innerText.slice(0,80)`)
    );
    ok('empty: no sort menu', !(await p.ev(`!!document.querySelector('.select-bar-dp-target')`)));
    await p.shot('empty');
    return p;
  },
  async paging() {
    const p = await page('/?q=benzinas');
    await p.until(loaded);
    const seen = new Set();
    let end = false;
    for (let i = 0; i < 70 && !end; i++) {
      for (const h of await p.ev(
        `[...document.querySelectorAll('.feed a[href*="/post/"]')].map(a=>a.getAttribute('href').split('/post/')[1].split(/[/?#]/)[0])`
      ))
        seen.add(h);
      end = await p.ev(
        `!!document.querySelector('.feed-no-more')&&scrollY+innerHeight>=document.documentElement.scrollHeight-5`
      );
      await p.ev('scrollBy(0,700)');
      await sleep(250);
    }
    const total = (await (await fetch(B + '/search?q=benzinas')).json()).estimatedTotalHits;
    ok('paging: every result shown', seen.size === total, `${seen.size} of ${total}`);
    ok(
      'paging: end text',
      await p.ev(`document.querySelector('.feed-no-more')?.textContent==='No more results'`)
    );
    return p;
  },
  async group() {
    const p = await page('/autos');
    await p.until(loaded);
    ok(
      'group: box shown',
      await p.ev(
        `document.querySelector('.navbar .input-search input')?.placeholder==='Search in autos'`
      )
    );
    await p.type('benzinas');
    ok(
      'group: title',
      await p.until(`${title}==='Search for "benzinas" in autos'`),
      await p.ev(title)
    );
    await p.until(loaded);
    await sleep(500);
    ok(
      'group: stays in group',
      await p.ev(`location.pathname+location.search==='/autos?q=benzinas'`)
    );
    ok(
      'group: filter sent',
      p.reqs.some((u) => u.includes('/search?') && u.includes('group=omnitel.autos'))
    );
    ok('group: has results', (await p.ev(ids)) > 0, await p.ev(ids));
    await p.shot('group');
    return p;
  },
  async special() {
    const p = await page('/');
    await p.until(loaded);
    await p.type('šiandien & 100% #a');
    await p.until(`location.search.includes('q=')`);
    await p.until(loaded);
    ok(
      'special: text kept',
      await p.ev(
        `document.querySelector('.navbar .input-search input').value==='šiandien & 100% #a'`
      ),
      await p.ev('location.search')
    );
    ok(
      'special: sent whole',
      p.reqs.some(
        (u) =>
          new URL(u).pathname === '/search' &&
          new URL(u).searchParams.get('q') === 'šiandien & 100% #a'
      )
    );
    await p.type('');
    ok(
      'special: clearing returns to feed',
      await p.until(`location.search===''&&${title}==='Home'&&${ids}>3`)
    );
    return p;
  },
  async quick() {
    const p = await page('/');
    await p.until(`document.querySelector('.navbar .input-search input')`);
    await p.type('benzinas');
    await p.type('kompiuteris');
    await p.type('telefonas');
    ok(
      'quick: last search wins',
      await p.until(`${title}==='Search for "telefonas"'&&(${loaded})&&${ids}>3`),
      await p.ev(title)
    );
    return p;
  },
  async back() {
    const p = await page('/?q=benzinas');
    await p.until(loaded);
    for (let i = 0; i < 14; i++) {
      await p.ev('scrollBy(0,500)');
      await sleep(200);
    }
    const y = await p.ev('scrollY');
    await p.ev(
      `(()=>{const a=[...document.querySelectorAll('.feed a[href*="/post/"]')].find(a=>{const r=a.getBoundingClientRect();return r.top>100&&r.top<800});a.click()})()`
    );
    const opened = await p.until(
      `location.pathname.includes('/post/')&&document.querySelector('.page-post')`
    );
    await sleep(800);
    await p.ev('history.back()');
    await p.until(`${title}?.startsWith('Search')`);
    await sleep(1000);
    const y2 = await p.ev('scrollY');
    ok('back: returns to the same place', opened && Math.abs(y - y2) < 400, `${y} -> ${y2}`);
    return p;
  },
  async feeds() {
    const p = await page('/?sort=replies');
    await p.until(loaded);
    ok(
      'feeds: replies sort',
      await p.ev(`document.querySelector('.select-bar-dp-target')?.textContent==='New replies'`)
    );
    for (let i = 0; i < 10; i++) {
      await p.ev('scrollBy(0,900)');
      await sleep(250);
    }
    ok(
      'feeds: next page loads',
      p.reqs.some((u) => u.includes('/articles/records') && u.includes('page=2'))
    );
    await p.ev(
      `document.querySelector('.sidebar-left a[href="/books"], a[href="/books"]').click()`
    );
    ok('feeds: switching to a group', await p.until(`${title}==='books'&&(${loaded})`));
    await p.ev(`document.querySelector('a[href="/groups"]').click()`);
    await p.until(
      `location.pathname==='/groups'&&document.querySelector('.comms-list-item, .page-comms-header')`
    );
    ok(
      'feeds: no box on the groups page',
      await p.ev(`location.pathname==='/groups'&&!document.querySelector('.navbar .input-search')`)
    );
    return p;
  },
  async full() {
    const j = async (u) => (await fetch(B + u)).json(),
      A = '/api/collections/articles/records';
    const root = '7y9gj3033x5v7gh';
    const p = await page('/autos/post/' + root);
    const btn = `document.querySelector('.post-card-text .message-show-full')`;
    ok('full: button on cut thread', await p.until(btn));
    const len = `document.querySelector('.post-card-text').innerText.length`;
    const a = await p.ev(len);
    await p.ev(btn + '?.click()');
    ok(
      'full: thread text loads',
      await p.until(`!${btn}&&${len}>${a}`),
      `${a} -> ${await p.ev(len)}`
    );
    const r = await j(A + '/048tt53y697qi7b?fields=id,thread');
    const q = await page('/autos/post/' + r.thread);
    const c = `document.querySelector('.post-comment .message-show-full')`;
    ok('full: button on cut reply', await q.until(c));
    const n = await q.ev(`document.querySelectorAll('.message-show-full').length`);
    await q.ev(c + '?.click()');
    ok(
      'full: reply loads',
      await q.until(`document.querySelectorAll('.message-show-full').length===${n - 1}`),
      `buttons ${n}`
    );
    return p;
  },
  async raw() {
    const t = '2h3n4vaw4ay06w5';
    const d = await (
      await fetch(
        B +
          `/api/collections/articles/records?perPage=1&sort=date&filter=${encodeURIComponent(`thread="${t}"&&isTruncated=true`)}`
      )
    ).json();
    const a = d.items[0];
    const want = (
      await (await fetch(B + `/api/files/articles/${a.id}/${a.fullTextFile}`)).text()
    ).replace(/\r/g, '').length;
    const p = await page(`/autos/post/${t}`);
    await p.until(`document.querySelectorAll('.post-comment').length>20`, 20000);
    ok(
      'raw: no extra buttons for shortened quotes',
      await p.ev(`document.querySelectorAll('.message-show-full').length===0`)
    );
    const n = await p.ev(`document.querySelectorAll('.post-comment').length`);
    let best = false;
    p.reqs.length = 0;
    await p.ev(
      `(()=>{window.__b=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Show raw message');})()`
    );
    const total = await p.ev('window.__b.length');
    for (let i = 0; i < total && !best; i++) {
      await p.ev(`window.__b[${i}].click()`);
      await sleep(120);
      if (p.reqs.some((u) => u.includes('/api/files/') && u.includes('article'))) {
        best = true;
        const f = p.reqs.find((u) => u.includes('/api/files/') && u.includes('article'));
        const w = (await (await fetch(f)).text()).replace(/\r/g, '').length;
        await p.until(
          `[...document.querySelectorAll('.modal-card pre')].some(x=>x.textContent.replace(/\\r/g,'').length===${w})`,
          5000
        );
        ok(
          'raw: shows the complete original',
          await p.ev(
            `[...document.querySelectorAll('.modal-card pre')].some(x=>x.textContent.replace(/\\r/g,'').length===${w})`
          ),
          `${w} characters`
        );
      } else
        await p.ev(
          `[...document.querySelectorAll('.modal-card .button-close, .modal-card-head button')].forEach(b=>b.click())`
        );
    }
    if (!best)
      ok(
        'raw: shows the complete original',
        false,
        `no file request, ${n} replies ${total} buttons`
      );
    return p;
  },
  async missing() {
    const nf = `document.querySelector('.page-notfound')`;
    const p = await page('/autos/post/aaaaaaaaaaaaaaa');
    ok('missing: thread', await p.until(nf));
    const q = await page('/autos/post/a%22b');
    ok('missing: odd id', await q.until(nf));
    const g = await page('/nosuchgroup');
    ok('missing: group', await g.until(nf));
    ok(
      'missing: no errors',
      !q.errs.concat(g.errs).some((e) => !e.includes('ServiceWorker')),
      q.errs
        .concat(g.errs)
        .filter((e) => !e.includes('ServiceWorker'))
        .join('|')
    );
    return p;
  },
  async place() {
    const p = await page('/');
    await p.until(loaded);
    for (let i = 0; i < 12; i++) {
      await p.ev('scrollBy(0,500)');
      await sleep(200);
    }
    const y = await p.ev('scrollY');
    const lists = () =>
      p.reqs.filter(
        (u) =>
          u.includes('/articles/records') &&
          /[?&]page=1(&|$)/.test(u) &&
          u.includes('filter=isRoot')
      ).length;
    const n = lists();
    await p.ev(
      `(()=>{const a=[...document.querySelectorAll('.feed a.post-card-title-main')].find(a=>{const r=a.getBoundingClientRect();return r.top>60&&r.top<950});a.click()})()`
    );
    await p.until(`location.pathname.includes('/post/')&&document.querySelector('.page-post')`);
    await sleep(700);
    await p.ev('history.back()');
    await p.until(`${title}==='Home'`);
    await sleep(1000);
    const y2 = await p.ev('scrollY');
    ok('place: back keeps the place', y > 1500 && Math.abs(y - y2) < 400, `${y} -> ${y2}`);
    ok('place: back does not reload', lists() === n);
    await p.ev(`document.querySelector('.sidebar-left a[href="/"]').click()`);
    await sleep(1200);
    ok('place: Home loads new posts', lists() === n + 1, `${lists() - n}`);
    ok('place: Home goes to the top', (await p.ev('scrollY')) < 50, await p.ev('scrollY'));
    // While it's still loading, the logo doesn't have to load anything.
    await p.until(loaded);
    await p.ev('scrollBy(0,900)');
    await sleep(300);
    const m = lists();
    await p.ev(`document.querySelector('.navbar-logo').click()`);
    for (let i = 0; i < 50 && lists() === m; i++) await sleep(100);
    ok('place: logo loads new posts', lists() > m, `${lists() - m}`);
    const k = lists();
    await p.ev(`document.querySelector('.sidebar-left a[href="/autos"]').click()`);
    await p.until(`${title}==='autos'&&(${loaded})`);
    const g1 = p.reqs.filter((u) => u.includes('groups.id')).length;
    await p.ev(`document.querySelector('.sidebar-left a[href="/autos"]').click()`);
    await sleep(1200);
    ok(
      'place: tapping the open group reloads it',
      p.reqs.filter((u) => u.includes('groups.id')).length === g1 + 1
    );
    const k1 = lists();
    await p.ev('history.back()');
    await p.until(`${title}==='Home'&&(${loaded})`);
    await sleep(500);
    ok('place: back from a group does not reload', lists() === k1 && true, `${k} ${k1} ${lists()}`);
    return p;
  },
  async phone() {
    const p = await page('/autos', 390);
    await p.until(loaded);
    const box = `document.querySelector('.sidebar.is-mobile .input-search input')`;
    await p.ev(`document.querySelector('.navbar .button-hamburger, .hamburger-m button').click()`);
    const vis = await p.until(
      `${box}&&${box}.getBoundingClientRect().width>100&&${box}.getBoundingClientRect().left>=0`
    );
    await sleep(300);
    await p.shot('phone');
    ok('phone: box in the menu', vis);
    ok('phone: searches the group', await p.ev(`${box}.placeholder==='Search in autos'`));
    await p.typeIn('.sidebar.is-mobile .input-search input', 'benzinas');
    ok(
      'phone: results open',
      await p.until(
        `location.pathname+location.search==='/autos?q=benzinas'&&${title}==='Search for "benzinas" in autos'`
      )
    );
    ok(
      'phone: menu closes',
      await p.until(`!document.querySelector('.sidebar.is-mobile.is-open')`)
    );
    await p.until(loaded);
    await sleep(600);
    await p.shot('phone2');
    const q = await page('/autos/post/7y9gj3033x5v7gh', 390);
    await q.until(`document.querySelector('.page-post')`);
    await q.ev(`document.querySelector('.navbar .button-hamburger, .hamburger-m button').click()`);
    await sleep(400);
    await q.typeIn('.sidebar.is-mobile .input-search input', 'benzinas');
    ok(
      'phone: search from a thread',
      await q.until(
        `location.pathname+location.search==='/?q=benzinas'&&${title}==='Search for "benzinas"'`
      ),
      await q.ev('location.href')
    );
    return p;
  },
  async video() {
    const p = await page('/autos/post/dl9igdlq24vrjs1');
    await p.until(`document.querySelector('.attachment video')`);
    await p.until(`navigator.serviceWorker.controller`);
    await p.ev('location.reload()');
    await sleep(500);
    ok(
      'video: service worker is active',
      await p.until(
        `navigator.serviceWorker.controller&&document.querySelector('.attachment video')`
      )
    );
    const v = `document.querySelector('.attachment video')`;
    ok(
      'video: loads',
      await p.until(`${v}.readyState>=1&&${v}.videoWidth>0`),
      await p.ev(`${v}.duration+' s'`)
    );
    const r = await p.ev(
      `(async()=>{const v=${v};v.muted=true;await v.play();await new Promise(r=>setTimeout(r,500));const a=v.currentTime;const t=v.duration*0.8;const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=t;await Promise.race([done,new Promise(r=>setTimeout(r,8000))]);const o=[a>0.05,Math.abs(v.currentTime-t)<1.5];v.pause();return o})()`
    );
    ok('video: plays', r[0]);
    ok('video: seeks', r[1]);
    ok(
      'video: not in the gallery',
      await p.ev(`![...document.querySelectorAll('img')].some(i=>/\\.mp4/i.test(i.src))`)
    );
    await p.ev(`${v}.scrollIntoView({block:'center'})`);
    await sleep(400);
    await p.shot('video');
    return p;
  },
  async audio() {
    for (const [n, t] of [
      ['mp3', 'nhx301421mv570j'],
      ['m4a', '76663yp60344j87'],
      ['flac', '419ca05133sjm98'],
    ]) {
      const p = await page('/autos/post/' + t);
      const a = `document.querySelector('.attachment audio')`;
      await p.until(a);
      ok(
        `audio: ${n} loads`,
        await p.until(`${a}.readyState>=1&&${a}.duration>0`),
        await p.ev(`${a}?.duration`)
      );
    }
    return page('/groups');
  },
  async files() {
    const p = await page('/autos/post/xd260ismqu7zgc4');
    const l = `document.querySelector('.attachment.is-pdf a[target=_blank]')`;
    ok('files: pdf link', await p.until(l), await p.ev(`${l}?.textContent`));
    ok(
      'files: pdf opens in a tab',
      await p.ev(
        `(async()=>{const r=await fetch(${l}.href);return r.headers.get('content-type')==='application/pdf'&&!r.headers.get('content-disposition').startsWith('attachment')})()`
      )
    );
    ok(
      'files: pdf download',
      await p.ev(
        `(async()=>{const r=await fetch(document.querySelector('.attachment-download').href);return r.headers.get('content-disposition').startsWith('attachment')})()`
      )
    );
    await p.shot('pdf');
    const q = await page('/autos/post/lz4wi7jq75q9m3s');
    ok(
      'files: exe is a download',
      await q.until(`document.querySelector('.attachment.is-file .attachment-download')`),
      await q.ev(`document.querySelector('.attachment-name')?.textContent`)
    );
    ok('files: no broken picture', await q.ev(`!document.querySelector('.post-image-gallery')`));
    const s = await page('/autos/post/sptt1uqahmphjmh');
    await s.until(`document.querySelector('.post-comment')`);
    await sleep(500);
    ok('files: signatures hidden', await s.ev(`!document.body.innerHTML.includes('signature_')`));
    return p;
  },
  async card() {
    const j = async (u) => (await fetch(B + u)).json();
    const d = await j(
      '/api/collections/articles/records?perPage=1&sort=-date&fields=id,subject,groups&filter=' +
        encodeURIComponent(`isRoot=true&&files~".mp4"`)
    );
    const id = d.items[0].id;
    const q = d.items[0].subject.replace(/[^\p{L}\p{N} ]/gu, ' ').trim();
    const p = await page('/?q=' + encodeURIComponent(q));
    const c = `[...document.querySelectorAll('.post-card')].find(x=>x.querySelector('a[href*="${id}"]'))`;
    ok('card: video in the feed', await p.until(`${c}?.querySelector('video')`), q);
    const h0 = await p.ev(`${c}.querySelector('video').offsetHeight`);
    await p.until(`${c}.querySelector('video').readyState>=1`);
    ok(
      'card: height is fixed',
      h0 === 520 && (await p.ev(`${c}.querySelector('video').offsetHeight`)) === 520,
      h0
    );
    await p.ev(`${c}.querySelector('.attachments').scrollIntoView({block:'center'})`);
    await sleep(500);
    await p.shot('card');
    await p.ev(`${c}.querySelector('.attachment-name').click()`);
    await sleep(400);
    ok('card: clicking it stays in the feed', await p.ev(`location.pathname==='/'`));
    await p.ev(`${c}.querySelector('.post-card-heading').click()`);
    ok('card: the card still opens', await p.until(`location.pathname.includes('/post/')`));
    return p;
  },
  async layout() {
    const p = await page('/');
    await p.until(loaded);
    const card = `document.querySelector('.feed .post-card.is-compact')`;
    const pick = async (name) => {
      await p.ev(
        `document.querySelector('.select-bar .right').lastElementChild.querySelector('button').click()`
      );
      await p.until(
        `[...document.querySelectorAll('.dropdown-item')].some(x=>x.textContent==='${name}')`
      );
      await p.ev(
        `[...document.querySelectorAll('.dropdown-item')].find(x=>x.textContent==='${name}').click()`
      );
    };
    ok('layout: cards by default', await p.ev(`!${card}`));
    await pick('Compact');
    ok('layout: compact', await p.until(card));
    await p.shot('compact');
    await pick('Card');
    ok('layout: back to cards', await p.until(`!${card}`));
    await p.ev(`localStorage.setItem('theme','dark')`);
    await p.ev('location.reload()');
    await sleep(500);
    await p.until(loaded);
    ok(
      'layout: dark theme',
      await p.ev(`document.documentElement.classList.contains('theme-dark')`)
    );
    return p;
  },
  async read() {
    const p = await page('/?q=benzinas');
    await p.until(loaded);
    const card = (id) => `document.querySelector('.feed a[href$="/${id}"]').closest('.post-card')`;
    const id = await p.ev(
      `[...document.querySelectorAll('.feed .post-card')].find((c)=>/\\b([5-9]|\\d\\d+) replies/.test(c.querySelector('.post-card-bottom').textContent)).querySelector('.post-card-title-main').getAttribute('href').split('/').pop()`
    );
    ok(
      'read: nothing is marked at first',
      !(await p.ev(`document.querySelector('.feed .is-read, .feed .post-card-new')`))
    );
    const open = async () => {
      await p.ev(`${card(id)}.querySelector('.post-card-title-main').click()`);
      await p.until(`document.querySelector('.page-post .post-comment')`);
      await p.until(`localStorage.getItem('readThreads')?.includes('${id}')`);
      await sleep(800);
    };
    const back = async () => {
      await p.ev('history.back()');
      await p.until(loaded);
      await p.until(`document.querySelector('.feed a[href$="/${id}"]')`);
      await sleep(300);
    };
    await open();
    ok(
      'read: no new replies on the first visit',
      !(await p.ev(`document.querySelector('.is-new, .new-replies-button')`))
    );
    await back();
    ok('read: an opened thread is dimmed', await p.ev(`${card(id)}.classList.contains('is-read')`));

    // As if the last 3 replies weren't there on the previous visit.
    const newest = await p.ev(
      `fetch('/api/collections/articles/records?perPage=4&sort=-created&fields=created&filter='+encodeURIComponent('thread="${id}"')).then((r)=>r.json()).then((r)=>r.items[3].created)`
    );
    await p.ev(
      `(()=>{const t=JSON.parse(localStorage.getItem('readThreads'));t['${id}'].replies-=3;t['${id}'].newest='${newest}';localStorage.setItem('readThreads',JSON.stringify(t));location.reload()})()`
    );
    await sleep(500);
    await p.until(`document.querySelector('.feed a[href$="/${id}"]')`);
    ok(
      'read: the number of new replies',
      await p.until(`${card(id)}.querySelector('.post-card-new')?.textContent==='3 new'`)
    );
    ok(
      'read: not dimmed with new replies',
      await p.ev(`!${card(id)}.classList.contains('is-read')`)
    );
    await p.shot('read-feed');
    await open();
    ok(
      'read: new replies are highlighted',
      await p.until(`document.querySelectorAll('.post-comment-text.is-new').length===3`)
    );
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await p.ev(`document.querySelector('.new-replies-button').click()`);
      await sleep(200);
      seen.push(
        await p.ev(
          `[...document.querySelectorAll('.post-comment-text.is-new')].map((e)=>Math.round(e.closest('.post-comment').getBoundingClientRect().top)).join()`
        )
      );
      if (i === 0) await p.shot('read-thread');
    }
    const tops = seen.map((s) => s.split(',').map(Number));
    ok(
      'read: the button goes to each new reply',
      tops.slice(0, 3).every((t, i) => t[i] > 0 && t[i] < 1000),
      seen.join(' | ')
    );
    ok('read: and then to the first one', seen[3] === seen[0], seen[3]);
    await back();
    ok(
      'read: dimmed again after reading',
      await p.until(`${card(id)}.classList.contains('is-read')`)
    );
    return p;
  },
  async jump() {
    const id = '2h3n4vaw4ay06w5';
    const p = await page('/groups');
    await p.until(`document.querySelector('.page-content')`);
    // As if the last 12 replies weren't there on the previous visit.
    await p.ev(
      `fetch('/api/collections/articles/records?perPage=13&sort=-created&fields=created&filter='+encodeURIComponent('thread="${id}"')).then((r)=>r.json()).then((r)=>{localStorage.setItem('readThreads',JSON.stringify({'${id}':{replies:259,newest:r.items[12].created}}));location.href='/autos/post/${id}'})`
    );
    await p.until(`document.querySelector('.new-replies-button')`, 20000);
    const count = Number.parseInt(
      await p.ev(`document.querySelector('.new-replies-button').textContent`)
    );
    const ids = [];
    for (let i = 0; i <= count; i++) {
      await p.ev(`document.querySelector('.new-replies-button').click()`);
      await sleep(i === 0 ? 3000 : 250);
      ids.push(
        await p.ev(
          `[...document.querySelectorAll('.post-comment-text.is-new')].map((e)=>e.closest('.post-comment')).find((e)=>Math.abs(e.getBoundingClientRect().top-100)<3)?.id ?? 'none at '+scrollY`
        )
      );
    }
    await p.shot('jump');
    ok(
      'jump: goes to each new reply',
      count === 12 && new Set(ids.slice(0, count)).size === count && !ids.join().includes('none'),
      `${count}: ${ids.join()}`
    );
    ok('jump: starts again after the last one', ids[count] === ids[0]);
    ok(
      'jump: the button can be clicked',
      await p.ev(
        `(()=>{const b=document.querySelector('.new-replies-button');const r=b.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b})()`
      )
    );

    await p.ev(
      `(()=>{const t=JSON.parse(localStorage.getItem('readThreads'));t['${id}'].newest='2026-12-01';localStorage.setItem('readThreads',JSON.stringify(t))})()`
    );
    const q = await page('/autos/post/' + id, 390);
    await q.until(`document.querySelector('.new-replies-button')`, 20000);
    await q.ev(`document.querySelector('.new-replies-button').click()`);
    await sleep(3500);
    await q.shot('jump-phone');
    ok(
      'jump: phone',
      await q.ev(
        `document.documentElement.scrollWidth<=390&&!!document.querySelector('.post-comment-text.is-new')`
      )
    );
    return p;
  },
  async theme() {
    const p = await page('/');
    await p.until(loaded);
    const isDark = `document.documentElement.classList.contains('theme-dark')`;
    const color = 'getComputedStyle(document.body).backgroundColor';
    const toggle = `document.querySelector('.theme-button').click()`;
    const light = await p.ev(color);
    ok('theme: light like the system', !(await p.ev(isDark)));
    await p.ev(toggle);
    ok('theme: switches to dark', (await p.until(isDark)) && (await p.ev(color)) !== light);
    await p.shot('theme-dark');
    await p.ev('location.reload()');
    await sleep(500);
    await p.until(loaded);
    ok('theme: is remembered', await p.ev(isDark));
    await p.ev(toggle);
    ok('theme: switches back', (await p.until(`!${isDark}`)) && (await p.ev(color)) === light);
    ok('theme: follows the system again', await p.ev(`localStorage.getItem('theme')===null`));
    const q = await page('/autos/post/2h3n4vaw4ay06w5', 390);
    await q.until(`document.querySelector('.page-post')`);
    ok(
      'theme: phone',
      await q.ev(
        `(()=>{const b=document.querySelector('.theme-button');const r=b.getBoundingClientRect();return r.right<=390&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()`
      )
    );
    await q.shot('theme-phone');
    return p;
  },
  async previews() {
    // A thread that is one of the first results when searching for its subject.
    const find = async (extension) => {
      const filter = encodeURIComponent(`isRoot=true&&files~".${extension}"&&files:length=1`);
      const res = await fetch(
        `${B}/api/collections/articles/records?perPage=20&sort=-date&fields=id,subject,files&filter=${filter}`
      );
      for (const { id, subject, files } of (await res.json()).items) {
        const q = encodeURIComponent(subject.replace(/[^\p{L}\p{N} ]/gu, ' ').trim());
        const { hits } = await (await fetch(`${B}/search?q=${q}&limit=3`)).json();
        if (hits.some((hit) => hit.id === id)) return { id, q, files };
      }
      throw new Error(`No thread with a ${extension}`);
    };
    for (const [extension, hasPreview] of [
      ['jpg', true],
      ['png', true],
      ['gif', false],
    ]) {
      const { id, q, files } = await find(extension);
      const p = await page('/?q=' + q);
      const image = `[...document.querySelectorAll('.post-image-gallery img')].find((i)=>i.src.includes('${files[0]}'))`;
      const isLoaded = await p.until(`${image}?.naturalWidth>0`);
      const src = await p.ev(`${image}?.src`);
      ok(
        `previews: ${extension} in the feed`,
        isLoaded && src.includes('?thumb=800x800f') === hasPreview,
        src
      );
      await p.ev(`document.querySelector('.feed a[href$="/${id}"]').click()`);
      await p.until(`document.querySelector('.page-post')&&${image}?.naturalWidth>0`);
      ok(
        `previews: ${extension} is the original in the thread`,
        !(await p.ev(`${image}.src`)).includes('thumb')
      );
      ok(`previews: ${extension} without errors`, p.errs.length === 0, p.errs.join());
      await p.close();
    }
    return page('/');
  },
  async reload() {
    const p = await page('/');
    await p.until(loaded);
    const first = `document.querySelector('.feed a.post-card-title-main')?.getAttribute('href')`;
    const before = await p.ev(first);
    await p.ev(`(() => {
      const original = window.fetch;
      window.fetch = async (...args) => {
        if (/[?&]page=2(&|$)/.test(String(args[0]?.url ?? args[0]))) {
          window.slow = true;
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        return original(...args);
      };
    })()`);
    for (let i = 0; i < 30 && !(await p.ev('window.slow')); i++) {
      await p.ev('scrollBy(0,900)');
      await sleep(100);
    }
    const slow = await p.ev('window.slow');
    await p.ev(`document.querySelector('.navbar-logo').click()`);
    await sleep(3500);
    ok(
      'reload: starts over while the next page is loading',
      slow && (await p.ev(first)) === before
    );
    return p;
  },
  async name() {
    const p = await page('/');
    const [manifest, html] = await p.ev(
      `Promise.all(['/manifest.json', '/index.html'].map((u) => fetch(u).then((r) => r.text())))`
    );
    ok('name: app is called OmniNews', JSON.parse(manifest).short_name === 'OmniNews');
    ok(
      'name: nothing called Discuit',
      !/discuit/i.test(html + manifest.replace('discuit_pwa_v1', ''))
    );
    return p;
  },
  async removed() {
    const used = [];
    for (const path of [
      '/login',
      '/new',
      '/admin',
      '/settings',
      '/notifications',
      '/autos/modtools',
      '/@user',
      '/@user/lists',
      '/about',
      '/guidelines',
      '/moderator-guidelines',
      '/terms',
      '/privacy-policy',
      '/markdown_guide',
    ]) {
      const q = await page(path);
      ok(`removed: ${path}`, await q.until(`document.querySelector('.page-notfound')`));
      used.push(...q.reqs);
      await q.close();
    }
    const p = await page('/autos/post/2h3n4vaw4ay06w5');
    await p.until(`document.querySelectorAll('.post-comment').length > 20`, 20000);
    await sleep(500);
    used.push(...p.reqs);
    const old = used.filter(
      (u) => u.startsWith(B + '/api/') && !/^\/api\/(collections|files)\//.test(new URL(u).pathname)
    );
    ok('removed: no calls to the old API', old.length === 0, old.join(' '));
    return p;
  },
  async thread() {
    const p = await page('/autos/post/2h3n4vaw4ay06w5');
    const n = `document.querySelectorAll('.post-comment').length`;
    await p.until(`document.querySelector('.post .post-card-card')`);
    const width = await p.ev(`document.querySelector('.post .post-card-card').offsetWidth`);
    ok('thread: has the right width', Math.abs(width - 860) < 30, width);
    await p.until(`${n}>20`, 20000);
    await sleep(1500);
    const pageWidth = await p.ev('document.documentElement.scrollWidth');
    ok('thread: deep replies fit the page', pageWidth <= 1200, pageWidth);
    const a = await p.ev(n);
    await p.ev(
      `document.querySelector('.post-comment .post-comment-body-head .post-comment-collapse-minus').click()`
    );
    ok(
      'thread: replies fold',
      await p.until(`document.querySelector('.post-comment.is-collapsed')&&${n}<=${a}`)
    );
    await p.ev(`document.querySelector('.post-comment.is-collapsed').click()`);
    ok(
      'thread: replies unfold',
      await p.until(`!document.querySelector('.post-comment.is-collapsed')&&${n}===${a}`),
      a
    );
    const id = await p.ev(`[...document.querySelectorAll('.post-comment')].at(-1).id`);
    const q = await page('/autos/post/2h3n4vaw4ay06w5/' + id);
    ok(
      'thread: link to a reply',
      await q.until(
        `document.getElementById('${id}')?.querySelector('.post-comment-text.is-focused')&&scrollY>500`,
        20000
      )
    );
    return p;
  },
};
const run = T[scenario];
if (!run) {
  console.log(Object.keys(T).join('\n'));
  process.exit(scenario ? 1 : 0);
}
try {
  const p = await run();
  const ignored = /ServiceWorker|SecurityError/; // Not allowed in some environments.
  const errors = [...new Set(p.errs)].filter((e) => !ignored.test(e));
  ok(`${scenario}: no console errors`, errors.length === 0, errors.join(' | '));
} catch (error) {
  ok(scenario, false, error.message);
}
console.log(out.join('\n'));
process.exit(out.some((line) => line.startsWith('FAIL')) ? 1 : 0);

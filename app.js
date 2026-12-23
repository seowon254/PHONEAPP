{
const $ = i => document.getElementById(i), 연습 = !설정.clientId;
let 암호 = '', 꾸러미 = null, 도는중 = null, 쓰는중 = false;
// ── 폰 안 저장 (IndexedDB). 꾸러미는 잠긴 그대로, 보낼 것도 잠가서 넣는다.
const db = new Promise((ok, no) => { const r = indexedDB.open('폰앱시험', 1); r.onupgradeneeded = () => r.result.createObjectStore('칸'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const 넣기 = async (k, v) => { const t = (await db).transaction('칸', 'readwrite'); t.objectStore('칸').put(v, k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };
const 꺼내기 = async k => new Promise(async (ok, no) => { const r = (await db).transaction('칸').objectStore('칸').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const 보낼것 = async () => { const s = await 꺼내기('보낼것'); return s ? 핵심.풀기(s, 암호) : []; };
const 보낼것저장 = async a => 넣기('보낼것', await 핵심.잠그기(a, 암호));
const 말 = t => { $('상태').textContent = t; };
let 줄서기 = Promise.resolve();                       // 저장과 보내기가 서로 덮어쓰지 않게 한 줄로
const 차례 = f => (줄서기 = 줄서기.then(f, f));

// ── 마이크로소프트 로그인 (PKCE, 비밀 키 없음)
const b64u = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const 여기 = () => new URL('./', location.href).href;
async function 로그인() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(48))), state = b64u(crypto.getRandomValues(new Uint8Array(16)));
  await 넣기('로그인중', { v, state });
  const c = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  location.href = 설정.로그인 + '/authorize?' + new URLSearchParams({ client_id: 설정.clientId, response_type: 'code', redirect_uri: 여기(), scope: 설정.권한, state, code_challenge: c, code_challenge_method: 'S256' });
}
async function 표받기(더) {
  const r = await fetch(설정.로그인 + '/token', { method: 'POST', body: new URLSearchParams({ client_id: 설정.clientId, scope: 설정.권한, ...더 }) });
  const j = await r.json(); if (!r.ok) { await 넣기('표', null); throw new Error('로그인필요'); }
  await 넣기('표', { a: j.access_token, r: j.refresh_token, 끝: Date.now() + (j.expires_in - 120) * 1000 }); return j.access_token;
}
async function 돌아옴() {
  const q = new URLSearchParams(location.search); if (!q.has('code') && !q.has('error')) return;
  const s = await 꺼내기('로그인중'); history.replaceState(null, '', 여기()); await 넣기('로그인중', null);
  if (q.has('code') && s && s.state === q.get('state')) await 표받기({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: 여기(), code_verifier: s.v });
}
async function 표() { const t = await 꺼내기('표'); if (!t) throw new Error('로그인필요'); return t.끝 > Date.now() ? t.a : 표받기({ grant_type: 'refresh_token', refresh_token: t.r }); }
async function 그래프(길, o = {}) {
  const r = await fetch(설정.그래프 + 길, { cache: 'no-store', ...o, headers: { ...o.headers, Authorization: 'Bearer ' + await 표() } });
  if (r.status === 401) { await 넣기('표', null); throw new Error('로그인필요'); }
  return r;
}

// ── 주고받기: 보내기 먼저, 그다음 받기
const 주고받기 = () => 도는중 ||= 차례(async () => {
  if (연습) return 말('연습 모드 · 인터넷 저장소 없음');
  if (!navigator.onLine) return 말('인터넷 없음 · 마지막 꾸러미로 보는 중');
  말('주고받는 중');
  try {
    let a = await 보낼것(); const 새 = a.filter(e => !e.보냄);
    if (새.length) {
      const 이름 = 새[0].파일 || 핵심.파일이름(); 새.forEach(e => e.파일 ||= 이름); await 보낼것저장(a);   // 이름을 먼저 정해 두면 끊겨도 같은 파일로 다시 보냄
      for (const n of new Set(새.map(e => e.파일))) {
        const 묶음 = 새.filter(e => e.파일 === n);
        const r = await 그래프(`:/${encodeURIComponent('보낸함')}/${encodeURIComponent(n)}:/content`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: await 핵심.잠그기({ 고침들: 묶음.map(({ 보냄, 파일, ...e }) => e) }, 암호) });
        if (!r.ok) throw new Error('보내기 ' + r.status); 묶음.forEach(e => e.보냄 = Date.now()); await 보낼것저장(a);
      }
    }
    const r = await 그래프(`:/${encodeURIComponent('꾸러미.json')}:/content`);
    if (r.status === 404) return 말('보냄 · 노트북 꾸러미가 아직 없음');
    if (!r.ok) throw new Error('받기 ' + r.status);
    const 글 = await r.text(), p = await 핵심.풀기(글, 암호);
    if (!꾸러미 || p.번호 >= 꾸러미.번호) { await 넣기('꾸러미', 글); 꾸러미 = p; const 끝 = new Set(p.처리한것); await 보낼것저장(a.filter(e => !끝.has(e.고침id))); }
    await 그리기(); 말('주고받음 · ' + new Date().toLocaleTimeString('ko-KR'));
  } catch (e) {
    if (e.message === '로그인필요') { $('로그인').hidden = false; 말('OneDrive 로그인이 필요함 · 고친 것은 폰에 있음'); }
    else 말('못 주고받음 · 고친 것은 폰에 있음 (' + e.message + ')');
  }
}).finally(async () => { 도는중 = null; await 그리기(); });

// ── 화면
async function 고치기(종류, x, 칸, 값) { if (종류 === '학생') 쓰는중 = false; await 차례(async () => { const a = await 보낼것(); a.push(핵심.고침(종류, x.id, 칸, 값, x.고친시각)); await 보낼것저장(a); }); await 그리기(); 주고받기(); }
const 줄 = (제목, 작은, 단추, f) => { const li = document.createElement('li'), d = document.createElement('div'), s = document.createElement('small'), b = document.createElement('button'); d.append(제목); s.textContent = 작은; d.append(s); li.append(d); if (단추) { b.textContent = 단추; b.onclick = f; li.append(b); } return li; };
async function 그리기() {
  if (!꾸러미) return; const a = await 보낼것(), p = 핵심.겹쳐보기(꾸러미, a), 표시 = x => x.대기 ? ' · 노트북 반영 기다림' : '';
  $('할일').replaceChildren(...p.할일.map(x => { const l = 줄(x.글, (x.끝 ? '끝' : '남음') + 표시(x), x.끝 ? '되돌리기' : '끝', () => 고치기('할일', x, '끝', !x.끝)); if (x.끝) l.firstChild.classList.add('끝'); return l; }));
  if (쓰는중) return;                                // 메모를 쓰는 동안엔 뒤에서 다시 그려 지우지 않는다
  $('학생').replaceChildren(...p.학생.map(x => 줄(x.이름, `최근 ${x.점수}점 · ${x.약한유형} · 메모: ${x.메모 || '없음'}${표시(x)}`, '메모', () => 메모(x))));
}
function 메모(x) { if (쓰는중) return; 쓰는중 = true; const li = [...$('학생').children].find(l => l.textContent.startsWith(x.이름)), i = document.createElement('input'), b = document.createElement('button'); i.value = x.메모 || ''; i.setAttribute('aria-label', x.이름 + ' 메모'); b.textContent = '저장'; b.onclick = () => 고치기('학생', x, '메모', i.value); li.replaceChildren(i, b); i.focus(); }
const 견본 = { 번호: 0, 처리한것: [], 할일: [{ id: 't1', 글: '학생 A 상담 전화', 끝: false, 고친시각: 1 }, { id: 't2', 글: '연습반 숙제 확인', 끝: false, 고친시각: 1 }], 학생: [{ id: 's1', 이름: '학생 A', 점수: 80, 약한유형: '지수', 메모: '', 고친시각: 1 }] };
$('열기').onclick = async () => {
  암호 = $('암호').value; if (암호.length < 4) return 말('암호는 4자 이상'); const 글 = await 꺼내기('꾸러미'); $('열기').disabled = true;
  try { if (글) 꾸러미 = await 핵심.풀기(글, 암호); else { await 보낼것(); if (연습) { 꾸러미 = 견본; await 넣기('꾸러미', await 핵심.잠그기(견본, 암호)); } } } catch { 말('암호가 맞지 않음'); return; } finally { $('열기').disabled = false; }
  $('암호').value = ''; $('잠금').hidden = true; $('본문').hidden = false; await 그리기(); 주고받기();
};
$('암호').onkeydown = e => { if (e.key === 'Enter') $('열기').click(); };
$('동기화').onclick = 주고받기; $('로그인').onclick = 로그인;
addEventListener('online', () => 암호 && 주고받기()); addEventListener('visibilitychange', () => !document.hidden && 암호 && 주고받기());

// ── 아이폰 확인 칸
async function 확인() {
  const 첫 = await 꺼내기('첫날') || Date.now(), n = (await 꺼내기('연횟수') || 0) + 1; await 넣기('첫날', 첫); await 넣기('연횟수', n);
  const 서 = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const 남 = navigator.storage?.persist ? await navigator.storage.persisted() || await navigator.storage.persist() : false;
  let sw = false; try { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; sw = !!(await caches.match('index.html')); } catch {}
  const 항목 = [['홈 화면 아이콘으로 열림', 서], ['인터넷 없이 열 준비', sw], ['폰이 저장을 지우지 않기로 함', 남]];
  $('확인').replaceChildren(...항목.map(([t, v]) => 줄(t, v ? '됨' : '아직')), 줄('연 횟수 ' + n, '처음 연 날 ' + new Date(첫).toLocaleDateString('ko-KR')), 줄('지금 인터넷', navigator.onLine ? '있음' : '없음'));
}
(async () => { try { await 돌아옴(); } catch { 말('로그인이 끝나지 않음'); } $('잠금').hidden = false; if ($('상태').textContent === '여는 중') 말(연습 ? '연습 모드 · 가짜 데이터' : navigator.onLine ? '준비됨' : '인터넷 없음'); await 확인(); })();
}

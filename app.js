'use strict';
{
const app = document.getElementById('app'), 파일칸 = document.getElementById('파일'), 시험중 = (() => { try { return 설정.실제 !== true && localStorage.getItem('연결시험') === '1'; } catch { return false; } })(), 연결 = !!설정.clientId && (시험중 || 설정.실제 === true); // 시험은 저장 칸이 따로(폰상담_시험) — 진짜 기록은 건드리지도 보내지도 않음
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const 판 = 43, 내칸 = 'phone-v' + 판;
let P = null, 고침 = [], 맞춤 = 0, 꼬리표 = '', 말 = '', 상태 = {}, S = { v: 'home', tab: 0, i: '', k: 0, q: '', say: '', toast: '' };

// ── 폰 안 저장
const db = new Promise((ok, no) => { const r = indexedDB.open(시험중 ? '폰상담_시험' : '폰상담', 1); r.onupgradeneeded = () => r.result.createObjectStore('칸'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const 저장 = async (k, v) => { const t = (await db).transaction('칸', 'readwrite'); t.objectStore('칸').put(v, k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };
const 꺼내기 = async k => { const r = (await db).transaction('칸').objectStore('칸').get(k); return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };

// 폰에만 있던 표시(걸었음 · 문자 보냄 · 단체로 보낸 학생 · 숨긴 반 · 담임반 칸 · 자료 보냄)는 노트북에도 한 벌. 폰을 바꾸면 거기서 되찾음. 전화번호와 단체 글은 안 보냄
const 표칸 = ['건때', '보냄', '단체', '숨긴반', '반칸', '자료보냄'];
const 표값 = (k, v) => k === '단체' ? { 반: v.반, 뺀: v.뺀, 간: v.간 } : v;
async function 표적기(k, v) { 고침 = 고침.filter(e => !(e.종류 === '폰표시' && e.번호 === k && !e.보냄 && !e.파일)); 고침.push({ 고침id: crypto.randomUUID(), 종류: '폰표시', id: '', 번호: k, 값: JSON.parse(JSON.stringify(표값(k, v))), 시각: Date.now() }); await 저장('고침', 고침); }
async function 넣기(k, v) { await 저장(k, v); if (v && 표칸.includes(k)) await 표적기(k, v); }
async function 표시맞추기() {
  if (!P?.폰표시) return; let 찾 = false;
  for (const k of 표칸) { const 내 = await 꺼내기(k), 놋 = P.폰표시[k]; if (!내 && 놋) { await 저장(k, k === '단체' ? { 글: '', ...놋 } : 놋); 찾 = true; } else if (내 && !놋 && !고침.some(e => e.종류 === '폰표시' && e.번호 === k)) await 표적기(k, 내); }
  if (찾) await 표시읽기();
}
async function 표시읽기() { 건 = await 꺼내기('건때') || {}; 보낸 = await 꺼내기('보냄') || {}; 반칸 = await 꺼내기('반칸'); 단 = await 꺼내기('단체') || { 글: '', 반: [], 뺀: [], 간: [] }; 숨긴 = await 꺼내기('숨긴반') || null; 자료보냄 = await 꺼내기('자료보냄') || {}; }

// ── Dropbox (앱 등록 뒤에만): 비밀 키 없이(PKCE), 앱 전용 폴더만. 학생 자료는 암호로 잠근 채로만 오감
const b64u = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), 여기 = () => new URL('./', location.href).href;
async function 로그인() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(48))), state = b64u(crypto.getRandomValues(new Uint8Array(16))); await 넣기('로그인중', { v, state });
  const c = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  location.href = 'https://www.dropbox.com/oauth2/authorize?' + new URLSearchParams({ client_id: 설정.clientId, response_type: 'code', token_access_type: 'offline', redirect_uri: 여기(), state, code_challenge: c, code_challenge_method: 'S256' });
}
async function 표받기(더) {
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: 설정.clientId, ...더 }) });
  if (r.status === 400 || r.status === 401) { await 넣기('표', null); throw new Error('로그인'); } if (!r.ok) throw new Error('표 ' + r.status); // 서버가 잠깐 아픈 것이면 로그인은 그대로 둠
  const j = await r.json(); await 넣기('표', { a: j.access_token, r: j.refresh_token || 더.refresh_token, 끝: Date.now() + (j.expires_in - 120) * 1000 }); return j.access_token;
}
async function 돌아옴() {
  const q = new URLSearchParams(location.search); if (!q.has('code') && !q.has('error')) return; const s = await 꺼내기('로그인중'); history.replaceState(null, '', 여기()); await 넣기('로그인중', null);
  if (q.has('code') && s && s.state === q.get('state')) await 표받기({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: 여기(), code_verifier: s.v });
}
async function 드롭(주소, 인자, 몸, 또 = true) {
  const t = await 꺼내기('표'); if (!t) throw new Error('로그인'); const a = t.끝 > Date.now() ? t.a : await 표받기({ grant_type: 'refresh_token', refresh_token: t.r });
  const 글 = JSON.stringify(인자).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt().toString(16).padStart(4, '0')), H = { Authorization: 'Bearer ' + a }; // 머리글에는 한글을 못 넣음
  const 내용 = 주소.startsWith('content'); if (내용) H['Dropbox-API-Arg'] = 글; if (몸 !== undefined || !내용) H['Content-Type'] = 내용 ? 'application/octet-stream' : 'application/json';
  const r = await fetch('https://' + 주소, { method: 'POST', cache: 'no-store', headers: H, body: 내용 ? 몸 : 글 });
  if (r.status === 401 && 또) { await 넣기('표', { ...t, 끝: 0 }); return 드롭(주소, 인자, 몸, false); } if (r.status === 401) { await 넣기('표', null); throw new Error('로그인'); } return r;
}
// 잠그기: AES-GCM. 암호는 저장하지 않고, 꺼내 볼 수 없는 열쇠만 폰에 남김
const 푼 = s => Uint8Array.from(atob(s), c => c.charCodeAt()), 묶 = u => btoa(Array.from(new Uint8Array(u), c => String.fromCharCode(c)).join(''));
async function 열쇠만들기(암호, e) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(암호.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return { salt: e.salt, n: e.n, k: await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: 푼(e.salt), iterations: e.n }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
async function 풀기(글) {
  const e = JSON.parse(글), z = await 꺼내기('열쇠'); if (e.v !== 1 || !e.ct) throw new Error('잠기지 않은 자료'); if (!z || z.salt !== e.salt || z.n !== e.n) { await 넣기('잠긴것', { salt: e.salt, n: e.n, iv: e.iv, ct: e.ct }); throw new Error('암호'); }
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: 푼(e.iv) }, z.k, 푼(e.ct))); } catch { await 넣기('잠긴것', e); throw new Error('암호'); }
}
async function 잠그기(o) { const z = await 꺼내기('열쇠'); if (!z) throw new Error('암호'); const iv = crypto.getRandomValues(new Uint8Array(12)); return JSON.stringify({ v: 1, n: z.n, salt: z.salt, iv: 묶(iv), ct: 묶(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, z.k, new TextEncoder().encode(JSON.stringify(o)))) }); }
const 암호칸 = () => '<label for="암호" style="display:block;margin:10px 0 6px;font-weight:700">자료 암호 (처음 한 번)</label><input id="암호" type="password" autocapitalize="off" autocomplete="current-password" style="width:100%;font-size:17px;padding:12px;margin-bottom:10px"><button class="go" data-a="unlock">열기</button>' + (S.암호틀림 ? '<p role="status">암호가 맞지 않아요. 다시 적어 주세요.</p>' : '');
// 연결 시험: 가짜 학생 3명, 암호도 시험용(비밀 아님). 노트북이 없어도 폰 ↔ Dropbox를 볼 수 있게 폰이 첫 자료를 만들어 올림
async function 가짜올리기() {
  const e = { salt: 묶(crypto.getRandomValues(new Uint8Array(16))), n: 310000 }, z = await 열쇠만들기('연습암호1227', e), iv = crypto.getRandomValues(new Uint8Array(12)), t = new Date(Date.now() + 9 * 36e5).toISOString();
  const o = { 종류: '폰상담', 판: 1, 만든때: t.slice(0, 19).replace('T', ' '), 시험: '가짜', 소식: [], 처리한것: [], 학생: ['김사과', '이포도', '박딸기'].map((이름, i) => ({ id: 'x' + i, 이름, 반: '연습반', 학교: '가상고', 학년: '고1', 점수: String(70 + i), 상태: '', 코드: 'got', 기한: '', 쉼: false, 끝: false, 장: ['가짜 학생입니다.'], 요점: [], 약속: [], 전함: [], 폰기록: null })) };
  const r = await 드롭('content.dropboxapi.com/2/files/upload', { path: '/폰상담.json', mode: 'add', mute: true }, JSON.stringify({ v: 1, ...e, iv: 묶(iv), ct: 묶(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, z.k, new TextEncoder().encode(JSON.stringify(o)))) })); if (!r.ok) throw new Error('보내기 ' + r.status);
}
const 연결시험줄 = () => 시험중 ? `<div class="toast 줄" role="status"><span id="시험글">연결 시험 중 · 가짜 학생${말 === '암호' ? ' · 암호는 1227' : 고침.length ? ` · 올라간 기록 ${고침.filter(e => e.보냄).length}/${고침.length}` : ''}</span><button data-a="testoff">끝내기</button></div>` : '';
let 도는중 = false, 또 = false;
async function 주고받기() {
  if (!연결 || !navigator.onLine) return; if (도는중) { 또 = true; return; } 도는중 = true; let 바뀜 = false; const 전말 = 말;
  try {
    const 새 = 고침.filter(e => !e.보냄 && (P?.숙제검사 || !새숙.includes(e.종류)) && (P?.숙제검사?.책들?.includes('개념+유형') || !String(e.번호 || '').endsWith('|개념+유형')) && (P?.수업자료 || e.종류 !== '영상') && (P?.수업자료?.목록 || e.종류 !== '재생목록') && (P?.폰표시 || e.종류 !== '폰표시'));
    if (새.length && await 꺼내기('열쇠')) { // 열쇠가 아직 없으면 먼저 받아서 암호를 묻고, 보내기는 그다음
      const 이름 = 핵심.파일이름(); 새.forEach(e => e.파일 ||= 이름); await 넣기('고침', 고침);
      for (const n of new Set(새.map(e => e.파일))) {
        const m = 새.filter(e => e.파일 === n).map(e => [e, e.고침id]), r = await 드롭('content.dropboxapi.com/2/files/upload', { path: '/보낸함/' + n, mode: 'overwrite', mute: true }, await 잠그기({ 고침들: m.map(a => a[0]) }));
        if (!r.ok) throw new Error('보내기 ' + r.status); m.forEach(([e, id]) => { if (e.고침id === id) e.보냄 = Date.now(); }); // 보내는 사이 다시 고쳤으면 다음에 또 보냄
      }
      await 넣기('고침', 고침);
    }
    const r = await 드롭('api.dropboxapi.com/2/files/get_metadata', { path: '/폰상담.json' });
    if (r.ok) { const j = await r.json(); if (j.rev !== 꼬리표 || !P) { const d = await 드롭('content.dropboxapi.com/2/files/download', { path: '/폰상담.json' }); if (!d.ok) throw new Error('받기 ' + d.status); await 받아들임(await 풀기(await d.text())); 꼬리표 = j.rev; 바뀜 = true; } }
    else if (r.status !== 409) throw new Error('받기 ' + r.status); else if (시험중 && !P) { await 가짜올리기(); 또 = true; }
    const 줄수 = 사진줄.length; await 사진올리기(); if (줄수 !== 사진줄.length) 바뀜 = true;
    말 = ''; 맞춤 = Date.now();
  } catch (e) { 말 = ['로그인', '암호'].includes(e.message) ? e.message : '못 주고받음 · 기록은 폰에 있음'; }
  finally { 도는중 = false; 살짝(바뀜 || 말 !== 전말); if (또) { 또 = false; 주고받기(); } }
}
// ── 사진 넣기(12-31): 고른 사진을 줄여서 잠근 뒤 올림 → 노트북이 카톡 사진과 같은 수신함에 넣음. 인터넷이 없거나 노트북이 옛 판이면 폰에 들고 기다림
let 사진줄 = [];
async function 줄인사진(f) {
  try { const b = await createImageBitmap(f), r = Math.min(1, 2400 / Math.min(b.width, b.height), 6000 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * r); c.height = Math.round(b.height * r); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); const o = await new Promise(k => c.toBlob(k, 'image/jpeg', .9)); if (o) return await o.arrayBuffer(); } catch { /* 못 줄이면 그대로 */ }
  const 글 = await f.arrayBuffer(), 머 = new Uint8Array(글.slice(0, 2)).join(); return ['255,216', '137,80'].includes(머) ? 글 : null;
}
async function 사진올리기() {
  while (사진줄.length && P?.사진받음 && await 꺼내기('열쇠')) { const x = 사진줄[0], r = await 드롭('content.dropboxapi.com/2/files/upload', { path: `/사진/${x.id}.json`, mode: 'overwrite', mute: true }, await 잠그기({ 사진: 묶(x.글) })); if (!r.ok) throw new Error('사진 ' + r.status); 사진줄 = 사진줄.filter(y => y.id !== x.id); await 저장('사진줄', 사진줄); }
}
const 사진칸 = document.getElementById('사진');
사진칸.addEventListener('change', async () => {
  const L = [...사진칸.files]; 사진칸.value = ''; if (!L.length) return; let 못 = 0;
  for (const f of L) { const 글 = await 줄인사진(f); if (글) 사진줄.push({ id: crypto.randomUUID(), 글 }); else 못++; }
  await 저장('사진줄', 사진줄); 알리기(못 ? `${못}장은 읽을 수 없는 사진이에요` : `사진 ${L.length}장 · 노트북이 읽고 넣어요`); await 주고받기(); 제자리();
});
// ── 새 판: 뒤에서 다 받아진 뒤에만 목록 화면에 한 줄. 누를 때만 바뀌고, 통화 화면·이름 치는 중에는 안 띄움
let 등록 = null, 새판 = false, 새판닫음 = false, 본때 = 0;
const 새판줄 = () => 새판 && !새판닫음 ? '<div class="toast 줄" role="status"><span>새 기능이 있어요</span><button data-a="fresh">누르면 바뀜</button></div>' : '';
function 새판알림() { const t = document.getElementById('새판'); if (t && document.activeElement?.id !== 'q' && t.innerHTML !== 새판줄()) t.innerHTML = 새판줄(); }
async function 새판보기() {
  if (!navigator.onLine || !등록) return; if (Date.now() - 본때 > 60000) { 본때 = Date.now(); try { await 등록.update(); } catch {} }
  try { const k = (await caches.keys()).filter(x => x.startsWith('phone-')); if (k.length && !k.includes(내칸)) 새판 = true; } catch {} 새판알림();
}
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { 새판 = true; 새판알림(); });
app.addEventListener('focusout', () => setTimeout(새판알림));
// 뒤에서 온 자료는 보던 화면을 건드리지 않는다: 이름을 치는 중이면 줄만, 통화 화면이면 그대로
function 살짝(다시) {
  if (독있(S.v)) 독맞춤();
  if (S.v !== 'home' && S.v !== 'list') { if (P && S.i && !학(S.i)) 가({ v: 'home', i: '' }); return; }
  if (document.activeElement?.id === 'q') { document.getElementById('rows').innerHTML = 줄들(); return; }
  if (다시) { const y = scrollY, o = app.querySelector('details')?.open; 그림(); if (o) app.querySelector('details').open = true; scrollTo(0, y); } else { const t = document.getElementById('맞춤'); if (t) t.textContent = 맞춤글(); }
  const z = document.getElementById('시험글'), n = z && document.createRange().createContextualFragment(연결시험줄()).getElementById('시험글'); if (n) z.textContent = n.textContent;
}
// ── 의심되는 공지(12-31 14:26 선생님): 노트북이 저절로 넣고 남은 것만 여기서 물음. 통화 화면 · 글 치는 중에는 안 띄움. 어느 쪽에서 답해도 다음 주고받기 때 반대쪽에서 사라짐(먼저 누른 쪽이 이김)
let 나중 = {}, 고칠 = '', 자세 = '';
// (2027-01-01) [자세히 보기] — 진도표에서 달라지는 칸만 전 → 새로
const 견줌줄 = L => { const 같 = (a, b) => String(a || '').replace(/[\s,.]/g, '') === String(b || '').replace(/[\s,.]/g, ''), 줄 = L.map(r => ({ 날: r.날, 칸: !r.새 ? ['<p><strong>새 표에 없는 날</strong></p>'] : ['담임', '부담임', '비고'].map((k, i) => r.전 && 같(r.전[i], r.새[i]) || !r.전 && !r.새[i] ? '' : `<p>${k}${r.전?.[i] ? ` <s>${esc(r.전[i])}</s>` : ''}<br>${r.새[i] ? `<b>${esc(r.새[i])}</b>` : '<strong>빈칸이 됨</strong>'}</p>`).filter(Boolean) })).filter(r => r.칸.length); return `<div class="의견"><p class="s">바뀌는 날 ${줄.length} · 줄 그은 것이 지금 표</p>${줄.map(r => `<div><small>${esc(r.날)}</small>${r.칸.join('')}</div>`).join('')}</div>`; };
const 확인할것 = () => (P?.확인할것 || []).filter(c => !고침.some(e => e.종류 === '수신함' && e.건 === c.id && !처리됨(e)));
function 의심() {
  const L = 확인할것(), c = L.find(c => !나중[c.id]); let b = document.getElementById('의심'); const 됨 = c && !['stu', 'end', 'num', 'send', 'help', 'prom'].includes(S.v) && !(document.activeElement?.matches?.('input,textarea') && !b?.contains(document.activeElement));
  if (!됨) { if (!c || ['stu', 'end', 'num', 'send', 'help', 'prom'].includes(S.v)) b?.remove(); return; }
  const 열 = JSON.stringify([c, L.length, 고칠, 자세]); if (b?.dataset.열 === 열 || b?.contains(document.activeElement) && document.activeElement.matches('input')) return;
  if (!b) { b = document.createElement('div'); b.id = '의심'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', '확인할 공지'); document.body.append(b); b.addEventListener('click', 의심누름); }
  b.dataset.열 = 열; const 고 = 고칠 === c.id, 막 = c.줄.some(z => z.막힘), 표 = c.줄.some(z => /진도표|내신 기간 표/.test(z.어디)), 칸 = (z, k, 말) => `<input type="text" aria-label="${말}" placeholder="${말}" data-n="${esc(z.번호)}" data-k="${k}" value="${esc(z[k])}">`;
  b.innerHTML = `<div class="의판"><div class="top"><h2>확인해 주세요${L.length > 1 ? ` <span class="n">${L.length}</span>` : ''}</h2><button data-의="나중">나중에</button></div><p class="s">${esc(c.받은)}</p><b class="의제">${esc(c.제목)}</b>${c.줄.map(z => `<div class="의줄"><small>${esc(z.어디)}</small><p>${esc([z.학생 || z.반, z.글, z.날짜 && 글날(때(z.날짜)), z.시각].filter(Boolean).join(' · '))}</p>${z.견줌 ? z.까닭.map(t => `<strong>${esc(t)}</strong>`).join('') + `<button class="sec 의자" data-의="자세" aria-expanded="${자세 === c.id}">${자세 === c.id ? '접기' : '자세히 보기'}</button>${자세 === c.id ? 견줌줄(z.견줌) : ''}` : `<strong>${esc(z.까닭.join(' · '))}</strong>`}${고 ? 칸(z, '글', '내용') + 칸(z, '날짜', '날짜 2027-01-02') + 칸(z, '학생', '학생 이름') + 칸(z, '반', '반 이름') : ''}</div>`).join('') || `<div class="의줄"><strong>${esc(c.까닭 || '글을 읽지 못했어요')}</strong></div>`}${표 && c.줄.length ? '<p class="s">표를 고치는 것은 노트북에서 돼요.</p>' : ''}<div class="의단">${c.줄.length ? (고 ? '<button class="go" data-의="고침">고쳐서 넣기</button>' : (막 ? '' : '<button class="go" data-의="그대로">그대로 넣기</button>') + (표 ? '' : `<button class="${막 ? 'go' : 'sec'}" data-의="고칠">수정하기</button>`)) : ''}<button class="sec" data-의="안넣기">넣지 않기</button></div></div>`;
  b.dataset.id = c.id;
}
async function 의심누름(e) {
  const t = e.target.closest('[data-의]'), b = e.currentTarget, id = b.dataset.id; if (!t) return; const 답 = t.dataset.의;
  if (답 === '나중') 나중[id] = 1; else if (답 === '고칠') { 고칠 = id; } else if (답 === '자세') { 자세 = 자세 === id ? '' : id; } else {
    const 줄 = {}; if (답 === '고침') b.querySelectorAll('input').forEach(i => { if (i.value.trim()) (줄[i.dataset.n] ||= {})[i.dataset.k] = i.value.trim(); });
    고침.push({ 고침id: crypto.randomUUID(), 종류: '수신함', id: '', 건: id, 답, 줄, 시각: Date.now() }); await 넣기('고침', 고침); 고칠 = ''; 주고받기(); 알리기(답 === '안넣기' ? '넣지 않아요' : '노트북에 넣을게요');
  }
  document.activeElement?.blur?.(); b.dataset.열 = ''; 의심();
}
setInterval(() => { if (!document.hidden) 의심(); }, 1500);
const 맞춤글 = () => { const n = 고침.filter(e => !처리됨(e)).length; return 연결 && 맞춤 ? `${new Date(맞춤).toTimeString().slice(0, 5)} 맞춤${n ? `, 갈 것 ${n}` : ''}` : ''; };
const 처리됨 = e => !!P?.처리한것?.includes(e.고침id);
// (2027-01-01 선생님) 노트북 학생정보의 번호가 저절로 채워짐. 선생님이 폰에서 직접 적거나 고친 번호는 덮지 않음(번자 = 노트북에서 받은 값)
async function 번호받기(b) {
  const 번자 = await 꺼내기('번자') || {}; let 바 = 0;
  for (const [열, 번] of Object.entries(b)) { if (!됨번(번)) continue; if (!숫(번호들[열]) || 숫(번호들[열]) === 번자[열]) { if (숫(번호들[열]) !== 번) { 번호들[열] = 번; 바 = 1; } 번자[열] = 번; } }
  if (바) await 넣기('번호', 번호들); await 넣기('번자', 번자);
}
// (2027-01-02 19:49 선생님 "매번 물어보지 않게 해줘") 새 번호가 생기면 폰이 스스로 '새 연락처 n명'을 띄움 → 한 번 누르면 아이폰 연락처로. [들어갔어요]를 눌러야 노트북에 '보냄'으로 남고, 그 전에는 계속 떠 있음
let 연락 = [], 연락단 = 0;
const 새연락 = () => { const 간 = new Set(고침.filter(e => e.종류 === '연락처' && !처리됨(e)).flatMap(e => e.열들)); return 연락.filter(c => !간.has(c.열)); };
const 명함 = L => { const 글 = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); return L.map(c => ['BEGIN:VCARD', 'VERSION:3.0', `UID:tonghap-${c.열}`, `N:${글(c.이름)};;;;`, `FN:${글(c.이름)}`, `TEL;TYPE=CELL,VOICE:${c.번호}`, `NOTE:${글(c.메모)}`, 'END:VCARD'].join('\r\n')).join('\r\n') + '\r\n'; };
function 연락창() {
  const L = 새연락(); let b = document.getElementById('연락'); if (!L.length) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = '연락'; b.className = '덮'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', '새 연락처'); document.body.append(b); b.addEventListener('click', 연락누름); }
  b.innerHTML = 연락단 ? `<div class="의판"><div class="top"><h2>연락처에 들어갔나요?</h2><button data-연="닫기">나중에</button></div><p class="s">들어갔다고 하면 다시 묻지 않아요.</p><div class="의단"><button class="go" data-연="됨">들어갔어요</button><button class="sec" data-연="넣기">다시 넣기</button></div></div>`
    : `<div class="의판"><div class="top"><h2>새 연락처 <span class="n">${L.length}</span></h2><button data-연="닫기">나중에</button></div><p class="s">아래 번호를 아이폰 연락처에 넣어요.</p>${L.map(c => `<div class="의줄"><p>${esc(c.이름)}</p><small>${esc(c.번호)}${c.바뀜 ? ' · 번호 바뀜' : ''}</small></div>`).join('')}<div class="의단 붙"><button class="go" data-연="넣기">연락처에 넣기</button><button class="sec" data-연="됨">이미 넣었어요</button></div></div>`;
}
async function 연락누름(e) {
  const 답 = e.target.closest('[data-연]')?.dataset.연; if (!답) return; const L = 새연락();
  if (답 === '닫기') { 연락단 = 0; e.currentTarget.remove(); return; }
  if (답 === '됨') { 고침.push({ 고침id: crypto.randomUUID(), 종류: '연락처', id: '', 열들: L.map(c => c.열), 시각: Date.now() }); await 넣기('고침', 고침); 연락단 = 0; 연락창(); 그림(); 주고받기(); 알리기('이제 다시 묻지 않아요'); return; }
  const f = new File([명함(L)], `새 연락처 ${L.length}명.vcf`, { type: 'text/vcard' });
  try { if (!navigator.canShare?.({ files: [f] })) throw 0; await navigator.share({ files: [f] }); }
  catch (x) { if (x?.name === 'AbortError') return; const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  연락단 = 1; 연락창();
}
async function 받아들임(글) { const p = 핵심.읽기(글); if (!시험중 && p.시험 === '가짜' && 연결) throw new Error('시험용 자료'); if (P && p.만든때 < P.만든때) throw new Error('지금 것보다 오래된 자료'); if (p.번호부) { await 번호받기(p.번호부); delete p.번호부; 글 = JSON.stringify(p); } if (p.연락처) { 연락 = p.연락처; await 넣기('연락', 연락); delete p.연락처; 글 = JSON.stringify(p); } await 넣기('자료', 글); P = p; await 표시맞추기(); await 처음숨김(); const 옛 = Date.now() - 14 * 864e5, n = 고침.length; 고침 = 고침.filter(e => e.종류 === '할일' || !처리됨(e) || !반일.includes(e.종류) && e.시각 > 옛); if (n !== 고침.length) await 넣기('고침', 고침); }

const 소식 = x => [...(x.따로 || []), ...(P.소식 || []).filter(n => !n.반 || n.반 === x.반)], 전했나 = (x, n) => 고침.findLast(e => e.종류 === '전함' && e.id === x.id && e.소식 === n.id && !처리됨(e))?.값 ?? (x.전함 || []).includes(n.id), 남은소식 = x => 소식(x).filter(n => !전했나(x, n)).length;
// ── 통화에서 나온 할 일: 할 → 함(말씀드릴 것) → 전함. 번호는 글에서 나오므로 자료를 다시 불러와도 체크가 남는다
function 할일들(x) {
  const m = new Map(), 놋 = x.할일 || x.약속.map(글 => ({ 글 }));
  for (const h of 놋) { const i = h.번호 || 핵심.번호(x.id, h.글); if (!m.has(i)) m.set(i, { 상태: '할', 결과: '', 때: '', ...h, 번호: i, x }); }
  for (const e of 고침) if (e.종류 === '할일' && e.id === x.id && !(처리됨(e) && x.할일 && m.has(e.번호))) m.set(e.번호, { x, 결과: '', 때: '', ...m.get(e.번호), 번호: e.번호, 글: e.글, 상태: e.상태, 결과: e.결과 ?? m.get(e.번호)?.결과 ?? '', ...(e.때 ? { 때: e.때 } : {}), ...(e.기한 != null ? { 기한: e.기한 } : {}) });
  return [...m.values()].filter(h => h.상태 !== '뺌').map(h => ({ ...h, 날: h.기한 ?? 핵심.기한(h.글, h.때), 남몫: /^(학생|학부모|어머니|아버지|어머님|아버님)\s*[:：]/.test(h.글) }));
}
const 모든할일 = () => P.학생.flatMap(할일들), 순서 = (a, b) => (a.날 || '9').localeCompare(b.날 || '9') || a.남몫 - b.남몫 || (b.때 || '').localeCompare(a.때 || ''), 늦음 = h => h.상태 === '할' && !!h.날 && h.날 < 키(new Date()), 며칠 = d => Math.round((때(키(new Date())) - 때(d)) / 864e5), 기한글 = h => !h.날 ? '' : h.상태 !== '할' ? 글날(때(h.날)) : 늦음(h) ? `${글날(때(h.날))}까지 · ${며칠(h.날)}일 지남` : h.날 === 키(new Date()) ? '오늘까지' : 글날(때(h.날)) + '까지', 할것 = L => L.filter(h => h.상태 === '할').sort(순서), 말할것 = L => L.filter(h => h.상태 === '함');
const 할줄 = (h, 이름 = true) => `<button class="일${이름 ? ' 쓸' : ''}" data-m="${h.상태 === '함' ? '말씀드림' : '확인함'}" data-a="item" data-v="${esc(h.x.id + '|' + h.번호)}"><span>${이름 ? `<em>${esc(h.x.이름)}</em> ` : ''}${esc(h.글)}</span>${h.결과 || h.날 || h.때 ? `<small>${esc([h.결과 && '→ ' + h.결과, 기한글(h), h.때 && 글날(때(h.때)) + ' 통화'].filter(Boolean).join(' · '))}</small>` : ''}</button>`;
// ── 노트북 할 일(12-31): 직접 적은 것 · 공지 · 시험 · 채점. 어느 쪽에서 끝내도 양쪽에서 같이 사라짐
const 놋일 = () => (P?.노트북할일 || []).filter(h => !고침.findLast(e => e.종류 === '놋할일' && e.번호 === h.번호 && !처리됨(e))?.값);
const 놋줄 = h => `<div class="일 놋"><p><span>${esc(h.글)}</span>${h.날 || h.설명 ? `<small>${esc([h.날 && (h.날 < 키(new Date()) ? 글날(때(h.날)) + ' 지남' : h.날 === 키(new Date()) ? '오늘' : 글날(때(h.날))), h.설명].filter(Boolean).join(' · '))}</small>` : ''}</p><button data-a="놋끝" data-v="${esc(h.번호)}" aria-label="${esc(h.글)} 끝">끝</button></div>`;
async function 놋고침(번호, 값) { 고침.push({ 고침id: crypto.randomUUID(), 종류: '놋할일', id: '', 번호, 값, 시각: Date.now() }); await 넣기('고침', 고침); 주고받기(); }
const 일묶음들 = () => { const L = 모든할일(), 할 = 할것(L); return [['기한 지남', 할.filter(늦음)], ['내가 할 일', 할.filter(h => !h.남몫 && !늦음(h))], ['학생·학부모가 하기로 한 것', 할.filter(h => h.남몫 && !늦음(h))], ['다음 통화 때 말씀드릴 것', 말할것(L)]]; };
const 찾은일 = () => { const [i, n] = S.일.split('|'), x = 학(i); return x && 할일들(x).find(h => h.번호 === n); };
async function 여러일고침(L, 상태들) { L.forEach((h, i) => 고침.push({ 고침id: crypto.randomUUID(), 종류: '할일', id: h.x.id, 번호: h.번호, 글: h.글, 시각: Date.now(), 상태: 상태들[i], 결과: h.결과 })); await 넣기('고침', 고침); 주고받기(); }
async function 할일고침(x, 번호, 글, o) { 고침.push({ 고침id: crypto.randomUUID(), 종류: '할일', id: x.id, 번호, 글, 시각: Date.now(), ...o }); await 넣기('고침', 고침); 주고받기(); }
// ── 한 번 눌러 보내기: 글은 채워 두고 [보내기]는 선생님이 문자·카톡에서 직접. 번호·글·보낸 표시는 이 폰에만(노트북·Dropbox로 안 보냄)
let 번호들 = {}, 보낸 = {}; const 보종 = { 전: '상담 전', 후: '상담 뒤', 결: '결석' }, 보열 = (i, 종) => [i, 종, 종 === '결' ? S.보결?.글 || '' : P.시험].join('|');
// ── [통화하기](12-29 18:30 선생님): 번호·건 때는 이 폰에만. 2027-01-01부터 노트북 번호는 잠근 우편함(번호부)으로 들어옴, 폰에서 적은 번호는 안 보냄. 번호들[id] = 학부모(문자와 같은 자리), 번호들[id|학생]
let 건 = {}; const 숫 = t => String(t || '').replace(/[^\d+]/g, '').replace(/^\+?82/, '0').replace(/^00/, '0'), 됨번 = t => /^0\d{8,10}$/.test(숫(t)), 시각글 = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 걸었음: 오늘 건 것은 아래로. 날이 바뀌었는데 노트북이 그 뒤 만든 자료에도 통화가 없으면 맨 위로 돌아옴(안 받은 학생). 자료가 옛것이면 '확인 전'
const 걸음 = x => { const t = 건[x.id]; if (!t || 끝남(x)) return null; const 내 = 내것(x.id); if (내 && !내.무름 && 내.시각 > t) return null; const 날짜 = 키(new Date(t)), 오 = 키(new Date()); if (날짜 === 오) return { 순: 1, 글: `걸었음 ${시각글(t)}` }; if (연결 && P.만든때.slice(0, 10) <= 날짜) return { 순: 1, 글: '걸었음, 확인 전' }; return { 순: -1, 글: `${글날(new Date(t)).replace(/\(.*/, '')} 걸었음` }; };
async function 전화(열) { const 번 = 숫(번호들[열]), i = 열.split('|')[0]; if (!됨번(번)) return 가({ v: 'num', i, 번알: '' }); if (!열.includes('|')) { 건[i] = Date.now(); await 넣기('건때', 건); } location.href = 'tel:' + 번; }
// 연락처 파일(.vcf)에서 우리 학생 번호만 골라 담음. 같은 이름이 둘이거나 학교가 다르면 담지 않음. 나머지 연락처는 읽고 버림
function 연락처(글) {
  const 담 = {}, 못 = new Set(), 관 = /(학부모|어머니|아버지|어머님|아버님|엄마|아빠|\(모\)|\(부\))/;
  for (const c of 글.replace(/\r?\n[ \t]/g, '').split(/BEGIN:VCARD/i).slice(1)) {
    const 이 = (/^(?:item\d+\.)?FN[^:\n]*:(.*)$/mi.exec(c)?.[1] || '').replace(/\\([,;])/g, '$1').normalize('NFC').trim(), 번 = [...c.matchAll(/^(?:item\d+\.)?TEL[^:\n]*:(.*)$/gmi)].map(m => 숫(m[1])).find(됨번); if (!이 || !번) continue;
    const 맞 = P.학생.filter(x => new RegExp(`(^|[^가-힣])${x.이름}(?![가-힣])`).test(이)); if (!맞.length) continue;
    const 학교 = /([가-힣]{2,})\s?\d\s?\(\d\d\)/.exec(이)?.[1], 골 = 학교 ? 맞.filter(x => (x.학교 || '').startsWith(학교)) : 맞; if (골.length !== 1) { 맞.forEach(x => 못.add(x.이름)); continue; }
    const 열 = 골[0].id + (관.test(이) ? '' : '|학생'); if (담[열] && 담[열] !== 번) { if (/어머니|어머님|엄마|\(모\)/.test(이)) 담[열] = 번; } else 담[열] = 번;
  }
  return { 담, 못: [...못] };
}
const 인사 = '안녕하세요, 학부모님. JEET 수학 강사 송서원입니다.';
function 보낼글(i, 종) {
  const x = 학(i), 이 = (x || S.보결).이름;
  if (종 === '전') return `${인사}\n${이} 학생 이번 시험 결과로 상담 전화를 드리려고 합니다.\n통화 편하신 시간을 알려 주시면 그때 연락드리겠습니다.`;
  if (종 === '결') return `${인사}\n${이} 학생이 수업에 오지 않아 연락드립니다.\n무슨 일이 있는지, 언제 올 수 있는지 알려 주시면 빠진 부분을 챙기겠습니다.`;
  const L = x ? 할일들(x).filter(h => h.상태 === '할' && !h.남몫) : [], 끝때 = L.map(h => h.때 || '').sort().pop(), 약 = L.filter(h => (h.때 || '') === 끝때).slice(0, 3).map(h => '· ' + h.글.replace(/^선생님\s*[:：]\s*/, ''));
  return `${인사}\n${이} 학생 상담으로 시간 내주셔서 감사합니다.${약.length ? '\n말씀드린 내용은 이렇게 챙기겠습니다.\n' + 약.join('\n') : ''}\n궁금한 점 있으시면 편하게 연락 주세요.`;
}
const 문자열기 = (번, 글) => { location.href = `sms:${번.replace(/[^\d+]/g, '')}${/android/i.test(navigator.userAgent) ? '?' : '&'}body=${encodeURIComponent(글)}`; };
// 카톡: 글이 채워진 채 넘기는 길은 공유 창뿐(카카오톡 주소로 열면 앱만 켜지고 글이 안 들어감, 12-28 00:41 선생님). 닫으면 false
async function 공유(글) { if (navigator.share) { try { await navigator.share({ text: 글 }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } await navigator.clipboard.writeText(글); return '복사'; }
// 단체: 같은 글을 고른 반 학부모께 한 명씩. 번호 여럿을 한 문자에 넣으면 단체방으로 묶여 서로 번호가 보일 수 있어 하지 않음
let 단 = { 글: '', 반: [], 뺀: [], 간: [] };
const 단생 = () => [...new Map(보반().filter(b => 단.반.includes(b.이름)).flatMap(b => b.학생).filter(x => !학(x.id)?.쉼).map(x => [x.id, x])).values()], 단받 = () => 단생().filter(x => !단.뺀.includes(x.id)), 단남 = () => 단받().filter(x => !단.간.includes(x.id)), 이름 = i => (학(i) || 반들().flatMap(b => b.학생).find(x => x.id === i) || S.보결).이름;
const 단단추 = () => { const n = 단남().length, 글 = 단.글.trim(), 막 = 글 ? '' : ' disabled'; return S.단문 ? `<button class="go" data-a="grpgo"${n && 글 ? '' : ' disabled'}>${n ? `문자로 한 명씩 ${n}명` : 단받().length ? '모두 보냈어요' : '반을 고르세요'}</button>` : `<button class="go" data-a="grpk"${막}>카톡으로 보내기</button><button class="sec" style="width:100%;margin-top:10px" data-a="grpm"${막}>문자로 한 명씩</button>`; };
const 보낼차례 = () => 남은전화().filter(x => !보낸[보열(x.id, '전')]);
const 보냄글 = i => Object.keys(보종).filter(k => k !== '결' && 보낸[보열(i, k)]).map(k => `${보종[k]} 글 보냄 ${글날(때(보낸[보열(i, k)])).replace(/\(.*/, '')}`).join(' · ');
// ── 반 일: 숙제 검사 ○△✕ · 밀린 번호 · 결석 확인. 노트북이 처리한 것은 노트북 자료(P.숙제·P.결석)를 따른다
const 새숙 = ['숙제냄', '쪽', '숙결', '숙끝'], 반일 = ['숙제', '밀림', '출결', '영상', '재생목록', '폰표시', ...새숙];
const 반들 = () => P.반들 || [...new Set(P.학생.filter(x => !x.쉼 && x.반).map(x => x.반))].map(b => ({ 이름: b, 학생: P.학생.filter(x => x.반 === b && !x.쉼).map(x => ({ id: x.id, 이름: x.이름 })) }));
// ── 반 숨기기(12-30 15:50 선생님): 폰에서만 안 보임. 학생 · 기록은 그대로, 전화 · 할 일 · 이름 찾기 · 결석 확인에는 계속 나옴
let 숨긴 = null; const 숨김 = b => !!숨긴?.includes(b), 보반 = () => 반들().filter(b => !숨김(b.이름)), 반이름들 = () => [...new Set([...P.학생.filter(x => !x.쉼).map(x => x.반), ...반들().map(b => b.이름)])].filter(Boolean);
// 처음 한 번: FB2반만 남기고 숨김 + 1학년 칸 = FB2반. 뒤에 새로 생기는 반은 숨기지 않음
async function 처음숨김() { const 남 = 'FB2반'; if (숨긴 || !P || !반이름들().includes(남)) return; 숨긴 = 반이름들().filter(b => b !== 남); if (칸들()[0].반 !== 남) { 반칸 = 칸들().map((c, i) => i ? c : { ...c, 반: 남 }); await 넣기('반칸', 반칸); } await 넣기('숨긴반', 숨긴); }
async function 숨기기(b, 켬) { 숨긴 = (숨긴 || []).filter(x => x !== b).concat(켬 ? [b] : []); await 넣기('숨긴반', 숨긴); }
const 그반 = () => 반들().find(b => b.이름 === S.반) || { 이름: S.반, 학생: [] };
function 숙제(id) {
  const b = P.숙제?.[id] || {}, 기 = new Map((b.기록 || []).map(r => [r.날 + '|' + r.반, r])), 밀 = new Map((b.밀림 || []).map(m => [m.글, m.때]));
  for (const e of 고침) if (e.id === id && !처리됨(e)) { if (e.종류 === '숙제') { const k = e.날 + '|' + e.반; e.값 ? 기.set(k, { 날: e.날, 반: e.반, 값: e.값 }) : 기.delete(k); } else if (e.종류 === '밀림') e.값 ? 밀.set(e.글, 밀.get(e.글) || e.날) : 밀.delete(e.글); }
  return { 기록: [...기.values()].sort((a, b) => b.날.localeCompare(a.날)), 밀림: [...밀].map(([글, 때]) => ({ 글, 때 })).sort((a, b) => a.때.localeCompare(b.때)) };
}
// ── 숙제 검사(12-29 22:14 확정, D-113): 덜 한 학생만 누름. 숙제 하나 = 반·날·책, 학생마다 '안 한 쪽'만 적음(안 적으면 다 함)
// 개념+유형 교재 = 개념편 · 유형편 두 권. 방학에는 유형편만 냄(2027-01-02 선생님) → 저장 이름 '개념+유형' = 유형편. 개념편을 내게 되면 '개념편'을 따로 더할 것
const 책들 = ['숙제장', 'SAT', '개념+유형', '프린트'], 책이름 = { '개념+유형': '유형편' }, 숙마 = (종류, id, 번호) => 고침.findLast(e => e.종류 === 종류 && e.id === id && e.번호 === 번호 && !처리됨(e));
function 낸숙제(반) {
  const m = new Map((P.숙제검사?.낸?.[반] || []).map(x => [x.id, x]));
  for (const e of 고침) if (e.종류 === '숙제냄' && e.반 === 반 && !처리됨(e)) e.값 ? m.set(e.번호, { id: e.번호, 책: e.책, 날: e.날, 쪽: e.쪽 }) : m.delete(e.번호);
  return [...m.values()].sort((p, q) => p.날.localeCompare(q.날) || 책들.indexOf(p.책) - 책들.indexOf(q.책));
}
// 이번 = 오늘 전에 가장 나중에 낸 날의 숙제(오늘 낸 것은 다음 수업에 검사), 밀린 = 그보다 앞의 숙제
const 이번날 = 반 => 낸숙제(반).filter(x => x.날 < 키(new Date())).at(-1)?.날 || '', 이번것 = 반 => 낸숙제(반).filter(x => x.날 === 이번날(반)), 지난것 = 반 => 낸숙제(반).filter(x => x.날 < 이번날(반));
const 안한 = (id, x) => { const L = 숙마('쪽', id, x.id)?.값 ?? P.숙제검사?.안?.[id]?.[x.id] ?? []; return x.쪽.filter(p => L.includes(p)); }, 회 = 반 => 반 + '|' + 이번날(반);
const 숙결 = (id, 반) => 숙마('숙결', id, 회(반))?.값 ?? (P.숙제검사?.결?.[id] || []).includes(회(반)), 숙끝 = 반 => 숙마('숙끝', '', 회(반))?.값 ?? (P.숙제검사?.끝 || []).includes(회(반));
const 짧날 = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, 책글 = x => x.책 === '숙제장' ? `날짜별 과제: ${짧날(x.날)}` : 책이름[x.책] || x.책, 날책 = x => x.책 === '숙제장' ? 책글(x) : `${월일(x.날)} ${책글(x)}`;
const 셈 = (id, L) => L.reduce((n, x) => n + 안한(id, x).length, 0), 숙글 = (id, 반) => { const n = 셈(id, 이번것(반)), p = 셈(id, 지난것(반)); return [숙결(id, 반) ? '결석' : n ? `${n}쪽 안 함` : '', p ? `밀린 ${p}쪽` : ''].filter(Boolean).join(' · '); };
const 쪽적기 = (id, L) => 적기(L.map(([x, 안]) => ({ 종류: '쪽', id, 반: S.반, 번호: x.id, 값: x.쪽.filter(p => 안.includes(p)) }))), 월일 = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`, 숙찾 = i => 낸숙제(S.반).find(x => x.id === i);
// ── 오늘 낸 숙제(12-30 15:08 확정, D-117): 날짜는 가장 가까운 수업 날로 저절로, 끝 쪽만 누르면 칠해짐. 쪽 = 학생용 책에 찍힌 쪽(DQ 후보가 이것으로 나옴)
const 워크북 = { 고1: { 단원: [['다항식', 3, 18], ['복소수', 19, 26], ['이차방정식', 27, 34], ['이차함수', 35, 50], ['여러 가지 방정식', 51, 60], ['부등식', 61, 68], ['경우의 수', 69, 78], ['행렬', 79, 86], ['평면좌표와 직선', 87, 104], ['원의 방정식', 105, 120]], 첫쪽: 121, 과제: ['01-14', '02-25'], 요일: '화목토', 시작: '2027-01-02' },
  고2: { 단원: [['지수로그', 3, 16], ['상용로그', 17, 23], ['지수로그함수', 25, 53], ['삼각함수', 55, 62], ['삼각함수의 그래프', 63, 79], ['삼각함수의 활용', 81, 92], ['등차등비', 93, 108], ['수열의 합', 109, 120], ['수학적 귀납법', 121, 134], ['함수의 극한', 135, 146], ['함수의 연속', 147, 154]], 첫쪽: 155, 과제: ['01-15', '02-26'], 요일: '수금일', 시작: '2027-02-01' } };
const 교재 = 반 => P.교재?.[반학년(반)] || 워크북[반학년(반)]; // 노트북 데이터\\교재정보.json이 먼저, 없으면 위의 것
const 더날 = (d, n) => { const t = 때(d); t.setDate(t.getDate() + n); return 키(t); }, 요글 = d => '일월화수목금토'[때(d).getDay()], 긴날 = d => `${월일(d)} ${요글(d)}요일`, 잇쪽 = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const 반학년 = 반 => P.반정보?.[반]?.학년 || 칸들().find(c => 이은반(c)?.이름 === 반)?.학년 || P.학생.filter(x => x.반 === 반).map(x => /중3|고?1/.test(x.학년) ? '고1' : /2/.test(x.학년) ? '고2' : '').find(Boolean) || '';
// 수업 날: 노트북 진도표 → 없으면 담임반 칸의 요일
const 수업날들 = 반 => { const L = P.반정보?.[반]?.수업날; if (L?.length) return L; const w = 교재(반), c = 칸들().find(c => 이은반(c)?.이름 === 반), 요 = c?.요일 || w?.요일 || ''; return 잇쪽(-14, 40).map(n => 더날(키(new Date()), n)).filter(d => 요.includes(요글(d)) && d >= (w?.시작 || '')); };
const 가까운날 = 반 => { const 오 = 때(키(new Date())), 멈 = d => Math.abs(때(d) - 오); return 수업날들(반).reduce((a, d) => a && 멈(a) <= 멈(d) ? a : d, '') || 키(new Date()); };
// 날짜별 과제: 1/14부터 여섯 쪽씩. 휴강이 끼어도 책에 적힌 날짜 그대로
const 과제쪽 = (반, d) => { const w = 교재(반); if (!w || !w.요일.includes(요글(d))) return null; const 첫 = d.slice(0, 5) + w.과제[0]; if (d < 첫 || d > d.slice(0, 5) + w.과제[1]) return null; const n = 잇쪽(0, Math.round((때(d) - 때(첫)) / 864e5)).filter(k => w.요일.includes(요글(더날(첫, k)))).length - 1; const 하 = w.하루쪽 || 6; return 잇쪽(w.첫쪽 + n * 하, w.첫쪽 + n * 하 + 하 - 1); };
const 그날프린트 = (반, d) => { const r = (P.수업자료?.줄 || []).findLast(r => r.반 === 반 && r.날 === d && r.종류 === '프린트'); return r ? { 이름: r.이름.replace(/^\d{4} [^_]*_/, ''), 쪽수: r.쪽수 || 0 } : null; };
// 개념+유형(2027-01-02 선생님): 단원 쪽은 교재정보.json의 그 학년 '개념유형' [[단원, 첫 쪽, 끝 쪽]]이 있으면 그것, 없으면 20쪽씩
const 낼책들 = { S: 'SAT', G: '유형편', P: '프린트' }, 스무쪽 = Array.from({ length: 16 }, (_, i) => [`${i * 20 + 1}~${i * 20 + 20}쪽`, i * 20 + 1, i * 20 + 20]);
const 앞쪽 = (반, 날, 책) => { const x = 낸숙제(반).filter(x => x.책 === 책 && x.날 < 날).at(-1); return x ? Math.max(...x.쪽) + 1 : 0; };
function 낼열기(반, 날) {
  const 있 = Object.fromEntries(낸숙제(반).filter(x => x.날 === 날).map(x => [x.책, x.쪽])), 앞 = 앞쪽(반, 날, 'SAT'), 개앞 = 앞쪽(반, 날, '개념+유형'), w = 교재(반), 과 = 과제쪽(반, 날) || 있.숙제장 || null, L = 수업날들(반);
  S.낼 = { 날, 다음: L.find(d => d > 날) || '', 과, 켬: !!과 && (있.숙제장 ? true : !Object.keys(있).length), 시작: { S: 앞 || w?.단원[0][1] || 1, G: 개앞, P: 1 }, 단원: { S: w?.단원 || [['', 1, 120]], G: w?.개념유형 || 스무쪽 }, 프: 그날프린트(반, 날), R: { S: 있.SAT || null, G: 있['개념+유형'] || null, P: 있.프린트 || null }, 연: 있.SAT || 앞 || !(있['개념+유형'] || 개앞) ? 'S' : 'G', 있: Object.keys(있), 끝: false };
}
// 긴 범위에서 몇 쪽만 뺐으면 '27~50쪽 중 7쪽 뺌'
const 줄인쪽 = L => { const t = 쪽글(L); return t.split(',').length > 2 ? `${L[0]}~${L.at(-1)}쪽 중 ${L.at(-1) - L[0] + 1 - L.length}쪽 뺌` : t; };
const 낼줄 = () => { const q = S.낼; return [q.켬 && ['날짜별 과제', 짧날(q.날)], q.R.S && ['SAT', 쪽글(q.R.S)], q.R.G && ['개념+유형 유형편', 쪽글(q.R.G)], q.R.P && ['프린트' + (q.프 ? ' ' + q.프.이름 : ''), 쪽글(q.R.P)]].filter(Boolean); };
const 낼글 = () => `${S.반} ${월일(S.낼.날)} 숙제\n${낼줄().map(l => l.join(': ')).join('\n')}${S.낼.다음 ? `\n${긴날(S.낼.다음)}까지` : ''}`;
function 낼칠() {
  const q = S.낼; if (!q || q.끝) return; const H = app.querySelector('[data-a=hwgh]');
  if (H) { H.setAttribute('aria-pressed', q.켬); H.innerHTML = `날짜별 과제<em class="${q.켬 ? '' : 'n'}">${q.켬 ? 짧날(q.날) : '안 냄'}</em>`; }
  for (const k of ['S', 'G', 'P']) {
    const r = q.R[k], b = app.querySelector(`[data-a=hwgk][data-v=${k}]`), 큰 = r ? Math.max(...r) : 0;
    b.innerHTML = `${낼책들[k]}<em class="${r ? '' : 'n'}">${r ? 줄인쪽(r) : q.연 === k ? q.시작[k] ? '끝 쪽을 누르세요' : '첫 쪽을 누르세요' : '안 냄'}</em>`; const 지 = app.querySelector(`[data-a=hwgz][data-v=${k}]`); if (지) 지.hidden = !(r && q.연 === k);
    if (q.연 === k) for (const e of app.querySelectorAll('.칸판 [data-a=hwgp]')) { const p = +e.dataset.v, 칠 = !!r?.includes(p); e.className = 칠 ? 'on' : k !== 'P' && p < q.시작[k] || p < 큰 ? 'old' : ''; e.setAttribute('aria-pressed', 칠); }
  }
  const g = app.querySelector('.go'); g.disabled = !낼줄().length && !q.있.length; g.textContent = 낼줄().length || !q.있.length ? '저장' : '숙제 없음으로 저장';
}
function 낼자리() { const g = 굴칸(), q = S.낼, k = q.연; if (!g || q.끝) return; const p = q.R[k] ? q.R[k][0] : q.시작[k] || 1, f = g.querySelector(`[data-v="${p}"]`); if (!f) return; const h = f.closest('.칸줄').previousElementSibling; g.scrollTop = f.offsetTop - h.offsetTop < 90 ? h.offsetTop - 14 : f.offsetTop - 8; }
// 단톡방에 올릴 그림: 가로 1080, 줄 수만큼 길어짐. 저장할 때 미리 만들어 두고, 누른 자리에서 바로 공유 창을 엶(뒤에 만들면 아이폰이 막음)
let 낼그림 = null, 낼주소 = '';
function 숙제그림(반, 날, L, 다음) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = "'Noto Sans KR','Apple SD Gothic Neo',sans-serif", 나눔 = (t, f) => { x.font = f; const o = ['']; t.split(' ').forEach(w => { const n = o.at(-1); n && x.measureText(n + ' ' + w).width > 920 ? o.push(w) : o[o.length - 1] = n ? n + ' ' + w : w; }); return o; };
  const B = L.map(([a, b]) => ({ a: 나눔(a, `700 44px ${F}`), b: 나눔(b, `900 84px ${F}`) })), 높 = z => 46 + z.a.length * 58 + z.b.length * 104 + 34, H = 330 + B.reduce((s, z) => s + 높(z), 0) + (다음 ? 130 : 20); c.width = 1080; c.height = H;
  const 글 = (색, f, t, y) => { x.fillStyle = 색; x.font = f; x.fillText(t, 80, y); };
  x.fillStyle = '#F5F3ED'; x.fillRect(0, 0, 1080, H); x.textBaseline = 'alphabetic'; x.fillStyle = '#26241F'; x.fillRect(0, 0, 1080, 250); 글('#D9D4C6', `700 44px ${F}`, 반, 88); 글('#FFC72C', `900 96px ${F}`, 월일(날) + ' 숙제', 192); let y = 330;
  B.forEach((z, n) => { if (n) { x.fillStyle = '#DDD7C8'; x.fillRect(80, y - 26, 920, 3); } z.a.forEach((t, k) => 글('#6F6A5F', `700 44px ${F}`, t, y + 48 + k * 58)); z.b.forEach((t, k) => 글('#26241F', `900 84px ${F}`, t, y + 92 + z.a.length * 58 + k * 104)); y += 높(z); });
  if (다음) 글('#A8420F', `700 46px ${F}`, 긴날(다음) + '까지', H - 66); return c;
}
const 결석들 = () => (P.결석 || []).filter(a => !고침.findLast(e => e.종류 === '출결' && e.번호 === a.번호 && !처리됨(e))?.값);
// 아직 안 보낸 같은 칸은 마지막 것만 남긴다(눌렀다 고쳐도 기록이 쌓이지 않게)
async function 적기(L) { const 열 = e => [e.종류, e.id, e.반, e.날, e.글, e.번호].join('|'), 새 = L.map(o => ({ 고침id: crypto.randomUUID(), 시각: Date.now(), ...o })), 있 = new Set(새.map(열)); 고침 = 고침.filter(e => !반일.includes(e.종류) || e.보냄 || e.파일 || !있.has(열(e))).concat(새); await 넣기('고침', 고침); 주고받기(); }
const 제자리 = v => { const y = scrollY; 그림(); scrollTo(0, y); if (v) [...app.querySelectorAll('[data-v]')].find(b => b.dataset.v === v)?.focus({ preventScroll: true }); };
function 알리기(말, 되) { S.toast = '-'; S.일말 = 말; S.되 = 되; clearTimeout(알림때); 알림때 = setTimeout(알림끝, 8000); 제자리(); }
// ── 결석 학생에게 그날 DQ·프린트 PDF와 영상 링크 보내기(12-29 선생님): [결석]을 누른 학생만. PDF는 이 화면을 열 때 미리 받아 둠(누른 다음 받으면 아이폰이 공유 창을 막음)
let 자료보냄 = {}, 자보 = [], 피디 = new Map();
// 노트북이 '결석한'을 주면 그것이 기준(노트북에서 누른 것 · 되돌린 것까지), 폰에서 방금 누른 것만 덧붙임
const 결고 = 번호 => 고침.findLast(e => e.종류 === '출결' && e.번호 === 번호 && !처리됨(e)), 결석모음 = () => { if (!P.결석한) return 자보; const 놋 = P.결석한.filter(a => { const e = 결고(a.번호); return !e || e.값 === '결석'; }); return [...놋, ...자보.filter(a => 결고(a.번호)?.값 === '결석' && !놋.some(b => b.번호 === a.번호))]; };
const 자남 = () => 결석모음().filter(a => !자료보냄[a.번호] && a.날 > 키(new Date(Date.now() - 7 * 864e5))), 자료줄 = a => (P.수업자료?.줄 || []).filter(r => r.반 === a.반 && r.날 === a.날), 영상 = (반, 날) => 고침.findLast(e => e.종류 === '영상' && e.반 === 반 && e.날 === 날 && !처리됨(e))?.값 ?? P.수업자료?.영상?.[반 + '|' + 날] ?? '';
const 목록 = 반 => 고침.findLast(e => e.종류 === '재생목록' && e.반 === 반 && !처리됨(e))?.값 ?? P.수업자료?.목록?.[반] ?? '', 목록칸 = 반 => `<input data-목록="${esc(반)}" type="url" inputmode="url" autocomplete="off" autocorrect="off" placeholder="재생목록 링크 (한 번만)" aria-label="${esc(반)} 유튜브 재생목록 링크" value="${esc(목록(반))}">`;
const 유튜브 = t => /https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"]{3,200}/.exec(t)?.[0] || '', 자료날 = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
async function 피디받기() {
  if (!연결 || !navigator.onLine) return; let 새 = false;
  for (const r of new Set(자남().flatMap(자료줄))) if (r.번호 && !피디.has(r.번호)) {
    피디.set(r.번호, '중');
    try { const d = await 드롭('content.dropboxapi.com/2/files/download', { path: `/자료/${r.번호}.json` }); if (!d.ok) throw new Error('받기 ' + d.status); 피디.set(r.번호, new File([푼(JSON.parse(await 풀기(await d.text())).pdf)], r.이름 + '.pdf', { type: 'application/pdf' })); } catch { 피디.delete(r.번호); }
    새 = true;
  }
  if (새 && S.v === 'abs' && document.activeElement?.tagName !== 'INPUT') 제자리();
}
async function 자표(a, 말) { 자료보냄[a.번호] = Date.now(); await 넣기('자료보냄', 자료보냄); 알리기(말, async () => { delete 자료보냄[a.번호]; await 넣기('자료보냄', 자료보냄); }); }
const 보낼것 = a => { const L = 자료줄(a), F = L.map(r => 피디.get(r.번호)).filter(f => f instanceof File), 날링 = 영상(a.반, a.날), 링 = 날링 || 목록(a.반); return { F, 링, 날링, 덜: L.filter(r => r.번호 && !(피디.get(r.번호) instanceof File)).length, L }; };
const 자료칸 = () => { const 묶 = new Map(); for (const a of 자남()) { const k = a.반 + '|' + a.날; 묶.set(k, [...(묶.get(k) || []), a]); } return [...묶].map(([k, L]) => {
  const { F, 링, 날링, 덜, L: 줄 } = 보낼것(L[0]), 막 = 덜 || !F.length && !링;
  return `<section class="할 자료"><h2>${esc(L[0].반)} ${자료날(L[0].날)} 자료</h2>${줄.length ? 줄.map(r => `<p>${esc(r.이름)}<small>${r.옛 ? 'PDF가 옛것이라 안 보내요' : !r.번호 ? '학생용 PDF를 아직 안 만들었어요' : 피디.get(r.번호) instanceof File ? 'PDF' : 연결 && navigator.onLine ? '받는 중' : '인터넷 없음'}</small></p>`).join('') : '<p>기록이 없던 날이에요</p>'}${목록(L[0].반) ? '<p>수업 영상<small>재생목록</small></p>' : 목록칸(L[0].반)}<input data-영상="${esc(k)}" type="url" inputmode="url" autocomplete="off" autocorrect="off" placeholder="이날 영상 링크 (비워도 됨)" aria-label="${esc(L[0].반)} 수업 영상 링크" value="${esc(날링)}">${L.map(a => `<div class="일 결"><span><em>${esc(a.이름)}</em></span><button data-a="matx" data-v="${esc(a.번호)}">안 보냄</button><button class="보" data-a="mat" data-v="${esc(a.번호)}"${막 ? ' disabled' : ''}>자료 보내기</button></div>`).join('')}</section>`; }).join(''); };
const 남은검사 = () => 보반().filter(b => 이번날(b.이름) && !숙끝(b.이름)).length;
const 결석줄 = a => `<div class="일 결"><span><em>${esc(a.이름)}</em> ${esc(a.반)}<small>${esc(a.글)} 기록 없음</small></span>${설정.보내기 ? `<button data-a="sendabs" data-v="${esc(a.번호)}">문자</button>` : ''}<button data-a="att" data-v="${esc(a.번호 + '|결석')}">결석</button><button data-a="att" data-v="${esc(a.번호 + '|보충 응시')}">보충 봄</button></div>`;
// ── 첫 화면 메뉴: 무엇을 하는 곳인지 이름 + 한 줄. 숫자는 지금 남은 것만
// 아이콘: 글자 없이 꽉 찬 면, 검정 판에 노랑 한 곳(UI 디자인 규칙 §2-1)
const 그림들 = {
  list: '<path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .7-.2 1z"/><circle class="노" cx="17.5" cy="6.5" r="3.5"/>',
  todo: '<rect class="노" x="3" y="4" width="6" height="6" rx="1.5"/><rect x="11" y="5" width="10" height="4" rx="1.5"/><rect x="3" y="14" width="6" height="6" rx="1.5"/><rect x="11" y="15" width="10" height="4" rx="1.5"/>',
  hwc: '<path d="M5 3h11a2 2 0 0 1 2 2v7a6 6 0 0 0-6 9H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path class="판" d="M6 6.5h9v1.8H6zM6 10.5h6v1.8H6z"/><circle class="노" cx="17.5" cy="17.5" r="4"/>',
  abs: '<circle cx="10" cy="7.5" r="4.5"/><path d="M2 21c0-4.5 3.5-7 8-7 1.3 0 2.5.2 3.5.6V21z"/><rect class="노" x="15" y="16" width="7" height="3.6" rx="1"/>',
  exam: '<path d="M5 4h14a2 2 0 0 1 2 2v2.5H3V6a2 2 0 0 1 2-2zM3 10.5h18V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><rect class="노" x="13" y="13" width="5.5" height="5.5" rx="1"/>',
  cls: '<circle cx="5" cy="9" r="3"/><circle cx="19" cy="9" r="3"/><path d="M0 20c0-4 2-6.5 5-6.5.9 0 1.7.2 2.4.6C6 15.5 5.3 17.5 5.3 20zM24 20c0-4-2-6.5-5-6.5-.9 0-1.7.2-2.4.6 1.4 1.4 2.1 3.4 2.1 5.9z"/><circle class="노" cx="12" cy="7" r="3.7"/><path class="노" d="M6.8 20c0-5 2-7.8 5.2-7.8s5.2 2.8 5.2 7.8z"/>'
}, 그림표 = a => `<svg viewBox="0 0 24 24" aria-hidden="true">${그림들[a]}</svg>`;
const 종이 = '<svg class="살" viewBox="0 0 60 60" aria-hidden="true"><path d="M4 28 56 4 29 36z"/><path d="M56 4 38 56 29 36z"/></svg>';
// 노란 칸 = 다음 상담 전화. 수업이 있든 쉬는 날이든 늘 먼저, 다 했어도 크기 그대로(12-28 18:18 선생님)
function 지금칸(전화) {
  if (!전화.length) return `<button class="지금" data-a="list"><small>${다음시험() ? '다음 상담' : '상담 전화'}</small><strong>${다음시험()?.이름 || '다 했어요'}</strong>${종이}</button>`;
  const x = 전화[0]; return `<button class="지금" data-a="open" data-v="${esc(x.id)}"><small>다음 전화</small><strong>${esc(x.이름)}</strong><em>${esc([x.반, 오른쪽(x)].filter(Boolean).join(', '))}</em>${x.점수 ? `<i>${esc(x.점수)}</i>` : 종이}</button>`;
}
// ── 담임반 두 칸: 이름·요일·비우는 달은 폰에서 고침(반이 바뀌면 [우리 반] → 담임반 칸 고치기). 아래는 처음 값일 뿐
const 요일들 = '월화수목금토일', 달키 = d => 키(d).slice(0, 7); let 반칸 = null;
const 첫칸 = () => [{ 학년: '고1', 이름: '1학년', 요일: 달키(new Date()) >= '2027-01' ? '화목토' : '', 빈달: '', 반: '' }, { 학년: '고2', 이름: '2학년', 요일: 달키(new Date()) >= '2027-02' ? '수금일' : '', 빈달: '2027-01', 반: '' }], 칸들 = () => 반칸 ? 반칸.map((c, i) => c.요일 || c.요일고침 ? c : { ...c, 요일: 첫칸()[i].요일 }) : 첫칸(); // 요일을 직접 고치지 않은 칸은 달이 바뀌면 처음 값을 따름
const 많은반 = 학년 => { const m = {}; for (const x of P.학생) if (!x.상담밖 && !x.쉼 && x.반 && String(x.학년).replace(/학년$/, '').endsWith(학년.slice(1))) m[x.반] = (m[x.반] || 0) + 1; return Object.keys(m).sort((p, q) => m[q] - m[p])[0] || ''; };
const 이은반 = c => 보반().find(b => b.이름 === (c.반 || 많은반(c.학년))), 오늘반 = c => c.요일.includes('일월화수목금토'[new Date().getDay()]), 빈칸 = c => c.빈달 === 달키(new Date());
function 반한칸(c, i) {
  if (빈칸(c)) return `<button class="빈" data-a="slot" data-v="${i}">${+c.빈달.slice(5) % 12 + 1}월부터</button>`;
  const b = 이은반(c), 온 = 오늘반(c), n = b ? b.학생.filter(x => !학(x.id)?.쉼).length : 0;
  return `<button class="${온 ? '온' : ''}" data-a="${b ? 'hwh' : 'slot'}" data-v="${b ? esc(b.이름) : i}"><strong>${esc(b?.이름 || c.이름)}</strong>${c.요일 ? `<small>${esc([...c.요일].join(' '))}</small>` : b ? `<small data-a="slot" data-v="${i}"><u>요일 넣기</u></small>` : ''}${b ? `<i>${n}<s>명</s></i>` : '<small><u>반 고르기</u></small>'}<span>${온 ? '오늘 수업' : ''}</span></button>`;
}
// 맨 아래 줄: 숫자 = 그 화면에 있는 줄 수(D-103)
function 메뉴() {
  const 전화 = 남은전화().length, L = 모든할일(), 일 = 할것(L).length + 놋일().length, 말 = 말할것(L).length, 결 = 결석들().length + 자남().length, 시 = 시험들()[0], 숙 = 남은검사();
  const 칸 = (a, 이름, 배, 읽) => `<button data-a="${a}"${a === S.v ? ' aria-current="page"' : ''} aria-label="${esc(읽)}">${그림표(a)}${이름}${배 ? `<u>${esc(배)}</u>` : ''}</button>`;
  return `${확인할것().length || 새연락().length ? `<div class="의띠">${확인할것().length ? `<button data-a="의보">확인할 공지 ${확인할것().length}</button>` : ''}${새연락().length ? `<button data-a="연보">새 연락처 ${새연락().length}</button>` : ''}</div>` : ''}<nav class="타">${칸('list', '전화', 전화, `상담 전화, 남은 것 ${전화}`)}${칸('todo', '할 일', 일 + 말, ['할 일', 일 && `남은 것 ${일}`, 말 && `말씀드릴 것 ${말}`].filter(Boolean).join(', '))}${칸('hwc', '숙제', 숙, `숙제 검사, 남은 반 ${숙}`)}${칸('abs', '결석', 결, `결석 확인 ${결}명`)}${칸('exam', '시험', 시 && 며칠(시.날짜) >= -14 ? 디(시.날짜) : '', `시험 일정${시 ? ', ' + 시.학교 + ' ' + 디(시.날짜) : ''}`)}${칸('cls', '우리 반', 0, '우리 반')}</nav>`;
}
// ── 자료 보기: 마지막 결과가 노트북 상태보다 먼저
// 노트북이 처리한 기록은 노트북 상태를 따른다(그 뒤 노트북에서 고친 것이 보이게)
const 내것 = id => 고침.findLast(e => !e.종류 && e.id === id && !e.무름), 결과 = id => { const e = 내것(id); return e && !처리됨(e) ? e : 학(id)?.폰기록; }, 학 = id => P.학생.find(x => x.id === id);
const 지트끝 = x => x.코드 === 'recorded'; // 폰은 '통화했나'로 나눔(12-27 22:10 선생님). '끝'(지트700까지, D-065)은 노트북 몫이라 줄에 작게만
const 끝남 = x => { const e = 결과(x.id); return 지트끝(x) || (e ? e.결과 === '상담함' : x.끝); };
const 날 = (n, d = new Date()) => { d = new Date(d); d.setDate(d.getDate() + n); return d; }, 글날 = d => `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})`, 키 = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const 때 = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
function 오른쪽(x) { const e = 결과(x.id), g0 = 걸음(x); if (g0) return g0.글; if (지트끝(x)) return '지트700 끝'; if (e) return e.결과 === '상담함' ? '지트700 남음' : e.결과 === '다시 걸기' ? 글날(때(e.날짜)) + ' 다시' : e.결과; if (x.쉼) return '휴회'; if (x.끝) return '지트700 남음'; const d = 때(x.기한); if (!d) return ''; const g = 키(d), o = 키(new Date()); return g < o ? 글날(d) + ' 지남' : g === o ? '오늘까지' : 글날(d) + '까지'; }
const 디 = d => { const n = Math.round((때(d) - 때(키(new Date()))) / 864e5); return n < 0 ? '끝남' : n ? 'D-' + n : '오늘'; };
const 시험들 = () => (P.시험일정 || []).filter(e => e.날짜 >= 키(new Date()));
const 시험줄 = () => 시험들().map(e => { const L = e.학생.map(학).filter(Boolean); return `<div class="row"><b>${esc(e.학교)} ${esc(e.학년)}</b><span class="n">${esc(디(e.날짜))}<small>${esc(글날(때(e.날짜)))}</small></span><span class="s">${esc([e.과목 || '수학', L.length ? `내 학생 ${L.length}명 · ${L.map(x => x.이름).join(', ')}` : '내 학생 없음'].join(' · '))}</span></div>`; }).join('') || '<p class="s" style="padding:26px 0">앞으로 잡힌 시험이 없습니다. 노트북 내신 기간 표에 넣으면 여기에도 나옵니다.</p>';
// 반 이름 아래: 다음 수업(진도표)과 받은 공지에서 온 반 메모
const 반말 = b => { const 오 = 키(new Date()), z = Object.entries(P.반정보?.[b]?.진도 || {}).filter(([d]) => d >= 오).sort()[0]; return [z && `<p class="반말"><b>${z[0] === 오 ? '오늘' : 글날(때(z[0]))} 수업</b> ${esc(z[1])}</p>`, ...(P.반메모?.[b] || []).slice(0, 3).map(m => `<p class="반말">${esc(m.글)}${m.때 ? ` <small>${글날(때(m.때)).replace(/\(.*/, '')}</small>` : ''}</p>`)].filter(Boolean).join(''); };
const 반줄 = () => { const L = P.학생.filter(x => !x.쉼), 이 = 반이름들(), 숨 = 이.filter(숨김); return [...이.filter(b => !숨김(b)), ...(L.some(x => !x.반) ? [''] : [])].map(b => { const m = L.filter(x => x.반 === b), n = 반들().find(r => r.이름 === b)?.학생.length || 0; return `<h2 class="반머">${esc(b || '반 없음')}${b ? `<button data-a="hide" data-v="${esc(b)}">숨기기</button>` : ''}</h2>${반말(b)}` + (m.map(x => 한줄(x, '', false)).join('') || `<p class="s">${n}명</p>`); }).join('') + (숨.length ? `<details class="숨칸"${S.숨펼 ? ' open' : ''}><summary>숨긴 반 ${숨.length}</summary>${숨.map(b => `<div class="일 결"><span><em>${esc(b)}</em></span><button data-a="show" data-v="${esc(b)}">다시 보이기</button></div>`).join('')}</details>` : ''); };
// (2027-01-01 선생님) 남은 전화가 없고 그 시험 철이 지났으면 저절로 다음 시험으로. 철: 1~5월 1학기 중간 · 6~8월 1학기 기말 · 9~11월 2학기 중간 · 12월 2학기 기말
const 다음시험 = () => { const m = /(\d{4})\D*([12])\s*학기\s*(중간|기말)/.exec(P.시험 || ''), d = new Date(), 달 = d.getMonth() + 1, 철 = 달 < 6 ? 0 : 달 < 9 ? 1 : 달 < 12 ? 2 : 3; return m && d.getFullYear() * 4 + 철 > m[1] * 4 + (m[2] - 1) * 2 + (m[3] === '기말' ? 1 : 0) && !남은전화().length ? { 해: d.getFullYear(), 이름: ['1학기 중간', '1학기 기말', '2학기 중간', '2학기 기말'][철] } : null; };
const 남은전화 = () => { const o = 키(new Date()), 순 = x => { const e = 결과(x.id), g = 걸음(x); if (g) return g.순; return !e ? 0 : e.결과 === '다시 걸기' && e.날짜 <= o ? -1 : 1; }; return P.학생.filter(x => !x.쉼 && !x.상담밖 && !끝남(x)).map((x, i) => [순(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]); };
function 줄들() {
  if (S.v === 'find' && !S.q.trim()) return '';
  const q = S.q.replace(/\s/g, ''), 대상 = P.학생.filter(x => !x.쉼 && !x.상담밖); let L;
  if (q) L = P.학생.filter(x => x.이름.includes(q) || 핵심.초성(x.이름).includes(q)); else if (S.tab === 1) L = 대상.filter(끝남).sort((a, b) => 지트끝(a) - 지트끝(b));
  else L = 남은전화();
  return L.map((x, k) => 한줄(x, !q && !S.tab && !k ? ' next' : '')).join('') || `<p class="s" style="padding:26px 0">${q ? '그런 이름이 없습니다.' : S.tab ? '아직 통화한 학생이 없습니다.' : 다음시험() ? '지금은 전화할 학생이 없습니다. 시험이 끝나고 노트북에서 상담을 열면 여기에 나옵니다.' : '전화할 학생이 없습니다.'}</p>`;
}
const 한줄 = (x, 꼴, 반 = true) => `<button class="row${typeof 꼴 === 'string' ? 꼴 : ''}" data-a="open" data-v="${esc(x.id)}"><b>${esc(x.이름)}</b><span class="n">${esc(x.점수 || '–')}<small>${esc(오른쪽(x))}</small></span><span class="s">${esc([반 !== false && x.반, x.학교, x.코드 === 'wait' ? '시험지 아직' : '', 말할것(할일들(x)).length ? `말씀드릴 것 ${말할것(할일들(x)).length}` : ''].filter(Boolean).join(' · '))}</span></button>`;
// 할 말 한 장에 한 문장. 차례: 지난 통화 뒤 한 일 → 먼저 묻기 → 할 말 → 전할 소식
const 말장 = x => [...(말할것(할일들(x)).length ? [['한일']] : []), ...x.묻기.map(t => ['먼저 묻기', t]), ...x.장.map(t => ['', t]), ...(소식(x).length ? [['소식']] : [])], 크기 = n => Math.round(Math.max(17, Math.min(24, 24 - (n - 35) * 7 / 80)));
// n일 만의 통화: 노트북이 준 마지막 학부모 상담 날(consult.last_talk), 폰에서 [상담함]을 누른 날이 더 가까우면 그것
const 상담날 = x => { const e = 결과(x.id), L = [x.상담 ? x.상담.날 : (x.통화[0]?.때 || '').slice(0, 10), e?.결과 === '상담함' && e.시각 ? 키(new Date(e.시각)) : ''].filter(Boolean).sort(); return L.pop() || ''; };
const 만남 = x => { const d = 때(상담날(x)); if (!d) return x.상담 || x.통화.length ? '상담 기록 없음' : ''; const n = 며칠(키(d)); return n < 1 ? '오늘 통화함' : `${n}일 만의 통화`; };
const 상태칸 = () => `<details><summary>앱 상태</summary><p class="s">판 ${판} · 오프라인 파일 ${esc(상태.파일 ?? '확인 중')} · 아이콘으로 열림 ${상태.서 ? '예' : '아니오'} · 저장 유지 ${상태.남 ? '예' : '아니오'}${상태.오류 ? '<br>' + esc(상태.오류) : ''}</p>${P ? `<p class="s">폰에만 있는 기록 ${고침.filter(e => !처리됨(e)).length}개</p>${시험중 ? '' : '<button data-a="file">자료 새로 불러오기</button>'}<button data-a="wipe">${S.지움 ? '한 번 더 누르면 자료와 기록이 모두 지워짐' : '폰에서 모두 지우기'}</button>` : ''}<button data-a="smst">보내기 시험 1 · 문자 창</button><button data-a="kakaot">보내기 시험 2 · 카톡</button>${설정.clientId && !시험중 && !연결 ? '<button data-a="teston">Dropbox 연결 시험 (가짜 학생)</button>' : ''}</details>`;
const 찾기칸 = () => `<input class="find 돋" id="q" type="text" enterkeyhint="search" autocorrect="off" value="${esc(S.q)}" placeholder="이름 찾기 (초성도 됨)" aria-label="학생 이름 찾기" autocomplete="off">`;
const 뒤로 = { home: '메뉴', list: '상담 전화', cls: '우리 반', find: '이름 찾기' }, 온데 = () => 뒤로[S.뒤] ? S.뒤 : 'home', 꺾 = '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg>';
// 위 줄: 넘겨 온 화면은 ‹ 이전 화면 이름(내리면 작은 제목이 따라옴), 아래에서 올라온 창은 손잡이 + 닫기
const 바 = (a, 글, 제목 = '') => 시트(S.v) ? `<div class="바 창"><i></i><button class="back" data-a="${a}">${a === 'again2' ? 글 : '닫기'}</button></div>` : `<div class="바"><button class="back" data-a="${a}">${꺾}${글}</button><b data-t="${제목}"></b></div>`;
const 화면 = {
  home() {
    if (!P) return `${연결시험줄()}<div id="새판">${새판줄()}</div><h1>상담</h1><p style="margin:10px 0 22px">노트북에서 만든 상담 자료를 한 번 불러오면, 그다음부터는 인터넷 없이도 열립니다.</p>${말 === '암호' ? 암호칸() : 말 ? `<p role="status" style="margin-bottom:14px;font-weight:700">${esc(말)}</p>` : ''}${말 === '암호' ? '' : 연결 ? '<button class="go" data-a="login">Dropbox 로그인</button>' : '<button class="go" data-a="file">상담 자료 불러오기</button><p class="s" style="margin-top:12px">파일 이름: 폰상담.json</p>'}<div style="margin-top:auto"></div>${상태칸()}`;
    const 할말 = 말 === '로그인' ? '<button class="sec" style="width:100%" data-a="login">Dropbox 로그인</button>' : 말 === '암호' ? 암호칸() : 말 ? `<p role="status">${esc(말)}</p>` : '', 전화 = 남은전화(), d = new Date();
    return `<div class="첫판"><div class="머"><button class="날" data-a="info" aria-label="앱 상태"><b>${d.getMonth() + 1}월 ${d.getDate()}일</b> ${'일월화수목금토'[d.getDay()]}요일<small id="맞춤">${esc(맞춤글())}</small></button><button data-a="find" aria-label="이름 찾기"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg></button></div>${지금칸(전화)}<div class="알">${연결시험줄()}<div id="새판">${새판줄()}</div>${할말}</div><div class="둘">${칸들().map(반한칸).join('')}</div></div>`;
  },
  list() {
    const 대상 = P.학생.filter(x => !x.쉼 && !x.상담밖), n = 대상.filter(끝남).length, 다음 = 다음시험();
    if (다음 && !대상.length) return `${연결시험줄()}<div id="새판">${새판줄()}</div>${바('home', '메뉴', '상담 전화')}<h1>상담 전화</h1><p class="s">다음 상담은 ${다음.해} ${다음.이름}</p>${찾기칸()}<div id="rows">${줄들()}</div><div style="height:30px"></div>`;
    return `${연결시험줄()}<div id="새판">${새판줄()}</div>${바('home', '메뉴', '상담 전화')}<div class="top"><h1>상담 전화</h1><span class="n">${n} / ${대상.length}</span></div><p class="s">${esc(P.시험)}${다음 ? ` 끝 · 다음은 ${다음.해} ${다음.이름}` : ''}</p>${찾기칸()}<div class="tabs" data-k="${S.tab || 0}"><button data-a="tab" data-v="0" aria-pressed="${!S.tab}">전화 남음 ${대상.length - n}</button><button data-a="tab" data-v="1" aria-pressed="${S.tab === 1}">통화함 ${n}</button></div>${설정.보내기 && !S.tab && 보낼차례().length ? `<button class="news" style="margin:10px 0 0" data-a="sendall">상담 전 글, 한 명씩 보내기 <b>${보낼차례().length}명</b> ›</button>` : ''}<div id="rows">${줄들()}</div><div style="height:30px"></div>`;
  },
  find() { return `${바('home', '메뉴', '이름 찾기')}${찾기칸()}<div id="rows">${줄들()}</div>`; },
  info() { return `${바('home', '')}<h1>앱 상태</h1><p class="s">노트북 자료 ${esc(P?.만든때.slice(5, 16) || '없음')}</p>${상태칸().replace('<details>', '<details open>')}`; },
  slot() { const c = 칸들()[S.칸], b = 이은반(c)?.이름; return `${바('slotx', '')}<h1>${c.학년.slice(1)}학년 담임반</h1><div class="chips">${보반().map(r => `<button data-a="slotb" data-v="${esc(r.이름)}" aria-pressed="${r.이름 === b}">${esc(r.이름)}</button>`).join('')}</div><h2 style="font-size:16px;margin-top:24px">수업 요일</h2><div class="요">${[...요일들].map(d => `<button data-a="slotd" data-v="${d}" aria-pressed="${c.요일.includes(d)}">${d}</button>`).join('')}</div><label class="기한줄" style="margin-top:22px"><span>이 달은 비우기</span><input id="빈달" type="month" value="${esc(c.빈달)}"></label>${b ? `<h2 style="font-size:16px;margin:22px 0 6px">수업 영상 재생목록</h2><div class="링칸">${목록칸(b)}</div>` : ''}<div class="foot"><button class="go" data-a="slotx">완료</button></div>`; },
  exam() { return `${바('home', '메뉴', '시험 일정')}<h1>시험 일정</h1>${시험줄()}<div style="height:30px"></div>`; },
  cls() { return `${바('home', '메뉴', '우리 반')}<h1>우리 반</h1><div class="chips">${칸들().map((c, i) => `<button data-a="slot" data-v="${i}">${c.학년.slice(1)}학년 칸 고치기</button>`).join('')}</div>${설정.단체 ? `<button class="news" style="margin-top:10px" data-a="grp">안내 · 링크 단체로 보내기 <b>${단.간.length && 단.글.trim() && 단남().length ? `${단남().length}명 남음` : ''}</b> ›</button>` : ''}${반줄() || '<p class="s" style="padding:26px 0">학생이 없습니다.</p>'}<div style="height:30px"></div>`; },
  abs() { const L = 결석들(); return `${바('home', '메뉴', '결석 확인')}<h1>결석 확인</h1>${L.length ? `<section class="할">${L.map(결석줄).join('')}</section>` : 자남().length ? '' : '<p class="s" style="padding:26px 0">확인할 학생이 없습니다.</p>'}${자료칸()}<div style="height:30px"></div>`; },
  stu() {
    const x = 학(S.i), e = 결과(x.id), 묶 = (t, a, c = '') => a.length ? `<dt>${t}</dt>${a.map(y => `<dd class="${c}">${esc(y)}</dd>`).join('')}` : '', ㅌ = S.탭 || 0;
    const 일 = 할일들(x), 말씀 = 말할것(일), 남 = 할것(일), 지난 = 일.filter(h => h.상태 === '전함'), 소 = 소식(x), 장 = 말장(x), 문 = `<button class="sec 넣" data-a="add">통화 기록·할 일 넣기</button>`;
    const 큰 = (y, 머) => `<section><button class="말" data-a="next" style="font-size:${크기(y.length)}px">${머 ? `<small>${머}</small>` : ''}<span>${esc(y)}</span></button></section>`;
    const 몸 = [() => `<div class="deck" tabindex="0" aria-label="할 말, 누르거나 옆으로 넘기기">${장.map(([꼴, y]) => 꼴 === '한일' ? `<section><p class="s">지난 통화 뒤 한 일</p>${말씀.map(h => `<button class="chk" data-a="fed" data-v="${esc(x.id + '|' + h.번호)}" aria-pressed="false"><i></i><span>${esc(h.글)}${h.결과 ? `<small>→ ${esc(h.결과)}</small>` : ''}</span></button>`).join('')}</section>` : 꼴 === '소식' ? `<section><p class="s">전할 소식</p>${소.map(n => `<button class="chk" data-a="told" data-v="${esc(n.id)}" aria-pressed="${전했나(x, n)}"><i></i><span>${esc(n.글)}${n.자세히 ? `<small>${esc(n.자세히)}</small>` : ''}</span></button>`).join('')}</section>` : 큰(y, 꼴)).join('') || '<section><p class="s">적어 둔 할 말이 없습니다.</p></section>'}</div><div class="bars" aria-hidden="true">${'<i></i>'.repeat(Math.max(1, 장.length))}</div>`,
      () => `<div class="목">${남.map(h => 할줄(h, false)).join('') || '<p class="s 없">남은 약속이 없습니다.</p>'}${지난.length ? `<dl>${묶('말씀드린 것', 지난.slice(-5).map(h => h.글 + (h.결과 ? '\n→ ' + h.결과 : '')), '작')}</dl>` : ''}${문}</div>`,
      () => `<div class="목"><dl>${묶('폰에 남긴 기록', e ? [[e.결과, e.날짜 && 글날(때(e.날짜))].filter(Boolean).join(' · ')] : [])}${e && 내것(x.id)?.결과 === e.결과 ? '<dd><button class="무름" data-a="undo2">되돌리기</button></dd>' : ''}${x.통화.map(c => 묶(esc([글날(때(c.때)), c.길이].filter(Boolean).join(' · ')), [c.글], '작')).join('') || '<p class="s 없">지난 통화 글이 없습니다.</p>'}</dl>${문}</div>`,
      () => `<div class="목"><dl>${묶('학생', [[x.반, x.학교, x.학년].filter(Boolean).join(' · '), x.시험일 && `시험 ${글날(때(x.시험일))} ${디(x.시험일)}`].filter(Boolean))}${묶('점수', [[x.점수 && x.점수 + '점', x.등급 && x.등급 + '등급', x.지난 && '지난번 ' + x.지난.점수].filter(Boolean).join(' · ')].filter(Boolean))}${묶('메모', (x.메모 || []).map(m => m.글 + (m.때 ? ` (${글날(때(m.때)).replace(/\(.*/, '')})` : '')))}${묶('특징', x.태그.length ? [x.태그.join('\n')] : [])}${묶('요점', x.요점)}${묶('다음 할 일', x.다음 ? [x.다음] : [])}${묶('최근 채점', (x.채점 || []).map(t => `${글날(때(t.날짜))} ${t.이름}\n${t.확인전 ? '답 확인 전' : `${t.맞음}/${t.문항} · ${t.점}% · 반 평균 ${t.반}%`}${t.클리닉 ? ' · 클리닉 나감' : ''}`), '작')}${(h => 묶('숙제', [h.기록.slice(0, 6).map(r => `${글날(때(r.날)).replace(/\(.*/, '')} ${r.값}`).join(' · '), h.밀림.length && `밀린 ${h.밀림.length} · ${h.밀림.map(m => m.글).join(', ')}`].filter(Boolean), '작'))(숙제(x.id))}${묶('밀린 숙제', 반들().filter(b => b.학생.some(y => y.id === x.id)).flatMap(b => [...지난것(b.이름), ...(숙끝(b.이름) ? 이번것(b.이름) : [])].map(z => [z, 안한(x.id, z)]).filter(q => q[1].length).map(([z, L]) => `${날책(z)} ${쪽글(L)}`)), '작')}${묶('반보다 약한 단원', (x.약한 || []).length ? [x.약한.join('\n')] : [])}${묶('상태', [x.상태].filter(Boolean), '작')}</dl><button class="news" data-a="num">전화번호 <b>${[번호들[x.id] && '학부모', 번호들[x.id + '|학생'] && '학생'].filter(Boolean).join(', ') || '없음'}</b> ›</button>${설정.보내기 ? `<button class="news" data-a="send">문자 · 카톡 보내기 <b>${보냄글(x.id)}</b> ›</button>` : ''}</div>`][ㅌ]();
    return `<div class="위"><div class="뒤줄"><button class="back" data-a="out">${꺾}${뒤로[온데()]}</button><span>${esc(x.반)}</span></div><p>${esc(만남(x))}</p><h1>${esc(x.이름)}</h1><div class="낱${x.점수 ? '' : ' 넓'}">${x.태그.slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('')}</div>${x.점수 ? `<i>${esc(x.점수)}</i>` : 종이}</div>
<div class="아래"><div class="탭">${['할 말', '약속', '지난 통화', '자료'].map((t, i) => `<button data-a="stab" data-v="${i}" aria-pressed="${i === ㅌ}">${t}${i === 1 && 남.length ? `<u>${남.length}</u>` : ''}</button>`).join('')}</div>${몸}<div class="걸"><button class="go" data-a="call" data-v="${esc(x.id)}">통화하기${(g => g ? `<small>${esc(g.글)}</small>` : '')(걸음(x))}</button><div class="two"><button class="sec" data-a="help">막힐 때</button><button class="sec" data-a="end">통화 끝</button></div></div></div>`;
  },
  num() { const x = 학(S.i), 학열 = x.id + '|학생'; return `${바('stu', '')}<h1>${esc(x.이름)} 전화번호</h1><p class="s">노트북 학생정보의 번호가 저절로 들어와요. 여기서 고치면 이 폰에서는 고친 번호를 써요</p><label class="번줄"><span>학부모</span><input id="번부" type="text" inputmode="tel" value="${esc(번호들[x.id] || '')}" placeholder="010" autocomplete="off"></label><label class="번줄"><span>학생</span><input id="번학" type="text" inputmode="tel" value="${esc(번호들[학열] || '')}" placeholder="010" autocomplete="off"></label><p class="s" role="status" style="min-height:22px;margin-top:8px">${esc(S.번알 || '')}</p><button class="sec" style="width:100%" data-a="vcf">연락처 파일에서 모두 가져오기</button><div class="foot two"><button class="sec" data-a="numgo" data-v="${esc(학열)}">학생에게</button><button class="go" data-a="numgo" data-v="${esc(x.id)}">학부모께 전화</button></div>`; },
  hwc() { return `${바('home', '메뉴', '숙제 검사')}<h1>숙제 검사</h1>${보반().map(b => { const d = 이번날(b.이름), 덜 = d ? b.학생.filter(x => 셈(x.id, 이번것(b.이름))).length : 0; return `<button class="row" data-a="hw" data-v="${esc(b.이름)}"><b>${esc(b.이름)}</b><span class="n">${d ? 덜 : '–'}<small>${d ? '덜 한 학생' : ''}</small></span><span class="s">${d ? `${월일(d)} 숙제 · ${숙끝(b.이름) ? '검사 끝' : '검사 전'}` : '검사할 숙제 없음'}</span></button>`; }).join('')}<div style="height:30px"></div>`; },
  hw() {
    const L = 그반().학생, d = 이번날(S.반), 끝 = d && 숙끝(S.반), 오늘것 = 낸숙제(S.반).filter(x => x.날 >= 키(new Date()));
    const 머 = `<div class="숙위"><button class="back" data-a="hwo" aria-label="${S.숙온 ? '메뉴로' : '반 고르기로'}">${꺾}</button><strong>${esc(S.반)}</strong><span>${d ? 월일(d) : ''}</span><button class="낼" data-a="hwg" aria-label="오늘 낸 숙제">+</button></div>`;
    if (!d) return `${머}<div class="숙빈"><p>${오늘것.length ? '오늘 낸 숙제는<br>다음 수업에 검사해요' : '낸 숙제가 없어요'}</p></div><button class="go" data-a="hwg">오늘 낸 숙제</button>`;
    return `${머}<div class="굴칸 숙이${끝 ? ' 끝' : ''}">${L.map(x => { const t = 숙글(x.id, S.반); return `<button data-a="hws" data-v="${esc(x.id)}" class="${t ? '' : '됨'}"><b>${esc(x.이름)}</b><small>${esc(t)}</small></button>`; }).join('')}</div><button class="go" data-a="hwend">${끝 ? `${L.filter(x => !숙글(x.id, S.반)).length}명 다 함` : '나머지는 다 했음'}</button>`;
  },
  hws() {
    const x = 그반().학생.find(x => x.id === S.숙생) || { 이름: '' }, 줄 = (z, t, ps) => `<div class="숙책" data-z="${esc(z.id)}"><button data-a="hwb1" data-v="${esc(z.id)}">${esc(t)}<small></small></button><div>${ps.map(p => `<i data-a="hwp" data-v="${p}" role="button" aria-label="${p}쪽">${p}</i>`).join('')}</div></div>`;
    const 밀 = (S.밀칸 || []).map(([i, ps]) => [숙찾(i), ps]).filter(([z]) => z);
    return `<div class="숙위"><button class="back" data-a="hwb" aria-label="목록으로">${꺾}</button><strong>${esc(x.이름)}</strong><button class="결석" data-a="hwab" aria-pressed="${숙결(S.숙생, S.반)}">결석</button></div><div class="굴칸 숙판">${이번것(S.반).map(z => 줄(z, 책글(z), z.쪽)).join('')}${밀.length ? `<h2>${S.밀다 ? '지난 숙제' : '밀린 숙제'}</h2>${밀.map(([z, ps]) => 줄(z, 날책(z), ps)).join('')}` : ''}${!S.밀다 && 지난것(S.반).length ? '<button class="다봄" data-a="hwall">지난 숙제 모두</button>' : ''}</div><button class="go" data-a="hwb">됐음</button>`;
  },
  hwg() {
    const q = S.낼, 칸 = (a, b) => `<div class="칸줄">${잇쪽(a, b).map(p => `<button data-a="hwgp" data-v="${p}" aria-label="${p}쪽">${p}</button>`).join('')}</div>`;
    if (q.끝) return `<div class="낸끝" role="status"><p>${낼줄().length ? '저장했어요' : '숙제를 지웠어요'}</p>${낼줄().length ? `<img src="${낼주소}" alt="${esc(낼글())}"><button class="go" data-a="hwgs">단톡방에 이미지 보내기</button>` : ''}<div class="두단"><button data-a="hwgc"${낼줄().length ? '' : ' hidden'}>글로 복사</button><button data-a="hwge">고치기</button><button data-a="hwgx">닫기</button></div></div>`;
    const 판 = k => q.연 !== k ? '' : `<div class="굴칸 칸판">${k !== 'P' ? q.단원[k].map(([n, a, b]) => `<h2>${n}</h2>${칸(a, b)}`).join('') : `<h2>${q.프 ? esc(q.프.이름) : '프린트 몇 쪽까지'}</h2>${칸(1, Math.max(q.프?.쪽수 || 12, ...(q.R.P || [])))}`}</div>`, 줄 = k => `<div class="낼줄"><button data-a="hwgk" data-v="${k}" aria-expanded="${q.연 === k}"></button><button class="지움" data-a="hwgz" data-v="${k}" hidden>지우기</button></div>`;
    return `<div class="숙위 낼위"><button class="back" data-a="hwgx" aria-label="숙제 검사로">${꺾}</button><div><strong>오늘 낸 숙제</strong><button data-a="hwgd" aria-label="${긴날(q.날)}, 다른 수업 날로 바꾸기">${긴날(q.날)}</button></div></div>${q.과 ? '<div class="낼줄"><button data-a="hwgh"></button></div>' : ''}${줄('S')}${판('S')}${줄('G')}${판('G')}${줄('P')}${판('P')}${q.연 ? '' : '<div style="flex:1"></div>'}<button class="go" data-a="hwgo">저장</button>`;
  },
  help() { const x = 학(S.i); return `${바('stu', '')}<h1>막힐 때</h1><div class="chips">${Object.keys(x.막힘).map(t => `<button data-a="say" data-v="${esc(t)}" aria-pressed="${S.say === t}">${esc(t)}</button>`).join('')}</div><p class="ans" aria-live="polite">${S.say ? esc(x.막힘[S.say]) : '<span class="s" style="font-weight:400">방금 들은 말과 비슷한 것을 누르세요.</span>'}</p><div class="foot two"><button class="sec" data-a="stu">돌아가기</button><button class="go" data-a="end">통화 끝</button></div>`; },
  end() { return `${바('stu', '')}<h1>어떻게 됐나요?</h1><p class="s">누르면 바로 저장됩니다</p><div class="pick"><button data-a="r" data-v="상담함">상담함<span>통화함으로 옮김</span></button><button data-a="r" data-v="안 받음">안 받음<span>목록 아래로</span></button></div><h2 style="font-size:16px;margin-top:24px">다시 걸기</h2><div class="chips">${[1, 2, 3, 7].map(n => `<button data-a="again" data-v="${키(날(n))}">${n === 1 ? '내일 ' : ''}${글날(날(n))}</button>`).join('')}</div>`; },
  prom() { const 뒤 = S.넣기; return `${뒤 ? `${바('stu', '')}<h1>통화 기록·할 일 넣기</h1>` : `${바('skip', '')}<h1>${esc(학(S.i).이름)} · 저장됨</h1>`}<p class="s">약속한 것을 한 줄씩 적거나, 에이닷 통화 요약을 통째로 붙여 넣으세요. [할 일]에 들어가고, 다음 통화 때도 보입니다.</p><label class="기한줄"><span>통화한 날</span><input id="통화한날" type="date" value="${esc(S.통화 || 키(new Date()))}" max="${키(new Date())}"></label><textarea id="약속" placeholder="예: 목요일까지 보충 시간 문자" aria-label="약속한 것 또는 통화 요약">${esc(S.글 || '')}</textarea><div class="foot"><button class="go" data-a="done">완료</button></div>`; },
  picks() { return `${바('again2', '다시 적기')}<h1>할 일로 넣을 것</h1><p class="s">${S.후보.length ? '약속처럼 보이는 줄입니다. 빼거나 더할 것을 누르세요.' : '할 일로 보이는 줄이 없어요. [다시 적기]에서 한 줄로 적어 주세요.'}</p><div>${S.후보.map((h, i) => `<button class="chk" data-a="pick" data-v="${i}" role="checkbox" aria-checked="${h.켬}" data-on="${h.켬 ? 1 : 0}"><i></i><span style="font-size:17px;font-weight:500">${esc(h.글)}${핵심.기한(h.글, S.통화) ? `<small>${글날(때(핵심.기한(h.글, S.통화)))}까지</small>` : ''}</span></button>`).join('')}</div><div class="foot"><button class="go" data-a="keep">${넣을글()}</button></div>`; },
  grp() { const 반칸 = S.단문 ? `<div class="chips">${보반().map(b => `<button data-a="grpb" data-v="${esc(b.이름)}" aria-pressed="${단.반.includes(b.이름)}">${esc(b.이름)}</button>`).join('')}</div>${단생().length ? `<p class="s" style="margin-top:16px">안 보낼 학생은 눌러서 빼기</p><div class="chips">${단생().map(x => `<button data-a="grps" data-v="${esc(x.id)}" aria-pressed="${!단.뺀.includes(x.id)}">${esc(x.이름)}${단.간.includes(x.id) ? ' ✓' : ''}</button>`).join('')}</div>` : ''}` : ''; return `${바('cls', '우리 반', '단체로 보내기')}<div class="top"><h1>단체로 보내기</h1>${단.글 || 단.반.length ? '<button class="무름" data-a="grpx">새로 쓰기</button>' : ''}</div><textarea id="단글" aria-label="단체로 보낼 글" style="min-height:180px" placeholder="안내 글과 링크를 붙여 넣으세요">${esc(단.글)}</textarea>${반칸}<div class="foot" id="단추">${단단추()}</div>`; },
  send() { const i = S.보i, 이 = 이름(i), 때보 = 보낸[보열(i, S.보종)]; return `${바('sendx', '')}<h1>${esc(이)} 학부모님께</h1>${S.보종 === '단' ? `<p class="s">단체 글 · 남은 학생 ${단남().length}명</p>` : S.보줄 ? `<p class="s">상담 전 글 · 남은 학생 ${보낼차례().length}명</p>` : `<div class="chips">${Object.entries(보종).filter(([k]) => k !== '결' || S.보결).map(([k, v]) => `<button data-a="sendk" data-v="${k}" aria-pressed="${S.보종 === k}">${v}</button>`).join('')}</div>`}<textarea id="보낼" aria-label="보낼 글" style="min-height:210px">${esc(S.보글)}</textarea><input class="find" id="받는" type="text" inputmode="tel" value="${esc(번호들[i] || '')}" placeholder="번호 (비우면 문자 창에서 이름으로 찾기)" aria-label="받는 분 번호, 이 폰에만 저장" autocomplete="off"><div class="foot"><div class="two"><button class="sec" data-a="kakao">카톡</button><button class="${S.보연 ? 'sec' : 'go'}" data-a="sms">문자</button></div>${S.보연 === 2 ? '<p class="s" role="status" style="text-align:center;padding-top:8px">글을 복사했어요. 카톡에서 붙여 넣으세요.</p>' : ''}${S.보연 ? `<button class="go" style="margin-top:10px" data-a="sent">보냈어요${S.보줄 && (S.보종 === '단' ? 단남() : 보낼차례()).length > 1 ? ' · 다음 학생' : ''}</button>` : 때보 ? `<p class="s" style="text-align:center;padding-top:8px">${글날(때(때보))}에 보냄</p>` : ''}</div>`; },
  todo() { const 묶 = 일묶음들(), 놋 = 놋일(), n = 묶.slice(0, 3).reduce((s, [, L]) => s + L.length, 0); return `${바('home', '메뉴', '할 일')}<div class="묶머 사"><h2>${사진줄.length ? `사진 ${사진줄.length}장 기다리는 중` : '공지 · 시간표 사진'}</h2><button data-a="사진">사진 넣기</button></div><div class="굴칸">${(놋.length ? `<div class="묶머"><h2>수업 · 학원 일 ${놋.length}</h2></div><div class="묶">${놋.map(놋줄).join('')}</div>` : '') + 묶.map(([t, L], i) => L.length ? `<div class="묶머"><h2>${t} ${L.length}</h2><button data-a="allok" data-v="${i}">${i === 3 ? '모두 말씀드림' : '모두 확인'}</button></div><div class="묶">${L.map(h => 할줄(h)).join('')}</div>` : '').join('') || '<p class="s" style="padding:26px 0">남은 것이 없습니다.</p>'}</div>${n ? `<div class="foot"><button class="go" data-a="allok" data-v="all">남은 ${n}개 모두 확인함</button></div>` : ''}`; },
  item() { const h = 찾은일(); return `${바('back', '뒤로')}<p class="s">${esc([h.x.이름, h.x.반, h.때 && 글날(때(h.때)) + ' 통화'].filter(Boolean).join(' · '))}</p><p style="font-size:22px;font-weight:700;line-height:1.45;margin:4px 0 14px">${esc(h.글)}</p><label class="기한줄"><span>기한${늦음(h) ? ` · ${며칠(h.날)}일 지남` : ""}</span><input id="기한" type="date" value="${esc(h.날)}" aria-label="기한 날짜"></label><p class="s">어떻게 됐는지 한 줄 (안 적어도 됨) · 다음 통화 때 이대로 보입니다</p><input class="find" id="결과" type="text" value="${esc(h.결과)}" placeholder="예: 숙제 끝까지 해 옴" aria-label="어떻게 됐는지" autocomplete="off"><div class="chips"><button data-a="goto" data-v="${esc(h.x.id)}">학생 화면</button>${h.상태 !== '할' ? '<button data-a="mark" data-v="할">아직 안 함으로</button>' : ''}<button data-a="mark" data-v="뺌">할 일에서 빼기</button></div><div class="foot two"><button class="sec" data-a="mark" data-v="전함">말씀드림</button><button class="go" data-a="mark" data-v="함">확인함</button></div>`; }
};
const 넣을글 = () => { const n = S.후보.filter(h => h.켬).length; return n ? `할 일 ${n}개 넣기` : '넣지 않고 마치기'; };
const 알림줄 = () => `${S.toast ? `<div class="toast 뜬" id="알림" role="status"><span>${esc(S.일말 || `${학(S.toast)?.이름} · ${내것(S.toast)?.결과}`)}</span>${S.toast === '-' && !S.되 ? '' : '<button data-a="undo">되돌리기</button>'}</div>` : ''}`;
const 덱 = () => app.querySelector('.deck'), 막대 = () => app.querySelectorAll('.bars i').forEach((e, j) => e.classList.toggle('on', j <= S.k));
// 시계 줄 색: 아이폰은 판마다 theme-color 또는 바탕색을 보므로 둘 다 맞춤(바탕색은 body.노랑). 있던 줄의 값만 바꾸면 안 읽는 판이 있어 새로 끼움
const 위색 = (노, 종) => { document.documentElement.classList.toggle('노랑', 노); document.documentElement.classList.toggle('종이', !!종); const 색 = 노 ? '#FFC72C' : 종 ? '#F5F3ED' : matchMedia('(prefers-color-scheme:dark)').matches ? '#0E0E0E' : '#F6F6F4', L = document.querySelectorAll('meta[name=theme-color]'); if (L.length === 1 && L[0].content === 색) return; L.forEach(m => m.remove()); document.head.append(Object.assign(document.createElement('meta'), { name: 'theme-color', content: 색 })); };
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => 위색(document.body.classList.contains('노랑'), document.body.classList.contains('종이')));
// 맨 아래 메뉴는 화면 밖에 따로 두어 화면이 넘어가도 제자리(12-29 22:04 선생님). 통화 · 반 숙제 검사 · 이름 찾기 · 단체 글에서는 자리를 비켜 줌
const 독 = Object.assign(document.createElement('div'), { id: '독', hidden: true }), 독있 = v => ['home', 'list', 'todo', 'hwc', 'abs', 'exam', 'cls'].includes(v); document.body.append(독); let 독때 = 0;
function 독맞춤(늦게) {
  clearTimeout(독때); 독.inert = 시트(S.v); if (!P) { 독.hidden = true; return; } if (시트(S.v)) return;
  if (독있(S.v)) { 독.innerHTML = 메뉴(); 독.hidden = false; } else if (늦게 && !독.hidden && !조용()) 독때 = setTimeout(() => { 독.hidden = true; }, 440); else 독.hidden = true;
}
let 목자리 = 0; const 쪽글 = L => { const o = []; for (const p of L) o.length && o.at(-1)[1] === p - 1 ? o.at(-1)[1] = p : o.push([p, p]); return o.map(([p, q]) => p === q ? p : `${p}~${q}`).join(', ') + '쪽'; };
// 누른 칸만 다시 칠함(화면을 통째로 다시 그리지 않음)
function 숙칠() { for (const w of app.querySelectorAll('.숙책')) { const x = 숙찾(w.dataset.z), L = 안한(S.숙생, x), c = [...w.querySelectorAll('i')]; c.forEach(e => { const n = L.includes(+e.dataset.v); e.classList.toggle('안', n); e.setAttribute('aria-pressed', n); }); const n = c.filter(e => e.classList.contains('안')).length; w.querySelector('small').textContent = x.날 < 이번날(S.반) ? n || S.밀다 ? '' : '다 해 옴' : n ? n === c.length ? '안 함' : `${n}쪽 안 함` : ''; } app.querySelector('.결석')?.setAttribute('aria-pressed', 숙결(S.숙생, S.반)); }
let 굴자리 = 0; const 굴칸 = () => app.querySelector('.굴칸');
let 그린 = ''; function 그림() { const 앞 = 그린; 그린 = S.v; 굴자리 = 앞 === S.v || 시트(S.v) || 시트(앞) ? 굴칸()?.scrollTop ?? 굴자리 : S.v === 'hw' && 앞 === 'hws' ? 목자리 : S.v === 'hws' ? 0 : 굴자리; app.className = 시트(S.v) ? '시트' + (['end', 'help', 'slot', 'info'].includes(S.v) ? ' 낮' : '') : 꼴(S.v); if (!시트(S.v)) { const 노 = app.classList.contains('노'), 종 = app.classList.contains('종이'); document.body.classList.toggle('노랑', 노); document.body.classList.toggle('종이', 종); 위색(노, 종); } document.body.classList.toggle('창뜸', 시트(S.v)); app.innerHTML = 알림줄() + 화면[S.v](); if (S.v === 'hwg') 낼칠(); 독맞춤(true); { const g = 굴칸(); if (g) g.scrollTop = 굴자리; } const d = 덱(); if (d) { d.scrollLeft = S.k * d.clientWidth; 막대(); d.addEventListener('scroll', () => { const n = Math.round(d.scrollLeft / d.clientWidth); if (n !== S.k) { S.k = n; 막대(); } }, { passive: true }); } }
// 저장 알림은 8초 뒤 저절로 사라진다(목록 위에 떠 있어서 사라져도 줄이 밀리지 않음). 기록은 그대로, 그 뒤 되돌리기는 학생 화면에서
let 알림때 = 0; const 알림끝 = () => { S.toast = ''; S.일말 = ''; S.되 = null; clearTimeout(알림때); document.getElementById('알림')?.remove(); };
// ── 아이폰 앱처럼 움직이기: 깊이 들어가면 오른쪽에서 밀려오고, 나오면 오른쪽으로 빠지고, 창은 아래에서 올라온다.
// 아래에 깔리는 화면은 닫힌 섀도 안의 그림일 뿐이라(누를 수 없음) 진짜 화면의 id·읽어 주기와 섞이지 않는다
const 창들 = ['info', 'slot', 'num', 'send', 'help', 'end', 'prom', 'picks', 'item'], 층표 = { home: 0, stu: 2, hw: 2, hws: 2.5, hwg: 2.5, grp: 2 }, 꼴표 = { stu: '한장 노', home: '첫 노', hw: '한칸 종이', hws: '한칸 종이', hwg: '한칸 종이', todo: '한칸' }, 꼴 = v => (v === 'home' && !P ? '' : 꼴표[v] || '') + (P && 독있(v) ? ' 독자리' : ''), 자리 = {}, 휨 = 'cubic-bezier(.32,.72,0,1)';
function 시트(v) { return 창들.includes(v); }
const 층 = v => 시트(v) ? 3 : 층표[v] ?? 1, 조용 = () => matchMedia('(prefers-reduced-motion:reduce)').matches || !app.animate;
let 깔 = null; const 깔치움 = () => { 깔?.host.remove(); 깔 = null; };
function 본뜨기(html, 모양, y, 덱x) {
  const host = document.createElement('div'); host.className = '본'; host.inert = true; host.setAttribute('aria-hidden', 'true');
  const 뿌 = host.attachShadow({ mode: 'closed' }); 뿌.append(document.querySelector('style').cloneNode(true)); const m = document.createElement('main'); m.className = 모양; m.innerHTML = html; 뿌.append(m); document.body.append(host); { const g = m.querySelector('.굴칸'); if (g) g.scrollTop = 굴칸()?.scrollTop ?? 굴자리; }
  if (모양.startsWith('시트')) m.scrollTop = y; else m.style.marginTop = -y + 'px'; if (덱x) { const d = m.querySelector('.deck'); if (d) d.scrollLeft = 덱x; }
  return { host, m };
}
const 지금본 = y => 본뜨기(app.innerHTML, app.className, app.classList.contains('시트') ? app.scrollTop : y, 덱()?.scrollLeft);
const 움직 = (el, 틀, ms = 380) => { const a = el.animate(틀, { duration: ms, easing: 휨, fill: 'both' }); return a.finished.catch(() => {}).then(() => a.cancel()); };
let 넘김 = 0, 커 = null; const 오림 = r => `inset(${r[0]}px ${r[1]}px ${r[2]}px ${r[3]}px)`, 잰 = b => { const r = b.getBoundingClientRect(), W = innerWidth, H = innerHeight; return [r.top, W - r.right, H - r.bottom, r.left].map(n => Math.max(0, n)); };
function 가(o, 바로) {
  if ('toast' in o) { S.일말 = ''; S.되 = null; } const 전 = S.v, 전y = scrollY, 간 = o.v ?? 전, 바뀜 = 간 !== 전 && !!app.firstChild, 안 = !바뀜 || 바로 || 조용() || document.hidden, 전창 = 시트(전), 새창 = 시트(간);
  if (바뀜 && !전창) 자리[전] = 전y;
  const 겉 = 바뀜 && !(전창 && 새창) && (!안 || 새창) ? 지금본(전y) : null, 번 = ++넘김; if (바뀜 && !(전창 && 새창)) 깔치움();
  Object.assign(S, o); if (o.toast) { clearTimeout(알림때); 알림때 = setTimeout(알림끝, 8000); } 그림();
  const 나옴 = 바뀜 && (층(간) < 층(전)); if (!새창) scrollTo(0, 나옴 && !('q' in o && 전 === 간) ? 자리[간] || 0 : 0); else if (바뀜) app.scrollTop = 0; 굴림();
  if (!겉) return; if (새창) 깔 = 겉;
  if (안) { if (!새창) 겉.host.remove(); return; }
  if (새창) { 움직(겉.m, [{ transform: 'none', filter: 'none' }, { transform: 'scale(.94)', filter: 'brightness(.6)' }]); 겉.host.classList.add('눌'); 움직(app, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 420); return; }
  const 치움 = () => 겉.host.remove();
  if (커 && 간 !== 'home' && 전 === 'home') { app.classList.add('위로'); 움직(app, [{ clipPath: 오림(커) }, { clipPath: 'inset(0px)' }], 420).then(() => { 치움(); if (번 === 넘김) app.classList.remove('위로'); }); return; }
  if (커 && 간 === 'home' && (전 === 'stu' || 전 === 'hw')) { const r = 커; 커 = null; 겉.host.classList.add('위'); 움직(겉.host, [{ clipPath: 'inset(0px)' }, { clipPath: 오림(r) }], 360).then(치움); return; }
  if (전창) { 겉.host.classList.add('위', '빈'); 움직(겉.m, [{ transform: 'none' }, { transform: 'translateY(100%)' }], 340).then(치움); }
  else if (층(간) < 층(전)) { 겉.host.classList.add('위'); 움직(겉.host, [{ transform: 'none' }, { transform: 'translateX(100%)' }]).then(치움); 움직(app, [{ transform: 'translateX(-28%)' }, { transform: 'none' }]); }
  else if (층(간) > 층(전)) { app.classList.add('위로'); 움직(겉.host, [{ transform: 'none', filter: 'none' }, { transform: 'translateX(-28%)', filter: 'brightness(.85)' }]).then(치움); 움직(app, [{ transform: 'translateX(100%)' }, { transform: 'none' }]).then(() => { if (번 === 넘김) app.classList.remove('위로'); }); }
  else 치움();
}
const 굴림 = () => { if (!시트(S.v)) app.classList.toggle('굴', scrollY > 44); }; addEventListener('scroll', 굴림, { passive: true });
// 지금 화면에서 뒤로 가면 어디인지 — 쓸어 뒤로 가기와 창 내리기가 같이 씀. 글을 적던 창은 실수로 닫히지 않게 막음
function 뒤상태() {
  if (S.v === 'home') return null; if (S.v === 'stu') return 온데() === 'find' ? { v: 'find' } : { v: 온데(), q: '' }; if (S.v === 'hw') return { v: S.숙온 || 'hwc', toast: '' }; if (S.v === 'slot') return { v: S.칸온 || 'home' }; if (S.v === 'hws' || S.v === 'hwg') return { v: 'hw', toast: '' }; if (S.v === 'grp') return { v: 'cls' };
  if (S.v === 'item') return { v: S.일온곳 || 'home' }; if (S.v === 'help' || S.v === 'end' || S.v === 'num') return { v: 'stu' }; if (S.v === 'send') return { v: S.보온 || 'home' }; if (S.v === 'picks') return null;
  if (S.v === 'prom') return document.getElementById('약속')?.value.trim() ? null : S.넣기 ? { v: 'stu' } : { v: 온데(), tab: 0, q: '', toast: S.i };
  return { v: 'home', q: '' };
}
let 손 = null;
document.addEventListener('touchstart', e => {
  if (손?.켬) return; 손 = null; if (e.touches.length !== 1 || !P) return; const t = e.touches[0], 창 = 시트(S.v), 기 = { x: t.clientX, y: t.clientY, d: 0, 때: e.timeStamp, 켬: false };
  if (창) { if (app.scrollTop <= 0 && !e.target.closest('textarea,input')) 손 = { ...기, 꼴: '창' }; } else if ((t.clientX <= 28 || S.v === 'hws') && S.v !== 'home') 손 = { ...기, 꼴: '뒤' }; else if (S.v === 'home' && scrollY <= 0) 손 = { ...기, 꼴: '당김' };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!손) return; const t = e.touches[0], dx = t.clientX - 손.x, dy = t.clientY - 손.y;
  if (손.꼴 === '당김') { 손.d = Math.abs(dx) > 40 ? 0 : dy; const m = document.getElementById('맞춤'); if (m && dy > 40) m.textContent = dy > 90 ? '놓으면 새로 확인' : '더 당기기'; return; }
  if (!손.켬) {
    const 됨 = 손.꼴 === '뒤' ? dx > 6 && dx > Math.abs(dy) : dy > 6 && dy > Math.abs(dx); if (!됨) { if (Math.abs(dx) + Math.abs(dy) > 14) 손 = null; return; }
    손.켬 = true; 줄끌 = null; 손.갈 = 뒤상태(); document.activeElement?.blur?.(); app.getAnimations().forEach(a => a.finish()); app.classList.add('위로');
    if (손.꼴 === '뒤') { const 옛 = { ...S }; Object.assign(S, 손.갈); let h = ''; try { h = 화면[S.v](); } finally { for (const k in S) delete S[k]; Object.assign(S, 옛); } 손.밑 = 본뜨기(h, 꼴(손.갈.v), 자리[손.갈.v] || 0); { const g = 손.갈.v === 'hw' && 손.밑.m.querySelector('.굴칸'); if (g) g.scrollTop = 목자리; } 손.y = scrollY; app.classList.add('든'); if (손.갈 && 독있(손.갈.v)) { clearTimeout(독때); 독.hidden = false; } }
  }
  if (e.cancelable) e.preventDefault(); 손.끝x = 손.마 ?? 0; 손.마 = 손.꼴 === '뒤' ? t.clientX : t.clientY; const 전때 = 손.이때 ?? 손.때; 손.속 = (손.마 - (손.끝x || 손.마)) / Math.max(1, e.timeStamp - 전때); 손.이때 = e.timeStamp;
  if (손.꼴 === '뒤') { 손.d = Math.max(0, dx); app.style.transform = `translateX(${손.d}px)`; 손.밑.host.style.transform = `translateX(${-28 * (1 - 손.d / innerWidth)}%)`; }
  else { 손.d = Math.max(0, dy); if (!손.갈) 손.d = 손.d ** .7; app.style.transform = `translateY(${손.d}px)`; if (깔) { const k = Math.min(1, 손.d / innerHeight); 깔.m.style.transform = `scale(${.94 + .06 * k})`; 깔.m.style.filter = `brightness(${.6 + .4 * k})`; } }
}, { passive: false });
async function 손뗌(취소) {
  const h = 손; if (!h) return; 손 = null; if (h.꼴 === '당김') { if (!취소 && h.d > 90) { 본때 = 0; await Promise.all([새판보기(), 주고받기()]); 말 ? 제자리() : (t => t && (t.textContent = 새판 ? 맞춤글() : '방금 확인함'))(document.getElementById('맞춤')); } else if (h.d > 40) { const t = document.getElementById('맞춤'); if (t) t.textContent = 맞춤글(); } return; }
  if (!h.켬) return; 쓸림 = Date.now(); const 뒤 = h.꼴 === '뒤', 길이 = 뒤 ? innerWidth : app.offsetHeight, 감 = !취소 && h.갈 && (h.d > 길이 * (S.v === 'hws' ? .33 : 뒤 ? .38 : .22) || h.d > 24 && (h.속 > .45 || h.속 > 0 && h.d / (h.이때 - h.때) > .35)), 축 = 뒤 ? 'X' : 'Y', ms = 조용() ? 1 : 감 ? Math.max(140, 300 * (1 - h.d / 길이)) : 260;
  const L = [움직(app, [{ transform: `translate${축}(${h.d}px)` }, { transform: 감 ? `translate${축}(100%)` : 'none' }], ms)]; if (h.밑) L.push(움직(h.밑.host, [{ transform: h.밑.host.style.transform }, { transform: 감 ? 'none' : 'translateX(-28%)' }], ms));
  const 끝 = () => { app.style.transform = ''; app.classList.remove('위로', '든'); if (깔) 깔.m.style.transform = 깔.m.style.filter = ''; h.밑?.host.remove(); 독맞춤(); };
  if (감) { app.style.transform = `translate${축}(100%)`; await Promise.all(L); 끝(); 가(h.갈, true); } else { app.style.transform = ''; await Promise.all(L); 끝(); }
}
document.addEventListener('touchend', () => 손뗌(false)); document.addEventListener('touchcancel', () => 손뗌(true));
async function 남김(결과, 날짜 = '') { const g = crypto.randomUUID(); 고침.push({ 고침id: g, 원래: g, id: S.i, 결과, 날짜, 약속: '', 시각: Date.now(), 자료: P.만든때 }); await 넣기('고침', 고침); 주고받기(); }
async function 다시고침(e, o) { Object.assign(e, o, { 원래: e.원래 || e.고침id, 고침id: crypto.randomUUID(), 시각: Date.now(), 보냄: 0, 파일: '' }); await 넣기('고침', 고침); 주고받기(); } // 이미 보냈어도 새 번호로 다시 보냄
app.addEventListener('change', async e => { if (e.target.id !== '기한') return; const h = 찾은일(), 결 = document.getElementById('결과').value; if (h && e.target.value !== h.날) { await 할일고침(h.x, h.번호, h.글, { 상태: h.상태, 결과: 결, 기한: e.target.value }); document.querySelector('.기한줄 span').textContent = '기한 · 저장됨'; } });
app.addEventListener('input', e => { if (e.target.id === '단글') { 단.글 = e.target.value; 넣기('단체', 단); document.getElementById('단추').innerHTML = 단단추(); } if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('rows').innerHTML = 줄들(); } });
const 할 = {
  놋끝: async v => { const h = 놋일().find(h => h.번호 === v); if (!h) return; await 놋고침(v, true); 알리기('끝냈어요', () => 놋고침(v, false)); },
  사진: () => 사진칸.click(),
  의보: () => { 나중 = {}; 의심(); },
  연보: () => { 연락단 = 0; 연락창(); },
  home: () => 가({ v: 'home', q: '' }), out: () => 가(뒤상태()), exam: () => 가({ v: 'exam', toast: '' }), cls: () => 가({ v: 'cls', toast: '', 숨펼: false }), abs: () => { 가({ v: 'abs', toast: '' }); 피디받기(); }, list: () => 가({ v: 'list', q: '' }), tab: v => 가({ tab: +v, q: '', toast: '' }), open: v => { 커 = S.v === 'home' ? 잰(app.querySelector('.지금')) : null; 가({ 뒤: S.v, v: 'stu', i: v, k: 0, 탭: 0, say: '', toast: '', 온곳: '' }); }, stu: () => 가({ v: 'stu' }), help: () => 가({ v: 'help', say: '' }), say: v => 가({ say: v }), end: () => 가({ v: 'end' }),
  r: async v => { await 남김(v); 가(v === '상담함' ? { v: 'prom', 넣기: 0, 글: '', 통화: '' } : { v: 온데(), tab: 0, q: '', toast: S.i }); }, again: async v => { await 남김('다시 걸기', v); 가({ v: 온데(), tab: 0, q: '', toast: S.i }); },
  done: async () => { const t = document.getElementById('약속').value.trim(), r = 핵심.뽑기(t); S.글 = t; S.후보 = r.줄; { const c = document.getElementById('통화한날').value, 오 = 키(new Date()); S.통화 = c && c !== 오 ? c : 핵심.통화날(t) || 오; } if (!t && S.넣기) return 가({ v: 'stu' }); if (r.바로) return 할.keep(); 가({ v: 'picks' }); 켬그림(); },
  again2: () => 가({ v: 'prom' }), skip: () => 가({ v: 온데(), tab: 0, q: '', toast: S.i }), add: () => 가({ v: 'prom', 넣기: 1, 글: '', 통화: '' }),
  pick: v => { S.후보[v].켬 = !S.후보[v].켬; 켬그림(); },
  keep: async () => { const x = 학(S.i), L = S.후보.filter(h => h.켬), 있 = 할일들(x); for (const h of L) { const n = 핵심.번호(x.id, h.글); if (!있.some(y => y.번호 === n && y.상태 === '할')) await 할일고침(x, n, h.글, { 상태: '할', 때: S.통화 || 키(new Date()) }); } if (L.length === 1 && !S.넣기 && 내것(S.i)) await 다시고침(내것(S.i), { 약속: L[0].글 }); S.글 = ''; 가(S.넣기 ? { v: 'stu', k: 0, 탭: L.length ? 1 : S.탭 } : { v: 온데(), tab: 0, q: '', toast: S.i }); },
  allok: async v => { const 묶 = 일묶음들(), L = v === 'all' ? 묶.slice(0, 3).flatMap(m => m[1]) : 묶[v][1], 새 = v === '3' ? '전함' : '함'; if (!L.length) return; await 여러일고침(L, L.map(() => 새)); 알리기(`${L.length}개 ${새 === '함' ? '확인함' : '말씀드림'}`, () => 여러일고침(L, L.map(h => h.상태))); },
  todo: () => { 굴자리 = 0; 가({ v: 'todo', toast: '', 온곳: 'todo' }); }, item: v => 가({ 일온곳: S.v, v: 'item', 일: v, toast: '' }), back: () => 가({ v: S.일온곳 || 'home' }), goto: v => 할.open(v),
  mark: async v => { const h = 찾은일(), 결 = document.getElementById('결과').value.trim(), 옛 = { 상태: h.상태, 결과: h.결과 }; await 할일고침(h.x, h.번호, h.글, { 상태: v, 결과: 결 }); 일알림(h, v, 옛); },
  fed: async v => { S.일 = v; const h = 찾은일(); await 할일고침(h.x, h.번호, h.글, { 상태: '전함', 결과: h.결과 }); const b = [...app.querySelectorAll('.chk')].find(b => b.dataset.v === v); b.setAttribute('aria-pressed', true); b.dataset.a = 'unfed'; },
  unfed: async v => { S.일 = v; const h = 찾은일(); await 할일고침(h.x, h.번호, h.글, { 상태: '함', 결과: h.결과 }); const b = [...app.querySelectorAll('.chk')].find(b => b.dataset.v === v); b.setAttribute('aria-pressed', false); b.dataset.a = 'fed'; },
  hwc: () => 가({ v: 'hwc', toast: '' }), hwh: v => { 굴자리 = 0; 커 = 잰([...app.querySelectorAll('.둘 button')].find(b => b.dataset.v === v)); 가({ v: 'hw', 숙온: 'home', 반: v, toast: '' }); }, hwo: () => 가(뒤상태()), hwb: () => 가({ v: 'hw', toast: '' }), hw: v => { 굴자리 = 0; 가({ v: 'hw', 숙온: '', 반: v, toast: '' }); },
  hws: v => { 목자리 = 굴칸()?.scrollTop || 0; 가({ v: 'hws', 숙생: v, 밀다: 0, 밀칸: 지난것(S.반).map(x => [x.id, 안한(v, x)]).filter(a => a[1].length), toast: '' }); 숙칠(); },
  hwall: () => { S.밀다 = 1; S.밀칸 = 지난것(S.반).map(x => [x.id, x.쪽]); 그림(); 숙칠(); },
  hwp: (v, b) => { const x = 숙찾(b.closest('.숙책').dataset.z), p = +v, L = 안한(S.숙생, x), t = 쪽적기(S.숙생, [[x, L.includes(p) ? L.filter(q => q !== p) : [...L, p]]]); 숙칠(); return t; },
  hwb1: (v, b) => { const x = 숙찾(v), 보 = [...b.closest('.숙책').querySelectorAll('i')].map(i => +i.dataset.v), L = 안한(S.숙생, x), 다함 = !보.some(p => L.includes(p)), t = 쪽적기(S.숙생, [[x, 다함 ? [...L, ...보] : L.filter(p => !보.includes(p))]]); 숙칠(); return t; },
  hwab: () => { const 켬 = !숙결(S.숙생, S.반), L = 이번것(S.반), t = 적기([{ 종류: '숙결', id: S.숙생, 반: S.반, 번호: 회(S.반), 값: 켬 }, ...L.map(x => ({ 종류: '쪽', id: S.숙생, 반: S.반, 번호: x.id, 값: 켬 ? x.쪽 : [] }))]); 숙칠(); return t; },
  hwend: async () => { const t = 적기([{ 종류: '숙끝', id: '', 반: S.반, 번호: 회(S.반), 값: !숙끝(S.반) }]), 끝 = 숙끝(S.반); 굴칸().classList.toggle('끝', 끝); app.querySelector('.go').textContent = 끝 ? `${그반().학생.filter(x => !숙글(x.id, S.반)).length}명 다 함` : '나머지는 다 했음'; await t; },
  hwg: () => { 낼열기(S.반, 가까운날(S.반)); 굴자리 = 0; 가({ v: 'hwg', toast: '' }); 낼자리(); }, hwgx: () => 가({ v: 'hw', toast: '' }),
  // 날짜를 누르면 앞 · 뒤 수업 날로(수업 날에 못 적었을 때). 고르는 칸은 두지 않음
  hwgd: () => { const L = 수업날들(S.반), n = L.indexOf(S.낼.날), 가 = 가까운날(S.반), 오 = 키(new Date()), 앞 = L.filter(d => d <= 오).at(-1), 뒤 = L.find(d => d > 오), 고 = [...new Set([앞, 뒤, 가].filter(Boolean))]; if (고.length < 2 && n >= 0) return; 낼열기(S.반, 고[(고.indexOf(S.낼.날) + 1) % 고.length]); 그림(); 낼자리(); },
  hwgh: () => { S.낼.켬 = !S.낼.켬; 낼칠(); }, hwgk: v => { S.낼.연 = S.낼.연 === v ? '' : v; 그림(); 낼자리(); }, hwgz: v => { S.낼.R[v] = null; 낼칠(); },
  // 빈 칸 = 거기까지 칠해짐, 칠한 칸 = 그 쪽만 빠짐, 앞에서 뺀 쪽 · 지난 쪽 = 그 쪽만 들어감
  hwgp: v => { const q = S.낼, k = q.연, p = +v, r = q.R[k] || [], 큰 = r.length ? Math.max(...r) : 0, 첫 = 큰 ? 큰 + 1 : q.시작[k] || p, 있는 = k === 'P' ? [] : q.단원[k].flatMap(([, a, b]) => 잇쪽(a, b)), 새 = r.includes(p) ? r.filter(x => x !== p) : p < 첫 ? [...r, p] : [...r, ...잇쪽(첫, p).filter(x => k === 'P' || 있는.includes(x))]; q.R[k] = 새.length ? 새.sort((a, b) => a - b) : null; 낼칠(); },
  hwgo: async () => {
    const q = S.낼, 새 = { 숙제장: q.켬 ? q.과 : null, SAT: q.R.S, '개념+유형': q.R.G, 프린트: q.R.P }, 옛 = 낸숙제(S.반).filter(x => x.날 === q.날), L = 책들.flatMap(책 => { const 있 = 옛.find(x => x.책 === 책), 쪽 = 새[책]; return !쪽 && !있 ? [] : [{ 종류: '숙제냄', id: '', 반: S.반, 번호: `${S.반}|${q.날}|${책}`, 책, 날: q.날, 쪽: 쪽 || 있.쪽, 값: !!쪽 }]; }), 줄 = 낼줄();
    const t = 적기(L); 낼그림 = null; 낼주소 = ''; if (줄.length) { await document.fonts?.ready; const c = 숙제그림(S.반, q.날, 줄, q.다음); 낼주소 = c.toDataURL('image/png'); 낼그림 = new File([Uint8Array.from(atob(낼주소.split(',')[1]), z => z.charCodeAt(0))], `${q.날.slice(5).replace('-', '')}_숙제.png`, { type: 'image/png' }); }
    await t; q.끝 = true; q.있 = 줄.length ? ['저장'] : []; if (S.v === 'hwg') 그림();
  },
  hwge: () => { S.낼.끝 = false; 그림(); 낼자리(); },
  hwgs: async () => { try { if (!낼그림 || !navigator.canShare?.({ files: [낼그림] })) throw 0; await navigator.share({ files: [낼그림] }); } catch (e) { if (e?.name !== 'AbortError') { const b = app.querySelector('[data-a=hwgs]'); if (b) b.textContent = '그림을 꾹 눌러 저장하세요'; } } },
  hwgc: async (v, b) => { try { await navigator.clipboard.writeText(낼글()); b.textContent = '복사했어요'; } catch { b.textContent = '복사가 안 돼요'; } },
  att: async v => { const i = v.lastIndexOf('|'), 번호 = v.slice(0, i), 값 = v.slice(i + 1), a = P.결석.find(a => a.번호 === 번호), o = { 종류: '출결', id: a.id, 번호 }; const 자 = 값 === '결석' && a.날;
    if (자) { 자보 = 자보.filter(b => b.번호 !== 번호 && b.날 > 키(new Date(Date.now() - 60 * 864e5))).concat({ 번호, id: a.id, 이름: a.이름, 반: a.반, 날: a.날 }); await 넣기('자보', 자보); }
    await 적기([{ ...o, 값 }]); 알리기(`${a.이름} · ${값}`, async () => { if (자) { 자보 = 자보.filter(b => b.번호 !== 번호); await 넣기('자보', 자보); } await 적기([{ ...o, 값: '' }]); }); 피디받기(); },
  // 카톡 공유 창에 PDF 파일들과 글을 한 번에 넘김. 받는 학생 고르기와 보내기는 선생님이 직접
  mat: async v => {
    const a = 결석모음().find(a => a.번호 === v), { F, 링, 날링, L } = 보낼것(a), 것 = [...new Set(L.filter(r => 피디.get(r.번호) instanceof File).map(r => r.종류))].join(', '), 글 = [`${자료날(a.날)} 수업 자료입니다.`, 것 && `파일: ${것}`, 링 && (날링 ? `수업 영상: ${링}` : `수업 영상(재생목록에서 ${자료날(a.날)}): ${링}`)].filter(Boolean).join('\n');
    if (F.length && !navigator.canShare?.({ files: F })) return 알리기('이 폰에서는 파일을 넘길 수 없어요');
    try { await navigator.share({ text: 글, ...(F.length ? { files: F } : {}) }); } catch (e) { if (e.name !== 'AbortError') 알리기('넘기지 못했어요. 한 번 더 눌러 주세요.'); return; }
    await 자표(a, `${a.이름} · 자료 보냄`);
  }, matx: async v => { const a = 결석모음().find(a => a.번호 === v); await 자표(a, `${a.이름} · 자료 안 보냄`); },
  undo: async () => { if (S.되) { const f = S.되, y = scrollY; await f(); 가({ toast: '' }); scrollTo(0, y); return; } if (S.일말) { const u = S.일되; await 할일고침(학(u.id), u.번호, u.글, u.옛); return 가({ toast: '' }); } const e = 내것(S.toast); if (e) await 다시고침(e, { 무름: Date.now() }); 가({ toast: '' }); },
  undo2: async () => { const e = 내것(S.i); if (e) await 다시고침(e, { 무름: Date.now() }); 가({ v: 'stu', k: 0 }); },
  stab: v => 가({ 탭: +v }), next: () => { const d = 덱(), n = d.children.length, k = (S.k + 1) % n; if (n > 1) d.scrollTo({ left: k * d.clientWidth, behavior: k && !조용() ? 'smooth' : 'auto' }); },
  find: () => { 가({ v: 'find', q: '', toast: '' }); document.getElementById('q').focus(); },
  info: () => 가({ v: 'info', 지움: 0, toast: '' }),
  slot: v => 가({ 칸온: 시트(S.v) ? S.칸온 : S.v, v: 'slot', 칸: +v, toast: '' }), slotx: () => 가({ v: S.칸온 || 'home' }), slotb: v => 칸고침({ 반: v }), hide: async b => { await 숨기기(b, true); 알리기(`${b} 숨김`, () => 숨기기(b, false)); }, show: async b => { await 숨기기(b, false); S.숨펼 = true; 제자리(); }, slotd: v => { const c = 칸들()[S.칸].요일; return 칸고침({ 요일고침: true, 요일: [...요일들].filter(d => d === v ? !c.includes(d) : c.includes(d)).join('') }); },
  told: async v => { const x = 학(S.i), n = 소식(x).find(n => n.id === v); if (!n) return 그림(); const 값 = !전했나(x, n); 고침.push({ 고침id: crypto.randomUUID(), 종류: '전함', id: x.id, 소식: v, 값, 시각: Date.now() }); await 넣기('고침', 고침); 주고받기(); const b = [...app.querySelectorAll('.chk')].find(b => b.dataset.v === v); b.setAttribute('aria-pressed', 값); },
  fresh: () => location.reload(),
  send: () => 할.sendgo(S.i, 끝남(학(S.i)) ? '후' : '전', 'stu'), sendgo: (i, 종, 온, 더) => 가({ 보결: null, 보줄: 0, ...더, v: 'send', 보i: i, 보종: 종, 보온: 온, 보연: 0, 보글: ((S.보결 = 더?.보결 || null), 보낼글(i, 종)), toast: '' }),
  sendabs: v => { const a = P.결석.find(a => a.번호 === v); 할.sendgo(a.id, '결', 'abs', { 보결: a }); }, sendall: () => { const x = 보낼차례()[0]; x ? 할.sendgo(x.id, '전', 'list', { 보줄: 1 }) : 가({ v: 'list' }); },
  sendk: v => 가({ 보종: v, 보연: 0, 보글: 보낼글(S.보i, v) }), sendx: () => 가({ v: S.보온 || 'home' }),
  담기: () => { S.보글 = document.getElementById('보낼').value; const n = document.getElementById('받는').value.trim(); n ? 번호들[S.보i] = n : delete 번호들[S.보i]; return 넣기('번호', 번호들); },
  call: 전화, num: () => 가({ v: 'num', 번알: '' }),
  번담: () => { for (const [칸, 열] of [['번부', S.i], ['번학', S.i + '|학생']]) { const n = document.getElementById(칸).value.trim(); n ? 번호들[열] = n : delete 번호들[열]; } return 넣기('번호', 번호들); },
  numgo: async v => { await 할.번담(); if (!됨번(번호들[v])) { S.번알 = '번호를 확인해 주세요'; return 그림(); } 가({ v: 'stu' }); await 전화(v); 그림(); },
  vcf: async () => { await 할.번담(); 연락칸.value = ''; 연락칸.click(); },
  sms: () => { 할.담기(); 문자열기(번호들[S.보i] || '', S.보글); S.보연 = 1; 그림(); }, kakao: async () => { 할.담기(); const r = await 공유(S.보글); if (!r) return; S.보연 = r === '복사' ? 2 : 1; 그림(); },
  grp: () => 가({ v: 'grp', 단문: 단.간.length && 단남().length ? 1 : 0, toast: '' }), grpm: () => { S.단문 = 1; 제자리(); }, grpx: async () => { S.단문 = 0; 단 = { 글: '', 반: [], 뺀: [], 간: [] }; await 넣기('단체', 단); 제자리(); },
  grpb: async v => { 단.반 = 단.반.includes(v) ? 단.반.filter(b => b !== v) : [...단.반, v]; await 넣기('단체', 단); 제자리(v); }, grps: async v => { 단.뺀 = 단.뺀.includes(v) ? 단.뺀.filter(b => b !== v) : [...단.뺀, v]; await 넣기('단체', 단); 제자리(v); },
  grpk: async () => { await 공유(단.글.trim()) === '복사' && 알리기('글을 복사했어요. 카톡에서 붙여 넣으세요.'); }, grpgo: () => { const x = 단남()[0]; x ? 가({ v: 'send', 보결: null, 보줄: 1, 보i: x.id, 보종: '단', 보온: 'grp', 보연: 0, 보글: 단.글.trim(), toast: '' }) : 가({ v: 'grp' }); },
  sent: async () => { if (S.보종 === '단') { 단.간.push(S.보i); await 넣기('단체', 단); return 할.grpgo(); } 보낸[보열(S.보i, S.보종)] = 키(new Date()); await 넣기('보냄', 보낸); S.보줄 && 보낼차례().length ? 할.sendall() : 할.sendx(); },
  smst: () => 문자열기('', '문자 창 시험입니다. 보내지 말고 닫아 주세요.'), kakaot: () => 공유('카톡 시험입니다. 나에게 보내거나 닫아 주세요.'),
  file: () => { 파일칸.value = ''; 파일칸.click(); }, login: 로그인,
  teston: () => { localStorage.setItem('연결시험', '1'); location.reload(); }, testoff: () => { localStorage.removeItem('연결시험'); location.reload(); },
  unlock: async () => { const e = await 꺼내기('잠긴것'), z = await 열쇠만들기((w => 시험중 && w === '1227' ? '연습암호1227' : w)(document.getElementById('암호').value.trim()), e); try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: 푼(e.iv) }, z.k, 푼(e.ct)); } catch { S.암호틀림 = 1; return 그림(); } S.암호틀림 = 0; await 넣기('열쇠', z); await 넣기('잠긴것', null); 말 = ''; await 주고받기(); 그림(); },
  wipe: async () => { if (!S.지움) { S.지움 = 1; 그림(); app.querySelector('details').open = true; return; } 번호들 = {}; 연락 = []; 보낸 = {}; 건 = {}; 단 = { 글: '', 반: [], 뺀: [], 간: [] }; 반칸 = null; 자보 = []; 피디.clear(); 숨긴 = null; 자료보냄 = {}; 사진줄 = []; for (const k of ['자료보냄', '사진줄', '숨긴반', '자보', '반칸', '건때', '자료', '고침', '표', '전함', '열쇠', '잠긴것', '번호', '번자', '연락', '보냄', '단체']) await 넣기(k, null); P = null; 고침 = []; 맞춤 = 0; 꼬리표 = ''; 말 = ''; 가({ v: 'home', 지움: 0 }); }
};
async function 칸고침(o) { 반칸 = 칸들().map((c, i) => i === S.칸 ? { ...c, ...o } : c); await 넣기('반칸', 반칸); 그림(); }
app.addEventListener('change', async e => { const k = e.target.dataset?.영상; if (k === undefined) return; const i = k.lastIndexOf('|'), 글 = e.target.value.trim(), 링 = 유튜브(글); if (글 && !링) return 알리기('유튜브 링크가 아니에요. 링크를 다시 복사해 주세요.'); await 적기([{ 종류: '영상', id: '', 반: k.slice(0, i), 날: k.slice(i + 1), 값: 링 }]); 제자리(); });
app.addEventListener('change', async e => { const 반 = e.target.dataset?.목록; if (반 === undefined) return; const 글 = e.target.value.trim(), 링 = 유튜브(글); if (글 && !/[?&]list=/.test(링)) return 알리기('재생목록 링크가 아니에요. 유튜브 재생목록에서 공유 → 링크 복사를 눌러 주세요.'); await 적기([{ 종류: '재생목록', id: '', 반, 값: 링 }]); 제자리(); });
app.addEventListener('paste', e => { if (e.target.dataset?.영상 !== undefined || e.target.dataset?.목록 !== undefined) setTimeout(() => e.target.blur()); });
app.addEventListener('change', e => { if (e.target.id === '빈달') 칸고침({ 빈달: e.target.value }); });
function 켬그림() { app.querySelectorAll('.chk').forEach((b, i) => { b.dataset.on = S.후보[i].켬 ? 1 : 0; b.setAttribute('aria-checked', S.후보[i].켬); }); app.querySelector('[data-a=keep]').textContent = 넣을글(); }
function 일알림(h, v, 옛) { const 갈 = S.일온곳 === 'stu' ? 'stu' : S.일온곳 || 'home'; 가({ v: 갈, toast: h.x.id }); S.일말 = `${h.x.이름} · ${{ 함: '확인함 — 다음 통화 때 보임', 전함: '말씀드림', 뺌: '할 일에서 뺌', 할: '아직 안 함' }[v]}`; S.일되 = { id: h.x.id, 번호: h.번호, 글: h.글, 옛 }; 그림(); }
// 알림은 손으로 쓸어올리면 바로 사라진다(새 기능 안내 줄도 같음 — 앱을 다시 켜면 또 나옴)
let 끌 = null;
app.addEventListener('pointerdown', e => { const t = e.target.closest('.toast'); if (t) 끌 = { t, y: e.clientY, d: 0 }; });
addEventListener('pointermove', e => { if (!끌) return; 끌.d = Math.min(0, e.clientY - 끌.y); if (끌.d < -4) { 끌.t.classList.add('끌림'); 끌.t.style.transform = `translateY(${끌.d}px)`; } });
const 놓음 = () => { if (!끌) return; const { t, d } = 끌; 끌 = null; t.classList.remove('끌림'); if (d > -24) { t.style.transform = ''; return; } 쓸림 = Date.now(); t.style.transform = 'translateY(-140px)'; t.style.opacity = 0; setTimeout(() => { if (t.id === '알림') 알림끝(); else { 새판닫음 = true; 새판알림(); } }, 180); };
// 할 일 줄은 왼쪽으로 쓸면 확인함(말씀드릴 것은 말씀드림). 학생 화면은 옆으로 넘기는 화면이라 거기서는 안 함
let 줄끌 = null;
app.addEventListener('pointerdown', e => { const t = e.target.closest('.쓸'); if (t && e.isPrimary) 줄끌 = { t, x: e.clientX, y: e.clientY, d: 0, 때: Date.now() }; });
addEventListener('pointermove', e => { if (!줄끌) return; const d = e.clientX - 줄끌.x; if (!줄끌.켬) { if (Math.abs(e.clientY - 줄끌.y) > 12) { 줄끌 = null; return; } if (d > -10) return; 줄끌.켬 = 1; 줄끌.t.classList.add('끌림'); } 줄끌.d = Math.min(0, d); 줄끌.t.style.transform = `translateX(${줄끌.d}px)`; });
addEventListener('pointercancel', () => { if (줄끌) { 줄끌.t.classList.remove('끌림'); 줄끌.t.style.transform = ''; 줄끌 = null; } });
addEventListener('pointerup', () => {
  if (!줄끌) return; const { t, d, 켬, 때: 든때 } = 줄끌, 튕 = d < -36 && -d / Math.max(1, Date.now() - 든때) > .5; 줄끌 = null; if (!켬) return; 쓸림 = Date.now(); t.classList.remove('끌림');
  if (!튕 && d > -Math.min(110, t.offsetWidth * .3)) { t.style.transform = ''; return; } t.classList.add('감'); t.style.transform = 'translateX(-100%)';
  setTimeout(async () => { S.일 = t.dataset.v; const h = 찾은일(); if (!h) return; const v = h.상태 === '함' ? '전함' : '함', y = scrollY; try { await 할일고침(h.x, h.번호, h.글, { 상태: v, 결과: h.결과 }); S.일온곳 = S.v; 일알림(h, v, { 상태: h.상태, 결과: h.결과 }); scrollTo(0, y); } catch (x) { 말 = '저장하지 못함: ' + x.message; 가({ v: 'home' }); } }, 180);
});
let 쓸림 = 0; addEventListener('pointerup', 놓음); addEventListener('pointercancel', 놓음);
let 누름 = false;
for (const 칸 of [app, 독]) 칸.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || 누름 && !['hwp', 'hwb1', 'hwab'].includes(b.dataset.a) || Date.now() - 쓸림 < 400) return; 누름 = true; try { await 할[b.dataset.a](b.dataset.v, b); } catch (x) { 말 = '저장하지 못함: ' + x.message; 가({ v: 'home' }); } finally { 누름 = false; } });
파일칸.addEventListener('change', async () => { const f = 파일칸.files[0]; if (!f) return; try { await 받아들임(await f.text()); 말 = ''; } catch (e) { 말 = '불러오지 못함: ' + (e instanceof SyntaxError ? '상담 자료 파일이 아님' : e.message); } 가({ v: 'home', toast: '' }); });
const 연락칸 = Object.assign(document.createElement('input'), { type: 'file', id: '연락처', accept: '.vcf,text/vcard,text/x-vcard', hidden: true }); document.body.append(연락칸);
연락칸.addEventListener('change', async () => { const f = 연락칸.files[0]; if (!f) return; try { const { 담, 못 } = 연락처(await f.text()), 새 = Object.keys(담).filter(k => !번호들[k]), 다 = Object.keys(담).filter(k => 번호들[k] && 숫(번호들[k]) !== 담[k]).length; for (const k of 새) 번호들[k] = 담[k]; await 넣기('번호', 번호들); S.번알 = [`번호 ${새.length}개를 넣었어요`, 다 && `적어 둔 것과 다른 ${다}개는 그대로`, 못.length && `누구인지 몰라 뺀 이름: ${못.join(', ')}`].filter(Boolean).join('. '); } catch (e) { S.번알 = '파일을 읽지 못했어요: ' + e.message; } 그림(); });
addEventListener('online', 주고받기); addEventListener('visibilitychange', () => { if (!document.hidden) { 주고받기(); 새판보기(); } });
setInterval(() => { if (!document.hidden) { 주고받기(); 새판보기(); } }, 30000); // 켜 둔 동안만 — 아이폰은 앱이 뒤로 가면 멈춘다
async function 점검() {
  상태.서 = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  try { 상태.남 = await navigator.storage.persisted() || await navigator.storage.persist(); } catch {}
  try { 등록 = await navigator.serviceWorker.register('sw.js'); } catch (e) { if (navigator.onLine) 상태.오류 = '오프라인 준비 오류: ' + e.message; }
  try { await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]); const c = await caches.has(내칸) ? await caches.open(내칸) : null; 상태.파일 = (c ? (await c.keys()).length : 0) + ' / 10'; } catch { 상태.파일 = '없음'; }
  if (S.v === 'home' && document.activeElement?.id !== 'q') { const o = app.querySelector('details')?.open; 그림(); if (o) app.querySelector('details').open = true; }
  새판보기();
}
(async () => {
  if (연결 && !시험중 && !await 꺼내기('표')) try { // 시험 때 한 로그인을 그대로 이어 씀 → 다시 로그인 안 함
    const 헌 = await new Promise((ok, no) => { const r = indexedDB.open('폰상담_시험'); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => ok(r.result); r.onerror = no; });
    const 표 = await new Promise((ok, no) => { const r = 헌.transaction('칸').objectStore('칸').get('표'); r.onsuccess = () => ok(r.result); r.onerror = no; }); 헌.close(); if (표) await 넣기('표', { ...표, 끝: 0 }); indexedDB.deleteDatabase('폰상담_시험');
  } catch {}
  try { await 돌아옴(); } catch { 말 = '로그인'; }
  try { 번호들 = await 꺼내기('번호') || {}; 연락 = await 꺼내기('연락') || []; await 표시읽기(); 자보 = await 꺼내기('자보') || []; 고침 = await 꺼내기('고침') || []; 사진줄 = await 꺼내기('사진줄') || []; const 글 = await 꺼내기('자료'); if (글) P = 핵심.읽기(글); await 표시맞추기(); await 처음숨김();
    if (자보.some(a => a.보냄)) { 자보.forEach(a => { if (a.보냄) 자료보냄[a.번호] = a.보냄; delete a.보냄; }); await 넣기('자보', 자보); await 넣기('자료보냄', 자료보냄); } // 35판까지의 '보냄' 옮김
    const 전 = await 꺼내기('전함'); if (전) { for (const [id, m] of Object.entries(전)) for (const [소식, a] of Object.entries(m)) 고침.push({ 고침id: crypto.randomUUID(), 종류: '전함', id, 소식, ...a }); await 넣기('고침', 고침); await 넣기('전함', null); } } // 3판에서 체크한 것 옮김
  catch (e) { 말 = '저장된 자료를 읽지 못함: ' + e.message; }
  그림(); 점검(); 주고받기();
})();
}

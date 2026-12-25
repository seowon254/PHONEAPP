'use strict';
{
const app = document.getElementById('app'), 파일칸 = document.getElementById('파일'), 연결 = !!설정.clientId;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const 판 = 8, 내칸 = 'phone-v' + 판;
let P = null, 고침 = [], 맞춤 = 0, 꼬리표 = '', 말 = '', 상태 = {}, S = { v: 'list', tab: 0, i: '', k: 0, q: '', say: '', toast: '' };

// ── 폰 안 저장
const db = new Promise((ok, no) => { const r = indexedDB.open('폰상담', 1); r.onupgradeneeded = () => r.result.createObjectStore('칸'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const 넣기 = async (k, v) => { const t = (await db).transaction('칸', 'readwrite'); t.objectStore('칸').put(v, k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };
const 꺼내기 = async k => { const r = (await db).transaction('칸').objectStore('칸').get(k); return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };

// ── OneDrive (앱 등록 뒤에만)
const b64u = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), 여기 = () => new URL('./', location.href).href;
async function 로그인() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(48))), state = b64u(crypto.getRandomValues(new Uint8Array(16))); await 넣기('로그인중', { v, state });
  const c = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  location.href = 설정.로그인 + '/authorize?' + new URLSearchParams({ client_id: 설정.clientId, response_type: 'code', redirect_uri: 여기(), scope: 설정.권한, state, code_challenge: c, code_challenge_method: 'S256' });
}
async function 표받기(더) {
  const r = await fetch(설정.로그인 + '/token', { method: 'POST', body: new URLSearchParams({ client_id: 설정.clientId, scope: 설정.권한, ...더 }) }), j = await r.json();
  if (!r.ok) { await 넣기('표', null); throw new Error('로그인'); } await 넣기('표', { a: j.access_token, r: j.refresh_token, 끝: Date.now() + (j.expires_in - 120) * 1000 }); return j.access_token;
}
async function 돌아옴() {
  const q = new URLSearchParams(location.search); if (!q.has('code') && !q.has('error')) return; const s = await 꺼내기('로그인중'); history.replaceState(null, '', 여기()); await 넣기('로그인중', null);
  if (q.has('code') && s && s.state === q.get('state')) await 표받기({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: 여기(), code_verifier: s.v });
}
async function 그래프(길, o = {}) {
  const t = await 꺼내기('표'); if (!t) throw new Error('로그인'); const a = t.끝 > Date.now() ? t.a : await 표받기({ grant_type: 'refresh_token', refresh_token: t.r });
  const r = await fetch(설정.그래프 + 길, { cache: 'no-store', ...o, headers: { ...o.headers, Authorization: 'Bearer ' + a } }); if (r.status === 401) { await 넣기('표', null); throw new Error('로그인'); } return r;
}
let 도는중 = false, 또 = false;
async function 주고받기() {
  if (!연결 || !navigator.onLine) return; if (도는중) { 또 = true; return; } 도는중 = true; let 바뀜 = false; const 전말 = 말;
  try {
    const 새 = 고침.filter(e => !e.보냄);
    if (새.length) {
      const 이름 = 핵심.파일이름(); 새.forEach(e => e.파일 ||= 이름); await 넣기('고침', 고침);
      for (const n of new Set(새.map(e => e.파일))) {
        const m = 새.filter(e => e.파일 === n).map(e => [e, e.고침id]), r = await 그래프(`:/${encodeURIComponent('보낸함')}/${n}:/content`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 고침들: m.map(a => a[0]) }) });
        if (!r.ok) throw new Error('보내기 ' + r.status); m.forEach(([e, id]) => { if (e.고침id === id) e.보냄 = Date.now(); }); // 보내는 사이 다시 고쳤으면 다음에 또 보냄
      }
      await 넣기('고침', 고침);
    }
    const r = await 그래프(`:/${encodeURIComponent('폰상담.json')}`);
    if (r.ok) { const j = await r.json(); if (j.eTag !== 꼬리표 || !P) { const d = await fetch(j['@microsoft.graph.downloadUrl'], { cache: 'no-store' }); if (!d.ok) throw new Error('받기 ' + d.status); await 받아들임(await d.text()); 꼬리표 = j.eTag; 바뀜 = true; } }
    else if (r.status !== 404) throw new Error('받기 ' + r.status); 말 = ''; 맞춤 = Date.now();
  } catch (e) { 말 = e.message === '로그인' ? '로그인' : '못 주고받음 · 기록은 폰에 있음'; }
  finally { 도는중 = false; 살짝(바뀜 || 말 !== 전말); if (또) { 또 = false; 주고받기(); } }
}
// ── 새 판: 뒤에서 다 받아진 뒤에만 목록 화면에 한 줄. 누를 때만 바뀌고, 통화 화면·이름 치는 중에는 안 띄움
let 등록 = null, 새판 = false, 본때 = 0;
const 새판줄 = () => 새판 ? '<div class="toast" role="status"><span>새 기능이 있어요</span><button data-a="fresh">누르면 바뀜</button></div>' : '';
function 새판알림() { const t = document.getElementById('새판'); if (t && document.activeElement?.id !== 'q' && t.innerHTML !== 새판줄()) t.innerHTML = 새판줄(); }
async function 새판보기() {
  if (!navigator.onLine || !등록) return; if (Date.now() - 본때 > 60000) { 본때 = Date.now(); try { await 등록.update(); } catch {} }
  try { const k = (await caches.keys()).filter(x => x.startsWith('phone-')); if (k.length && !k.includes(내칸)) 새판 = true; } catch {} 새판알림();
}
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { 새판 = true; 새판알림(); });
app.addEventListener('focusout', () => setTimeout(새판알림));
// 뒤에서 온 자료는 보던 화면을 건드리지 않는다: 이름을 치는 중이면 줄만, 통화 화면이면 그대로
function 살짝(다시) {
  if (S.v !== 'list') { if (P && S.i && !학(S.i)) 가({ v: 'list', i: '' }); return; }
  if (document.activeElement?.id === 'q') { document.getElementById('rows').innerHTML = 줄들(); return; }
  if (다시) { const y = scrollY, o = app.querySelector('details')?.open; 그림(); if (o) app.querySelector('details').open = true; scrollTo(0, y); } else { const t = document.getElementById('맞춤'); if (t) t.textContent = 맞춤글(); }
}
const 맞춤글 = () => { const n = 고침.filter(e => !처리됨(e)).length; return 연결 && 맞춤 ? ` · ${new Date(맞춤).toTimeString().slice(0, 5)} 맞춤${n ? ` · 노트북에 갈 것 ${n}` : ''}` : ''; };
const 처리됨 = e => !!P?.처리한것?.includes(e.고침id);
async function 받아들임(글) { const p = 핵심.읽기(글); if (P && p.만든때 < P.만든때) throw new Error('지금 것보다 오래된 자료'); await 넣기('자료', 글); P = p; const 옛 = Date.now() - 14 * 864e5, n = 고침.length; 고침 = 고침.filter(e => !처리됨(e) || e.시각 > 옛); if (n !== 고침.length) await 넣기('고침', 고침); }

const 소식 = x => [...(x.따로 || []), ...(P.소식 || []).filter(n => !n.반 || n.반 === x.반)], 전했나 = (x, n) => 고침.findLast(e => e.종류 === '전함' && e.id === x.id && e.소식 === n.id && !처리됨(e))?.값 ?? (x.전함 || []).includes(n.id), 남은소식 = x => 소식(x).filter(n => !전했나(x, n)).length;
// ── 자료 보기: 마지막 결과가 노트북 상태보다 먼저
// 노트북이 처리한 기록은 노트북 상태를 따른다(그 뒤 노트북에서 고친 것이 보이게)
const 내것 = id => 고침.findLast(e => e.종류 !== '전함' && e.id === id && !e.무름), 결과 = id => { const e = 내것(id); return e && !처리됨(e) ? e : 학(id)?.폰기록; }, 학 = id => P.학생.find(x => x.id === id);
const 끝남 = x => { const e = 결과(x.id); return e ? e.결과 === '상담함' : x.끝; };
const 날 = (n, d = new Date()) => { d = new Date(d); d.setDate(d.getDate() + n); return d; }, 글날 = d => `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})`, 키 = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const 때 = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
function 오른쪽(x) { const e = 결과(x.id); if (e) return e.결과 === '다시 걸기' ? 글날(때(e.날짜)) + ' 다시' : e.결과; if (x.쉼) return '휴회'; if (x.끝) return '상담 끝'; const d = 때(x.기한); if (!d) return ''; const g = 키(d), o = 키(new Date()); return g < o ? 글날(d) + ' 지남' : g === o ? '오늘까지' : 글날(d) + '까지'; }
const 디 = d => { const n = Math.round((때(d) - 때(키(new Date()))) / 864e5); return n < 0 ? '끝남' : n ? 'D-' + n : '오늘'; };
const 시험들 = () => (P.시험일정 || []).filter(e => e.날짜 >= 키(new Date()));
const 시험줄 = () => 시험들().map(e => { const L = e.학생.map(학).filter(Boolean); return `<div class="row"><b>${esc(e.학교)} ${esc(e.학년)}</b><span class="n">${esc(디(e.날짜))}<small>${esc(글날(때(e.날짜)))}</small></span><span class="s">${esc([e.과목 || '수학', L.length ? `내 학생 ${L.length}명 · ${L.map(x => x.이름).join(', ')}` : '내 학생 없음'].join(' · '))}</span></div>`; }).join('') || '<p class="s" style="padding:26px 0">앞으로 잡힌 시험이 없습니다. 노트북 내신 기간 표에 넣으면 여기에도 나옵니다.</p>';
function 줄들() {
  if (S.tab === 2 && !S.q.trim()) return 시험줄();
  const q = S.q.replace(/\s/g, ''), 대상 = P.학생.filter(x => !x.쉼); let L;
  if (q) L = P.학생.filter(x => x.이름.includes(q) || 핵심.초성(x.이름).includes(q)); else if (S.tab === 1) L = 대상.filter(끝남);
  else { const o = 키(new Date()), 순 = x => { const e = 결과(x.id); return !e ? 0 : e.결과 === '다시 걸기' && e.날짜 <= o ? -1 : 1; }; L = 대상.filter(x => !끝남(x)).map((x, i) => [순(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]); }
  return L.map((x, k) => `<button class="row${!q && !S.tab && !k ? ' next' : ''}" data-a="open" data-v="${esc(x.id)}"><b>${esc(x.이름)}</b><span class="n">${esc(x.점수 || '–')}<small>${esc(오른쪽(x))}</small></span><span class="s">${esc([x.반, x.학교, x.코드 === 'wait' ? '시험지 아직' : ''].filter(Boolean).join(' · '))}</span></button>`).join('') || `<p class="s" style="padding:26px 0">${q ? '그런 이름이 없습니다.' : S.tab ? '아직 끝낸 상담이 없습니다.' : '전화할 학생이 없습니다.'}</p>`;
}
const 상태칸 = () => `<details><summary>앱 상태</summary><p class="s">판 ${판} · 오프라인 파일 ${esc(상태.파일 ?? '확인 중')} · 아이콘으로 열림 ${상태.서 ? '예' : '아니오'} · 저장 유지 ${상태.남 ? '예' : '아니오'}${상태.오류 ? '<br>' + esc(상태.오류) : ''}</p>${P ? `<p class="s">폰에만 있는 기록 ${고침.filter(e => !처리됨(e)).length}개</p><button data-a="file">자료 새로 불러오기</button><button data-a="wipe">${S.지움 ? '한 번 더 누르면 자료와 기록이 모두 지워짐' : '폰에서 모두 지우기'}</button>` : ''}</details>`;
const 화면 = {
  list() {
    if (!P) return `<div id="새판">${새판줄()}</div><h1>상담</h1><p style="margin:10px 0 22px">노트북에서 만든 상담 자료를 한 번 불러오면, 그다음부터는 인터넷 없이도 열립니다.</p>${말 ? `<p role="status" style="margin-bottom:14px;font-weight:700">${esc(말)}</p>` : ''}${연결 ? '<button class="go" data-a="login">OneDrive 로그인</button>' : '<button class="go" data-a="file">상담 자료 불러오기</button><p class="s" style="margin-top:12px">파일 이름: 폰상담.json</p>'}<div style="margin-top:auto"></div>${상태칸()}`;
    const 대상 = P.학생.filter(x => !x.쉼), n = 대상.filter(끝남).length;
    return `<div id="새판">${새판줄()}</div>${S.toast ? `<div class="toast 뜬" id="알림" role="status"><span>${esc(학(S.toast)?.이름)} · ${esc(내것(S.toast)?.결과)}</span><button data-a="undo">되돌리기</button></div>` : ''}<div class="top"><h1>상담</h1><span class="n">${n} / ${대상.length}</span></div><p class="s">${esc(P.시험)} · ${esc(P.만든때.slice(5, 16))} 자료<span id="맞춤">${esc(맞춤글())}</span></p>${말 === '로그인' ? '<button class="sec" style="width:100%;margin-top:10px" data-a="login">OneDrive 로그인</button>' : 말 ? `<p class="s" role="status">${esc(말)}</p>` : ''}
<input class="find" id="q" type="text" value="${esc(S.q)}" placeholder="이름 찾기 (초성도 됨)" aria-label="학생 이름 찾기" autocomplete="off"><div class="tabs"><button data-a="tab" data-v="0" aria-pressed="${!S.tab}">남음 ${대상.length - n}</button><button data-a="tab" data-v="1" aria-pressed="${S.tab === 1}">끝 ${n}</button>${P.시험일정 ? `<button data-a="tab" data-v="2" aria-pressed="${S.tab === 2}">시험 일정${시험들().length ? ' ' + 시험들().length : ''}</button>` : ''}</div><div id="rows">${줄들()}</div>${상태칸()}`;
  },
  stu() {
    const x = 학(S.i), e = 결과(x.id), 묶 = (t, a, c = '') => a.length ? `<dt>${t}</dt>${a.map(y => `<dd class="${c}">${esc(y)}</dd>`).join('')}` : '';
    const 소 = 소식(x), 장 = [...(x.묻기.length ? [['먼저 묻기', x.묻기]] : []), ...x.장.map((t, i) => [`할 말 ${i + 1} / ${x.장.length}`, [t]])];
    return `<div><button class="back" data-a="list">← 목록</button></div><div class="who"><div><p class="s">${esc([x.반, x.학교, x.학년, x.시험일 && `시험 ${글날(때(x.시험일))} ${디(x.시험일)}`].filter(Boolean).join(' · '))}</p><h1>${esc(x.이름)}</h1></div><span class="n">${esc(x.점수 || '–')}<small>${esc([x.등급 && x.등급 + '등급', x.지난 && '지난번 ' + x.지난.점수].filter(Boolean).join(' · ') || (x.점수 ? '' : '점수 없음'))}</small></span></div>
<div class="bars" aria-hidden="true">${'<i></i>'.repeat(장.length + 1 + (소.length ? 1 : 0))}</div><div class="deck" tabindex="0" aria-label="요약과 할 말, 옆으로 넘기기"><section>${소.length ? `<button class="news" data-a="news">전할 소식 <b>${남은소식(x) ? 남은소식(x) + '개 남음' : '모두 전함'}</b> ›</button>` : ''}<div class="tags">${x.태그.map(t => `<span>${esc(t)}</span>`).join('')}</div><dl>${묶('폰에 남긴 기록', e ? [[e.결과, e.날짜 && 글날(때(e.날짜)), e.약속].filter(Boolean).join(' · ')] : [])}${e && 내것(x.id)?.결과 === e.결과 ? '<dd><button class="무름" data-a="undo2">되돌리기</button></dd>' : ''}${묶('요점', x.요점)}${묶('약속한 것', x.약속)}${묶('다음 할 일', x.다음 ? [x.다음] : [])}${묶('최근 채점', (x.채점 || []).map(t => `${글날(때(t.날짜))} ${t.이름}\n${t.확인전 ? '답 확인 전' : `${t.맞음}/${t.문항} · ${t.점}% · 반 평균 ${t.반}%`}${t.클리닉 ? ' · 클리닉 나감' : ''}`), '작')}${(x.약한 || []).length ? `<dt>반보다 약한 단원</dt><dd class="tags 약">${x.약한.map(t => `<span>${esc(t)}</span>`).join('')}</dd>` : ''}${묶('지난 통화', x.통화.map(c => `${c.때.slice(5)}${c.길이 ? ' · ' + c.길이 : ''}\n${c.글}`), '작')}${묶('상태', [x.상태].filter(Boolean), '작')}</dl></section>${장.map(([t, a]) => `<section class="big"><div><p class="s">${t}</p>${a.map(y => `<b${a.length > 1 ? ' style="margin-bottom:16px"' : ''}>${esc(y)}</b>`).join('')}</div></section>`).join('')}${소.length ? `<section class="big"><div><p class="s">전할 소식 · 말했으면 누르기</p>${소.map(n => `<button class="chk" data-a="told" data-v="${esc(n.id)}" aria-pressed="${전했나(x, n)}"><i></i><span>${esc(n.글)}${n.자세히 ? `<small>${esc(n.자세히)}</small>` : ''}</span></button>`).join('')}</div></section>` : ''}</div>
<div class="foot two"><button class="sec" data-a="help">막힐 때</button><button class="go" data-a="end">통화 끝</button></div>`;
  },
  help() { const x = 학(S.i); return `<div><button class="back" data-a="stu">← ${esc(x.이름)}</button></div><h1>막힐 때</h1><div class="chips">${Object.keys(x.막힘).map(t => `<button data-a="say" data-v="${esc(t)}" aria-pressed="${S.say === t}">${esc(t)}</button>`).join('')}</div><p class="ans" aria-live="polite">${S.say ? esc(x.막힘[S.say]) : '<span class="s" style="font-weight:400">방금 들은 말과 비슷한 것을 누르세요.</span>'}</p><div class="foot two"><button class="sec" data-a="stu">돌아가기</button><button class="go" data-a="end">통화 끝</button></div>`; },
  end() { return `<div><button class="back" data-a="stu">← ${esc(학(S.i).이름)}</button></div><h1>어떻게 됐나요?</h1><p class="s">누르면 바로 저장됩니다</p><div class="pick"><button data-a="r" data-v="상담함">상담함<span>끝으로 옮김</span></button><button data-a="r" data-v="안 받음">안 받음<span>목록 아래로</span></button></div><h2 style="font-size:16px;margin-top:24px">다시 걸기</h2><div class="chips">${[1, 2, 3, 7].map(n => `<button data-a="again" data-v="${키(날(n))}">${n === 1 ? '내일 ' : ''}${글날(날(n))}</button>`).join('')}</div>`; },
  prom() { return `<h1>${esc(학(S.i).이름)} · 저장됨</h1><p class="s">약속한 것이 있을 때만 적으세요</p><input class="find" id="약속" type="text" placeholder="예: 목요일까지 문자" aria-label="약속한 것" autocomplete="off"><div class="foot"><button class="go" data-a="done">완료</button></div>`; }
};
const 덱 = () => app.querySelector('.deck'), 막대 = () => app.querySelectorAll('.bars i').forEach((e, j) => e.classList.toggle('on', j <= S.k));
function 그림() { app.className = S.v === 'stu' ? '한장' : ''; app.innerHTML = 화면[S.v](); const d = 덱(); if (d) { d.scrollLeft = S.k * d.clientWidth; 막대(); d.addEventListener('scroll', () => { const n = Math.round(d.scrollLeft / d.clientWidth); if (n !== S.k) { S.k = n; 막대(); } }, { passive: true }); } }
// 저장 알림은 8초 뒤 저절로 사라진다(목록 위에 떠 있어서 사라져도 줄이 밀리지 않음). 기록은 그대로, 그 뒤 되돌리기는 학생 화면에서
let 알림때 = 0; const 알림끝 = () => { S.toast = ''; document.getElementById('알림')?.remove(); };
const 가 = o => { Object.assign(S, o); if (o.toast) { clearTimeout(알림때); 알림때 = setTimeout(알림끝, 8000); } 그림(); scrollTo(0, 0); };
async function 남김(결과, 날짜 = '') { const g = crypto.randomUUID(); 고침.push({ 고침id: g, 원래: g, id: S.i, 결과, 날짜, 약속: '', 시각: Date.now(), 자료: P.만든때 }); await 넣기('고침', 고침); 주고받기(); }
async function 다시고침(e, o) { Object.assign(e, o, { 원래: e.원래 || e.고침id, 고침id: crypto.randomUUID(), 시각: Date.now(), 보냄: 0, 파일: '' }); await 넣기('고침', 고침); 주고받기(); } // 이미 보냈어도 새 번호로 다시 보냄
app.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('rows').innerHTML = 줄들(); } });
const 할 = {
  list: () => 가({ v: 'list', q: '' }), tab: v => 가({ tab: +v, q: '', toast: '' }), open: v => 가({ v: 'stu', i: v, k: 0, say: '', toast: '' }), stu: () => 가({ v: 'stu' }), help: () => 가({ v: 'help', say: '' }), say: v => 가({ say: v }), end: () => 가({ v: 'end' }),
  r: async v => { await 남김(v); 가(v === '상담함' ? { v: 'prom' } : { v: 'list', tab: 0, q: '', toast: S.i }); }, again: async v => { await 남김('다시 걸기', v); 가({ v: 'list', tab: 0, q: '', toast: S.i }); },
  done: async () => { const t = document.getElementById('약속').value.trim(); if (t) await 다시고침(내것(S.i), { 약속: t }); 가({ v: 'list', tab: 0, q: '', toast: S.i }); },
  undo: async () => { const e = 내것(S.toast); if (e) await 다시고침(e, { 무름: Date.now() }); 가({ toast: '' }); },
  undo2: async () => { const e = 내것(S.i); if (e) await 다시고침(e, { 무름: Date.now() }); 가({ v: 'stu', k: 0 }); },
  news: () => { const d = 덱(); d.scrollTo({ left: d.scrollWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  told: async v => { const x = 학(S.i), n = 소식(x).find(n => n.id === v); if (!n) return 그림(); const 값 = !전했나(x, n); 고침.push({ 고침id: crypto.randomUUID(), 종류: '전함', id: x.id, 소식: v, 값, 시각: Date.now() }); await 넣기('고침', 고침); 주고받기(); const b = [...app.querySelectorAll('.chk')].find(b => b.dataset.v === v); b.setAttribute('aria-pressed', 값); app.querySelector('.news b').textContent = 남은소식(x) ? 남은소식(x) + '개 남음' : '모두 전함'; },
  fresh: () => location.reload(),
  file: () => { 파일칸.value = ''; 파일칸.click(); }, login: 로그인,
  wipe: async () => { if (!S.지움) { S.지움 = 1; 그림(); app.querySelector('details').open = true; return; } for (const k of ['자료', '고침', '표', '전함']) await 넣기(k, null); P = null; 고침 = []; 맞춤 = 0; 꼬리표 = ''; 말 = ''; 가({ v: 'list', 지움: 0 }); }
};
let 누름 = false;
app.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || 누름) return; 누름 = true; try { await 할[b.dataset.a](b.dataset.v); } catch (x) { 말 = '저장하지 못함: ' + x.message; 가({ v: 'list' }); } finally { 누름 = false; } });
파일칸.addEventListener('change', async () => { const f = 파일칸.files[0]; if (!f) return; try { await 받아들임(await f.text()); 말 = ''; } catch (e) { 말 = '불러오지 못함: ' + (e instanceof SyntaxError ? '상담 자료 파일이 아님' : e.message); } 가({ v: 'list', toast: '' }); });
addEventListener('online', 주고받기); addEventListener('visibilitychange', () => { if (!document.hidden) { 주고받기(); 새판보기(); } });
setInterval(() => { if (!document.hidden) { 주고받기(); 새판보기(); } }, 30000); // 켜 둔 동안만 — 아이폰은 앱이 뒤로 가면 멈춘다
async function 점검() {
  상태.서 = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  try { 상태.남 = await navigator.storage.persisted() || await navigator.storage.persist(); } catch {}
  try { 등록 = await navigator.serviceWorker.register('sw.js'); } catch (e) { if (navigator.onLine) 상태.오류 = '오프라인 준비 오류: ' + e.message; }
  try { await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]); const c = await caches.has(내칸) ? await caches.open(내칸) : null; 상태.파일 = (c ? (await c.keys()).length : 0) + ' / 8'; } catch { 상태.파일 = '없음'; }
  if (S.v === 'list' && document.activeElement?.id !== 'q') { const o = app.querySelector('details')?.open; 그림(); if (o) app.querySelector('details').open = true; }
  새판보기();
}
(async () => {
  try { await 돌아옴(); } catch { 말 = '로그인'; }
  try { 고침 = await 꺼내기('고침') || []; const 글 = await 꺼내기('자료'); if (글) P = 핵심.읽기(글);
    const 전 = await 꺼내기('전함'); if (전) { for (const [id, m] of Object.entries(전)) for (const [소식, a] of Object.entries(m)) 고침.push({ 고침id: crypto.randomUUID(), 종류: '전함', id, 소식, ...a }); await 넣기('고침', 고침); await 넣기('전함', null); } } // 3판에서 체크한 것 옮김
  catch (e) { 말 = '저장된 자료를 읽지 못함: ' + e.message; }
  그림(); 점검(); 주고받기();
})();
}

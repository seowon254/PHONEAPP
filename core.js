// 화면과 상관없는 부분: 잠그기·풀기·보낼 것. 폰(브라우저)과 시험(node)이 같은 파일을 쓴다.
(function (g) {
  const enc = new TextEncoder(), dec = new TextDecoder(), 반복 = 310000;
  const b64 = u => { let s = ''; for (const b of new Uint8Array(u)) s += String.fromCharCode(b); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function 열쇠(암호, salt, n) {
    const k = await crypto.subtle.importKey('raw', enc.encode(암호.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: n, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function 잠그기(obj, 암호) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await 열쇠(암호, salt, 반복), enc.encode(JSON.stringify(obj)));
    return JSON.stringify({ v: 1, n: 반복, salt: b64(salt), iv: b64(iv), ct: b64(ct) });
  }
  async function 풀기(글, 암호) {
    const e = JSON.parse(글);
    if (e.v !== 1 || !(e.n >= 100000 && e.n <= 2000000)) throw new Error('모르는 꾸러미 판');
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(e.iv) }, await 열쇠(암호, un64(e.salt), e.n), un64(e.ct))));
  }
  // 고침 하나: 어느 것(종류·id·칸)을, 어떤 판(기준)을 보고, 언제 무엇으로
  const 고침 = (종류, id, 칸, 값, 기준, 지금 = Date.now()) => ({ 고침id: crypto.randomUUID(), 종류, id, 칸, 값, 기준: 기준 || 0, 시각: 지금 });
  const 파일이름 = (지금 = Date.now()) => new Date(지금).toISOString().replace(/[-:.Z]/g, '') + '_' + crypto.randomUUID().slice(0, 8) + '.json';
  // 폰에서 보이는 것 = 마지막 꾸러미 + 아직 노트북이 반영 안 한 고침
  function 겹쳐보기(꾸러미, 보낼것) {
    const p = structuredClone(꾸러미), 끝 = new Set(p.처리한것 || []);
    for (const e of 보낼것) if (!끝.has(e.고침id)) { const x = (p[e.종류] || []).find(y => y.id === e.id); if (x) { x[e.칸] = e.값; x.대기 = true; } }
    return p;
  }
  g.핵심 = { 잠그기, 풀기, 고침, 파일이름, 겹쳐보기 };
})(globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.핵심;

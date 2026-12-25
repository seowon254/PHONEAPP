// 화면과 상관없는 부분 (폰·시험이 같이 씀)
(function (g) {
  const 파일이름 = (t = Date.now()) => new Date(t).toISOString().replace(/[-:.Z]/g, '') + '_' + crypto.randomUUID().slice(0, 8) + '.json';
  const 초성 = s => [...s].map(c => { const k = c.charCodeAt() - 44032; return k >= 0 && k < 11172 ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[k / 588 | 0] : c; }).join('');
  function 읽기(글) {
    const p = JSON.parse(글); if (p.종류 !== '폰상담' || p.판 !== 1 || !Array.isArray(p.학생)) throw new Error('상담 자료 파일이 아님');
    for (const s of p.학생) { if (typeof s.id !== 'string' || typeof s.이름 !== 'string') throw new Error('자료가 깨짐'); for (const k of ['태그', '요점', '묻기', '장', '통화', '약속']) if (!Array.isArray(s[k])) s[k] = []; s.막힘 = s.막힘 || {}; }
    return p;
  }
  // 같은 학생의 같은 글이면 폰·노트북이 같은 번호를 만든다(노트북 phone_sync도 같은 셈: UTF-16 단위 FNV-1a 두 벌)
  const 번호 = (학생, 글) => [2166136261, 84696351].map(h => { for (const c of (학생 + '|' + String(글).normalize('NFC').replace(/\s+/g, ' ').trim()).split('')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); }).join('');
  // 통화 요약 글 → 할 일 후보. 짧게 직접 적은 것은 그대로, 긴 글은 약속·할 일로 보이는 줄만. AI 안 씀, 인터넷 안 씀
  const 센말 = /(기로\s?(함|했|하|됨|됐)|예정|드리겠|할게요|드릴게요|재통화|재연락|다시 (전화|연락)|할 일)/, 약한말 = /(보내|알려|연락|전화|확인|전달|챙기|안내|준비|상담하|까지|공유|체크|점검|면담|보충)/;
  function 뽑기(글) {
    const 깨 = String(글 || '').replace(/01[0-9][-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[번호]').split(/\[?(?:녹음|통화) 내용\]?\s*\n/)[0].split('\n').map(x => x.replace(/^[\s*•\-·▶✔☑□○●\d.)]*(?=[^\d\s])/, '').trim()).filter(x => x && !/^.{1,12}\s+\d{1,2}:\d{2}(:\d{2})?$/.test(x));
    if (깨.length <= 3 && 깨.every(x => x.length <= 80)) return { 바로: true, 줄: 깨.map(x => ({ 글: x, 켬: true })) };
    const 줄 = []; let 칸 = false;
    for (const x of 깨) {
      if (x.length <= 14 && !/[.다요함]$/.test(x)) { 칸 = /(할 ?일|약속|다음|후속|요청)/.test(x); continue; }
      const 센 = 칸 || 센말.test(x); if ((센 || 약한말.test(x)) && x.length >= 5 && !줄.some(y => y.글 === x.slice(0, 160))) 줄.push({ 글: x.slice(0, 160), 켬: 센 });
    }
    return { 바로: false, 줄: 줄.slice(0, 15) };
  }
  g.핵심 = { 파일이름, 초성, 읽기, 번호, 뽑기 };
})(globalThis);

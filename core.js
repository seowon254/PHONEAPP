// 화면과 상관없는 부분 (폰·시험이 같이 씀)
(function (g) {
  const 파일이름 = (t = Date.now()) => new Date(t).toISOString().replace(/[-:.Z]/g, '') + '_' + crypto.randomUUID().slice(0, 8) + '.json';
  const 초성 = s => [...s].map(c => { const k = c.charCodeAt() - 44032; return k >= 0 && k < 11172 ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[k / 588 | 0] : c; }).join('');
  function 읽기(글) {
    const p = JSON.parse(글); if (p.종류 !== '폰상담' || p.판 !== 1 || !Array.isArray(p.학생)) throw new Error('상담 자료 파일이 아님');
    for (const s of p.학생) { if (typeof s.id !== 'string' || typeof s.이름 !== 'string') throw new Error('자료가 깨짐'); for (const k of ['태그', '요점', '묻기', '장', '통화', '약속']) if (!Array.isArray(s[k])) s[k] = []; s.막힘 = s.막힘 || {}; }
    return p;
  }
  g.핵심 = { 파일이름, 초성, 읽기 };
})(globalThis);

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
  // '다음 주 목요일까지' → 통화한 날 기준 날짜. 한 주는 월요일 시작. 통화한 날을 모르면 짐작하지 않음. 여러 개면 '까지'가 붙은 것 먼저
  function 기한(글, 때) {
    const b = /^(\d{4})-(\d\d)-(\d\d)/.exec(때 || ''), 기 = b ? new Date(+b[1], b[2] - 1, +b[3]) : new Date(new Date().setHours(0, 0, 0, 0)), 더 = n => new Date(기.getFullYear(), 기.getMonth(), 기.getDate() + n), 요 = (기.getDay() + 6) % 7, 달끝 = n => new Date(기.getFullYear(), 기.getMonth() + n + 1, 0), 후 = [];
    const 볼 = (re, f) => { for (const m of 글.matchAll(re)) { const d = f(m); if (d && !isNaN(d)) 후.push({ d, i: m.index, 끝: m.index + m[0].length, 까: /^\s?[가-힣]{0,2}(?:\s?수업)?(?:\s?전)?\s?까지/.test(글.slice(m.index + m[0].length)) }); } };
    const 월일 = (mo, d, 끝) => { for (const y of [0, 1, -1]) { const x = new Date(기.getFullYear() + y, mo - 1, d), n = (x - 기) / 864e5; if (x.getDate() === d && n > -40 && n < 끝) return x; } };
    볼(/(?<![\d/.])(\d{1,2})(?:\/|월\s?)(\d{1,2})(?:일)?(?![\d/])/g, m => 월일(+m[1], +m[2], m[0].includes('/') ? 60 : 120)); if (후.length) { 후.sort((x, y) => y.까 - x.까 || x.i - y.i); return 꼴(후[0].d); } if (!b) return '';
    볼(/(다다음|다음|담|차|이번|금)\s?주\s?(?:의\s?)?([월화수목금토일])요일/g, m => 더((m[1] === '다다음' ? 14 : /다음|담|차/.test(m[1]) ? 7 : 0) - 요 + '월화수목금토일'.indexOf(m[2])));
    볼(/(?<!주\s?(?:의\s?)?)([월화수목금토일])요일(?!마다)/g, m => { const n = ('월화수목금토일'.indexOf(m[1]) - 요 + 7) % 7; return 더(n || 7); });
    볼(/(다다음|다음|담|차|이번|금)\s?주(?!\s?(?:의\s?)?[월화수목금토일]요일)(\s?주말)?/g, m => 더((m[1] === '다다음' ? 14 : /다음|담|차/.test(m[1]) ? 7 : 0) - 요 + 5));
    볼(/(?<!주\s?)주말/g, () => 더(요 > 5 ? 0 : 5 - 요)); 볼(/오늘/g, () => 더(0)); 볼(/내일(?!모레)/g, () => 더(1)); 볼(/모레/g, () => 더(2));
    볼(/(\d{1,2})\s?일\s?(?:뒤|후|이내|안에)/g, m => 더(+m[1])); 볼(/(\d|한|두|세|일|이|삼)\s?주일?\s?(?:뒤|후|이내|안에)/g, m => 더(7 * ({ 한: 1, 일: 1, 두: 2, 이: 2, 세: 3, 삼: 3 }[m[1]] || +m[1]))); 볼(/일주일\s?(?:뒤|후|이내|안에)/g, () => 더(7));
    볼(/(?<![\d월]\s?)(\d{1,2})일(?=\s?(?:까지|에|날|\(|전|오전|오후|저녁|밤))/g, m => { for (const n of [0, 1]) { const x = new Date(기.getFullYear(), 기.getMonth() + n, +m[1]); if (x.getDate() === +m[1] && x >= 기) return x; } });
    볼(/(이번\s?달|이달)\s?(?:말|안|중|까지)|월말/g, () => 달끝(0)); 볼(/다음\s?달\s?(?:말|안|중|까지)/g, () => 달끝(1)); 볼(/연말|올해\s?(?:말|안)/g, () => new Date(기.getFullYear(), 11, 31));
    if (!후.length) return ''; 후.sort((x, y) => y.까 - x.까 || x.i - y.i); return 꼴(후[0].d);
  }
  const 꼴 = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // 붙여 넣은 통화 기록 머리(앞 6줄)에 적힌 통화 날짜
  const 통화날 = 글 => { const m = /(20\d\d)\s?[-.\/년]\s?(\d{1,2})\s?[-.\/월]\s?(\d{1,2})/.exec(String(글 || '').split('\n').slice(0, 6).join('\n')); if (!m) return ''; const d = new Date(+m[1], m[2] - 1, +m[3]); return d.getDate() === +m[3] && d <= new Date() ? 꼴(d) : ''; };
  // '쎈 457 460 471~475' → 쎈 457, 쎈 460, 쎈 471 … 번호 앞 교재 이름을 이어 붙임. 번호가 없으면 글 그대로 한 개
  function 밀린(글) {
    const out = []; let 앞 = '', 수뒤 = false;
    for (const t of String(글 || '').replace(/\s*[~～]\s*/g, '~').split(/[\s,，、]+/).filter(Boolean)) {
      const m = /^(\d{1,5}(?:-\d{1,3})?)(?:~(\d{1,5}))?번?$/.exec(t);
      if (!m) { 앞 = 수뒤 || !앞 ? t : 앞 + ' ' + t; 수뒤 = false; continue; }
      수뒤 = true; const a = +m[1], b = +m[2]; if (m[2] && b >= a && b - a < 50) for (let i = a; i <= b; i++) out.push((앞 + ' ' + i).trim()); else out.push((앞 + ' ' + m[1] + (m[2] ? '~' + m[2] : '')).trim());
    }
    if (앞 && !수뒤) out.push(앞); return [...new Set(out.map(x => x.slice(0, 60)))].slice(0, 80);
  }
  g.핵심 = { 밀린, 파일이름, 초성, 읽기, 번호, 뽑기, 기한, 통화날 };
})(globalThis);

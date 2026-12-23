// 앱 등록 뒤 clientId 한 줄만 채운다. 앱 번호는 공개해도 된다. 학생 자료·암호·비밀 키는 절대 넣지 않는다.
self.설정 = { clientId: '', 로그인: 'https://login.microsoftonline.com/consumers/oauth2/v2.0', 그래프: 'https://graph.microsoft.com/v1.0/me/drive/special/approot', 권한: 'Files.ReadWrite.AppFolder offline_access' };

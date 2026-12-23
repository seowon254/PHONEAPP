// 앱 등록 뒤 이 한 줄만 채운다. 비어 있으면 '연습' 모드(인터넷 저장소 없이 화면·오프라인만 확인).
// 클라이언트 ID는 비밀번호가 아니라 공개해도 되는 앱 번호. 비밀 키는 만들지도 넣지도 않는다.
self.설정 = { clientId: '', 로그인: 'https://login.microsoftonline.com/consumers/oauth2/v2.0', 그래프: 'https://graph.microsoft.com/v1.0/me/drive/special/approot', 권한: 'Files.ReadWrite.AppFolder offline_access' };

// 가족 대시보드 설정
// Supabase를 연결하려면 아래 두 값을 본인 프로젝트 값으로 채우세요.
// 비워두면 localStorage 데모 모드로 동작합니다 (이 기기 안에서만 저장).
window.FD_CONFIG = {
  SUPABASE_URL: "https://zznuapvivpcmtllfgpfs.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp6bnVhcHZpdnBjbXRsbGZncGZzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0NjExMzIsImV4cCI6MjExMzAzNzEzMn0.qng3wPWvrQAjmjF82JJIYf2pDbTo5hoTWoYaIBbAH8g",

  // 부모 모드 PIN (승인·정산·마감 추가에 필요). 배포 전에 꼭 바꾸세요.
  PARENT_PIN: "1926",

  // 접근 토큰: 값을 넣으면 처음 방문 때 주소 뒤에 ?k=토큰 이 있어야 입력이 열립니다.
  // 한 번 열린 기기는 기억합니다. 비워두면 토큰 검사를 하지 않습니다.
  ACCESS_TOKEN: "fb0d63d3bbdae6b4",

  // 날씨 위치 (Open-Meteo, 키 불필요). 기본값: South Riding, VA
  LAT: 38.99,
  LON: -77.51,
  TIMEZONE: "America/New_York",
};

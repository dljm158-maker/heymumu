import { apiUrl, hasErrorDetail } from "@/lib/api";

// 백엔드 titanic_router.py의 GET 주소를 부르고, 실패 응답이면 오류를 던진다.
async function getTitanic(path: string): Promise<unknown> {
  const response = await fetch(apiUrl(path));
  const body: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      hasErrorDetail(body) ? body.detail : `요청에 실패했습니다. (HTTP ${response.status})`,
    );
  }
  return body;
}

// 아래 3개 함수는 백엔드의 같은 이름 주소와 짝을 이루는 뼈대다.
// 백엔드가 돌려줄 내용(지금은 None)이 정해지면 응답 타입을 정하고 검사를 추가한다.
export function getTrainPassengers(): Promise<unknown> {
  return getTitanic("/titanic/train");
}

export function getTestPassengers(): Promise<unknown> {
  return getTitanic("/titanic/test");
}

export function getSurvivors(): Promise<unknown> {
  return getTitanic("/titanic/survivors");
}

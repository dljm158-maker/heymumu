// 콘텐츠 기획자가 관리하는 페르소나 페이지와 그 안의 서비스 목록.
// 상태는 손으로 적는 값이다. 서비스 화면이 생기면 href를 넣고 status를 "live"로 바꾼다.

export type PersonaService = {
  id: string;
  name: string;
  description: string;
  status: "live" | "preparing" | "planned";
  href: string | null; // 방문자가 보는 페이지 주소
};

export const PERSONA_PAGE = {
  title: "AI는 나에 대해 얼마나 알 수 있을까?",
  description: "사주팔자부터 성격 유형, 타로, 궁합까지 다양한 알고리즘과 생성형 AI를 결합해 나를 탐색해 보세요.",
  tags: ["Rule Engine", "Gemini API", "PWA"],
  href: "/saju",
};

export const PERSONA_SERVICES: PersonaService[] = [
  {
    id: "saju",
    name: "사주팔자",
    description: "생년월일(1970~2026년)로 연주·월주·일주를 보여 줍니다. 시주와 풀이는 아직 없습니다.",
    status: "live",
    href: "/saju",
  },
  { id: "personality", name: "성격 유형", description: "질문에 답하면 성격 유형을 알려 줍니다.", status: "planned", href: null },
  { id: "tarot", name: "타로", description: "카드를 뽑아 오늘의 메시지를 읽습니다.", status: "planned", href: null },
  { id: "compatibility", name: "궁합", description: "두 사람의 사주로 어울림을 살펴봅니다.", status: "planned", href: null },
];

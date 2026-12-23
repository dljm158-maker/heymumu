// 관리자 화면의 에이전트 설정. 이 배열이 상세 화면(/admin/{id})을 모두 만든다.
// 라운지와 목록에는 adminOnly인 에이전트(메일관리자, 게이머)만 나온다. 함께 나오는 역할 캐릭터 5명은 lib/office-roles.ts에 있다.
// - 준비 중인 에이전트에 실제 기능을 붙일 때: status를 "live"로 바꾸고,
//   app/(site)/admin/[agentId]/page.tsx의 WORKSPACES에 화면 컴포넌트를 등록한다.
// - 라운지 안의 자리와 움직임은 components/admin/office/office-layout.ts의 LOUNGE_STOPS에서 정한다.
// - 라운지에서의 움직임과 말풍선은 화면 연출이며 백엔드와 연결되지 않았다.

export type AgentId =
  | "producer"
  | "barista"
  | "hobby-photographer"
  | "docent"
  | "info-instructor"
  | "judge"
  | "film-photographer"
  | "gamer"
  | "headhunter"
  | "announcer"
  | "trade-broker"
  | "mail-manager"
  | "designer";
export type RestKind = "sofa" | "coffee" | "bookshelf";

export type AgentLook = {
  skin: string;
  hair: string;
  hairStyle: "short" | "side" | "bob" | "long";
  top: string;
  inner: string; // 옷깃 또는 안에 입은 옷
  cardigan: boolean; // true면 앞이 열린 겉옷으로 그린다
  pants: string;
  shoes: string;
  hat?: string; // 모자 색. 없으면 모자를 쓰지 않는다.
  glasses?: boolean;
};

export type AgentFeature = { title: string; description: string };

export type AgentConfig = {
  id: AgentId;
  name: string;
  englishName: string;
  status: "live" | "preparing";
  adminOnly?: boolean; // true면 관리자만 연다. 팀원에게는 라운지에서 자물쇠로 보이고 /office/{id}에서도 내용이 나오지 않는다.
  summary: string;
  look: AgentLook;
  workLines: string[]; // 자기 자리에서 일할 때 말풍선
  restLines: Record<RestKind, string>; // 쉬는 곳에 있을 때 말풍선
  duties: string[]; // 역할 화면의 '맡은 일'
  plannedFeatures: AgentFeature[]; // 역할 화면의 '예정 기능'
};

export const AGENTS: AgentConfig[] = [
  {
    id: "producer",
    name: "프로듀서",
    englishName: "Producer",
    status: "live",
    summary: "사주 등 페르소나 페이지를 관리하고 콘텐츠를 기획합니다.",
    look: {
      skin: "#f3c3a0",
      hair: "#1f1a1c",
      hairStyle: "side",
      top: "#26304f",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#2a211c",
    },
    workLines: ["페르소나 페이지 점검 중", "주간 기획안 작성 중", "제작 일정 조율 중"],
    restLines: { sofa: "잠시 쉬며 구상 중", coffee: "커피 마시며 구상 중", bookshelf: "참고 도서 찾는 중" },
    duties: ["페르소나(사주 등) 페이지 관리", "콘텐츠 주제 발굴", "주간 기획안 작성", "제작 일정 조율"],
    plannedFeatures: [
      { title: "페르소나 공개 관리", description: "사주, 타로 같은 서비스를 공개하거나 숨깁니다." },
      { title: "주간 기획안", description: "주제, 형식, 담당, 마감일을 한 화면에서 정리합니다." },
      { title: "제작 일정", description: "에이전트별 작업 일정을 한눈에 봅니다." },
    ],
  },
  {
    id: "barista",
    name: "바리스타",
    englishName: "Barista",
    status: "preparing",
    summary: "카페 메뉴와 커피 이야기를 소개합니다.",
    look: {
      skin: "#f0bd95",
      hair: "#4a2c22",
      hairStyle: "bob",
      top: "#f4efe6",
      inner: "#7a4a2e",
      cardigan: true,
      pants: "#3b3330",
      shoes: "#2a211c",
    },
    workLines: ["원두 고르는 중", "라떼 아트 연습 중", "오늘의 메뉴 정리 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "새 원두 맛보는 중", bookshelf: "커피 책 찾는 중" },
    duties: ["카페 메뉴 소개", "커피 원두와 추출 방법 안내", "계절 메뉴 기획"],
    plannedFeatures: [
      { title: "메뉴 소개", description: "오늘의 메뉴와 원두 정보를 카드로 보여 줍니다." },
      { title: "추출 가이드", description: "도구별 커피 내리는 방법을 단계별로 안내합니다." },
    ],
  },
  {
    id: "hobby-photographer",
    name: "취미 사진작가",
    englishName: "Hobby Photographer",
    status: "preparing",
    summary: "일상 사진 찍는 법과 장비 팁을 나눕니다.",
    look: {
      skin: "#e9b48a",
      hair: "#2f211a",
      hairStyle: "short",
      top: "#2f3a44",
      inner: "#1f2830",
      cardigan: false,
      pants: "#3e4a5a",
      shoes: "#3a2a22",
      hat: "#3f7d4e",
    },
    workLines: ["구도 잡는 중", "사진 보정 중", "촬영지 찾는 중"],
    restLines: { sofa: "찍은 사진 넘겨 보는 중", coffee: "커피 한 잔 · 출사 계획 중", bookshelf: "사진집 보는 중" },
    duties: ["일상 사진 촬영 팁 안내", "장비 추천", "보정 전후 비교"],
    plannedFeatures: [
      { title: "촬영 팁", description: "빛, 구도, 초점 맞추는 법을 예시 사진으로 설명합니다." },
      { title: "장비 추천", description: "예산과 용도에 맞는 카메라와 렌즈를 추천합니다." },
    ],
  },
  {
    id: "docent",
    name: "도슨트",
    englishName: "Docent",
    status: "preparing",
    summary: "그림과 전시를 쉽게 풀어 설명합니다.",
    look: {
      skin: "#f2c4a2",
      hair: "#1f1a1c",
      hairStyle: "bob",
      top: "#3a7a6a",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3448",
      shoes: "#2a211c",
      glasses: true,
    },
    workLines: ["작품 해설 준비 중", "전시 동선 점검 중", "작가 이야기 정리 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 해설 다듬는 중", bookshelf: "미술사 책 찾는 중" },
    duties: ["작품 해설", "전시 소개", "관람 동선 안내"],
    plannedFeatures: [
      { title: "작품 해설", description: "그림 한 점을 시대, 작가, 기법으로 나눠 설명합니다." },
      { title: "전시 추천", description: "관심사에 맞는 전시를 골라 소개합니다." },
    ],
  },
  {
    id: "info-instructor",
    name: "정보 강사",
    englishName: "Info Instructor",
    status: "preparing",
    summary: "정보·컴퓨터 개념을 칠판에 그려 가며 가르칩니다.",
    look: {
      skin: "#f0bd95",
      hair: "#2a1d18",
      hairStyle: "short",
      top: "#4a5a8a",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#2a211c",
      glasses: true,
    },
    workLines: ["칠판에 개념 정리 중", "예제 문제 만드는 중", "수업 자료 준비 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 수업 구상 중", bookshelf: "교재 찾는 중" },
    duties: ["정보·컴퓨터 개념 강의", "예제 문제 출제", "질문 답변"],
    plannedFeatures: [
      { title: "개념 강의", description: "어려운 용어를 그림과 비유로 풀어 설명합니다." },
      { title: "연습 문제", description: "배운 내용을 확인하는 문제를 만들어 줍니다." },
    ],
  },
  {
    id: "judge",
    name: "심사위원",
    englishName: "Judge",
    status: "preparing",
    summary: "작품과 결과물을 기준에 맞춰 평가합니다.",
    look: {
      skin: "#e9b48a",
      hair: "#9a9aa2",
      hairStyle: "short",
      top: "#4a4f63",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#2a211c",
      glasses: true,
    },
    workLines: ["심사 기준 검토 중", "점수표 작성 중", "작품 비교 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 고민 중", bookshelf: "지난 심사평 찾는 중" },
    duties: ["작품 평가", "심사 기준 정리", "심사평 작성"],
    plannedFeatures: [
      { title: "점수표", description: "항목별 점수와 이유를 표로 정리합니다." },
      { title: "심사평", description: "잘된 점과 아쉬운 점을 나눠 적어 줍니다." },
    ],
  },
  {
    id: "film-photographer",
    name: "필름 사진작가",
    englishName: "Film Photographer",
    status: "preparing",
    summary: "필름 카메라와 현상 이야기를 소개합니다.",
    look: {
      skin: "#f3c3a0",
      hair: "#5a3626",
      hairStyle: "long",
      top: "#2b2f3a",
      inner: "#d3b992",
      cardigan: true,
      pants: "#4a4f63",
      shoes: "#6b4a35",
    },
    workLines: ["필름 고르는 중", "현상 결과 확인 중", "스캔 정리 중"],
    restLines: { sofa: "필름 사진 넘겨 보는 중", coffee: "커피 한 잔 · 현상 대기", bookshelf: "필름 카메라 책 찾는 중" },
    duties: ["필름 카메라 소개", "필름 종류별 색감 비교", "현상·스캔 안내"],
    plannedFeatures: [
      { title: "필름 비교", description: "필름마다 다른 색감을 예시 사진으로 보여 줍니다." },
      { title: "현상 안내", description: "현상소 맡기기부터 스캔까지 순서대로 안내합니다." },
    ],
  },
  {
    id: "gamer",
    name: "게이머",
    englishName: "Gamer",
    status: "live",
    adminOnly: true,
    summary: "클로드 듀엣에서 진행하는 게임 개발을 담당합니다.",
    look: {
      skin: "#f0bd95",
      hair: "#3a2a5a",
      hairStyle: "side",
      top: "#5a4a9a",
      inner: "#2a2440",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#f4f5f8",
    },
    workLines: ["게임 기능 만드는 중", "플레이 테스트 중", "버그 잡는 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "에너지 충전 중", bookshelf: "게임 잡지 보는 중" },
    duties: ["게임 기획과 규칙 정리", "게임 기능 개발", "플레이 테스트와 버그 수정"],
    plannedFeatures: [],
  },
  {
    id: "headhunter",
    name: "헤드헌터",
    englishName: "Headhunter",
    status: "preparing",
    summary: "채용 정보와 이력서 작성을 도와줍니다.",
    look: {
      skin: "#f2c4a2",
      hair: "#1f1a1c",
      hairStyle: "short",
      top: "#1f2a44",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#1f2433",
      shoes: "#2a211c",
    },
    workLines: ["채용 공고 정리 중", "이력서 검토 중", "면접 일정 잡는 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 후보 검토 중", bookshelf: "업계 자료 찾는 중" },
    duties: ["채용 정보 정리", "이력서 첨삭", "면접 준비 안내"],
    plannedFeatures: [
      { title: "채용 정보", description: "관심 분야의 공고를 모아 보여 줍니다." },
      { title: "이력서 첨삭", description: "이력서 문장을 다듬고 빠진 항목을 알려 줍니다." },
    ],
  },
  {
    id: "announcer",
    name: "아나운서",
    englishName: "Announcer",
    status: "preparing",
    summary: "소식을 또렷한 말과 글로 전합니다.",
    look: {
      skin: "#f3c3a0",
      hair: "#2a1d18",
      hairStyle: "long",
      top: "#d9566b",
      inner: "#fbf8f2",
      cardigan: false,
      pants: "#3b3346",
      shoes: "#c5563f",
    },
    workLines: ["원고 읽는 중", "발음 연습 중", "오늘의 소식 정리 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "따뜻한 차로 목 푸는 중", bookshelf: "자료 찾는 중" },
    duties: ["소식 원고 작성", "공지 낭독", "발표 원고 다듬기"],
    plannedFeatures: [
      { title: "소식 브리핑", description: "오늘의 소식을 짧은 원고로 정리합니다." },
      { title: "발표 코칭", description: "발표 원고의 길이와 표현을 다듬어 줍니다." },
    ],
  },
  {
    id: "trade-broker",
    name: "거래 중개자",
    englishName: "Trade Broker",
    status: "preparing",
    summary: "중고거래 게시판을 정리하고 거래를 이어 줍니다.",
    look: {
      skin: "#e9b48a",
      hair: "#2f211a",
      hairStyle: "short",
      top: "#3f8a7a",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3448",
      shoes: "#3a2a22",
    },
    workLines: ["게시글 정리 중", "시세 확인 중", "거래 일정 조율 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 시세 확인 중", bookshelf: "거래 기록 찾는 중" },
    duties: ["중고거래 게시판 정리", "시세 확인", "판매자와 구매자 연결"],
    plannedFeatures: [
      { title: "게시판 정리", description: "판매 글을 분류하고 오래된 글을 정리합니다." },
      { title: "시세 확인", description: "비슷한 물건의 최근 거래 가격을 보여 줍니다." },
    ],
  },
  {
    id: "mail-manager",
    name: "메일관리자",
    englishName: "Mail Manager",
    status: "live",
    adminOnly: true,
    summary: "홈페이지 문의 메일을 확인하고 답장을 보냅니다.",
    look: {
      skin: "#f0bd95",
      hair: "#2f211a",
      hairStyle: "short",
      top: "#3f86c6",
      inner: "#2f6ba3",
      cardigan: false,
      pants: "#2b3448",
      shoes: "#3a2a22",
      hat: "#2f5fa0",
    },
    workLines: ["문의 메일 분류 중", "답장 초안 작성 중", "첨부파일 확인 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "잠시 커피 타임", bookshelf: "자료 찾는 중" },
    duties: ["홈페이지 문의 메일 확인", "답장 작성과 발송", "첨부파일 형식·용량 점검"],
    plannedFeatures: [],
  },
  {
    id: "designer",
    name: "디자이너",
    englishName: "Designer",
    status: "preparing",
    summary: "이미지와 화면을 디자인하고 다듬습니다.",
    look: {
      skin: "#f2c4a2",
      hair: "#7a4a2e",
      hairStyle: "bob",
      top: "#e8a64a",
      inner: "#fbf8f2",
      cardigan: false,
      pants: "#4a4f63",
      shoes: "#6b4a35",
    },
    workLines: ["스케치 그리는 중", "색 조합 고르는 중", "시안 다듬는 중"],
    restLines: { sofa: "잠시 쉬며 영감 찾는 중", coffee: "커피 마시며 구상 중", bookshelf: "디자인 책 보는 중" },
    duties: ["이미지·배너 디자인", "화면 시안 제작", "색과 글꼴 정리"],
    plannedFeatures: [
      { title: "시안 제작", description: "요청한 주제로 이미지 시안을 여러 개 만듭니다." },
      { title: "색 조합", description: "분위기에 맞는 색 조합을 추천합니다." },
    ],
  },
];

export function findAgent(id: string): AgentConfig | undefined {
  return AGENTS.find((agent) => agent.id === id);
}

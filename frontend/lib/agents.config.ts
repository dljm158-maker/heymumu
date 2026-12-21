// 관리자 화면 'AI 오피스'의 에이전트 설정. 이 배열이 오피스 캐릭터, 에이전트 목록, 상세 화면(/admin/{id})을 모두 만든다.
// - 준비 중인 에이전트에 실제 기능을 붙일 때: status를 "live"로 바꾸고,
//   app/(site)/admin/[agentId]/page.tsx의 WORKSPACES에 화면 컴포넌트를 등록한다.
// - 오피스에서의 움직임과 말풍선은 화면 연출이며 백엔드와 연결되지 않았다.

export type AgentId = "mail-manager" | "content-planner" | "editor" | "publishing-analytics";
export type DeskId = "front-left" | "front-right" | "back-left" | "back-right";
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
};

export type AgentFeature = { title: string; description: string };

export type AgentConfig = {
  id: AgentId;
  name: string;
  englishName: string;
  status: "live" | "preparing";
  summary: string;
  desk: DeskId;
  look: AgentLook;
  workLines: string[]; // 자기 자리에서 일할 때 말풍선
  restLines: Record<RestKind, string>; // 쉬는 곳에 있을 때 말풍선
  duties: string[]; // 역할 화면의 '맡은 일'
  plannedFeatures: AgentFeature[]; // 역할 화면의 '예정 기능'
};

export const AGENTS: AgentConfig[] = [
  {
    id: "mail-manager",
    name: "메일 관리자",
    englishName: "Mail Manager",
    status: "live",
    summary: "홈페이지 문의 메일을 확인하고 답장을 보냅니다.",
    desk: "front-left",
    look: {
      skin: "#f0bd95",
      hair: "#2f211a",
      hairStyle: "short",
      top: "#3f86c6",
      inner: "#2f6ba3",
      cardigan: false,
      pants: "#2b3448",
      shoes: "#3a2a22",
    },
    workLines: ["문의 메일 분류 중", "답장 초안 작성 중", "첨부파일 확인 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "잠시 커피 타임", bookshelf: "자료 찾는 중" },
    duties: ["홈페이지 문의 메일 확인", "답장 작성과 발송", "첨부파일 형식·용량 점검"],
    plannedFeatures: [],
  },
  {
    id: "content-planner",
    name: "콘텐츠 기획자",
    englishName: "Content Planner",
    status: "preparing",
    summary: "사주 등 페르소나 페이지를 관리하고 콘텐츠를 기획합니다.",
    desk: "front-right",
    look: {
      skin: "#f3c3a0",
      hair: "#4a2c22",
      hairStyle: "bob",
      top: "#ee7f78",
      inner: "#f7b0a8",
      cardigan: false,
      pants: "#4a4f63",
      shoes: "#c5563f",
    },
    workLines: ["페르소나 페이지 점검 중", "주간 기획안 작성 중", "트렌드 리서치 중", "아이디어 정리 중"],
    restLines: { sofa: "잠시 쉬며 구상 중", coffee: "커피 마시며 구상 중", bookshelf: "참고 도서 찾는 중" },
    duties: ["페르소나(사주 등) 페이지 관리", "콘텐츠 주제 발굴", "주간 기획안 작성", "제작 일정 조율"],
    plannedFeatures: [
      { title: "페르소나 공개 관리", description: "사주, 타로 같은 서비스를 공개하거나 숨깁니다." },
      { title: "주간 기획안", description: "주제, 형식, 담당, 마감일을 한 화면에서 정리합니다." },
      { title: "트렌드 리서치", description: "관심 키워드의 변화를 모아 주제 후보를 제안합니다." },
    ],
  },
  {
    id: "editor",
    name: "편집 담당자",
    englishName: "Editor",
    status: "preparing",
    summary: "초안을 교정하고 이미지와 표현을 다듬습니다.",
    desk: "back-left",
    look: {
      skin: "#e9b48a",
      hair: "#3a2519",
      hairStyle: "side",
      top: "#26355c",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#46566f",
      shoes: "#8a4b2c",
    },
    workLines: ["초안 교정·편집 중", "이미지 에셋 검수 중", "맞춤법 확인 중"],
    restLines: { sofa: "잠시 휴식 · 편집 대기", coffee: "커피 한 잔 · 편집 대기", bookshelf: "표현 자료 찾는 중" },
    duties: ["초안 교정과 문장 다듬기", "이미지 에셋 검수", "발행 전 최종 확인"],
    plannedFeatures: [
      { title: "초안 교정", description: "맞춤법과 어색한 문장을 찾아 고칠 곳을 표시합니다." },
      { title: "이미지 검수", description: "크기, 용량, 대체 텍스트가 빠진 이미지를 찾습니다." },
      { title: "편집 이력", description: "무엇을 왜 고쳤는지 버전별로 비교합니다." },
    ],
  },
  {
    id: "publishing-analytics",
    name: "발행·성과 관리자",
    englishName: "Publishing & Analytics",
    status: "preparing",
    summary: "콘텐츠를 예약 발행하고 채널별 성과를 정리합니다.",
    desk: "back-right",
    look: {
      skin: "#f2c4a2",
      hair: "#5a3626",
      hairStyle: "long",
      top: "#d3b992",
      inner: "#fbf8f2",
      cardigan: true,
      pants: "#5a5148",
      shoes: "#6b4a35",
    },
    workLines: ["콘텐츠 성과 집계 중", "채널 예약 발행 확인", "주간 리포트 준비 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 내리는 중", bookshelf: "지난 리포트 찾는 중" },
    duties: ["채널별 예약 발행 관리", "콘텐츠 성과 집계", "주간 리포트 작성"],
    plannedFeatures: [
      { title: "예약 발행", description: "채널별 발행 일정을 달력으로 관리합니다." },
      { title: "성과 집계", description: "조회, 반응, 유입 지표를 콘텐츠별로 모읍니다." },
      { title: "주간 리포트", description: "한 주의 성과를 요약해 보고서로 정리합니다." },
    ],
  },
];

export function findAgent(id: string): AgentConfig | undefined {
  return AGENTS.find((agent) => agent.id === id);
}

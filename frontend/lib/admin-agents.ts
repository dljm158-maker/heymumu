// 관리자 화면 'AI 오피스'의 에이전트 정의. 화면 연출용 고정 값이며 백엔드와 연결되지 않았다.
// 새 에이전트를 추가하면 오피스 동선(OFFICE_SPOTS)과 상세 화면(/admin/{id})이 함께 생긴다.

export type AdminAgentId = "mail-manager" | "content-manager";

export type AgentLook = {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  accent: string; // 가슴의 작은 표식 색
};

export type AdminAgent = {
  id: AdminAgentId;
  name: string;
  englishName: string;
  summary: string;
  look: AgentLook;
  tasks: string[]; // 자기 책상에서 하는 일 (말풍선에 무작위로 나온다)
  duties: string[]; // 상세 화면의 '맡은 일'
  connection: string; // 실제 기능과의 연결 상태 안내
};

export const ADMIN_AGENTS: AdminAgent[] = [
  {
    id: "mail-manager",
    name: "메일 관리자",
    englishName: "Mail Manager",
    summary: "홈페이지 문의 메일을 분류하고 답장 초안을 준비합니다.",
    look: { skin: "#f2c9a0", hair: "#3b2a20", shirt: "#4fb3ff", pants: "#2c3550", accent: "#ffd166" },
    tasks: ["문의 메일 분류 중", "답장 초안 작성 중", "첨부파일 확인 중", "스팸 메일 거르는 중"],
    duties: [
      "홈페이지 문의 메일 수신 확인",
      "회신 주소별로 문의 분류",
      "답장 초안 준비",
      "첨부파일 형식·용량 점검",
    ],
    connection: "문의 메일 발송(Resend)과는 아직 연결되지 않은 화면 연출입니다.",
  },
  {
    id: "content-manager",
    name: "콘텐츠 관리자",
    englishName: "Content Manager",
    summary: "새 글의 초안을 검토하고 게시 일정을 관리합니다.",
    look: { skin: "#e8b48f", hair: "#1d1d2b", shirt: "#ff8fab", pants: "#3a2f4f", accent: "#7ef0c4" },
    tasks: ["초안 검토 중", "게시 일정 정리 중", "맞춤법 확인 중", "썸네일 고르는 중"],
    duties: [
      "Recent Contents의 초안·검토 글 확인",
      "게시 일정 정리",
      "맞춤법·표현 점검",
      "대표 이미지 선택",
    ],
    connection: "Recent Contents 목록과는 아직 연결되지 않은 화면 연출입니다.",
  },
];

export function findAdminAgent(id: string): AdminAgent | undefined {
  return ADMIN_AGENTS.find((agent) => agent.id === id);
}

// 오피스 바닥 좌표(x: 오른쪽 0~20, y: 안쪽 0 → 앞쪽 5)의 머무는 자리.
// activity가 없으면 자기 책상이므로 tasks 중 하나를 말풍선에 보여 준다. 첫 번째 자리가 책상이다.
export type OfficeSpot = { id: string; x: number; y: number; activity?: string };

// 자리를 옮길 때 지나가는 앞쪽 통로의 y 좌표 (책상·의자 앞, 회의 테이블 뒤)
export const OFFICE_AISLE_Y = 3.3;

export const OFFICE_SPOTS: Record<AdminAgentId, OfficeSpot[]> = {
  "mail-manager": [
    { id: "desk", x: 7, y: 2.8 },
    { id: "mailbox", x: 19, y: 1.3, activity: "우편함 확인 중" },
    { id: "coffee", x: 4.6, y: 1.3, activity: "커피 내리는 중" },
    { id: "meeting", x: 9.1, y: 4.2, activity: "회의 중" },
    { id: "shelf", x: 1.4, y: 1.1, activity: "자료 찾는 중" },
  ],
  "content-manager": [
    { id: "desk", x: 14, y: 2.8 },
    { id: "printer", x: 17.6, y: 1.3, activity: "출력물 챙기는 중" },
    { id: "coffee", x: 5.4, y: 1.4, activity: "커피 마시는 중" },
    { id: "meeting", x: 11.9, y: 4.2, activity: "기획 회의 중" },
    { id: "shelf", x: 2.3, y: 1.2, activity: "참고 자료 찾는 중" },
  ],
};

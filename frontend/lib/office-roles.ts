import type { AgentLook, RestKind } from "@/lib/agents.config";

// 오피스(역할 고르기)와 사무실(룸)이 함께 쓰는 역할 설정. 역할 이름, 하는 일, 룸 번호는 여기서만 고친다.
// id는 백엔드 office_room_constant.py의 ROLE_IDS와 같아야 한다. 고른 역할은 룸 자리를 뜻할 뿐 권한 판단에 쓰지 않는다.
export type OfficeRoleId = "architect" | "developer-1" | "developer-2" | "publisher" | "dba";

export type OfficeRole = {
  id: OfficeRoleId; // 룸 주소에도 쓴다. (/office/rooms/{id})
  room: number;
  name: string;
  work: string;
  look: AgentLook;
  workLines: string[]; // 오피스에서 일할 때 말풍선
  restLines: Record<RestKind, string>; // 오피스에서 쉴 때 말풍선
};

export const OFFICE_ROLES: OfficeRole[] = [
  {
    id: "architect",
    room: 1,
    name: "아키텍트",
    work: "전체 구조 설계, 기술 결정, 일정 조율",
    look: {
      skin: "#f3c3a0",
      hair: "#1f1a1c",
      hairStyle: "side",
      top: "#26304f",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#2a211c",
      glasses: true,
    },
    workLines: ["전체 구조 그리는 중", "기술 비교하는 중", "일정 조율하는 중"],
    restLines: { sofa: "잠시 쉬며 구상 중", coffee: "커피 마시며 구상 중", bookshelf: "설계 책 찾는 중" },
  },
  {
    id: "developer-1",
    room: 2,
    name: "디벨로퍼 1",
    work: "서버와 API 개발",
    look: {
      skin: "#f0bd95",
      hair: "#2a1d18",
      hairStyle: "short",
      top: "#5a4a9a",
      inner: "#2a2440",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#f4f5f8",
    },
    workLines: ["API 만드는 중", "서버 기록 살펴보는 중", "오류 고치는 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 충전 중", bookshelf: "개발 책 찾는 중" },
  },
  {
    id: "developer-2",
    room: 3,
    name: "디벨로퍼 2",
    work: "데이터 처리와 AI 기능 개발",
    look: {
      skin: "#e9b48a",
      hair: "#4a2c22",
      hairStyle: "bob",
      top: "#3a7a6a",
      inner: "#f4f5f8",
      cardigan: true,
      pants: "#3e4a5a",
      shoes: "#3a2a22",
    },
    workLines: ["데이터 정리하는 중", "AI 기능 시험하는 중", "결과 비교하는 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 결과 보는 중", bookshelf: "AI 책 찾는 중" },
  },
  {
    id: "publisher",
    room: 4,
    name: "퍼블리셔",
    work: "화면 제작, 디자인 적용",
    look: {
      skin: "#f2c4a2",
      hair: "#7a4a2e",
      hairStyle: "long",
      top: "#e8a64a",
      inner: "#fbf8f2",
      cardigan: false,
      pants: "#4a4f63",
      shoes: "#6b4a35",
    },
    workLines: ["화면 만드는 중", "색 조합 고르는 중", "디자인 맞추는 중"],
    restLines: { sofa: "잠시 쉬며 영감 찾는 중", coffee: "커피 마시며 구상 중", bookshelf: "디자인 책 보는 중" },
  },
  {
    id: "dba",
    room: 5,
    name: "DBA",
    work: "데이터베이스 설계와 관리",
    look: {
      skin: "#e9b48a",
      hair: "#9a9aa2",
      hairStyle: "short",
      top: "#b4473d",
      inner: "#f4f5f8",
      cardigan: false,
      pants: "#2b3448",
      shoes: "#2a211c",
    },
    workLines: ["표 설계하는 중", "백업 확인하는 중", "조회 속도 살펴보는 중"],
    restLines: { sofa: "잠시 쉬는 중", coffee: "커피 마시며 점검 중", bookshelf: "기록 찾는 중" },
  },
];

// 역할을 고르는 오피스 화면의 주소. 관리자와 3팀이 함께 쓴다. (관리자 화면 /admin에도 같은 오피스가 있다)
export const ROLE_OFFICE_HREF = "/office/roles";

export function findOfficeRole(id: string | null): OfficeRole | undefined {
  return OFFICE_ROLES.find((role) => role.id === id);
}

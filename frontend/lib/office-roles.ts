import type { AgentLook } from "@/lib/agents.config";

// 라운지(역할 고르기)와 사무실(룸)이 함께 쓰는 역할 설정. 역할 이름, 하는 일, 룸 번호는 여기서만 고친다.
// id는 백엔드 office_room_constant.py의 ROLE_IDS와 같아야 한다. 고른 역할은 룸 자리를 뜻할 뿐 권한 판단에 쓰지 않는다.
export type OfficeRoleId = "architect" | "developer-1" | "developer-2" | "publisher" | "dba";

export type OfficeRole = {
  id: OfficeRoleId; // 룸 주소에도 쓴다. (/office/rooms/{id})
  room: number;
  name: string;
  shortName: string; // 사무실 룸 벽과 배지에 쓰는 짧은 이름
  work: string;
  look: AgentLook;
};

export const OFFICE_ROLES: OfficeRole[] = [
  {
    id: "architect",
    room: 1,
    name: "아키텍트",
    shortName: "아키텍트",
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
  },
  {
    id: "developer-1",
    room: 2,
    name: "디벨로퍼 1",
    shortName: "DEV 1",
    work: "서버와 API 개발",
    look: {
      skin: "#f0bd95",
      hair: "#2a1d18",
      hairStyle: "short",
      top: "#b5683a",
      inner: "#6b3d22",
      cardigan: false,
      pants: "#2b3040",
      shoes: "#f4f5f8",
    },
  },
  {
    id: "developer-2",
    room: 3,
    name: "디벨로퍼 2",
    shortName: "DEV 2",
    work: "데이터 처리와 AI 기능 개발",
    look: {
      skin: "#e9b48a",
      hair: "#4a2c22",
      hairStyle: "side",
      top: "#3568a8",
      inner: "#24497a",
      cardigan: false,
      pants: "#3e4a5a",
      shoes: "#3a2a22",
    },
  },
  {
    id: "publisher",
    room: 4,
    name: "퍼블리셔",
    shortName: "퍼블리셔",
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
  },
  {
    id: "dba",
    room: 5,
    name: "DBA",
    shortName: "DBA",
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
  },
];

// 역할을 고르는 라운지의 주소. 관리자와 3팀이 함께 쓴다. (관리자 화면 /admin에도 같은 라운지가 있다)
export const LOUNGE_HREF = "/lounge";

export function findOfficeRole(id: string | null): OfficeRole | undefined {
  return OFFICE_ROLES.find((role) => role.id === id);
}

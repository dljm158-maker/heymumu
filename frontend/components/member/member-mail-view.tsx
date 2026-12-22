"use client";

import { MailWorkspace } from "@/components/admin/mail-workspace";
import { useMemberStore } from "@/lib/stores/member-store";

// /mail: 팀원도 들어오는 메일 관리 화면. 관리자가 아니면 메일 내용·개수 없이 화면만 보인다. (MemberGuard 안에서 쓴다)
export function MemberMailView() {
  const profile = useMemberStore((state) => state.profile);
  if (!profile) return null;
  return <MailWorkspace isAdmin={profile.is_admin} />;
}

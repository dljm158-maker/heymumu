import { AdminGuard } from "@/components/admin/admin-guard";
import { MailWorkspace } from "@/components/admin/mail-workspace";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";

// 메일 관리 화면. 관리자 전용. 비로그인은 /login, 로그인한 팀원은 역할을 고르는 오피스로 보낸다. (메일 API도 백엔드에서 관리자만)
export default function MailPage() {
  return (
    <AdminGuard memberHref={ROLE_OFFICE_HREF}>
      <MailWorkspace />
    </AdminGuard>
  );
}

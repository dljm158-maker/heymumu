import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminGuard } from "@/components/admin/admin-guard";

// 관리자 구글 로그인으로 들어온 경우에만 보여 준다. (확인은 AdminGuard)
export default function AdminPage() {
  return (
    <AdminGuard>
      <AdminDashboard />
    </AdminGuard>
  );
}

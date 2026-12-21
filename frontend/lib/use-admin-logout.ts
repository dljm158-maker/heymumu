import { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutGoogle } from "@/lib/google-auth-api";

// 관리자 화면의 로그아웃. 백엔드 로그인 쿠키를 지운 뒤 메인으로 간다. (화면 잠금은 /admin을 떠날 때 AdminLock이 한다)
export function useAdminLogout() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  async function logOut() {
    setFailed(false);
    try {
      await logoutGoogle();
      router.push("/");
    } catch {
      setFailed(true);
    }
  }

  return { logOut, failed };
}

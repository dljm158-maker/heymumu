import { LoginForm } from "@/components/login/login-form";

// 구글 로그인 취소·실패 때 백엔드가 /login?google_error=cancelled|failed 로 보낸다.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ google_error?: string | string[] }>;
}) {
  const { google_error: googleError } = await searchParams;
  return <LoginForm googleError={typeof googleError === "string" ? googleError : undefined} />;
}

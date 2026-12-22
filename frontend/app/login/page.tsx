import { LoginForm } from "@/components/login/login-form";

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

// 주소의 안내 코드: google_error(구글 로그인 취소·실패·명단 밖), notice(비밀번호 저장 완료), member_error(명단 밖)
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <LoginForm
      googleError={single(params.google_error)}
      memberError={single(params.member_error)}
      notice={single(params.notice)}
    />
  );
}

import { EmailConfirmView } from "@/components/login/email-confirm-view";

// 인증 메일(처음 오셨나요? / 비밀번호를 잊었어요)의 링크가 여는 화면. 주소의 1회용 값을 화면에 넘긴다.
export default async function EmailConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[] }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;
  return (
    <EmailConfirmView
      tokenHash={typeof tokenHash === "string" ? tokenHash : ""}
      type={type === "magiclink" || type === "recovery" ? type : ""}
    />
  );
}

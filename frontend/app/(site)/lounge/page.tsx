import { MemberGuard } from "@/components/member/member-guard";

// 공용 라운지(준비 중). 들어올 수 있는 사람은 사무실(/office)과 같다. (확인은 MemberGuard와 백엔드)
export default function LoungePage() {
  return (
    <MemberGuard office>
      <main className="grid flex-1 place-content-center justify-items-center gap-3 px-4 py-16 text-center">
        <h1 className="text-[28px] font-bold">공용 라운지</h1>
        <p className="text-[16px] text-[#586273] dark:text-[#a3a7ba]">준비 중</p>
      </main>
    </MemberGuard>
  );
}

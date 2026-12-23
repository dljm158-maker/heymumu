import Link from "next/link";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { Button } from "@/components/ui/button";

// 역할을 고르지 않고 사무실이나 룸 주소로 들어온 사람에게 보이는 안내. 자동으로 이동시키지 않는다.
export function RoleRequired() {
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-[24px] font-bold">먼저 역할을 골라 주세요</h1>
      <Button className="h-11 px-5 text-[15px]" nativeButton={false} render={<Link href={ROLE_OFFICE_HREF} />}>
        오피스로 가기
      </Button>
    </main>
  );
}

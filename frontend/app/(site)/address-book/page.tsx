import { AddressBookView } from "@/components/member/address-book-view";
import { MemberGuard } from "@/components/member/member-guard";

// 주소록. 사무실에 들어갈 수 있는 사람만 볼 수 있고, 추가·수정·삭제는 관리자만 한다. (확인은 MemberGuard와 백엔드)
export default function AddressBookPage() {
  return (
    <MemberGuard space="office">
      <AddressBookView />
    </MemberGuard>
  );
}

from seoul.handler.constraint_handler import ConstraintHandler
from seoul.model.allocation_request import AllocationCheckResult, AllocationRequest


# 배분 조건 검사를 실행하고 결과를 정리한다. 배분 계산은 아직 하지 않는다.
class AllocationService:

    def __init__(self):
        pass

    def check_conditions(self, request: AllocationRequest) -> AllocationCheckResult:
        """Validate the request. Raise ValueError with Korean messages when an input is wrong."""
        errors = ConstraintHandler().find_errors(request)
        if errors:
            raise ValueError("\n".join(errors))
        return AllocationCheckResult(
            is_valid=True,
            message="입력값이 올바릅니다. 배분 계산은 아직 하지 않았습니다.",
        )

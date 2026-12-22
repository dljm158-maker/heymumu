# 캐글 타이타닉 대회에 올릴 submission.csv를 만든다. 캐글 업로드는 하지 않는다.
#
# 실행 (backend 폴더에서):
#   python -m spokes.titanic.submit_titanic
from pathlib import Path

from spokes.workspace.titanic.use_cases.interactors.titanic_interactor import TitanicService

SUBMISSION_PATH = Path(__file__).resolve().parent / "submission.csv"


def create_submission() -> None:
    service = TitanicService()
    service.preprocess()

    # 교차검증 정확도가 가장 높은 알고리즘을 고른다.
    scores = service.learning()
    best_name = max(scores, key=scores.get)
    for name, score in sorted(scores.items(), key=lambda item: item[1], reverse=True):
        print(f"{name}: {score:.4f}")

    service.modeling(next(s for s in service.strategies if s.name == best_name))
    service.postprocessing()
    rows = service.submit(SUBMISSION_PATH)
    print(f"Selected: {best_name}, saved {len(rows)} rows to {SUBMISSION_PATH}")


if __name__ == "__main__":
    create_submission()

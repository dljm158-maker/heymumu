import csv
from pathlib import Path

from spokes.titanic.app.ports.input.extract_use_case import ExtractUseCase

DATA_DIR = Path(__file__).resolve().parents[2] / "data"  # spokes/titanic/data
TRAIN_CSV_PATH = DATA_DIR / "train.csv"
TEST_CSV_PATH = DATA_DIR / "test.csv"


def read_csv(filename: str) -> list[dict[str, str]]:
    # data 폴더의 CSV를 읽어 한 줄을 딕셔너리 하나로 만든다. 빈 칸은 빈 문자열("")이다.
    with open(DATA_DIR / filename, encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def read_train() -> list[dict[str, str]]:
    return read_csv(TRAIN_CSV_PATH.name)


class ExtractInteractor(ExtractUseCase):
    
    def __init__(self):
        pass

    def extract_train_data(self):
        # train.csv의 승객 한 명을 딕셔너리 하나로 만들어 리스트에 담는다.
        with open(TRAIN_CSV_PATH, encoding="utf-8", newline="") as file:
            train_data = list(csv.DictReader(file))
        print("train.csv 데이터 개수:", len(train_data))

        # test.csv도 같은 방식으로 읽어 테스트 데이터 개수를 센다.
        with open(TEST_CSV_PATH, encoding="utf-8", newline="") as file:
            test_data = list(csv.DictReader(file))
        print("test.csv 데이터 개수:", len(test_data))

        # Survived 값이 "1"인 승객이 생존자다.
        survivor_count = sum(
            1 for passenger in train_data if passenger["Survived"] == "1"
        )
        print("학습 데이터 생존자:", survivor_count)

        # 생존율은 퍼센트(%) 단위, 소수점 첫째 자리까지 구한다.
        survival_rate = (
            round(survivor_count / len(train_data) * 100, 1) if train_data else 0.0
        )
        print("학습 데이터 생존율:", survival_rate)

        return {
            "training_count": len(train_data),
            "test_count": len(test_data),
            "survivor_count": survivor_count,
            "survival_rate": survival_rate,
        }


if __name__ == "__main__":
    data = ExtractInteractor().extract_train_data()

from functools import lru_cache

import pandas as pd

from ...domain.entities.titanic_model import TitanicModel
from spokes.titanic.app.dtos.titanic_dto import PredictRequest, PredictResult
from spokes.titanic.app.ports.input.predict_use_case import PredictUseCase
from .titanic_interactor import TitanicInteractor, get_model_scores


class PredictInteractor(PredictUseCase):
    """화면에서 입력한 성별·나이·객실 등급으로 생존 여부를 예측한다."""

    def __init__(self):
        # 학습을 마친 모델을 받아 온다. 학습은 서버가 켜진 뒤 처음 한 번만 한다.
        self.trained = get_trained_service()

    def predict(self, request: PredictRequest) -> PredictResult:
        row = pd.DataFrame(
            [self._create_features(request.sex, request.age, request.pclass)],
            columns=TitanicInteractor.FEATURE_COLUMNS,
        )
        return PredictResult(
            survived=bool(self.trained.estimator.predict(row)[0]),
            model_name=self.trained.strategy.name,
        )

    def _create_features(self, sex: str, age: float, pclass: int) -> dict[str, int]:
        # 입력값은 학습 때와 같은 규칙(TitanicModel)으로 숫자로 바꾼다.
        features = TitanicModel(
            passenger_id=0, survived=None, pclass=pclass, name="", gender=sex, age=age,
            sib_sp=0, parch=0, ticket="", fare=None, cabin=None, embarked=None,
        ).to_features()

        # 화면에서 받지 않는 호칭·운임·승선항은 비슷한 승객에게 가장 흔한 값으로 채운다.
        train = self.trained.train
        same_person = train[
            (train["Gender"] == features["Gender"])
            & (train["AgeGroup"] == features["AgeGroup"])
        ]
        same_class = train[train["Pclass"] == pclass]
        features["Title"] = int(same_person["Title"].mode()[0])
        features["FareBand"] = int(same_class["FareBand"].mode()[0])
        features["Embarked"] = int(train["Embarked"].mode()[0])
        return features


@lru_cache(maxsize=1)
def get_trained_service() -> TitanicInteractor:
    """교차검증 1위 알고리즘을 전체 학습 데이터로 학습한다. 서버마다 한 번만 실행한다."""
    best_name = get_model_scores()["models"][0]["model_name"]
    service = TitanicInteractor()
    service.preprocess()
    service.modeling(next(s for s in service.strategies if s.name == best_name))
    service.postprocessing()
    return service

import pytest
from fastapi.testclient import TestClient

from main import app
from spokes.workspace.titanic.use_cases.interactors.extract_interactor import ExtractService
from spokes.workspace.titanic.use_cases.interactors.titanic_interactor import TitanicService as LearningService

client = TestClient(app)

STEP_STATS = [
    {"step": "1. 데이터 탐색", "label": "학습 데이터", "value": "891명"},
    {"step": "2. 전처리", "label": "테스트 데이터", "value": "418명"},
]


def test_gets_summary_from_csv_data():
    response = client.get("/titanic")
    assert response.status_code == 200
    assert response.json() == {
        "training_count": 891,
        "test_count": 418,
        "survivor_count": 342,
        "survival_rate": 38.4,
    }


def test_reports_error_when_train_data_is_unreadable(monkeypatch):
    def raise_os_error(self):
        raise FileNotFoundError("train.csv")

    monkeypatch.setattr(ExtractService, "extract_train_data", raise_os_error)
    response = client.get("/titanic")
    assert response.status_code == 500
    assert response.json() == {
        "detail": "타이타닉 데이터(train.csv, test.csv)를 읽지 못했습니다."
    }


def test_gets_feature_catalog_from_train_data():
    response = client.get("/titanic/features")
    assert response.status_code == 200
    body = response.json()
    features = {item["feature_name"]: item for item in body["features"]}
    assert len(features) == 12
    assert len(body["derived_features"]) == 8
    assert features["Age"]["missing_count"] == 177
    assert features["Age"]["missing_rate"] == 19.87
    assert features["Age"]["outlier_count"] == 11
    assert features["Fare"]["outlier_count"] == 116
    assert features["Cabin"]["missing_count"] == 687
    assert features["Sex"]["outlier_count"] is None


def all_features(method_by_name=None, unused=()):
    method_by_name = method_by_name or {}
    names = ["PassengerId", "Survived", "Pclass", "Name", "Sex", "Age",
             "SibSp", "Parch", "Ticket", "Fare", "Cabin", "Embarked"]
    return [
        {"feature_name": name, "used": name not in unused,
         "method": method_by_name.get(name, "target" if name == "Survived" else "keep")}
        for name in names
    ]


def test_applies_preprocessing_with_derived_features():
    response = client.post("/titanic/preprocess", json={
        "features": all_features({"Age": "fill_median", "Embarked": "drop_rows"},
                                 unused=("PassengerId", "Name", "Ticket", "Cabin")),
        "derived_features": [
            {"feature_name": "FamilySize", "used": True, "method": "family_size"},
            {"feature_name": "Title", "used": True, "method": "title_grouped"},
        ],
    })
    assert response.status_code == 200
    body = response.json()
    assert body["row_count"] == 889
    assert body["dropped_row_count"] == 2
    assert body["columns"] == ["Survived", "Pclass", "Sex", "Age", "SibSp", "Parch",
                               "Fare", "Embarked", "Title", "FamilySize"]
    assert body["missing_counts"][body["columns"].index("Age")] == 0
    assert len(body["preview_rows"]) == 10


def test_rejects_unknown_preprocess_method():
    response = client.post("/titanic/preprocess", json={
        "features": all_features({"Sex": "fill_median"}),
        "derived_features": [],
    })
    assert response.status_code == 400


def test_receives_step_stats_payload():
    response = client.post("/titanic", json={"step_stats": STEP_STATS})
    assert response.status_code == 200
    assert response.json() == {"received": 2, "step_stats": STEP_STATS}


def test_rejects_empty_list():
    assert client.post("/titanic", json={"step_stats": []}).status_code == 422


def test_rejects_missing_field():
    response = client.post(
        "/titanic", json={"step_stats": [{"step": "1", "label": "x"}]}
    )
    assert response.status_code == 422


# ── 학습 흐름: 전처리 → 점수화(learning) → 후처리(postprocessing). submit은 다루지 않는다. ──

STRATEGY_NAMES = ["DecisionTree", "RandomForest", "LogisticRegression",
                  "NaiveBayes", "KNN", "SVM", "Xgboost"]


@pytest.fixture
def learning_service():
    service = LearningService()
    service.preprocess()
    return service


def test_preprocess_encodes_train_and_test(learning_service):
    assert learning_service.train.shape == (891, 6)
    assert learning_service.test.shape == (418, 6)
    assert len(learning_service.label) == 891
    assert not learning_service.train.isna().any().any()
    assert not learning_service.test.isna().any().any()


def test_scores_all_strategies(learning_service):
    scores = learning_service.learning()
    for name, score in sorted(scores.items(), key=lambda item: item[1], reverse=True):
        print(f"{name}: {score:.4f}")  # pytest -s 로 점수표를 볼 수 있다.

    # 전원 사망으로 찍었을 때의 정확도(약 0.616)보다는 높아야 학습한 의미가 있다.
    baseline = float((learning_service.label == 0).mean())
    assert list(scores) == STRATEGY_NAMES
    assert all(baseline < score <= 1 for score in scores.values())


def test_scores_only_selected_strategy(learning_service):
    learning_service.modeling(learning_service.strategies[0])
    assert list(learning_service.learning()) == ["DecisionTree"]


@pytest.mark.parametrize("strategy_name", STRATEGY_NAMES)
def test_postprocessing_predicts_every_test_passenger(learning_service, strategy_name):
    strategy = next(s for s in learning_service.strategies if s.name == strategy_name)
    learning_service.modeling(strategy)
    predictions = learning_service.postprocessing()
    assert len(predictions) == 418
    assert set(predictions) == {0, 1}
    assert learning_service.predictions == predictions


def test_learning_requires_preprocess():
    with pytest.raises(RuntimeError):
        LearningService().learning()


def test_postprocessing_requires_selected_strategy(learning_service):
    with pytest.raises(RuntimeError):
        learning_service.postprocessing()


# ── 화면에서 쓰는 주소: 알고리즘별 정확도(GET /titanic/models)와 생존 예측(POST /predict) ──


class TestTitanic:

    def test_gets_model_scores_in_descending_order(self):
        response = client.get("/titanic/models")
        assert response.status_code == 200
        models = response.json()["models"]
        assert sorted(model["model_name"] for model in models) == sorted(STRATEGY_NAMES)
        rates = [model["accuracy_rate"] for model in models]
        assert rates == sorted(rates, reverse=True)
        assert all(0 < rate <= 100 for rate in rates)

    def test_predicts_survival_with_best_model(self):
        best_name = client.get("/titanic/models").json()["models"][0]["model_name"]
        for sex, age, pclass, survived in [("female", 25, 1, True), ("male", 30, 3, False)]:
            response = client.post("/predict", json={"sex": sex, "age": age, "pclass": pclass})
            assert response.status_code == 200
            assert response.json() == {"survived": survived, "model_name": best_name}

    @pytest.mark.parametrize("changed", [{"sex": "unknown"}, {"age": -1}, {"age": 121}, {"pclass": 4}])
    def test_rejects_invalid_prediction_input(self, changed):
        payload = {"sex": "female", "age": 25, "pclass": 1, **changed}
        assert client.post("/predict", json=payload).status_code == 422

    def test_rejects_missing_prediction_input(self):
        assert client.post("/predict", json={"sex": "female", "age": 25}).status_code == 422

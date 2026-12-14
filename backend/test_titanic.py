from fastapi.testclient import TestClient

from main import app
from titanic.service.titanic_service import TitanicService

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

    monkeypatch.setattr(TitanicService, "extract_train_data", raise_os_error)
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

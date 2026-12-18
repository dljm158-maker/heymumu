from typing import Literal

from pydantic import BaseModel, Field


class ProcessingModel():

    pass


# 프런트엔드 Titanic.tsx의 STEP_STATS 한 칸과 같은 모양
class StepStat(BaseModel):
    step: str = Field(min_length=1, max_length=100)
    label: str = Field(min_length=1, max_length=100)
    value: str = Field(min_length=1, max_length=100)


class StepStatsPayload(BaseModel):
    step_stats: list[StepStat] = Field(min_length=1, max_length=20)


# 화면의 4개 통계 칸에 들어가는 값
class TitanicSummary(BaseModel):
    training_count: int
    test_count: int
    survivor_count: int
    survival_rate: float


# 알고리즘 하나의 점수 (GET /titanic/models)
class ModelScore(BaseModel):
    model_name: str
    accuracy_rate: float  # 교차검증 정확도, 퍼센트(%)


class ModelScoreList(BaseModel):
    models: list[ModelScore]  # 정확도가 높은 순서


# 생존 예측 요청과 결과 (POST /predict)
class SurvivalRequest(BaseModel):
    sex: Literal["female", "male"]
    age: float = Field(ge=0, le=120)
    pclass: Literal[1, 2, 3]


class SurvivalPrediction(BaseModel):
    survived: bool
    model_name: str  # 예측에 쓴 알고리즘


# ── 피처 엔지니어링 (GET /titanic/features, POST /titanic/preprocess) ──

# 측정 척도 선택지 (value: nominal·ordinal·interval·ratio)
class ScaleOption(BaseModel):
    value: str
    label: str
    group_label: str  # 범주형·수치형


# 처리 방법 선택지 (value는 영어 코드, label은 화면 문구)
class MethodOption(BaseModel):
    value: str
    label: str


# 피처 표의 한 줄 (train.csv의 열 하나)
class FeatureProfile(BaseModel):
    feature_name: str  # train.csv 열 이름 (영어)
    korean_name: str
    data_type: str  # 정수·실수·문자열
    scale: str  # ScaleOption.value
    missing_count: int
    missing_rate: float  # 퍼센트(%)
    outlier_count: int | None  # 이상치를 세지 않는 열은 None
    outlier_lower: float | None
    outlier_upper: float | None
    method_options: list[MethodOption]
    default_method: str
    recommended: bool  # '추천 선택'에서 체크되는 열
    is_target: bool  # 정답 열(Survived)


# 파생 피처 표의 한 줄
class DerivedFeatureProfile(BaseModel):
    feature_name: str
    korean_name: str
    data_type: str
    scale: str
    method_options: list[MethodOption]
    default_method: str | None  # 사람이 골라야 하면 None


class FeatureCatalog(BaseModel):
    scale_options: list[ScaleOption]
    features: list[FeatureProfile]
    derived_features: list[DerivedFeatureProfile]


# 전처리 적용 요청: 열마다 사용 여부와 처리 방법
class FeatureChoice(BaseModel):
    feature_name: str = Field(min_length=1, max_length=50)
    used: bool
    method: str | None = Field(default=None, max_length=50)


class PreprocessRequest(BaseModel):
    features: list[FeatureChoice] = Field(max_length=30)
    derived_features: list[FeatureChoice] = Field(max_length=30)


# 전처리 결과: 남은 열과 앞부분 미리보기
class PreprocessResult(BaseModel):
    row_count: int
    column_count: int
    dropped_row_count: int
    columns: list[str]
    missing_counts: list[int]  # columns와 같은 순서
    preview_rows: list[list[str | int | float | None]]

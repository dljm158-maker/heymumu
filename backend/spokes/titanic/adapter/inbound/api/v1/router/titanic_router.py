from fastapi import APIRouter, HTTPException

from spokes.titanic.adapter.inbound.api.v1.schema.titanic_schema import (
    FeatureCatalog,
    ModelScoreList,
    PreprocessRequest,
    PreprocessResult,
    StepStatsPayload,
    SurvivalPrediction,
    SurvivalRequest,
    TitanicSummary,
)
from spokes.titanic.app.dtos.titanic_dto import PredictRequest
from spokes.titanic.app.use_cases.preprocess_interactor import PreprocessInteractor
from spokes.titanic.app.use_cases.extract_interactor import ExtractInteractor

router = APIRouter()


@router.get("/titanic")
async def get_titanic() -> TitanicSummary:
    # 서비스가 train.csv·test.csv에서 계산한 4개 통계 딕셔너리를 받아 온다.
    try:
        summary = ExtractInteractor().extract_train_data() 
        # 추출은 서비스가 했기 때문에 위와 같이 표시된다.
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="타이타닉 데이터(train.csv, test.csv)를 읽지 못했습니다.",
        )
    return TitanicSummary(**summary)


# 피처 엔지니어링 표: 원본 열·파생 피처·측정 척도 선택지
@router.get("/titanic/features")
def get_feature_catalog() -> FeatureCatalog:
    try:
        catalog = PreprocessInteractor().extract_feature_catalog()
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="타이타닉 학습 데이터(train.csv)를 읽지 못했습니다.",
        )
    return FeatureCatalog(**catalog)


# 전처리 적용: 체크한 열과 처리 방법을 train.csv에 적용한 결과(앞 10행)를 돌려준다. 원본 파일은 바꾸지 않는다.
@router.post("/titanic/preprocess")
def apply_preprocessing(payload: PreprocessRequest) -> PreprocessResult:
    try:
        result = PreprocessInteractor().apply_preprocessing(
            [choice.model_dump() for choice in payload.features],
            [choice.model_dump() for choice in payload.derived_features],
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="타이타닉 학습 데이터(train.csv)를 읽지 못했습니다.",
        )
    return PreprocessResult(**result)


# 알고리즘별 교차검증 정확도. 첫 요청 때만 계산하고, 그 뒤에는 저장해 둔 결과를 돌려준다.
@router.get("/titanic/models")
def get_models() -> ModelScoreList:
    # 학습 라이브러리(xgboost 등)는 무거워서 서버 시작 때가 아니라 이 주소를 처음 부를 때 불러온다.
    from spokes.titanic.app.use_cases.titanic_interactor import get_model_scores

    try:
        scores = get_model_scores()
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="타이타닉 데이터(train.csv, test.csv)를 읽지 못했습니다.",
        )
    return ModelScoreList(**scores)


# 아래 3개 주소는 수업 진도에 맞춰 만든 뼈대다. 돌려줄 내용은 아직 정하지 않았다.
@router.get("/titanic/train")
def get_train_passengers():
    return None


@router.get("/titanic/test")
def get_test_passengers():
    return None


@router.get("/titanic/survivors")
def get_survivors():
    return None


# 프런트엔드가 보낸 단계별 통계(STEP_STATS)를 페이로드로 받는다.
@router.post("/titanic")
async def receive_step_stats(payload: StepStatsPayload):
    print("받은 타이타닉 단계별 통계:", payload.step_stats)
    return {
        "received": len(payload.step_stats),
        "step_stats": payload.step_stats,
    }


# 생존 예측: 성별·나이·객실 등급을 받아 교차검증 1위 알고리즘이 예측한 결과를 돌려준다.
@router.post("/predict")
def predict(payload: SurvivalRequest) -> SurvivalPrediction:
    # 학습 라이브러리는 무거워서 이 주소를 처음 부를 때 불러온다.
    from spokes.titanic.app.use_cases.predict_interactor import PredictInteractor

    try:
        prediction = PredictInteractor().predict(
            PredictRequest(sex=payload.sex, age=payload.age, pclass=payload.pclass)
        )
    except OSError:
        raise HTTPException(
            status_code=500,
            detail="타이타닉 데이터(train.csv, test.csv)를 읽지 못했습니다.",
        )
    return SurvivalPrediction(
        survived=prediction.survived, model_name=prediction.model_name
    )

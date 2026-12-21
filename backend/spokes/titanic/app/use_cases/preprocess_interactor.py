import numpy as np
import pandas as pd

from spokes.titanic.app.ports.input.preprocess_use_case import PreprocessUseCase
from .extract_interactor import TRAIN_CSV_PATH

# ── 피처 화면 전용 기준표. 학습용 titanic_model.py의 나이 경계·호칭 번호와는 다르다. ──

# 운임 3등분 경계. train.csv 운임을 승객 수가 비슷하도록 셋으로 나눈 값(하 308명, 중 288명, 상 295명)
FARE_LOW_MAX = 8.6625  # 이 값 이하는 하(3)
FARE_MIDDLE_MAX = 26.0  # 이 값 이하는 중(2), 넘으면 상(1)

# 나이 5단계 경계. 각 값 "미만"이면 그 단계다. 마지막 경계(60세) 이상은 노년(5)
AGE_GROUP_LIMITS = [
    (13, 1),  # 유아기: 13세 미만
    (20, 2),  # 청소년기: 13세 이상 20세 미만
    (40, 3),  # 청년: 20세 이상 40세 미만
    (60, 4),  # 중년: 40세 이상 60세 미만
]
AGE_GROUP_SENIOR = 5  # 노년: 60세 이상

# 이름 속 타이틀("성, 타이틀. 이름")을 숫자로 바꾸는 표. 성별 타이틀(1~7) 먼저, 그다음 기타 묶음(8~10)
TITLE_CODES = {
    # 성별 타이틀
    "Mr": 1,  # 성인 남성
    "Miss": 2,  # 미혼 여성
    "Mrs": 3,  # 기혼 여성
    "Master": 4,  # 남자 어린이
    "Mlle": 5,  # 미혼 여성 (프랑스어)
    "Mme": 6,  # 기혼 여성 (프랑스어)
    "Ms": 7,  # 여성
    # 기타 8: 의사·박사·군인 (train 생존율 42%)
    "Dr": 8,  # 의사·박사
    "Major": 8,  # 소령
    "Col": 8,  # 대령
    "Capt": 8,  # 선장
    # 기타 9: 성직자
    "Rev": 9,  # 목사
    # 기타 10: 귀족
    "Don": 10,  # 귀족 남성 (스페인어)
    "Lady": 10,  # 귀족 여성
    "Sir": 10,  # 귀족 남성
    "the Countess": 10,  # 백작 부인
    "Jonkheer": 10,  # 귀족 남성 (네덜란드어)
    "Dona": 10,  # 귀족 여성 (스페인어), test.csv에만 있음
}

# 측정 척도(NOIR). group_label은 화면에 같이 보이는 범주형·수치형 구분이다.
SCALE_OPTIONS = [
    {"value": "nominal", "label": "명목", "group_label": "범주형"},
    {"value": "ordinal", "label": "서열", "group_label": "범주형"},
    {"value": "interval", "label": "등간", "group_label": "수치형"},
    {"value": "ratio", "label": "비율", "group_label": "수치형"},
]

# 처리 방법 코드 → 화면 문구
METHOD_LABELS = {
    "keep": "유지",
    "target": "정답 컬럼",
    "fill_median": "중앙값으로 결측 대체",
    "fill_mean": "평균값으로 결측 대체",
    "fill_mode": "최빈값으로 결측 대체",
    "fill_unknown": "Unknown으로 결측 대체",
    "drop_rows": "결측 행 삭제",
    "clip_outliers": "이상치를 경계값으로 자르기",
    "log_transform": "로그 변환(log1p)",
    "title_raw": "호칭 그대로",
    "title_grouped": "희귀 호칭 묶기",
    "age_life_stage": "생애 단계 5구간",
    "age_quartile": "사분위 4구간",
    "fare_three_tier": "상·중·하 3구간",
    "fare_quartile": "사분위 4구간",
    "family_size": "가족 수 합산",
    "is_alone": "단독 탑승 구분",
    "deck": "객실 첫 문자 추출",
    "ticket_group_size": "승차권별 집계",
    "fare_per_person": "인원별 운임 배분",
}

# train.csv 원본 열. methods의 첫 값이 처음 선택값이고, 선택지가 하나면 사람이 고를 필요가 없다.
# recommended는 '추천 선택'에서 체크되는 열이다(식별용 열인 승객 번호·이름·승차권 번호·객실 번호 제외).
FEATURE_INFO = [
    {"feature_name": "PassengerId", "korean_name": "승객 번호", "scale": "nominal",
     "methods": ["keep"], "recommended": False, "is_target": False},
    {"feature_name": "Survived", "korean_name": "생존 여부", "scale": "nominal",
     "methods": ["target"], "recommended": True, "is_target": True},
    {"feature_name": "Pclass", "korean_name": "객실 등급", "scale": "ordinal",
     "methods": ["keep"], "recommended": True, "is_target": False},
    {"feature_name": "Name", "korean_name": "이름", "scale": "nominal",
     "methods": ["keep"], "recommended": False, "is_target": False},
    {"feature_name": "Sex", "korean_name": "성별", "scale": "nominal",
     "methods": ["keep"], "recommended": True, "is_target": False},
    {"feature_name": "Age", "korean_name": "나이", "scale": "ratio",
     "methods": ["keep", "fill_median", "fill_mean", "drop_rows", "clip_outliers"],
     "recommended": True, "is_target": False},
    {"feature_name": "SibSp", "korean_name": "형제자매·배우자 수", "scale": "ratio",
     "methods": ["keep"], "recommended": True, "is_target": False},
    {"feature_name": "Parch", "korean_name": "부모·자녀 수", "scale": "ratio",
     "methods": ["keep"], "recommended": True, "is_target": False},
    {"feature_name": "Ticket", "korean_name": "승차권 번호", "scale": "nominal",
     "methods": ["keep"], "recommended": False, "is_target": False},
    {"feature_name": "Fare", "korean_name": "운임", "scale": "ratio",
     "methods": ["keep", "clip_outliers", "log_transform"],
     "recommended": True, "is_target": False},
    {"feature_name": "Cabin", "korean_name": "객실 번호", "scale": "nominal",
     "methods": ["keep", "fill_unknown"], "recommended": False, "is_target": False},
    {"feature_name": "Embarked", "korean_name": "승선항", "scale": "nominal",
     "methods": ["keep", "fill_mode", "drop_rows"], "recommended": True, "is_target": False},
]

# 원본 열로 새로 만드는 파생 피처. 선택지가 여럿이면 체크 후 사람이 방법을 고른다.
DERIVED_FEATURE_INFO = [
    {"feature_name": "Title", "korean_name": "호칭", "data_type": "문자열", "scale": "nominal",
     "methods": ["title_raw", "title_grouped"]},
    {"feature_name": "AgeBand", "korean_name": "나이대", "data_type": "문자열", "scale": "ordinal",
     "methods": ["age_life_stage", "age_quartile"]},
    {"feature_name": "FareBand", "korean_name": "운임 밴드", "data_type": "문자열", "scale": "ordinal",
     "methods": ["fare_three_tier", "fare_quartile"]},
    {"feature_name": "FamilySize", "korean_name": "가족 수", "data_type": "정수", "scale": "ratio",
     "methods": ["family_size"]},
    {"feature_name": "IsAlone", "korean_name": "단독 탑승 여부", "data_type": "정수", "scale": "nominal",
     "methods": ["is_alone"]},
    {"feature_name": "Deck", "korean_name": "갑판", "data_type": "문자열", "scale": "nominal",
     "methods": ["deck"]},
    {"feature_name": "TicketGroupSize", "korean_name": "동일 승차권 인원수", "data_type": "정수",
     "scale": "ratio", "methods": ["ticket_group_size"]},
    {"feature_name": "FarePerPerson", "korean_name": "1인당 추정 운임", "data_type": "실수",
     "scale": "ratio", "methods": ["fare_per_person"]},
]

# 이상치 후보는 소수가 있는 연속값 열(나이·운임)만 IQR 1.5배 규칙으로 센다.
OUTLIER_FEATURES = {"Age", "Fare"}

# 나이 단계 번호(1~5) → 결과 표에 쓰는 이름
AGE_STAGE_NAMES = {1: "Child", 2: "Teen", 3: "YoungAdult", 4: "MiddleAge", 5: "Senior"}
# 호칭 묶음 번호(8~10) → 결과 표에 쓰는 이름
TITLE_GROUP_NAMES = {8: "Professional", 9: "Clergy", 10: "Noble"}
QUARTILE_LABELS = ["Q1", "Q2", "Q3", "Q4"]
PREVIEW_ROW_COUNT = 10


def to_data_type_label(series: pd.Series) -> str:
    if pd.api.types.is_integer_dtype(series):
        return "정수"
    if pd.api.types.is_float_dtype(series):
        return "실수"
    return "문자열"


# IQR(사분위 범위) 1.5배 규칙의 아래·위 경계. 결측치는 빼고 계산한다.
def outlier_limits(series: pd.Series) -> tuple[float, float]:
    first_quartile = series.quantile(0.25)
    third_quartile = series.quantile(0.75)
    iqr = third_quartile - first_quartile
    return float(first_quartile - 1.5 * iqr), float(third_quartile + 1.5 * iqr)


def to_method_options(methods: list[str]) -> list[dict]:
    return [{"value": method, "label": METHOD_LABELS[method]} for method in methods]


def extract_title(name: str) -> str:
    _, _, rest = name.partition(",")
    title, _, _ = rest.partition(".")
    return title.strip()


def group_title(title: str) -> str:
    code = TITLE_CODES.get(title)
    if code is None:
        return "Other"
    return TITLE_GROUP_NAMES.get(code, title)


def age_life_stage(age: float) -> str:
    if pd.isna(age):
        return "Unknown"
    for limit, code in AGE_GROUP_LIMITS:
        if age < limit:
            return AGE_STAGE_NAMES[code]
    return AGE_STAGE_NAMES[AGE_GROUP_SENIOR]


def fare_three_tier(fare: float) -> str:
    # FARE_LOW_MAX·FARE_MIDDLE_MAX 경계를 쓴다. 빈 운임은 가장 싼 등급(Low)으로 본다.
    if pd.isna(fare) or fare <= FARE_LOW_MAX:
        return "Low"
    if fare <= FARE_MIDDLE_MAX:
        return "Middle"
    return "High"


def quartile_band(series: pd.Series) -> pd.Series:
    bands = pd.qcut(series, 4, labels=QUARTILE_LABELS).astype(object)
    return bands.where(series.notna(), "Unknown")


def build_derived_column(frame: pd.DataFrame, method: str) -> pd.Series:
    family_size = frame["SibSp"] + frame["Parch"] + 1
    ticket_group_size = frame.groupby("Ticket")["Ticket"].transform("count")
    builders = {
        "title_raw": lambda: frame["Name"].map(extract_title),
        "title_grouped": lambda: frame["Name"].map(extract_title).map(group_title),
        "age_life_stage": lambda: frame["Age"].map(age_life_stage),
        "age_quartile": lambda: quartile_band(frame["Age"]),
        "fare_three_tier": lambda: frame["Fare"].map(fare_three_tier),
        "fare_quartile": lambda: quartile_band(frame["Fare"]),
        "family_size": lambda: family_size,
        "is_alone": lambda: (family_size == 1).astype(int),
        "deck": lambda: frame["Cabin"].str[0].fillna("U"),
        "ticket_group_size": lambda: ticket_group_size,
        "fare_per_person": lambda: (frame["Fare"] / ticket_group_size).round(4),
    }
    return builders[method]()


# 결과 표 칸 값을 JSON으로 보낼 수 있는 파이썬 값으로 바꾼다. 결측은 None.
def to_cell(value: object) -> str | int | float | None:
    if value is None or (not isinstance(value, str) and pd.isna(value)):
        return None
    if isinstance(value, (bool, np.bool_)):
        return int(value)
    if isinstance(value, (int, np.integer)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        return round(float(value), 4)
    return str(value)


def validate_choices(choices: list[dict], info_list: list[dict], kind: str) -> dict[str, dict]:
    info_by_name = {info["feature_name"]: info for info in info_list}
    choice_by_name: dict[str, dict] = {}
    for choice in choices:
        name = choice["feature_name"]
        if name not in info_by_name:
            raise ValueError(f"알 수 없는 {kind}입니다: {name}")
        if name in choice_by_name:
            raise ValueError(f"{kind}가 두 번 들어왔습니다: {name}")
        if choice["used"] and choice["method"] not in info_by_name[name]["methods"]:
            raise ValueError(f"{name}에 쓸 수 없는 처리 방법입니다: {choice['method']}")
        choice_by_name[name] = choice
    return choice_by_name


class PreprocessInteractor(PreprocessUseCase):

    def __init__(self):
        pass

    def extract_feature_catalog(self):
        # train.csv 열마다 자료형·결측·이상치 후보를 계산하고 FEATURE_INFO와 합친다.
        train_frame = pd.read_csv(TRAIN_CSV_PATH)
        row_count = len(train_frame)
        features = []
        for info in FEATURE_INFO:
            series = train_frame[info["feature_name"]]
            missing_count = int(series.isna().sum())
            outlier_count = outlier_lower = outlier_upper = None
            if info["feature_name"] in OUTLIER_FEATURES:
                outlier_lower, outlier_upper = outlier_limits(series)
                outlier_count = int(((series < outlier_lower) | (series > outlier_upper)).sum())
            features.append({
                "feature_name": info["feature_name"],
                "korean_name": info["korean_name"],
                "data_type": to_data_type_label(series),
                "scale": info["scale"],
                "missing_count": missing_count,
                "missing_rate": round(missing_count / row_count * 100, 2) if row_count else 0.0,
                "outlier_count": outlier_count,
                "outlier_lower": outlier_lower,
                "outlier_upper": outlier_upper,
                "method_options": to_method_options(info["methods"]),
                "default_method": info["methods"][0],
                "recommended": info["recommended"],
                "is_target": info["is_target"],
            })

        derived_features = [
            {
                "feature_name": info["feature_name"],
                "korean_name": info["korean_name"],
                "data_type": info["data_type"],
                "scale": info["scale"],
                "method_options": to_method_options(info["methods"]),
                # 선택지가 하나면 그 방법으로 정해져 있고, 여럿이면 사람이 고를 때까지 비워 둔다.
                "default_method": info["methods"][0] if len(info["methods"]) == 1 else None,
            }
            for info in DERIVED_FEATURE_INFO
        ]
        return {
            "scale_options": SCALE_OPTIONS,
            "features": features,
            "derived_features": derived_features,
        }

    def apply_preprocessing(self, feature_choices: list[dict], derived_choices: list[dict]):
        # 잘못된 열 이름·처리 방법은 ValueError로 알린다(라우터가 400으로 바꾼다).
        feature_by_name = validate_choices(feature_choices, FEATURE_INFO, "피처")
        derived_by_name = validate_choices(derived_choices, DERIVED_FEATURE_INFO, "파생 피처")

        raw_frame = pd.read_csv(TRAIN_CSV_PATH)
        frame = raw_frame.copy()

        # 1) 파생 피처는 처리 전 원본 값으로 만든다.
        derived_columns = []
        for info in DERIVED_FEATURE_INFO:
            choice = derived_by_name.get(info["feature_name"])
            if choice and choice["used"]:
                frame[info["feature_name"]] = build_derived_column(raw_frame, choice["method"])
                derived_columns.append(info["feature_name"])

        # 2) 사용하는 원본 열에 처리 방법을 적용한다. 정답 열(Survived)은 항상 남긴다.
        kept_columns = []
        for info in FEATURE_INFO:
            name = info["feature_name"]
            if info["is_target"]:
                kept_columns.append(name)
                continue
            choice = feature_by_name.get(name)
            if not choice or not choice["used"]:
                continue
            kept_columns.append(name)
            method = choice["method"]
            if method == "fill_median":
                frame[name] = frame[name].fillna(frame[name].median())
            elif method == "fill_mean":
                frame[name] = frame[name].fillna(frame[name].mean())
            elif method == "fill_mode":
                frame[name] = frame[name].fillna(frame[name].mode()[0])
            elif method == "fill_unknown":
                frame[name] = frame[name].fillna("Unknown")
            elif method == "drop_rows":
                frame = frame.dropna(subset=[name])
            elif method == "clip_outliers":
                lower, upper = outlier_limits(raw_frame[name])
                frame[name] = frame[name].clip(lower, upper)
            elif method == "log_transform":
                frame[name] = np.log1p(frame[name])

        # 3) 체크한 열만 남긴다. 원본 CSV 파일은 바꾸지 않는다.
        columns = kept_columns + derived_columns
        result = frame[columns]
        preview_rows = [
            [to_cell(value) for value in row]
            for row in result.head(PREVIEW_ROW_COUNT).itertuples(index=False)
        ]
        return {
            "row_count": len(result),
            "column_count": len(columns),
            "dropped_row_count": len(raw_frame) - len(result),
            "columns": columns,
            "missing_counts": [int(result[column].isna().sum()) for column in columns],
            "preview_rows": preview_rows,
        }

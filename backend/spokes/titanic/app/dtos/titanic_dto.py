from dataclasses import dataclass


# 승객 한 명의 속성(값)만 담는다. 계산(기능)은 domain/entities/titanic_model.py의 TitanicModel이 한다.
@dataclass
class TitanicDto:
    passenger_id: int
    survived: int | None
    pclass: int
    name: str
    gender: str
    age: float | str | None
    sib_sp: int
    parch: int
    ticket: str
    fare: float | str | None
    cabin: str | None
    embarked: str | None


# 생존 예측에 필요한 입력값
@dataclass
class PredictRequest:
    sex: str
    age: float
    pclass: int


# 생존 예측 결과
@dataclass
class PredictResult:
    survived: bool
    model_name: str  # 예측에 쓴 알고리즘

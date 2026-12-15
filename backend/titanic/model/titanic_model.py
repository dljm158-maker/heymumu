
# 성별 글자를 모델이 계산할 수 있는 숫자로 바꾸는 표
GENDER_CODES = {"male": 1, "female": 2}

# 탑승 항구 글자를 숫자로 바꾸는 표 (S: Southampton, C: Cherbourg, Q: Queenstown)
EMBARKED_CODES = {"S": 1, "C": 2, "Q": 3}
EMBARKED_MISSING_FILL = "S"  # 탑승 항구가 빈 승객은 S로 본다

# 운임 3등분 경계. train.csv 운임을 승객 수가 비슷하도록 셋으로 나눈 값(하 308명, 중 288명, 상 295명)
FARE_LOW_MAX = 8.6625  # 이 값 이하는 하(3)
FARE_MIDDLE_MAX = 26.0  # 이 값 이하는 중(2), 넘으면 상(1)
FARE_MISSING_CODE = 3  # 운임이 빈 승객은 가장 싼 등급인 하(3)로 본다

# 나이 5단계 경계. 각 값 "미만"이면 그 단계다. 마지막 경계(60세) 이상은 노년(5)
AGE_GROUP_LIMITS = [
    (13, 1),  # 유아기: 13세 미만
    (20, 2),  # 청소년기: 13세 이상 20세 미만
    (40, 3),  # 청년: 20세 이상 40세 미만
    (60, 4),  # 중년: 40세 이상 60세 미만
]
AGE_GROUP_SENIOR = 5  # 노년: 60세 이상
AGE_GROUP_UNKNOWN = 0  # 나이 모름: 나이 칸이 비어 있음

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


# 타이타닉 승객 한 명 (train.csv·test.csv의 한 줄)
class TitanicModel:

    def __init__(
        self,
        passenger_id: int,
        survived: int | None,  # test.csv에는 없는 값
        pclass: int,
        name: str,
        gender: str,  # CSV의 Sex 열
        age: float | None,  # 비어 있는 칸이 있음
        sib_sp: int,
        parch: int,
        ticket: str,
        fare: float | None,  # 비어 있는 칸이 있음
        cabin: str | None,  # 비어 있는 칸이 있음
        embarked: str | None,  # 비어 있는 칸이 있음
    ):
        self.passenger_id = passenger_id
        self.survived = survived
        self.pclass = pclass
        self.name = name
        self.gender = gender
        self.age = age
        self.sib_sp = sib_sp
        self.parch = parch
        self.ticket = ticket
        self.fare = fare
        self.cabin = cabin
        self.embarked = embarked

    # gender를 숫자로 바꾼다: male → 1, female → 2. 그 밖의 값은 오류로 알린다.
    def encode_gender(self) -> int:
        if self.gender not in GENDER_CODES:
            raise ValueError(f"알 수 없는 성별 값입니다: {self.gender!r}")
        return GENDER_CODES[self.gender]

    # embarked를 숫자로 바꾼다: S → 1, C → 2, Q → 3. 빈 값(None)은 S(1)로 보고, 그 밖의 값은 오류로 알린다.
    def encode_embarked(self) -> int:
        if self.embarked is None:
            return EMBARKED_CODES[EMBARKED_MISSING_FILL]
        if self.embarked not in EMBARKED_CODES:
            raise ValueError(f"알 수 없는 탑승 항구 값입니다: {self.embarked!r}")
        return EMBARKED_CODES[self.embarked]

    # fare를 3등급 숫자로 바꾼다: 상 → 1, 중 → 2, 하 → 3. 빈 값(None)은 하(3)로 본다.
    def encode_fare(self) -> int:
        if self.fare is None:
            return FARE_MISSING_CODE
        if self.fare <= FARE_LOW_MAX:
            return 3
        if self.fare <= FARE_MIDDLE_MAX:
            return 2
        return 1

    # age를 숫자로 바꾼다: 나이 모름 0, 유아기 1, 청소년기 2, 청년 3, 중년 4, 노년 5.
    def encode_age(self) -> int:
        if self.age is None:
            return AGE_GROUP_UNKNOWN
        for limit, code in AGE_GROUP_LIMITS:
            if self.age < limit:
                return code
        return AGE_GROUP_SENIOR

    # name에서 타이틀(쉼표 뒤 ~ 첫 마침표 앞)을 뽑아 TITLE_CODES 숫자로 바꾼다. 표에 없는 타이틀은 오류로 알린다.
    def encode_title(self) -> int:
        _, comma, rest = self.name.partition(",")
        title, dot, _ = rest.partition(".")
        title = title.strip()
        if not comma or not dot or title not in TITLE_CODES:
            raise ValueError(f"이름에서 알 수 있는 타이틀을 찾지 못했습니다: {self.name!r}")
        return TITLE_CODES[title]
    
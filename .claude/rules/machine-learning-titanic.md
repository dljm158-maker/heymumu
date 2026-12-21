---
paths:
  - "backend/spokes/titanic/**/*.py"
---

# 타이타닉 생존 예측 규칙 (개별 규칙)

생존 여부(`Survived`, 0=사망 / 1=생존)를 맞히는 이진 분류 프로젝트의 세부 설정이다.
공통 원칙은 `.claude/rules/machine-learning.md`를 따르고, 여기에는 타이타닉에만 해당하는 내용만 적는다.

## 1. 실행 순서

`backend/spokes/titanic/app/use_cases/titanic_interactor.py`의 `TitanicInteractor`를 아래 순서로 쓴다.

| 단계 | 메서드 | 하는 일 |
|---|---|---|
| 1. 전처리 | `preprocess()` | CSV를 읽어 승객 정보를 숫자 피처로 바꾼다 |
| 2. 점수화 | `learning()` | 교차검증 정확도를 구한다. 전략을 고르지 않았으면 전체를 비교한다 |
| 3. 모델 선택 | `modeling(strategy)` | 사용할 알고리즘 하나를 고른다 |
| 4. 후처리 | `postprocessing()` | 학습 데이터 전체로 다시 학습하고 test.csv를 예측한다 |
| 5. 제출 | `submit()` | 제출 데이터를 만든다. 경로를 주면 CSV로 저장한다 |

- 앞 단계를 건너뛰면 `RuntimeError`를 내는 현재 동작을 유지한다.
- `submit()`은 사용자가 명시적으로 요청할 때만 실행한다.
- `extract_interactor.py`의 `ExtractInteractor`는 데이터 요약용이다. 학습용 `TitanicInteractor`와 혼동하지 않는다.

## 2. 데이터와 전처리

- 크기: 학습 891명, 테스트 418명. test.csv에는 정답이 없어 점수를 낼 수 없다.
- 피처 6개: `Pclass`, `Gender`, `Title`, `AgeGroup`, `FareBand`, `Embarked`.
- 학습용 변환 규칙은 `domain/entities/titanic_model.py`의 `TitanicModel` 한 곳에만 둔다.
- 결측치: 나이는 0(모름), 운임은 3(낮음), 승선항은 1(S)로 바꾼다. 변환 후 결측치는 0개여야 한다.
- 명목 피처(`Gender`, `Title`, `Embarked`)는 원-핫 인코딩, 서열 피처(`Pclass`, `AgeGroup`, `FareBand`)는 표준화한다. 둘 다 `LearningStrategy.create_pipeline()` 안에 둔다.
- `preprocess_interactor.py`의 기준표는 피처 화면 전용이다. 나이 경계와 호칭 번호가 학습용과 다르므로 섞지 않는다.

## 3. 알고리즘 추가

이 프로젝트는 Strategy 패턴을 쓴다.

1. `domain/strategy/`에 `LearningStrategy`를 상속한 클래스를 만들고 `create_model()`을 구현한다.
2. 난수를 쓰는 모델은 `random_state=42`로 고정한다.
3. `TitanicInteractor.strategies` 목록에 등록한다. 파일만 만들면 비교에서 빠진다.
4. `test_titanic.py`의 `STRATEGY_NAMES`에 같은 이름을 같은 순서로 추가한다.

## 4. 평가

- 지표와 방식: 정확도(Accuracy), `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)`의 평균.
- 기준선: 전원 사망으로 예측한 정확도(약 0.616).
- 현재 `test_scores_all_strategies`는 모든 알고리즘이 기준선을 넘는지 검사한다. 넘지 못하는 알고리즘이 생기면 점수를 그대로 기록하고 사용자에게 보고한다. 해당 알고리즘을 임의로 목록에서 빼지 않는다.
- 교차검증 점수를 캐글 점수라고 보고하지 않는다.

참고 점수(2026-12-16 측정, 코드나 라이브러리가 바뀌면 다시 측정한다):

| 알고리즘 | 정확도 |
|---|---|
| SVM | 0.8260 |
| KNN | 0.8171 |
| Xgboost | 0.8159 |
| RandomForest | 0.8148 |
| LogisticRegression | 0.8137 |
| DecisionTree | 0.8059 |
| NaiveBayes | 0.6328 |

NaiveBayes가 낮은 것은 연속값용 `GaussianNB`에 0/1 원-핫 피처를 넣은 영향으로 추정한다(미검증).

## 5. 검증 명령

`backend` 폴더에서 실행한다. `-s`를 붙이면 점수표가 보인다.

```
python -m pytest spokes/titanic/test_titanic.py -v -s
```

전처리 결과의 크기와 결측치, 알고리즘별 점수, 418명 전원의 예측값(0 또는 1)을 확인한다.

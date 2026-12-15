
from xgboost import XGBClassifier

from titanic.strategy.learning_strategy import LearningStrategy


class XgboostStrategy(LearningStrategy):
    name = "Xgboost"

    def create_model(self):
        return XGBClassifier(n_estimators=100, random_state=42)

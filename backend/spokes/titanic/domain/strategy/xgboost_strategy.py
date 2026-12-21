
from xgboost import XGBClassifier

from .learning_strategy import LearningStrategy


class XgboostStrategy(LearningStrategy):
    name = "Xgboost"

    def __init__(self):
        super().__init__("Xgboost")

    def create_model(self):
        return XGBClassifier(n_estimators=100, random_state=42)

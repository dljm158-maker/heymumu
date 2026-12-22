
from sklearn.ensemble import RandomForestClassifier

from .learning_strategy import LearningStrategy


class RandomForestStrategy(LearningStrategy):
    name = "RandomForest"

    def __init__(self):
        super().__init__("RandomForest")

    def create_model(self):
        return RandomForestClassifier(n_estimators=100, random_state=42)


from sklearn.ensemble import RandomForestClassifier

from titanic.strategy.learning_strategy import LearningStrategy


class RandomForestStrategy(LearningStrategy):
    name = "RandomForest"

    def create_model(self):
        return RandomForestClassifier(n_estimators=100, random_state=42)

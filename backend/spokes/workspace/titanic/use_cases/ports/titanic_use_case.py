from abc import ABC, abstractmethod
from pathlib import Path

from spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy


class TitanicUseCase(ABC):

    @abstractmethod
    def preprocess(self) -> None:
        """Load the CSV files and encode each passenger."""

    @abstractmethod
    def modeling(self, strategy: LearningStrategy) -> None:
        """Select or replace the learning strategy."""

    @abstractmethod
    def learning(self, strategy: LearningStrategy | None = None) -> dict[str, float]:
        """Return the cross-validation accuracy of each strategy."""

    @abstractmethod
    def postprocessing(self, strategy: LearningStrategy | None = None) -> list[int]:
        """Fit the selected strategy and predict the test passengers."""

    @abstractmethod
    def submit(self, output_path: str | Path | None = None) -> list[dict[str, int]]:
        """Return Kaggle submission data; optionally save it to a CSV."""

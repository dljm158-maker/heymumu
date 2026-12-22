from abc import ABC, abstractmethod
from typing import Union


class ExtractUseCase(ABC):

    @abstractmethod
    def extract_train_data(self) -> dict[str, Union[int, float]]:
        """Summarize passenger counts and the survival rate from the CSV files."""

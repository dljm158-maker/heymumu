from abc import ABC, abstractmethod


class PreprocessUseCase(ABC):

    @abstractmethod
    def extract_feature_catalog(self) -> dict[str, list[dict]]:
        """Describe the original and derived features of the train data."""

    @abstractmethod
    def apply_preprocessing(self, feature_choices: list[dict], derived_choices: list[dict]) -> dict:
        """Apply the chosen methods to the train data and return a preview."""

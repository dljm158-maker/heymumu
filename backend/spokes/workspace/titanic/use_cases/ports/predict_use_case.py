from abc import ABC, abstractmethod

from spokes.workspace.titanic.use_cases.dtos.titanic_input_dto import PredictRequest, PredictResult


class PredictUseCase(ABC):

    @abstractmethod
    def predict(self, request: PredictRequest) -> PredictResult:
        """Predict survival for a single passenger."""

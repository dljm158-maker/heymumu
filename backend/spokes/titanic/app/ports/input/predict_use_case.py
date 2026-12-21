from abc import ABC, abstractmethod

from spokes.titanic.app.dtos.titanic_dto import PredictRequest, PredictResult


class PredictUseCase(ABC):

    @abstractmethod
    def predict(self, request: PredictRequest) -> PredictResult:
        """Predict survival for a single passenger."""

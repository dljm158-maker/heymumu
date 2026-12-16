
from dataclasses import dataclass
from typing import Mapping

import pandas as pd


def _is_missing(value) -> bool:
    """Detect scalar CSV and pandas missing values."""
    if isinstance(value, str):
        return not value.strip()
    return bool(pd.isna(value))


@dataclass
class TitanicModel:
    """One passenger and the encoding rules shared by all learning strategies."""

    passenger_id: int
    survived: int | None
    pclass: int
    name: str
    gender: str
    age: float | str | None
    sib_sp: int
    parch: int
    ticket: str
    fare: float | str | None
    cabin: str | None
    embarked: str | None

    @classmethod
    def from_row(cls, row: Mapping) -> "TitanicModel":
        """Convert a CSV row to a passenger. Test rows have no Survived."""
        survived = row.get("Survived")
        return cls(
            passenger_id=int(row["PassengerId"]),
            survived=None if _is_missing(survived) else int(survived),
            pclass=int(row["Pclass"]),
            name=row["Name"],
            gender=row["Sex"],
            age=row["Age"],
            sib_sp=int(row["SibSp"]),
            parch=int(row["Parch"]),
            ticket=row["Ticket"],
            fare=row["Fare"],
            cabin=row["Cabin"],
            embarked=row["Embarked"],
        )

    def encode_gender(self) -> int:
        """Nominal: male 1, female 2."""
        return {"male": 1, "female": 2}[self.gender]

    def encode_embarked(self) -> int:
        """Nominal: missing values are assigned to S."""
        if _is_missing(self.embarked):
            return 1
        return {"S": 1, "C": 2, "Q": 3}[self.embarked]

    def encode_title(self) -> int:
        """Nominal: extract the title between comma and period."""
        mapping = {
            "Mr": 1,
            "Miss": 2, "Mlle": 2, "Ms": 2,
            "Mrs": 3, "Mme": 3,
            "Master": 4,
            "Rev": 5,
            "Dr": 6, "Col": 6, "Major": 6, "Capt": 6,
            "Sir": 7, "Lady": 7, "the Countess": 7, "Countess": 7,
            "Don": 7, "Dona": 7, "Jonkheer": 7,
        }

        if _is_missing(self.name) or "," not in self.name:
            return 0

        _, remainder = self.name.split(",", 1)
        title, separator, _ = remainder.partition(".")
        return mapping.get(title.strip(), 0) if separator else 0

    def encode_age(self) -> int:
        """Ordinal age groups; unknown age is coded separately as 0."""
        if _is_missing(self.age):
            return 0

        age = float(self.age)
        if age < 13:
            return 1
        if age < 19:
            return 2
        if age < 40:
            return 3
        if age < 60:
            return 4
        return 5

    def encode_fare(self) -> int:
        """Ordinal fare bands: high 1, middle 2, low 3."""
        if _is_missing(self.fare):
            return 3

        fare = float(self.fare)
        if fare > 26.0:
            return 1
        if fare > 8.6625:
            return 2
        return 3

    def to_features(self) -> dict[str, int]:
        """Return the six features expected by TitanicService."""
        return {
            "Pclass": self.pclass,
            "Gender": self.encode_gender(),
            "Title": self.encode_title(),
            "AgeGroup": self.encode_age(),
            "FareBand": self.encode_fare(),
            "Embarked": self.encode_embarked(),
        }
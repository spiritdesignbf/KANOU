from pydantic import BaseModel, Field


class InscriptionIn(BaseModel):
    """Champs souples : la validation métier (messages FR) est dans storage."""

    pseudo: str = Field(default='')
    whatsapp: str = Field(default='')
    email: str = Field(default='')
    genre: str = Field(default='')


class TelechargementIn(BaseModel):
    """Identifie l’inscrit pour confirmer le téléchargement APK."""

    email: str = Field(default='')
    whatsapp: str = Field(default='')
    pseudo: str = Field(default='')


class Compteurs(BaseModel):
    hommes: int
    femmes: int
    maxHommes: int
    maxFemmes: int
    restantsHommes: int
    restantsFemmes: int


class InscriptionOut(Compteurs):
    ok: bool
    error: str | None = None
    message: str | None = None
    telecharger: bool | None = None

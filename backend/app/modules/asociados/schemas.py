from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.schemas import Money
from app.modules.cuentas.schemas import CuentaOut
from app.modules.users.schemas import UsuarioOut

TELEFONO = r"^[0-9+\- ]{7,20}$"


class BeneficiarioIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)
    parentesco: str = Field(min_length=2, max_length=40)
    porcentaje: Decimal = Field(gt=0, le=100, max_digits=5, decimal_places=2)


class BeneficiarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    parentesco: str
    porcentaje: Money


class DatosAsociadoOut(BaseModel):
    telefono: str | None = None
    direccion: str | None = None
    fecha_nacimiento: date | None = None
    fecha_afiliacion: datetime | None = None


class PerfilOut(BaseModel):
    usuario: UsuarioOut
    datos: DatosAsociadoOut
    beneficiarios: list[BeneficiarioOut]


class PerfilConCuentasOut(PerfilOut):
    cuentas: list[CuentaOut]


class ContactoIn(BaseModel):
    """RF-08: el asociado solo edita datos de contacto."""

    telefono: str | None = Field(default=None, pattern=TELEFONO)
    correo: EmailStr | None = None
    direccion: str | None = Field(default=None, min_length=5, max_length=200)

    @field_validator("correo")
    @classmethod
    def _min(cls, v):
        return v.lower() if v else v


class DatosAsociadoIn(BaseModel):
    """RF-07: el funcionario completa los datos personales y los beneficiarios."""

    nombres: str = Field(min_length=2, max_length=100)
    apellidos: str = Field(min_length=2, max_length=100)
    documento: str = Field(pattern=r"^[A-Za-z0-9]{5,20}$")
    fecha_nacimiento: date
    telefono: str = Field(pattern=TELEFONO)
    direccion: str = Field(min_length=5, max_length=200)
    beneficiarios: list[BeneficiarioIn] = Field(default_factory=list, max_length=10)

    @field_validator("fecha_nacimiento")
    @classmethod
    def _pasado(cls, v: date):
        if v >= date.today() or v.year < 1900:
            raise ValueError("Fecha de nacimiento no válida")
        return v


class AsociadoResumen(UsuarioOut):
    telefono: str | None = None
    fecha_afiliacion: datetime | None = None
    num_productos: int = 0


class AsociadoList(BaseModel):
    total: int
    items: list[AsociadoResumen]

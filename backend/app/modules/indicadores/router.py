from fastapi import APIRouter

from app.core.deps import DbDep, FuncionarioDep
from app.modules.indicadores import service
from app.modules.indicadores.schemas import IndicadoresOut

router = APIRouter(prefix="/indicadores", tags=["Indicadores"])


@router.get("", response_model=IndicadoresOut)
def indicadores(db: DbDep, _f: FuncionarioDep):
    return service.calcular(db)

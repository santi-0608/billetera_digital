from decimal import Decimal
from typing import Annotated

from pydantic import PlainSerializer

# Dinero: se guarda como Decimal y se entrega al cliente como número.
Money = Annotated[Decimal, PlainSerializer(lambda v: float(v), return_type=float, when_used="json")]

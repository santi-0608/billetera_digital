from decimal import Decimal


from app.core.enums import EstadoCuenta, Rol
from app.models import Cuenta
from tests.conftest import auth

DATOS = {
    "nombres": "Ana", "apellidos": "Gómez", "documento": "1088000001", "fecha_nacimiento": "1990-05-20",
    "telefono": "3001234567", "direccion": "Calle 1 # 2-3",
    "beneficiarios": [{"nombre": "Luis Gómez", "parentesco": "Hermano", "porcentaje": 100}],
}


def _saldo(Session, cuenta_id):
    with Session() as db:
        return db.get(Cuenta, cuenta_id).saldo


# ---------------- afiliación (RF-07) ----------------
def test_afiliacion_completa(client, crear_usuario, login):
    crear_usuario("func", Rol.FUNCIONARIO)
    uid = crear_usuario("nuevo", Rol.ASOCIADO, afiliado=False)
    h = auth(login("func"))

    # sin datos no se puede afiliar
    assert client.post(f"/api/asociados/{uid}/afiliar", headers=h).status_code == 400
    # los porcentajes deben sumar 100
    malo = {**DATOS, "beneficiarios": [{"nombre": "X Y", "parentesco": "Hijo", "porcentaje": 60}]}
    assert client.put(f"/api/asociados/{uid}/datos", json=malo, headers=h).status_code == 400

    assert client.put(f"/api/asociados/{uid}/datos", json=DATOS, headers=h).status_code == 200
    r = client.post(f"/api/asociados/{uid}/afiliar", headers=h)
    assert r.status_code == 200 and r.json()["usuario"]["afiliacion"] == "afiliado"

    lista = client.get("/api/asociados", params={"afiliacion": "afiliado"}, headers=h).json()
    assert lista["total"] == 1


def test_asociado_no_puede_afiliar_ni_listar(client, crear_usuario, login):
    crear_usuario("aso", Rol.ASOCIADO)
    h = auth(login("aso"))
    assert client.get("/api/asociados", headers=h).status_code == 403
    assert client.post("/api/asociados/1/afiliar", headers=h).status_code == 403


def test_perfil_y_contacto(client, crear_usuario, login):
    crear_usuario("aso", Rol.ASOCIADO)
    h = auth(login("aso"))
    r = client.patch("/api/perfil/contacto", json={"telefono": "3109998877", "direccion": "Carrera 5 # 6-7"}, headers=h)
    assert r.status_code == 200 and r.json()["datos"]["telefono"] == "3109998877"
    # nombres y documento no se editan por aquí
    assert client.patch("/api/perfil/contacto", json={"nombres": "Otro"}, headers=h).json()["usuario"]["nombres"] == "Test"


# ---------------- cuentas (RF-09/10) ----------------
def test_cuentas_requieren_afiliacion(client, crear_usuario, login):
    crear_usuario("pend", Rol.ASOCIADO, afiliado=False)
    crear_usuario("aso", Rol.ASOCIADO)
    tipos = client.get("/api/tipos-producto", headers=auth(login("aso"))).json()
    assert len(tipos) >= 2

    assert client.post("/api/cuentas", json={"tipo_producto_id": tipos[0]["id"], "nombre": "Mi cuenta"},
                       headers=auth(login("pend"))).status_code == 403
    h = auth(login("aso"))
    r = client.post("/api/cuentas", json={"tipo_producto_id": tipos[0]["id"], "nombre": "Mi cuenta"}, headers=h)
    assert r.status_code == 201 and r.json()["saldo"] == 0 and len(r.json()["numero"]) == 10
    assert client.get("/api/cuentas", headers=h).json()[0]["nombre"] == "Mi cuenta"


# ---------------- movimientos (RF-11) y extracto (RF-16) ----------------
def test_movimientos_extracto_e_historial(client, crear_usuario, login, cuenta_de):
    crear_usuario("func", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    cid, _ = cuenta_de("aso")
    f, a = auth(login("func")), auth(login("aso"))

    assert client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "abono", "monto": 100000, "concepto": "Aporte"}, headers=f).status_code == 201
    r = client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "cargo", "monto": 30000, "concepto": "Mercado", "categoria": "Alimentación"}, headers=f)
    assert r.json()["monto"] == -30000 and r.json()["saldo_posterior"] == 70000 and r.json()["responsable"] == "func"

    # un cargo que deja saldo negativo se rechaza
    assert client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "cargo", "monto": 999999, "concepto": "Exceso"}, headers=f).status_code == 400
    # el asociado no registra movimientos
    assert client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "abono", "monto": 5, "concepto": "Trampa"}, headers=a).status_code == 403

    h = client.get("/api/movimientos", headers=a).json()
    assert h["total"] == 2
    assert client.get("/api/movimientos", params={"tipo": "cargo"}, headers=a).json()["total"] == 1

    ex = client.get(f"/api/cuentas/{cid}/extracto", params={"desde": "2020-01-01", "hasta": "2099-12-31"}, headers=a).json()
    assert ex["saldo_inicial"] == 0 and ex["total_abonos"] == 100000 and ex["total_cargos"] == 30000 and ex["saldo_final"] == 70000
    # el funcionario también puede verlo; otro asociado no
    assert client.get(f"/api/cuentas/{cid}/extracto", params={"desde": "2020-01-01", "hasta": "2099-12-31"}, headers=f).status_code == 200
    crear_usuario("otro", Rol.ASOCIADO)
    assert client.get(f"/api/cuentas/{cid}/extracto", params={"desde": "2020-01-01", "hasta": "2099-12-31"}, headers=auth(login("otro"))).status_code == 404


# ---------------- transferencias (RF-12/13/14) ----------------
def test_transferencia_exitosa_y_atomica(client, crear_usuario, login, cuenta_de, Session):
    crear_usuario("uno", Rol.ASOCIADO)
    crear_usuario("dos", Rol.ASOCIADO)
    c1, _ = cuenta_de("uno", saldo=500000)
    c2, n2 = cuenta_de("dos", saldo=0)
    h = auth(login("uno"))
    body = {"cuenta_origen_id": c1, "numero_destino": n2, "monto": 200000, "concepto": "Pago"}

    v = client.post("/api/transferencias/validar", json=body, headers=h).json()
    assert v["valida"] is True and v["destino"]["titular"] == "Test U."  # titular enmascarado
    assert _saldo(Session, c1) == 500000  # validar no mueve dinero

    # sin confirmar no se ejecuta
    assert client.post("/api/transferencias", json=body, headers=h).status_code == 400
    r = client.post("/api/transferencias", json={**body, "confirmar": True}, headers=h).json()
    assert r["estado"] == "exitosa"
    assert _saldo(Session, c1) == Decimal("300000") and _saldo(Session, c2) == Decimal("200000")

    # ambos lados quedan en el historial y se notifica a los dos
    assert client.get("/api/movimientos", headers=h).json()["items"][0]["tipo"] == "transferencia_enviada"
    assert client.get("/api/movimientos", headers=auth(login("dos"))).json()["items"][0]["tipo"] == "transferencia_recibida"
    assert client.get("/api/notificaciones", headers=auth(login("dos"))).json()["no_leidas"] >= 1


def test_transferencia_rechazada_con_motivo(client, crear_usuario, login, cuenta_de, Session):
    crear_usuario("uno", Rol.ASOCIADO)
    crear_usuario("dos", Rol.ASOCIADO)
    c1, n1 = cuenta_de("uno", saldo=1000)
    c2, n2 = cuenta_de("dos", saldo=0)
    h = auth(login("uno"))

    r = client.post("/api/transferencias", json={"cuenta_origen_id": c1, "numero_destino": n2, "monto": 5000, "confirmar": True}, headers=h).json()
    assert r["estado"] == "rechazada" and "insuficiente" in r["motivo"].lower()
    assert _saldo(Session, c1) == 1000 and _saldo(Session, c2) == 0

    # destino inexistente, misma cuenta y límite por operación
    inexistente = client.post("/api/transferencias/validar", json={"cuenta_origen_id": c1, "numero_destino": "9999999999", "monto": 10}, headers=h).json()
    assert inexistente["valida"] is False and "no existe" in inexistente["motivo"]
    misma = client.post("/api/transferencias/validar", json={"cuenta_origen_id": c1, "numero_destino": n1, "monto": 10}, headers=h).json()
    assert misma["valida"] is False
    grande = client.post("/api/transferencias/validar", json={"cuenta_origen_id": c1, "numero_destino": n2, "monto": 6000000}, headers=h).json()
    assert grande["valida"] is False and "límite" in grande["motivo"]

    # la rechazada queda en el listado de transferencias
    assert any(t["estado"] == "rechazada" for t in client.get("/api/transferencias", headers=h).json()["items"])


def test_no_se_transfiere_desde_cuenta_ajena(client, crear_usuario, login, cuenta_de):
    crear_usuario("uno", Rol.ASOCIADO)
    crear_usuario("dos", Rol.ASOCIADO)
    _, n1 = cuenta_de("uno", saldo=1000)
    c2, _ = cuenta_de("dos", saldo=1000)
    r = client.post("/api/transferencias/validar", json={"cuenta_origen_id": c2, "numero_destino": n1, "monto": 10}, headers=auth(login("uno")))
    assert r.status_code == 404


# ---------------- solicitudes (RF-17 a RF-21) ----------------
def test_solicitud_de_bloqueo_completa(client, crear_usuario, login, cuenta_de):
    crear_usuario("f1", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    cid, _ = cuenta_de("aso", saldo=10)
    a, f = auth(login("aso")), auth(login("f1"))

    # el bloqueo exige indicar la cuenta
    assert client.post("/api/solicitudes", json={"tipo": "bloqueo", "asunto": "Perdí mi tarjeta", "descripcion": "Bloquear por favor"}, headers=a).status_code == 422
    s = client.post("/api/solicitudes", json={"tipo": "bloqueo", "asunto": "Perdí mi tarjeta", "descripcion": "Bloquear por favor",
                                              "cuenta_id": cid, "adjuntos": [{"nombre": "denuncia.pdf", "tamano_kb": 120}]}, headers=a)
    assert s.status_code == 201
    sol = s.json()
    assert sol["estado"]["nombre"] == "recibida" and sol["responsable"]["usuario"] == "f1" and len(sol["adjuntos"]) == 1

    assert client.post(f"/api/solicitudes/{sol['id']}/adjuntos", json={"nombre": "cedula.jpg", "tamano_kb": 50}, headers=a).status_code == 201
    assert client.get("/api/solicitudes/mias", headers=a).json()["total"] == 1

    estados = {e["nombre"]: e["id"] for e in client.get("/api/estados-solicitud", headers=f).json()}
    r = client.patch(f"/api/solicitudes/{sol['id']}/estado", json={"estado_id": estados["en proceso"], "comentario": "Revisando"}, headers=f)
    assert r.status_code == 200 and r.json()["estado"]["nombre"] == "en proceso"
    r = client.patch(f"/api/solicitudes/{sol['id']}/estado", json={"estado_id": estados["resuelta"]}, headers=f).json()
    assert r["estado"]["final"] is True and len(r["historial"]) == 3

    # aprobada → la cuenta queda bloqueada y ya no recibe movimientos
    assert client.get("/api/cuentas", headers=a).json()[0]["estado"] == "bloqueada"
    assert client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "abono", "monto": 5, "concepto": "Prueba"}, headers=f).status_code == 400
    # solicitud cerrada: no admite más cambios
    assert client.patch(f"/api/solicitudes/{sol['id']}/estado", json={"estado_id": estados["rechazada"]}, headers=f).status_code == 400
    # el asociado fue notificado de los cambios
    assert client.get("/api/notificaciones", headers=a).json()["no_leidas"] >= 2


def test_solicitud_de_desbloqueo_activa_cuenta_al_aprobar(client, crear_usuario, login, cuenta_de, Session):
    crear_usuario("f1", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    cid, _ = cuenta_de("aso")
    a, f = auth(login("aso")), auth(login("f1"))

    body = {"tipo": "desbloqueo", "asunto": "Desbloquear mi cuenta", "descripcion": "Solicito reactivar mi cuenta"}
    assert client.post("/api/solicitudes", json=body, headers=a).status_code == 422
    assert client.post("/api/solicitudes", json={**body, "cuenta_id": cid}, headers=a).status_code == 400

    with Session() as db:
        db.get(Cuenta, cid).estado = EstadoCuenta.BLOQUEADA.value
        db.commit()

    solicitud = client.post("/api/solicitudes", json={**body, "cuenta_id": cid}, headers=a)
    assert solicitud.status_code == 201
    sol = solicitud.json()

    estados = {e["nombre"]: e["id"] for e in client.get("/api/estados-solicitud", headers=f).json()}
    en_proceso = client.patch(
        f"/api/solicitudes/{sol['id']}/estado",
        json={"estado_id": estados["en proceso"]},
        headers=f,
    )
    assert en_proceso.status_code == 200
    assert client.get("/api/cuentas", headers=a).json()[0]["estado"] == "bloqueada"

    aprobada = client.patch(
        f"/api/solicitudes/{sol['id']}/estado",
        json={"estado_id": estados["resuelta"]},
        headers=f,
    )
    assert aprobada.status_code == 200
    assert client.get("/api/cuentas", headers=a).json()[0]["estado"] == "activa"
    assert "fue desbloqueada" in client.get("/api/notificaciones", headers=a).json()["items"][0]["mensaje"]


def test_solicitud_ajena_y_permisos(client, crear_usuario, login):
    crear_usuario("f1", Rol.FUNCIONARIO)
    crear_usuario("uno", Rol.ASOCIADO)
    crear_usuario("dos", Rol.ASOCIADO)
    s = client.post("/api/solicitudes", json={"tipo": "soporte", "asunto": "Ayuda", "descripcion": "No veo mi saldo"}, headers=auth(login("uno"))).json()
    assert client.get(f"/api/solicitudes/{s['id']}", headers=auth(login("dos"))).status_code == 404
    assert client.get("/api/solicitudes", headers=auth(login("uno"))).status_code == 403
    assert client.get("/api/solicitudes", headers=auth(login("f1"))).json()["total"] == 1


def test_reasignar_responsable(client, crear_usuario, login):
    crear_usuario("f1", Rol.FUNCIONARIO)
    f2 = crear_usuario("f2", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    s = client.post("/api/solicitudes", json={"tipo": "soporte", "asunto": "Ayuda", "descripcion": "Consulta general"}, headers=auth(login("aso"))).json()
    h = auth(login("f1"))
    r = client.patch(f"/api/solicitudes/{s['id']}/responsable", json={"responsable_id": f2}, headers=h)
    assert r.status_code == 200 and r.json()["responsable"]["usuario"] == "f2"
    assert client.patch(f"/api/solicitudes/{s['id']}/responsable", json={"responsable_id": 999}, headers=h).status_code == 400


# ---------------- notificaciones, indicadores, parametrización ----------------
def test_notificaciones_leer(client, crear_usuario, login, Session):
    crear_usuario("aso", Rol.ASOCIADO)
    h = auth(login("aso"))
    client.post("/api/solicitudes", json={"tipo": "soporte", "asunto": "Ayuda", "descripcion": "Consulta general"}, headers=h)
    lista = client.get("/api/notificaciones", headers=h).json()
    assert lista["no_leidas"] == 1
    nid = lista["items"][0]["id"]
    assert client.patch(f"/api/notificaciones/{nid}/leida", headers=h).json()["leida"] is True
    assert client.get("/api/notificaciones", headers=h).json()["no_leidas"] == 0
    assert client.post("/api/notificaciones/leer-todas", headers=h).status_code == 204


def test_indicadores(client, crear_usuario, login, cuenta_de):
    crear_usuario("f1", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    crear_usuario("pend", Rol.ASOCIADO, afiliado=False)
    cid, _ = cuenta_de("aso")
    f = auth(login("f1"))
    client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "abono", "monto": 1000, "concepto": "Aporte"}, headers=f)
    client.post("/api/solicitudes", json={"tipo": "soporte", "asunto": "Ayuda", "descripcion": "Consulta general"}, headers=auth(login("aso")))
    d = client.get("/api/indicadores", headers=f).json()
    assert d["asociados_activos"] == 1 and d["asociados_pendientes_afiliacion"] == 1
    assert d["solicitudes_pendientes"] == 1 and d["movimientos_periodo"]["total_abonos"] == 1000
    assert len(d["movimientos_por_dia"]) == 14
    assert client.get("/api/indicadores", headers=auth(login("aso"))).status_code == 403


def test_parametrizacion_admin(client, crear_usuario, login):
    crear_usuario("admin", Rol.ADMINISTRADOR)
    crear_usuario("aso", Rol.ASOCIADO)
    h = auth(login("admin"))
    t = client.post("/api/tipos-producto", json={"nombre": "Bolsillo vacaciones", "categoria": "bolsillo"}, headers=h)
    assert t.status_code == 201
    assert client.post("/api/tipos-producto", json={"nombre": "bolsillo VACACIONES", "categoria": "bolsillo"}, headers=h).status_code == 409
    client.patch(f"/api/tipos-producto/{t.json()['id']}", json={"activo": False}, headers=h)
    # el asociado solo ve tipos activos
    visibles = [x["nombre"] for x in client.get("/api/tipos-producto", headers=auth(login("aso"))).json()]
    assert "Bolsillo vacaciones" not in visibles

    p = client.put("/api/parametros/limite_transferencia", json={"valor": 1000}, headers=h)
    assert p.status_code == 200 and p.json()["valor"] == 1000
    assert client.put("/api/parametros/limite_transferencia", json={"valor": 1000}, headers=auth(login("aso"))).status_code == 403

    e = client.post("/api/estados-solicitud", json={"nombre": "en espera", "final": False, "aprobatorio": False}, headers=h)
    assert e.status_code == 201
    assert client.post("/api/estados-solicitud", json={"nombre": "x aprobada", "final": False, "aprobatorio": True}, headers=h).status_code == 400
    # los cambios de parametrización quedan auditados
    ops = [i["operacion"] for i in client.get("/api/auditoria", headers=h).json()["items"]]
    assert "parametrizacion" in ops


# ---------------- asistente IA ----------------
def test_asistente_sin_clave_y_con_respuesta(client, crear_usuario, login, cuenta_de, monkeypatch):
    from app.modules.asistente import gemini
    crear_usuario("f1", Rol.FUNCIONARIO)
    crear_usuario("aso", Rol.ASOCIADO)
    cid, _ = cuenta_de("aso")
    client.post("/api/movimientos", json={"cuenta_id": cid, "tipo": "abono", "monto": 80000, "concepto": "Aporte"}, headers=auth(login("f1")))
    h = auth(login("aso"))

    capturado = {}

    def falsa(system, historial, mensaje):  # sustituye SOLO la llamada de red; el contexto sí se construye de verdad
        capturado["system"], capturado["mensaje"] = system, mensaje
        return "Su saldo total es $80.000."

    monkeypatch.setattr(gemini, "generar", falsa)
    r = client.post("/api/asistente/consultar", json={"mensaje": "¿Cuál es mi saldo?", "historial": []}, headers=h)
    assert r.status_code == 200
    d = r.json()
    assert d["orientativo"] is True and "orientativa" in d["aviso"]  # RF-25: lo agrega el servidor
    # RNF-010: el contexto lleva los datos autorizados, pero no datos personales
    assert "80000" in capturado["system"] and "Principal" in capturado["system"]
    for privado in ("Test Usuario", "aso@test.co", "Daso"):
        assert privado not in capturado["system"]

    # error del proveedor → se informa al cliente y se audita
    def caida(*a, **k):
        raise gemini.IAError(503, "El asistente no está configurado en el servidor (falta GEMINI_API_KEY)")
    monkeypatch.setattr(gemini, "generar", caida)
    assert client.post("/api/asistente/consultar", json={"mensaje": "hola"}, headers=h).status_code == 503
    # solo el asociado usa el asistente
    assert client.post("/api/asistente/consultar", json={"mensaje": "hola"}, headers=auth(login("f1"))).status_code == 403

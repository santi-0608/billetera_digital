import pytest

from app.core.enums import Rol
from app.modules.auth import service as auth_service
from app.modules.users.models import User
from app.models import AuditLog
from tests.conftest import PASSWORD, auth

REGISTRO = {
    "nombres": "Ana María", "apellidos": "Gómez Ruiz", "documento": "1088123456",
    "correo": "Ana@Correo.com", "usuario": "AnaG", "password": PASSWORD,
}


def test_registro_crea_asociado_pendiente(client):
    r = client.post("/api/auth/register", json=REGISTRO)
    assert r.status_code == 201
    d = r.json()
    assert d["rol"] == "asociado" and d["afiliacion"] == "pendiente" and d["activo"] is True
    assert d["usuario"] == "anag" and d["correo"] == "ana@correo.com"
    assert "password" not in d and "password_hash" not in d


def test_registro_duplicado(client):
    client.post("/api/auth/register", json=REGISTRO)
    r = client.post("/api/auth/register", json=REGISTRO)
    assert r.status_code == 409


@pytest.mark.parametrize("campo,valor", [("password", "corta1"), ("password", "sololetras"), ("usuario", "a b"), ("correo", "no-es-correo"), ("documento", "12")])
def test_registro_invalido(client, campo, valor):
    r = client.post("/api/auth/register", json={**REGISTRO, campo: valor})
    assert r.status_code == 422


def test_login_y_me(client):
    client.post("/api/auth/register", json=REGISTRO)
    r = client.post("/api/auth/login", json={"usuario": "ANAG", "password": PASSWORD})
    assert r.status_code == 200 and r.json()["token_type"] == "bearer"
    me = client.get("/api/auth/me", headers=auth(r))
    assert me.status_code == 200 and me.json()["usuario"] == "anag"


def test_login_incorrecto_mismo_mensaje(client):
    client.post("/api/auth/register", json=REGISTRO)
    a = client.post("/api/auth/login", json={"usuario": "anag", "password": "mala1234"})
    b = client.post("/api/auth/login", json={"usuario": "noexiste", "password": "mala1234"})
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_login_bloquea_incluido_admin_despues_de_cinco_fallos(client, crear_usuario, login, Session):
    user_id = crear_usuario("admin", Rol.ADMINISTRADOR)

    for _ in range(4):
        assert login("admin", "incorrecta123").status_code == 401
    assert login("admin", "incorrecta123").status_code == 423
    assert login("admin", PASSWORD).status_code == 423

    with Session() as db:
        user = db.get(User, user_id)
        assert user.login_bloqueado is True
        assert user.intentos_login_fallidos == 5


def test_login_exitoso_reinicia_contador_de_fallos(client, crear_usuario, login):
    crear_usuario("aso", Rol.ASOCIADO)
    for _ in range(4):
        assert login("aso", "incorrecta123").status_code == 401
    assert login("aso", PASSWORD).status_code == 200

    for _ in range(4):
        assert login("aso", "incorrecta123").status_code == 401
    assert login("aso", "incorrecta123").status_code == 423


def test_recuperacion_requiere_smtp_configurado(client, monkeypatch):
    monkeypatch.setattr(auth_service, "_smtp_configurado", lambda: False)
    r = client.post("/api/auth/password-reset/request", json={"correo": "alguien@test.co"})
    assert r.status_code == 503


def test_recuperacion_por_codigo_desbloquea_y_cambia_password(
    client, crear_usuario, login, monkeypatch, Session
):
    user_id = crear_usuario("admin", Rol.ADMINISTRADOR)
    for _ in range(5):
        login("admin", "incorrecta123")
    assert login("admin", PASSWORD).status_code == 423

    enviados = []
    monkeypatch.setattr(auth_service, "_smtp_configurado", lambda: True)
    monkeypatch.setattr(auth_service, "_enviar_codigo", lambda correo, codigo: enviados.append((correo, codigo)))

    desconocido = client.post("/api/auth/password-reset/request", json={"correo": "noexiste@test.co"})
    solicitado = client.post("/api/auth/password-reset/request", json={"correo": "admin@test.co"})
    assert desconocido.status_code == solicitado.status_code == 202
    assert desconocido.json() == solicitado.json()
    assert len(enviados) == 1 and enviados[0][0] == "admin@test.co"

    codigo = enviados[0][1]
    codigo_incorrecto = "000000" if codigo != "000000" else "000001"
    invalido = client.post("/api/auth/password-reset/confirm", json={
        "correo": "admin@test.co", "codigo": codigo_incorrecto, "nueva_contrasena": "NuevaClave123",
    })
    assert invalido.status_code == 400

    confirmado = client.post("/api/auth/password-reset/confirm", json={
        "correo": "admin@test.co", "codigo": codigo, "nueva_contrasena": "NuevaClave123",
    })
    assert confirmado.status_code == 200
    assert login("admin", PASSWORD).status_code == 401
    assert login("admin", "NuevaClave123").status_code == 200
    assert client.post("/api/auth/password-reset/confirm", json={
        "correo": "admin@test.co", "codigo": codigo, "nueva_contrasena": "OtraClave123",
    }).status_code == 400

    with Session() as db:
        user = db.get(User, user_id)
        assert user.login_bloqueado is False
        assert user.intentos_login_fallidos == 0


def test_codigo_de_recuperacion_se_invalida_tras_cinco_intentos(
    client, crear_usuario, monkeypatch
):
    crear_usuario("aso", Rol.ASOCIADO)
    enviados = []
    monkeypatch.setattr(auth_service, "_smtp_configurado", lambda: True)
    monkeypatch.setattr(auth_service, "_enviar_codigo", lambda correo, codigo: enviados.append(codigo))

    assert client.post("/api/auth/password-reset/request", json={"correo": "aso@test.co"}).status_code == 202
    codigo = enviados[0]
    codigo_incorrecto = "000000" if codigo != "000000" else "000001"
    body = {"correo": "aso@test.co", "codigo": codigo_incorrecto, "nueva_contrasena": "NuevaClave123"}

    for _ in range(5):
        assert client.post("/api/auth/password-reset/confirm", json=body).status_code == 400
    assert client.post("/api/auth/password-reset/confirm", json={
        **body, "codigo": codigo,
    }).status_code == 400


def test_sin_token_401(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer basura"}).status_code == 401


def test_usuario_desactivado_no_inicia_sesion(client, crear_usuario, login):
    crear_usuario("inactivo", activo=False)
    assert login("inactivo").status_code == 403


def test_asociado_y_funcionario_no_acceden_a_admin(client, crear_usuario, login):
    crear_usuario("aso", Rol.ASOCIADO)
    crear_usuario("fun", Rol.FUNCIONARIO)
    for u in ("aso", "fun"):
        h = auth(login(u))
        assert client.get("/api/usuarios", headers=h).status_code == 403
        assert client.get("/api/auditoria", headers=h).status_code == 403


def test_admin_cambia_rol_y_estado(client, crear_usuario, login):
    crear_usuario("admin", Rol.ADMINISTRADOR)
    uid = crear_usuario("victima", Rol.ASOCIADO)
    h = auth(login("admin"))

    r = client.patch(f"/api/usuarios/{uid}/rol", json={"rol": "funcionario"}, headers=h)
    assert r.status_code == 200 and r.json()["rol"] == "funcionario"

    token_victima = auth(login("victima"))
    assert client.get("/api/auth/me", headers=token_victima).status_code == 200

    r = client.patch(f"/api/usuarios/{uid}/estado", json={"activo": False}, headers=h)
    assert r.status_code == 200 and r.json()["activo"] is False
    # el token que ya tenía deja de servir al instante
    assert client.get("/api/auth/me", headers=token_victima).status_code == 401


def test_admin_no_puede_modificarse_a_si_mismo(client, crear_usuario, login):
    aid = crear_usuario("admin", Rol.ADMINISTRADOR)
    h = auth(login("admin"))
    assert client.patch(f"/api/usuarios/{aid}/rol", json={"rol": "asociado"}, headers=h).status_code == 400
    assert client.patch(f"/api/usuarios/{aid}/estado", json={"activo": False}, headers=h).status_code == 400


def test_listado_con_filtros(client, crear_usuario, login):
    crear_usuario("admin", Rol.ADMINISTRADOR)
    crear_usuario("uno", Rol.ASOCIADO)
    crear_usuario("dos", Rol.FUNCIONARIO)
    h = auth(login("admin"))
    r = client.get("/api/usuarios", params={"rol": "funcionario"}, headers=h)
    assert r.json()["total"] == 1 and r.json()["items"][0]["usuario"] == "dos"
    assert client.get("/api/usuarios", params={"q": "uno"}, headers=h).json()["total"] == 1


def test_auditoria_registra_y_filtra(client, crear_usuario, login):
    crear_usuario("admin", Rol.ADMINISTRADOR)
    login("admin", "mala1234")  # fallido
    r = login("admin")  # exitoso
    h = auth(r)
    client.post("/api/auth/logout", headers={**h, "X-Canal": "movil"})

    todo = client.get("/api/auditoria", headers=h).json()
    ops = {(i["operacion"], i["resultado"], i["canal"]) for i in todo["items"]}
    assert ("login", "fallido", "web") in ops
    assert ("login", "exitoso", "web") in ops
    assert ("logout", "exitoso", "movil") in ops

    f = client.get("/api/auditoria", params={"operacion": "login", "usuario": "admin"}, headers=h).json()
    assert f["total"] == 2


def test_canal_invalido(client):
    r = client.post("/api/auth/login", json={"usuario": "x", "password": "y"}, headers={"X-Canal": "fax"})
    assert r.status_code == 400


def test_auditoria_no_se_modifica_ni_elimina(client, crear_usuario, login, Session):
    crear_usuario("admin", Rol.ADMINISTRADOR)
    login("admin")
    with Session() as db:
        log = db.query(AuditLog).first()
        log.detalle = "alterado"
        with pytest.raises(RuntimeError):
            db.commit()
        db.rollback()
        db.delete(log)
        with pytest.raises(RuntimeError):
            db.commit()

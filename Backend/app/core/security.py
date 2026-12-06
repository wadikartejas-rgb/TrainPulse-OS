import base64
import binascii
import hashlib
import hmac
import json
import secrets
import time

from app.core.config import SECRET_KEY


_PASSWORD_ITERATIONS = 310_000
_ACCESS_TOKEN_TTL = 8 * 60 * 60
_TOKEN_ISSUER = "omnitrain360"
_TOKEN_SECRET = SECRET_KEY.encode("utf-8")


def _encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _PASSWORD_ITERATIONS)
    return f"pbkdf2_sha256${_PASSWORD_ITERATIONS}${_encode(salt)}${_encode(digest)}"


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algorithm, iteration_text, salt_text, expected_text = password_hash.split("$", 3)
        iterations = int(iteration_text)
        if algorithm != "pbkdf2_sha256" or not 100_000 <= iterations <= 1_000_000:
            return False
        expected = _decode(expected_text)
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), _decode(salt_text), iterations
        )
        return hmac.compare_digest(actual, expected)
    except (binascii.Error, ValueError, TypeError):
        return False


def issue_access_token(user_id: int, email: str, designation: str, full_name: str) -> str:
    now = int(time.time())
    header = _encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _encode(json.dumps({
        "iss": _TOKEN_ISSUER,
        "sub": str(user_id),
        "email": email,
        "designation": designation,
        "full_name": full_name,
        "iat": now,
        "exp": now + _ACCESS_TOKEN_TTL,
    }, separators=(",", ":")).encode())
    signing_input = f"{header}.{payload}"
    signature = _encode(hmac.new(_TOKEN_SECRET, signing_input.encode("ascii"), hashlib.sha256).digest())
    return f"{signing_input}.{signature}"


def decode_access_token(token: str) -> dict[str, int | str]:
    try:
        header_part, payload_part, signature_part = token.split(".")
        signing_input = f"{header_part}.{payload_part}"
        expected_signature = _encode(
            hmac.new(_TOKEN_SECRET, signing_input.encode("ascii"), hashlib.sha256).digest()
        )
        if not hmac.compare_digest(signature_part, expected_signature):
            raise ValueError("Invalid token signature")
        header = json.loads(_decode(header_part))
        payload = json.loads(_decode(payload_part))
        if (
            header != {"alg": "HS256", "typ": "JWT"}
            or not isinstance(payload, dict)
            or payload["iss"] != _TOKEN_ISSUER
        ):
            raise ValueError("Invalid token claims")
        if payload["exp"] <= int(time.time()):
            raise ValueError("Expired token")
        user_id = int(payload["sub"])
        if user_id < 1:
            raise ValueError("Invalid token subject")
        claims: dict[str, int | str] = {"user_id": user_id}
        identity_fields = ("email", "designation", "full_name")
        identity_values = [payload.get(field) for field in identity_fields]
        if any(value is not None for value in identity_values):
            if not all(isinstance(value, str) and value for value in identity_values):
                raise ValueError("Invalid token identity claims")
            claims.update(zip(identity_fields, identity_values))
        return claims
    except (binascii.Error, KeyError, TypeError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        raise ValueError("Invalid or expired access token") from exc

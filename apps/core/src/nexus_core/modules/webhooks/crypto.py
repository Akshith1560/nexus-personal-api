"""Authenticated encryption for webhook HMAC signing secrets and payload signing."""

import base64
import hashlib
import hmac
import secrets
from typing import Final

from ...config import Settings

_VERSION_PREFIX: Final[str] = "v1:"
_NONCE_BYTES: Final[int] = 16
_TAG_BYTES: Final[int] = 32


def master_key_bytes(settings: Settings) -> bytes:
    secret = settings.webhook_encryption_key or settings.jwt_secret
    return str(secret.get_secret_value()).encode("utf-8")


def _derive_subkeys(key_material: bytes, nonce: bytes) -> tuple[bytes, bytes]:
    prk = hmac.new(nonce, key_material, hashlib.sha256).digest()
    enc_key = hmac.new(prk, b"nexus-webhook-enc-v1\x01", hashlib.sha256).digest()
    mac_key = hmac.new(prk, b"nexus-webhook-mac-v1\x02", hashlib.sha256).digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = bytearray()
    counter = 0
    while len(blocks) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        blocks.extend(block)
        counter += 1
    return bytes(blocks[:length])


def encrypt_secret(plaintext: str, key_material: bytes) -> str:
    raw = plaintext.encode("utf-8")
    nonce = secrets.token_bytes(_NONCE_BYTES)
    enc_key, mac_key = _derive_subkeys(key_material, nonce)
    stream = _keystream(enc_key, nonce, len(raw))
    ciphertext = bytes(a ^ b for a, b in zip(raw, stream, strict=True))
    tag = hmac.new(mac_key, b"v1" + nonce + ciphertext, hashlib.sha256).digest()
    packed = base64.urlsafe_b64encode(nonce + ciphertext + tag).decode("ascii")
    return _VERSION_PREFIX + packed


def decrypt_secret(token: str, key_material: bytes) -> str:
    if not token.startswith(_VERSION_PREFIX):
        raise ValueError("Unsupported secret ciphertext version")
    try:
        blob = base64.urlsafe_b64decode(token[len(_VERSION_PREFIX) :].encode("ascii"))
    except ValueError as exc:
        raise ValueError("Malformed secret ciphertext") from exc
    if len(blob) < _NONCE_BYTES + _TAG_BYTES + 1:
        raise ValueError("Truncated secret ciphertext")
    nonce = blob[:_NONCE_BYTES]
    tag = blob[-_TAG_BYTES:]
    ciphertext = blob[_NONCE_BYTES:-_TAG_BYTES]
    enc_key, mac_key = _derive_subkeys(key_material, nonce)
    expected = hmac.new(mac_key, b"v1" + nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(expected, tag):
        raise ValueError("Secret ciphertext authentication failed")
    stream = _keystream(enc_key, nonce, len(ciphertext))
    plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream, strict=True))
    return plaintext.decode("utf-8")


def sign_payload(secret: str, timestamp: int, body: bytes) -> str:
    signed = f"{timestamp}.".encode("ascii") + body
    mac = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return f"sha256={mac}"


def verify_signature(
    secret: str, timestamp: int, body: bytes, signature_header: str
) -> bool:
    expected = sign_payload(secret, timestamp, body)
    return hmac.compare_digest(expected, signature_header)

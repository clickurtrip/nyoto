#!/usr/bin/env python3
"""Tidy the SSH key saved in GitHub secrets and write it to a file ssh can use.

Copying a key from cPanel's web page often loses line breaks or the empty line
after "DEK-Info", which makes ssh fail with "error in libcrypto". This rebuilds
the key in the exact layout ssh expects, then removes its password (only on the
temporary GitHub machine), so ssh never has to ask for it.

Reads SSH_PRIVATE_KEY and SSH_KEY_PASSWORD from the environment. Never prints them.
"""
import os, re, subprocess, sys, textwrap

out = sys.argv[1]
raw = os.environ.get("SSH_PRIVATE_KEY", "").replace("\r", "")
password = os.environ.get("SSH_KEY_PASSWORD", "")

def stop(msg):
    print(f"::error::{msg}")
    sys.exit(1)

if raw.lstrip().startswith(("ssh-rsa", "ssh-ed25519", "ecdsa-")):
    stop("SSH_PRIVATE_KEY holds the PUBLIC key. In cPanel use the key under 'Private Keys' > View/Download instead.")

m = re.search(r"-----BEGIN ([A-Z0-9 ]+)-----(.*?)-----END \1-----", raw, re.S)
if not m:
    stop("SSH_PRIVATE_KEY has no '-----BEGIN ... PRIVATE KEY-----' line. Copy the whole private key, first line to last.")
kind, body = m.group(1), m.group(2)

headers = []
for name in ("Proc-Type", "DEK-Info"):
    h = re.search(name + r":\s*([^\s]+)", body)
    if h:
        headers.append(f"{name}: {h.group(1)}")
        body = body.replace(h.group(0), " ")
b64 = re.sub(r"[^A-Za-z0-9+/=]", "", body)

lines = [f"-----BEGIN {kind}-----"]
if headers:
    lines += headers + [""]
lines += textwrap.wrap(b64, 70 if kind == "OPENSSH PRIVATE KEY" else 64)
lines.append(f"-----END {kind}-----")
with open(out, "w") as f:
    f.write("\n".join(lines) + "\n")
os.chmod(out, 0o600)

encrypted = bool(headers) or kind == "ENCRYPTED PRIVATE KEY"
def unlock(pw):
    r = subprocess.run(["ssh-keygen", "-q", "-p", "-P", pw, "-N", "", "-f", out],
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    return r.returncode == 0, r.stderr.replace(out, "key").strip()

if password or encrypted:
    ok, err = unlock(password)
    if not ok and password != password.strip():
        ok, err = unlock(password.strip())
    if not ok:
        if "passphrase" in err:
            stop("SSH_KEY_PASSWORD does not match the key. Save the password you typed when you generated the key in cPanel.")
        stop(f"The key could not be read ({err}). Copy the private key again from cPanel and save it in SSH_PRIVATE_KEY.")
else:
    r = subprocess.run(["ssh-keygen", "-y", "-f", out], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        stop(f"The key could not be read ({r.stderr.replace(out, 'key').strip()}). Copy the private key again from cPanel.")
print("Key is ready.")

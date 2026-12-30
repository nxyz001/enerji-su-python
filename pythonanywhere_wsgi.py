# PythonAnywhere WSGI dosyası
# ---------------------------------------------------------------
# Web sekmesindeki "WSGI configuration file" bağlantısını açın,
# içindekilerin TAMAMINI silip bu dosyanın içeriğini yapıştırın.
# Aşağıdaki KULLANICIADI kısmını kendi PythonAnywhere kullanıcı adınızla değiştirin.
import os
import sys

KULLANICI = "NxyzZASD"

proje = f"/home/{KULLANICI}/enerji_su_python"
veri = f"/home/{KULLANICI}/enerji_su_veri"   # hesaplar ve kullanıcı verileri burada tutulur
os.makedirs(veri, exist_ok=True)

if proje not in sys.path:
    sys.path.insert(0, proje)

os.environ["ENERJI_SU_PUBLIC"] = "1"                         # her hesabın verisi ayrı
os.environ["ENERJI_SU_DB"] = os.path.join(veri, "enerji_su.db")

from server_stdlib import wsgi_app as application  # noqa: E402

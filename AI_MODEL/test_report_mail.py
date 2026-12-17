"""Local STARTTLS sink. No real SMTP credentials or remote server used."""
import email.policy
import json
import os
import socket
import ssl
import subprocess
import sys
import tempfile
import unittest
from email.parser import BytesParser
from pathlib import Path
from report_mail import build


class DeliveryTest(unittest.TestCase):
    data = dict(email="demo@example.org", symbol="MSFT", day="2026-12-15",
                analysis="Thử nghiệm <b>MSFT</b>", alerts=1, minutes=390, closing=False)

    def test_one_recipient(self):
        for address in ("a@example.org,b@example.org", "x@example.org\nBcc: y@example.org"):
            with self.assertRaises(ValueError):
                build(dict(self.data, email=address), "sender@example.org")

    def test_local_delivery(self):
        with tempfile.TemporaryDirectory() as tmp, socket.socket() as listener:
            cert, key = (str(Path(tmp)/name) for name in ("cert.pem", "key.pem"))
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
                            "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
                            "-keyout", key, "-out", cert], check=True, stderr=subprocess.PIPE)
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(cert, key)
            listener.bind(("127.0.0.1", 0))
            listener.listen()
            listener.settimeout(8)
            env = dict(os.environ, SMTP_HOST="127.0.0.1", SMTP_PORT=str(listener.getsockname()[1]),
                       SMTP_USER="sender@example.org", SMTP_PASSWORD="test", SMTP_FROM="", SSL_CERT_FILE=cert)
            with subprocess.Popen([sys.executable, "-I", "-B", str(Path(__file__).with_name("report_mail.py"))],
                                  env=env, stdin=subprocess.PIPE) as client:
                client.stdin.write(json.dumps(self.data).encode())
                client.stdin.close()
                conn, _ = listener.accept()
                conn.settimeout(8)
                with conn, conn.makefile("rb") as stream:
                    conn.sendall(b"220 localhost\r\n")
                    self.assertTrue(stream.readline().lower().startswith(b"ehlo"))
                    conn.sendall(b"250-localhost\r\n250 STARTTLS\r\n")
                    self.assertEqual(stream.readline().strip().upper(), b"STARTTLS")
                    conn.sendall(b"220 ready\r\n")
                    with context.wrap_socket(conn, server_side=True) as tls, tls.makefile("rb") as reader:
                        for command, reply in [(b"ehlo", b"250-localhost\r\n250 AUTH PLAIN"),
                                               (b"auth plain", b"235 ok"), (b"mail from:<sender@example.org>", b"250 ok"),
                                               (b"rcpt to:<demo@example.org>", b"250 ok"), (b"data", b"354 go")]:
                            self.assertTrue(reader.readline().lower().startswith(command))
                            tls.sendall(reply+b"\r\n")
                        body = []
                        while line := reader.readline():
                            if line == b".\r\n":
                                break
                            body.append(line)
                        tls.sendall(b"250 accepted\r\n")
                self.assertEqual(client.wait(timeout=5), 0)
                msg = BytesParser(policy=email.policy.default).parsebytes(b"".join(body))
                self.assertIn("MSFT", msg["Subject"])
                for kind in ("plain", "html"):
                    body = msg.get_body((kind,)).get_content()
                    self.assertEqual(body.count("Kính gửi Quý khách,"), 1)
                    self.assertIn("Để bảo vệ tài khoản", body)
                    self.assertIn("chỉ mang tính tham khảo", body)
                    self.assertIn("Xin trân trọng cảm ơn Quý khách.", body)
                self.assertIn("15/12/2026", msg["Subject"])
                self.assertIn("&lt;b&gt;MSFT", msg.get_body(("html",)).get_content())


if __name__ == "__main__":
    unittest.main()

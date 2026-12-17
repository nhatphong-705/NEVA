"""Deliver a single completed report. Input arrives on stdin from risk-jobs."""
import json
import os
import smtplib
import ssl
import sys
from datetime import date
from email.headerregistry import Address
from email.message import EmailMessage
from email.utils import formatdate, make_msgid
from html import escape


def mailbox(value):
    addr = Address(addr_spec=value)
    if not addr.username or not addr.domain or addr.addr_spec != value:
        raise ValueError("Invalid mailbox")
    return addr


def build(data, sender):
    msg = EmailMessage()
    recipient = mailbox(data["email"])
    source = mailbox(sender)
    msg["From"] = Address("NEVA", source.username, source.domain)
    msg["To"] = recipient
    msg["Date"] = formatdate()
    msg["Message-ID"] = make_msgid(domain=source.domain)
    day = date.fromisoformat(data['day']).strftime('%d/%m/%Y')
    title = f"{data['symbol']} · Phiên {day} (giờ New York)"
    msg["Subject"] = f"NEVA | Báo cáo rủi ro cổ phiếu {title}"
    greeting = "Kính gửi Quý khách,"
    advice = ("Để bảo vệ tài khoản, NEVA khuyến nghị Quý khách xem xét kỹ thông tin về "
              "doanh nghiệp, diễn biến thị trường và mức rủi ro có thể chấp nhận trước khi quyết định đầu tư.")
    note = ("Báo cáo này chỉ mang tính tham khảo. NEVA không đưa ra kết luận về hành vi "
            "thao túng giá đối với bất kỳ mã cổ phiếu nào. Đây cũng không phải là khuyến nghị mua hoặc bán.")
    thanks = "Xin trân trọng cảm ơn Quý khách."
    msg.set_content("\n\n".join([greeting, title, data["analysis"], advice, "Lưu ý\n" + note, thanks + "\nNEVA"]))
    paragraphs = []
    for part in data["analysis"].split("\n\n"):
        style = "margin:0 0 18px"
        if part.startswith("Thời điểm đáng chú ý"):
            style += ";padding:14px 16px;border-left:3px solid #0d967d;background:#edf9f6;color:#114c44"
        paragraphs.append(f'<p style="{style}">{escape(part).replace(chr(10), "<br>")}</p>')
    msg.add_alternative(f"""<!doctype html><html lang="vi"><head>
      <meta name="viewport" content="width=device-width, initial-scale=1"></head>
      <body style="margin:0;background:#eff3f6;padding:12px 6px">
      <div style="max-width:616px;margin:auto;background:white;border:1px solid #dfe7ee;border-radius:14px;overflow:hidden;font:16px/1.65 Arial,sans-serif;color:#203344">
        <div style="padding:22px 6%;background:#101c2a;color:#fff;border-top:4px solid #40dab8">
          <strong style="color:#54e2c1;font-size:18px;letter-spacing:2px">NEVA</strong>
          <div style="margin-top:16px;color:#b7ccda;font-size:13px">BÁO CÁO RỦI RO SAU PHIÊN</div>
          <h1 style="font-size:23px;margin:3px 0 0">{escape(title)}</h1>
        </div>
        <div style="padding:24px 6%">
          <p style="margin:0 0 16px"><strong>{greeting}</strong></p>
          {''.join(paragraphs)}
          <p>{advice}</p>
          <div style="margin:22px 0;padding-top:16px;border-top:1px solid #dfe7ee;font-size:14px;color:#516578">
            <strong>Lưu ý</strong><br>{note}</div>
          {thanks}<br><strong style="color:#007461;letter-spacing:1px">NEVA</strong>
        </div>
      </div></body></html>""", subtype="html")
    return msg


def main():
    env = os.environ
    data = json.load(sys.stdin.buffer)
    sender = env.get("SMTP_FROM") or env["SMTP_USER"]
    message = build(data, sender)
    port = int(env.get("SMTP_PORT") or 465)
    context = ssl.create_default_context()
    host = env["SMTP_HOST"]
    smtp = (smtplib.SMTP_SSL(host, port, timeout=12, context=context)
            if port == 465 else smtplib.SMTP(host, port, timeout=12))
    try:
        if port != 465:
            smtp.starttls(context=context)
        smtp.login(env["SMTP_USER"], env["SMTP_PASSWORD"])
        smtp.send_message(message, from_addr=sender, to_addrs=[data["email"]])
    finally:
        smtp.close()


if __name__ == "__main__":
    main()
